/**
 * The hipped roof of a house of a town of today: tiled slopes that rise from the eaves of every open side of any outline and meet in hips
 * and a ridge, gables against the neighbours, tiles over the hips and a gutter along the eaves. Worker-safe.
 *
 * @level part
 * @module
 */

import { lineCrossing, polygonSides } from '../../math/plane/polygon.js';
import { roofOnOutline } from '../../math/plane/roof-on-outline.js';
import { barOver } from '../../math/plane/slopes.js';
import { SIDE, SURFACE, wallFrame, wearPart } from '../builder/city-surface.js';
import { buildChimney } from './city-roof-things.js';
import { LEVEL } from './city-window.js';

/** The pitch and the eaves of a hipped roof unless its style says otherwise (`CityStyle.hipped`). */
export const HIPPED = Object.freeze({ eaves: 0.62, slope: 0.46, more: 0.12, most: 4.2 }); // metres out; metres up to a metre in, and as much more by chance; metres high
const ROOF_VIEW = { gap: 30, rise: 0 };
const STACK = [0.32, 0.3, 0.27];
const NEAR = 1e-3; // metres within which a point lies on a line

const onLine = ({ from, out }, [x, z]) => Math.abs((x - from[0]) * out[0] + (z - from[1]) * out[1]) < NEAR * 5;

