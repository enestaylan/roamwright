/**
 * The hipped roof of a house of a town of today: tiled slopes that rise from the eaves of every open side of any outline and meet in hips
 * and a ridge, gables against the neighbours, tiles over the hips and a gutter along the eaves. Worker-safe.
 *
 * @level part
 * @module
 */

import { cleanOutline, convexParts, splitByLine } from '../../math/plane/polygon-cut.js';
import { polygonSides } from '../../math/plane/polygon.js';
import { barOver } from '../../math/plane/slopes.js';
import { SIDE, wallFrame, wearPart } from '../builder/city-surface.js';
import { buildChimney } from './city-roof-things.js';
import { LEVEL } from './city-window.js';

const HIPPED = { eaves: 0.62, slope: 0.46, more: 0.12, most: 4.2 }; // metres out; metres up to a metre in, and as much more by chance; metres high
const ROOF_VIEW = { gap: 30, rise: 0 };
const NEAR = 1e-3; // metres within which a point lies on a line

const onLine = ({ from, out }, [x, z]) => Math.abs((x - from[0]) * out[0] + (z - from[1]) * out[1]) < NEAR * 5;

// How far inside each open side's eaves a point lies, as `[a, b, c]` of a x + b z + c.
const inward = ({ from, out }) => [-out[0], -out[1], from[0] * out[0] + from[1] * out[1] + HIPPED.eaves];
const valueAt = ([a, b, c], [x, z]) => a * x + b * z + c;
const less = (one, other) => one.map((n, i) => n - other[i]);

// What of a convex piece lies where a x + b z + c is not under nought.
function whereOver(piece, [a, b, c]) {
  const steep = a * a + b * b;
  if (steep < 1e-9) return c >= 0 ? piece : null;
  const at = [(-c * a) / steep, (-c * b) / steep];
  return splitByLine(piece, at, [at[0] - b, at[1] + a]).left;
}

// The piece with every open side moved out to its eaves.
function toEaves(sides, open) {
  const reach = 200;
  let piece = null;
  sides.forEach(({ from }) => {
    piece ??= [
      [from[0] - reach, from[1] + reach],
      [from[0] + reach, from[1] + reach],
      [from[0] + reach, from[1] - reach],
      [from[0] - reach, from[1] - reach],
    ];
  });
  sides.forEach((side, i) => {
    const [a, b, c] = inward(side);
    piece = piece && whereOver(piece, [a, b, open[i] ? c : c - HIPPED.eaves]);
  });
  return piece;
}

/**
 * The slopes of a hipped roof over a convex outline.
 *
 * @param {number[][]} outline `[x, z]`, metres, counter-clockwise seen from above.
 * @param {boolean[]} open Which of its sides have eaves; the others stand against a neighbour.
 * @param {number} slope Metres up to a metre in.
 * @param {number} [most=4.2] How high it may rise, metres: over that it is flat.
 * @returns {{ slopes: Array<{ side: number, points: number[][] }>, flat: number[][] | null, edge: number[][] | null, planes: number[][] }} Every slope with its side and its
 *   corners `[x, z, height over the eaves]`; the flat top where there is one; the whole with its eaves; the slopes as planes, `[a, b, c]` of a x + b z + c over the eaves.
 */
export function hippedSlopes(outline, open, slope, most = HIPPED.most) {
  const sides = polygonSides(outline),
    edge = toEaves(sides, open),
    rising = sides.map((side, i) => (open[i] ? inward(side) : null)),
    deepest = most / slope;
  if (!edge || !rising.some(Boolean)) return { slopes: [], flat: edge, edge, planes: [] };
  const slopes = [];
  rising.forEach((own, side) => {
    if (!own) return;
    let piece = whereOver(edge, [-own[0], -own[1], deepest - own[2]]);
    rising.forEach((other, i) => {
      if (other && i !== side) piece = piece && whereOver(piece, less(other, own));
    });
    if (piece) slopes.push({ side, points: piece.map(([x, z]) => [x, z, valueAt(own, [x, z]) * slope]) });
  });
  const flat = rising.reduce((piece, own) => (own && piece ? whereOver(piece, [own[0], own[1], own[2] - deepest]) : piece), edge);
  return { slopes, flat, edge, planes: rising.filter(Boolean).map(own => own.map(n => n * slope)) };
}