// Where the eaves of the open sides run: the outline with those moved out, and which side each of its own came of, none for the step between an open side and a shut one in one line with it.
function eavesRound(sides, open, eaves) {
  const points = [];
  sides.forEach(({ from, way, out }, i) => {
    const before = (i + sides.length - 1) % sides.length,
      [far, near] = [open[before] ? eaves : 0, open[i] ? eaves : 0],
      moved = (normal, by) => [from[0] + normal[0] * by, from[1] + normal[1] * by],
      corner = lineCrossing(moved(sides[before].out, far), sides[before].way, moved(out, near), way);
    if (corner) points.push({ at: corner, side: i });
    else if (far === near) points.push({ at: moved(out, near), side: i });
    else points.push({ at: moved(out, far), side: -1 }, { at: moved(out, near), side: i });
  });
  // a side between two hollow corners may be too short for them
  const turnedAbout = points.some(({ at, side }, k) => {
    if (side < 0) return false;
    const next = points[(k + 1) % points.length].at,
      { way } = sides[side];
    return (next[0] - at[0]) * way[0] + (next[1] - at[1]) * way[1] <= 0;
  });
  return turnedAbout ? null : points;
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
        // a centimetre behind the wall under it, whose cap ends in the same plane
        const [a, b] = [p, q].map(([x, z, high]) => toFrame([x - side.out[0] * 0.01, z - side.out[1] * 0.01, high]));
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

// Tiles that ride the hips and the ridges.
function buildRidges({ walls, level, stands }, ridges, toFrame, eaves) {
  for (const [p, q] of ridges) {
    const [a, b] = [toFrame(p), toFrame(q)];
    if (level !== LEVEL.far) walls.bar([a[0], a[1] + RIDGE.lift, a[2]], [b[0], b[1] + RIDGE.lift, b[2]], RIDGE.half);
    stands?.(barOver(inWorld(p, eaves), inWorld(q, eaves), RIDGE));
  }
}

// Small chimneys and vents beside the level ridges, so many metres apart.
function buildStacks(work, ridges, toFrame, apart) {
  if (!apart) return;
  const { walls, dress, level, chance } = work;
  ridges.forEach(([[x0, z0, height], [x1, z1, end]], k) => {
    const [dx, dz] = [x1 - x0, z1 - z0],
      long = Math.hypot(dx, dz);
    if (Math.abs(height - end) > 0.05 || long < 1.5) return;
    const count = Math.max(1, Math.round(long / apart)),
      aside = (chance(k, 0, 96) < 0.5 ? -0.7 : 0.7) / long;
    for (let i = 0; i < count; i++) {
      const at = (i + 0.3 + 0.4 * chance(k, i, 97)) / count,
        [x, z] = [x0 + dx * at - dz * aside, z0 + dz * at + dx * aside],
        [u, v, out] = toFrame([x, z, height]),
        high = 0.55 + 0.5 * chance(k, i, 98);
      walls.use(dress.wall.surface, dress.wall.colour, dress.wear, dress.seed);
      walls.slab([u - 0.36, u + 0.36], [v - 0.7, v + high], [out - 0.36, out + 0.36], SIDE.all - SIDE.bottom);
      if (level === LEVEL.far) continue;
      walls.use(SURFACE.concrete, STACK, dress.wear, dress.seed);
      walls.slab([u - 0.46, u + 0.46], [v + high + 0.16, v + high + 0.24], [out - 0.46, out + 0.46], SIDE.all);
      for (const s of [-0.28, 0.28])
        walls.slab([u + s - 0.06, u + s + 0.06], [v + high, v + high + 0.16], [out - 0.3, out + 0.3], SIDE.all);
    }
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
 *   trim, `style.hipped` its pitch and its eaves, `chance` what more it is steep and what stands on it.
 * @param {import('./city-roof.js').RoofPlan} plan The part of the house it covers: its outline, the `roles` of its sides (eaves hang over those that
 *   are free), the `y` of the house and the top of its walls.
 * @returns {boolean} False where the outline has no side that eaves could hang over: it wants another roof.
 */
export function buildHippedRoof(work, { outline, roles, y, top }) {
  if (roles.every(role => role === 'party')) return false;
  const { walls, chance, level, dress, style } = work,
    how = { ...HIPPED, ...style.hipped },
    whole = polygonSides(outline),
    slope = how.slope + how.more * chance(0, 0, 99),
    foot = top + 0.02,
    // its longest free side keeps its slope, however short
    longest = Math.max(...whole.map(({ length }, i) => (roles[i] === 'party' ? 0 : length))),
    short = Math.min(how.gabled ?? 0, longest * 0.98),
    isGable = i => whole[i].length < short,
    isOpen = roles.map((role, i) => role !== 'party' && !isGable(i));
  // narrower eaves where a notch has no room for broad ones
  let { eaves } = how,
    round = null;
  for (; !(round = eavesRound(whole, isOpen, eaves)); eaves = eaves < 0.1 ? 0 : eaves / 2);
  const edge = round.map(({ at }) => at),
    sides = polygonSides(edge),
    open = round.map(({ side }) => side >= 0 && isOpen[side]),
    { slopes: laid, flat, ridges } = roofOnOutline(edge, { open, deepest: how.most / slope }),
    { frame } = wallFrame(edge[0], edge[1], y),
    up = ([x, z, deep]) => [x, z, deep * slope],
    slopes = laid.map(({ side, points }) => ({ side, points: points.map(up) })),
    toFrame = ([x, z, height]) => [
      (x - frame.x) * frame.ax + (z - frame.z) * frame.az,
      foot + height,
      (x - frame.x) * frame.nx + (z - frame.z) * frame.nz,
    ],
    plan = ([x, z]) => [x, z],
    base = y + foot;
  walls.place(frame, ROOF_VIEW);
  const climb = Math.hypot(1, slope) / slope;
  wearPart(work, 'slate');
  for (const { side, points } of slopes) {
    const { from, way, out } = sides[side];
    addSlope(
      walls,
      points.map(toFrame),
      points.map(([x, z, height]) => [(x - from[0]) * way[0] + (z - from[1]) * way[1], height * climb]),
    );
    work.stands?.({
      ...{ points: points.map(plan), y0: base - 0.1, y1: base + how.most },
      slopes: [[-out[0] * slope, -out[1] * slope, (from[0] * out[0] + from[1] * out[1]) * slope + base]],
    });
  }
  wearPart(work, 'roof');
  for (const piece of flat) {
    const points = piece.map(([x, z]) => toFrame([x, z, how.most]));
    addSlope(
      walls,
      points,
      points.map(([u, , out]) => [u, out]),
    );
    work.stands?.({ points: piece.map(plan), y0: base - 0.1, y1: base + how.most });
  }
  buildGables(
    { ...work, eaves: base },
    slopes,
    sides.filter((_, i) => !open[i]),
    foot,
    toFrame,
  );
  wearPart(work, 'slate');
  buildRidges(work, ridges.map(ends => ends.map(up)), toFrame, base); // prettier-ignore
  buildStacks(work, ridges.map(ends => ends.map(up)), toFrame, how.stacks); // prettier-ignore
  whole.forEach(({ from, length }, i) => {
    if (!isOpen[i] || length < 0.5) return;
    const { frame } = wallFrame(from, outline[(i + 1) % outline.length], y);
    walls.place(frame, ROOF_VIEW);
    // the boards under the eaves, and the gutter, round the corners too
    const count = whole.length,
      [before, after] = [(i + count - 1) % count, (i + 1) % count],
      starts = mitre(whole[before], whole[i], !isOpen[before]),
      ends = mitre(whole[i], whole[after], !isOpen[after]),
      rim = eaves - 0.04,
      line = (v, out) => [
        [-0.02 - starts * Math.max(0, out), v, out],
        [length + 0.02 + ends * Math.max(0, out), v, out],
      ];
    wearPart(work, 'trim');
    walls.face([...line(top - 0.06, -0.3), ...line(top - 0.06, rim)]);
    walls.face([...line(top - 0.06, rim), ...line(foot, rim)]);
    if (level === LEVEL.far) return;
    wearPart(work, 'iron');
    walls.slab([-0.02 - starts * eaves, length + 0.02 + ends * eaves], [foot - 0.06, foot + 0.07], [eaves - 0.08, eaves + 0.05], SIDE.all);
  });
  whole.forEach(({ from, length }, i) => {
    if (roles[i] !== 'party' || length < 5 || (i % 2 && whole.length > 3)) return;
    walls.place(wallFrame(from, outline[(i + 1) % outline.length], y).frame, ROOF_VIEW);
    buildChimney(work, [length * (0.35 + 0.3 * chance(i, 5, 95)), top, -0.5], 2.6 + length * 0.04, 1 + (dress.seed % 3));
  });
  return true;
}