// Adds a flat convex face whose corners are given in the world, looking up; `along` tells each corner's metres on it.
function addSlope(walls, points, along) {
  for (let i = 1; i + 1 < points.length; i += 2) {
    const last = points[i + 2] ? i + 2 : i + 1;
    walls.face(
      [0, i, last, i + 1].map(k => points[k]),
      [0, i, last, i + 1].map(k => along[k]),
    );
  }
}

// The wall against a neighbour, up to the slopes that end at it, and a coping on it.
function buildGables(work, slopes, shut, foot, toFrame) {
  const { walls, level, stands, eaves } = work;
  for (const side of shut)
    for (const { points } of slopes)
      points.forEach((p, i) => {
        const q = points[(i + 1) % points.length];
        if (!onLine(side, p) || !onLine(side, q) || Math.max(p[2], q[2]) < 0.02) return;
        const [a, b] = [toFrame(p), toFrame(q)];
        wearPart(work, 'wall');
        walls.face([[a[0], foot - 0.6, a[2]], [b[0], foot - 0.6, b[2]], a, b]);
        stands?.(barOver(inWorld(p, eaves), inWorld(q, eaves), COPING));
        if (level === LEVEL.far) return;
        wearPart(work, 'trim');
        walls.bar([a[0], a[1] + COPING.lift, a[2]], [b[0], b[1] + COPING.lift, b[2]], COPING.half);
      });
}

const RIDGE = { half: 0.09, lift: 0.02, over: 0.11 }, // the tiles on a hip or a ridge: a bar of this half thickness raised so far over it, and where its head is, metres
  COPING = { half: 0.11, lift: 0.06, over: 0.17 }; // and the stones on a gable
const inWorld = ([x, z, high], eaves) => [x, eaves + high, z];

// Tiles that ride the hips and the ridge: over every line where two slopes meet.
function buildRidges({ walls, level, stands }, slopes, toFrame, eaves) {
  const drawn = new Set(),
    keyOf = ([x, z]) => Math.round(x * 50) + ',' + Math.round(z * 50);
  for (const { points } of slopes)
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length],
        key = [keyOf(p), keyOf(q)].sort().join(' ');
      if (Math.max(p[2], q[2]) < 0.05 || Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.2) return;
      if (drawn.has(key)) {
        const [a, b] = [toFrame(p), toFrame(q)];
        if (level !== LEVEL.far) walls.bar([a[0], a[1] + RIDGE.lift, a[2]], [b[0], b[1] + RIDGE.lift, b[2]], RIDGE.half);
        stands?.(barOver(inWorld(p, eaves), inWorld(q, eaves), RIDGE));
      }
      drawn.add(key);
    });
}

// How far two sides' eaves reach past the corner between them, a metre out from the wall: they meet there in a mitre. A party wall has none.
function mitre(one, next, isShut) {
  if (isShut) return 0;
  const sine = -(one.out[0] * next.way[0] + one.out[1] * next.way[1]),
    cosine = one.way[0] * next.way[0] + one.way[1] * next.way[1];
  return Math.max(-1, Math.min(3, sine / Math.max(0.05, 1 + cosine)));
}

/**
 * Builds a hipped roof.
 *
 * @param {import('./city-window.js').HouseWork & { age: number }} work The house: `walls` take the roof's faces, `dress` gives its tiles and its
 *   trim, `chance` its slope and what stands on it.
 * @param {import('./city-roof.js').RoofPlan} plan The part of the house it covers: its outline, the `roles` of its sides (eaves hang over those that
 *   are free), the `y` of the house and the top of its walls.
 * @returns {boolean} False where the outline has no side that eaves could hang over: it wants another roof.
 */
export function buildHippedRoof(work, { outline, roles, y, top }) {
  const { walls, chance, level, dress } = work,
    whole = polygonSides(outline),
    slope = HIPPED.slope + HIPPED.more * chance(0, 0, 99),
    foot = top + 0.02,
    // a side of a piece is open where it lies on an open side of the house
    openAt = ([x0, z0], [x1, z1]) => {
      const middle = [(x0 + x1) / 2, (z0 + z1) / 2],
        on = whole.findIndex(
          side =>
            onLine(side, middle) &&
            (middle[0] - side.from[0]) * side.way[0] + (middle[1] - side.from[1]) * side.way[1] > 0 &&
            (middle[0] - side.from[0]) * side.way[0] + (middle[1] - side.from[1]) * side.way[1] < side.length,
        );
      return on >= 0 && roles[on] !== 'party';
    };
  if (roles.every(role => role === 'party')) return false;
  for (const piece of convexParts(cleanOutline(outline))) {
    const sides = polygonSides(piece),
      open = piece.map((from, i) => openAt(from, piece[(i + 1) % piece.length])),
      { slopes, flat, edge, planes } = hippedSlopes(piece, open, slope),
      { frame } = wallFrame(piece[0], piece[1], y),
      toFrame = ([x, z, height]) => [
        (x - frame.x) * frame.ax + (z - frame.z) * frame.az,
        foot + height,
        (x - frame.x) * frame.nx + (z - frame.z) * frame.nz,
      ];
    if (edge) {
      const eaves = y + foot;
      work.stands?.({
        points: edge,
        y0: eaves - 0.1,
        y1: eaves + (slopes.length ? HIPPED.most : 0),
        slopes: planes.map(([a, b, c]) => [a, b, c + eaves]),
      });
    }
    walls.place(frame, ROOF_VIEW);
    for (const { side, points } of slopes) {
      const { from, way } = sides[side],
        climb = Math.hypot(1, slope) / slope;
      wearPart(work, 'slate');
      addSlope(
        walls,
        points.map(toFrame),
        points.map(([x, z, height]) => [(x - from[0]) * way[0] + (z - from[1]) * way[1], height * climb]),
      );
    }
    if (flat) {
      wearPart(work, 'roof');
      const level = slopes.length ? HIPPED.most : 0,
        points = flat.map(([x, z]) => toFrame([x, z, level]));
      addSlope(
        walls,
        points,
        points.map(([u, , out]) => [u, out]),
      );
    }
    buildGables(
      { ...work, eaves: y + foot },
      slopes,
      sides.filter((_, i) => !open[i]),
      foot,
      toFrame,
    );
    wearPart(work, 'slate');
    buildRidges(work, slopes, toFrame, y + foot);
  }
  whole.forEach(({ from, length }, i) => {
    if (roles[i] === 'party' || length < 0.5) return;
    const { frame } = wallFrame(from, outline[(i + 1) % outline.length], y);
    walls.place(frame, ROOF_VIEW);
    // the boards under the eaves, and the gutter, round the corners too
    const count = whole.length,
      [before, after] = [(i + count - 1) % count, (i + 1) % count],
      starts = mitre(whole[before], whole[i], roles[before] === 'party'),
      ends = mitre(whole[i], whole[after], roles[after] === 'party'),
      rim = HIPPED.eaves - 0.04,
      line = (v, out) => [
        [-0.02 - starts * Math.max(0, out), v, out],
        [length + 0.02 + ends * Math.max(0, out), v, out],
      ];
    wearPart(work, 'trim');
    walls.face([...line(top - 0.06, -0.3), ...line(top - 0.06, rim)]);
    walls.face([...line(top - 0.06, rim), ...line(foot, rim)]);
    if (level === LEVEL.far) return;
    wearPart(work, 'iron');
    walls.slab(
      [-0.02 - starts * HIPPED.eaves, length + 0.02 + ends * HIPPED.eaves],
      [foot - 0.06, foot + 0.07],
      [HIPPED.eaves - 0.08, HIPPED.eaves + 0.05],
      SIDE.all,
    );
  });
  whole.forEach(({ from, length }, i) => {
    if (roles[i] !== 'party' || length < 5 || (i % 2 && whole.length > 3)) return;
    walls.place(wallFrame(from, outline[(i + 1) % outline.length], y).frame, ROOF_VIEW);
    buildChimney(work, [length * (0.35 + 0.3 * chance(i, 5, 95)), top, -0.5], 2.6 + length * 0.04, 1 + (dress.seed % 3));
  });
  return true;
}
