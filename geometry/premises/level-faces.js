/**
 * Level things of any outline: a piece of floor or roof seen from above or below, a block with its sides, and the rail along an edge. Worker-safe.
 *
 * ```js
 * const rails = joinRails([{ from: [0, 0], to: [4, 0], y: 3 }, { from: [4, 0], to: [4, 3], y: 3 }]);
 * ```
 *
 * @level part
 * @need a floor, a flat roof or a balcony of any outline, with a railing along its edge
 * @module
 */
import { OPEN_SKY, SIDE, SURFACE, wallFrame } from '../builder/city-surface.js';
import { layBentBoard, laySheet, layTube, roundLine } from '../builder/city-tube.js';
import { C } from '../builder/primitives.js';
import { insetPolygon } from '../../math/plane/polygon.js';
import { convexParts } from '../../math/plane/polygon-cut.js';
import { SLAB } from './plan-rooms.js';

const LEVEL = Object.freeze({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 }); // the plan's own frame

/**
 * Lays a convex piece as faces, its height told by the place.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Its stuff set.
 * @param {number[][]} piece Counter-clockwise from above.
 * @param {(x: number, z: number) => number} heightAt
 * @param {number} [looks=1] 1 for one seen from above, -1 from below.
 * @param {(x: number, z: number) => number[]} [alongAt] Metres along and up its stuff, where that has a way of its own, as tiles have; east and south unless given.
 */
export function lay(faces, piece, heightAt, looks = 1, alongAt = (x, z) => [x, z]) {
  const corners = (looks > 0 ? piece : [...piece].reverse()).map(([x, z]) => [x, heightAt(x, z), z]),
    // over all its sides, for two of its corners may be one
    normal = corners.reduce(([x, y, z], [ax, ay, az], i) => {
      const [bx, by, bz] = corners[(i + 1) % corners.length];
      return [x + (ay - by) * (az + bz), y + (az - bz) * (ax + bx), z + (ax - bx) * (ay + by)];
    }, [0, 0, 0]), // prettier-ignore
    long = Math.hypot(...normal) || 1,
    unit = normal.map(value => value / long);
  for (let i = 1; i + 1 < corners.length; i += 2) {
    const start = faces.claim();
    [corners[0], corners[i], corners[Math.min(i + 2, corners.length - 1)], corners[i + 1]].forEach((point, k) =>
      faces.corner(start + k, point, unit, alongAt(point[0], point[2]), [0, 1]),
    );
  }
}

/** Metres over which the edge of a slab, a step or a pier is rounded: worn, as nothing outside keeps a sharp one. */
export const WORN = 0.015;

const SMOOTH = Math.PI / 3, // radians two sides turn by at the most to be read as one bent one
  MUCH_LONGER = 3; // times: beside a side so much longer a short one is its rounded corner

// The way each side looks at its two ends: across the corner where it goes on in a bend, its own where it ends.
function looksOf(outline) {
  const sides = outline.map(([x, z], i) => {
    const [nx, nz] = outline[(i + 1) % outline.length],
      long = Math.hypot(nx - x, nz - z) || 1;
    return { long, out: [-(nz - z) / long, (nx - x) / long] }; // to the right of who goes round it, turned below if that is within
  });
  const across = (one, other) => {
    const cos = one.out[0] * other.out[0] + one.out[1] * other.out[1];
    if (cos < Math.cos(SMOOTH)) return null;
    if (one.long > other.long * MUCH_LONGER) return one.out;
    if (other.long > one.long * MUCH_LONGER) return other.out;
    const sum = [one.out[0] + other.out[0], one.out[1] + other.out[1]],
      far = Math.hypot(...sum);
    return sum.map(value => value / far);
  };
  return sides.map((side, i) => {
    const [before, after] = [sides[(i + sides.length - 1) % sides.length], sides[(i + 1) % sides.length]];
    return [across(before, side) ?? side.out, across(side, after) ?? side.out];
  });
}

/**
 * A block over an outline: its top, its underside and its sides. A side that goes on in a bend is lit as one with the next, so that a round column has no facets.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Its stuff set.
 * @param {number[][]} outline Counter-clockwise from above.
 * @param {(number | ((x: number, z: number) => number))[]} high `[low, top]`, metres; `top` a function of the place where it slopes.
 * @param {{ worn?: number, cuts?: Set<number>, about?: number[] | null, hasTop?: boolean, under?: Function | null, alongAt?: (x: number, z: number) => number[] }} [o] `hasTop` is false where fixed to a ceiling.
 *   `worn`, over how many metres its upper edge is rounded (0: sharp; one that slopes stays so), but for the
 *   sides whose numbers are `cuts`, where it goes on in another block; `about`, the middle of the round it is a piece of;
 *   `under`, what sets the stuff of its underside where that is another, as the plaster under a porch of stone: it is laid last;
 *   `alongAt`, as {@link lay} takes it, for a top whose stones follow the block.
 */
export function buildBlock(
  faces,
  outline,
  [low, top],
  { worn = 0, cuts = new Set(), about = null, under = null, hasTop = true, alongAt } = {},
) {
  const slopes = typeof top === 'function',
    topAt = slopes ? top : () => top,
    round = slopes ? 0 : Math.min(worn, (top - low) / 2),
    rim =
      (round > 0 &&
        insetPolygon(
          outline,
          outline.map((_, i) => (cuts.has(i) ? 0 : round)),
        )) ||
      outline,
    down = rim === outline ? 0 : round,
    looks = looksOf(outline);
  faces.place(wallFrame([0, 0], [1, 0], 0).frame, OPEN_SKY);
  if (hasTop) for (const piece of convexParts(rim)) lay(faces, piece, topAt, 1, alongAt);
  const layUnder = () => {
    for (const piece of convexParts(outline)) lay(faces, piece, () => low, -1);
  };
  if (!under) layUnder();
  outline.forEach((from, i) => {
    const next = (i + 1) % outline.length,
      to = outline[next],
      { frame, length } = wallFrame(from, to, 0),
      { ax, az, nx, nz } = frame,
      isArc = about && Math.abs(Math.hypot(from[0] - about[0], from[1] - about[1]) - Math.hypot(to[0] - about[0], to[1] - about[1])) < 0.01,
      // the way it looks at each end, in the wall's own frame `[along, up, out]`
      ways = [from, to].map((point, end) => {
        let [x, z] = looks[i][end];
        if (isArc) {
          const far = Math.hypot(point[0] - about[0], point[1] - about[1]) || 1;
          [x, z] = [(point[0] - about[0]) / far, (point[1] - about[1]) / far];
        }
        const out = x * nx + z * nz,
          turned = out < 0 ? -1 : 1; // the inner side of a ring looks at its middle
        return [(x * ax + z * az) * turned, 0, Math.abs(out)];
      }),
      isBent = ways.some(([along]) => Math.abs(along) > 1e-3),
      [lift, wide] = [topAt(...from) - down, topAt(...to) - down];
    faces.place(frame, OPEN_SKY);
    if (slopes || isBent)
      faces.face([[0, low, 0], [length, low, 0], [0, lift, 0], [length, wide, 0]], [[0, low], [length, low], [0, lift], [length, wide]], isBent ? [ways[0], ways[1], ways[0], ways[1]] : null); // prettier-ignore
    else faces.panel(0, low, length, lift);
    if (!down || cuts.has(i)) return;
    // its edge, worn: lit from the side's own way to straight up
    const inFrame = ([x, z]) => [(x - from[0]) * ax + (z - from[1]) * az, top, (x - from[0]) * nx + (z - from[1]) * nz];
    faces.face([[0, lift, 0], [length, wide, 0], inFrame(rim[i]), inFrame(rim[next])], null, [ways[0], ways[1], [0, 1, 0], [0, 1, 0]]); // prettier-ignore
  });
  if (!under) return;
  under();
  faces.place(wallFrame([0, 0], [1, 0], 0).frame, OPEN_SKY);
  layUnder();
}

const FOOT = -SLAB - 0.014, // metres: how far a closed parapet goes down, a little under the ceiling below, for in one plane with it the two would flicker
  SPAN = 1.4, // metres from post to post; and light is baked at the corners of faces, and those at a wall's end stand in it
  BALUSTERS = 0.115, // metres from one upright bar to the next
  INNER = 0.05, // metres from the edge of the floor to the middle of a post
  BARS = [0.12, 0.34, 0.56, 0.78], // metres over the floor, those below the hand
  LOW = 0.4, // metres: a rail as low as this, upon a wall, has its hand alone
  SOFT = 0.13, // metres before a corner at which a rail begins to turn: no less than its hand reaches in over the floor
  GENTLE = 0.6; // radians: what turns by less at each corner is a round drawn in short sides, and is made round again

// The line of a rail over the plan with its corners softened, at a height.
const softened = (line, y) =>
  roundLine(
    line.map(([x, z]) => [x, y, z]),
    turned => (turned < GENTLE ? Infinity : SOFT),
    0.12,
  );

// The same with a point at every so many metres, for the light.
const inSpans = line =>
  line.flatMap((to, i) => {
    if (!i) return [to];
    const from = line[i - 1],
      parts = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[2] - from[2]) / SPAN));
    return Array.from({ length: parts }, (_, k) => from.map((value, axis) => value + ((to[axis] - value) * (k + 1)) / parts));
  });

// A closed sheet of masonry under a wooden hand. Its lower part covers the edge of the floor to its underside: ending over it, it would throw a frayed shadow there.
function buildParapet(faces, line, y, { high, colour, hand }, { front, back }) {
  const soft = inSpans(softened(line, y)),
    sharp = inSpans(line.map(([x, z]) => [x, y, z])),
    [inside, outside] = [-0.1, 0.012];
  faces.use(SURFACE.paint, C(colour), 0.1, 0);
  if (front) {
    laySheet(faces, sharp, [[FOOT, inside], [FOOT, outside]]); // prettier-ignore
    laySheet(faces, sharp, [[FOOT, outside], [0, outside]]); // prettier-ignore
    laySheet(faces, soft, [[-0.02, outside], [high - 0.02, outside]]); // prettier-ignore
  }
  if (back) laySheet(faces, soft, [[high - 0.02, inside], [0, inside]]); // prettier-ignore
  if (!back) return;
  // where it ends free, before a stair, it is closed
  for (const [at, next, end] of [
    [line[0], line[1], -1],
    [line.at(-1), line.at(-2), 1],
  ]) {
    // prettier-ignore
    const { frame } = end < 0 ? wallFrame(at, next, y) : wallFrame(next, at, y);
    faces.place({ ...frame, x: at[0], z: at[1] }, OPEN_SKY);
    faces.slab([-0.001, 0.001], [FOOT, high - 0.02], [inside, outside], end < 0 ? SIDE.left : SIDE.right);
  }
  faces.place(LEVEL, OPEN_SKY);
  faces.use(SURFACE.wood, C(hand), 0.2, 0);
  layBentBoard(faces, soft, [high - 0.02, high + 0.03], [inside - 0.02, outside + 0.02], { round: 0.018 });
}

/**
 * A rail along the edge of a floor, in one piece round its corners: steel posts and bars, a closed sheet, or panes between posts, all under a wooden or tubular metal hand.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {{ line: number[][], y: number }} edge The line it follows in the plan, `[x, z]`, the drop to its right, and the height of the floor.
 * @param {{ high: number, colour: number, hand: number, filled?: boolean, glass?: boolean, upright?: boolean, paired?: boolean, tube?: boolean }} look Metres, and the colours of the steel and the hand, sRGB; `filled`, and it is one
 *   closed sheet of that colour under its hand, as a balcony of masonry is; `glass`, and there are panes between its posts in place of bars; `upright`, and its bars stand, a hand apart, as of wrought iron.
 *   On an open rail, `paired` puts two slim posts at each support and `tube` makes the hand a round metal tube.
 * @param {{ front?: boolean, back?: boolean, panes?: import('../builder/city-surface.js').CityFaces }} [seen] Of one that is filled, whether the side over the drop is built, and the one within with the
 *   hand; and where panes of glass go.
 */
export function buildRail(faces, { line, y }, look, { front = true, back = true, panes } = {}) {
  const { high, colour, hand, filled, glass, upright, paired, tube } = look;
  faces.place(LEVEL, OPEN_SKY);
  if (filled) {
    buildParapet(faces, line, y, look, { front, back });
    return;
  }
  const soft = softened(line, y);
  faces.use(SURFACE.metal, C(colour), 0.2, 0);
  for (let side = 1; side < line.length; side++) {
    const { frame, length } = wallFrame(line[side - 1], line[side], y),
      isLast = side + 1 === line.length,
      pair = paired && length > 0.25,
      endGap = pair ? 0.045 : 0.03,
      begins = side > 1 ? Math.min(SOFT, length / 3) : endGap,
      ends = length - (isLast ? endGap : Math.min(SOFT, length / 3)),
      posts = Math.max(1, Math.round(length / SPAN)),
      at = k => begins + ((ends - begins) * k) / posts;
    faces.place(frame, OPEN_SKY);
    // at a corner the first of the next side stands for both
    for (let i = side > 1 && length < SPAN / 2 ? 1 : 0; i <= posts - (isLast ? 0 : 1); i++)
      for (const shift of pair ? [-0.026, 0.026] : [0]) {
        const along = at(i) + shift;
        layTube(faces, [[along, -INNER, -INNER], [along, high, -INNER]], pair ? 0.012 : 0.019, { closed: false }); // prettier-ignore
      }
    if (upright && !glass)
      for (let i = 0; i < posts; i++) {
        const [u0, u1] = [at(i), at(i + 1)],
          many = Math.max(1, Math.round((u1 - u0) / BALUSTERS));
        for (let k = 1; k < many; k++) {
          const u = u0 + ((u1 - u0) * k) / many;
          faces.bar([u, 0.1, -INNER], [u, high - 0.1, -INNER], 0.007);
        }
      }
    if (!glass || !panes) continue;
    panes.place(frame, OPEN_SKY);
    for (let i = 0; i < posts; i++) {
      const [u0, u1] = [at(i), at(i + 1)];
      panes.panel(u0 + 0.05, 0.07, u1 - 0.05, high - 0.07, -INNER);
      for (const u of [u0 + 0.045, u1 - 0.045])
        for (const v of [0.2, high - 0.22]) faces.bar([u - 0.025, v, -INNER], [u + 0.025, v, -INNER], 0.022); // what holds it
    }
  }
  faces.place(LEVEL, OPEN_SKY);
  if (!glass || !panes)
    for (const up of upright ? [0.1, high - 0.1] : BARS.filter(at => high > LOW && at < high - 0.1)) layBentBoard(faces, soft, [up - 0.009, up + 0.009], [-INNER - 0.009, 0.009 - INNER], { round: 0.009, steps: 2 }); // prettier-ignore
  faces.use(tube ? SURFACE.metal : SURFACE.wood, C(hand), 0.2, 0);
  if (tube) layBentBoard(faces, inSpans(soft), [high - 0.03, high + 0.03], [-INNER - 0.03, 0.03 - INNER], { round: 0.03 });
  else layBentBoard(faces, inSpans(soft), [high - 0.02, high + 0.03], [-INNER - 0.035, 0.035 - INNER], { round: 0.022 });
}

/**
 * Rails that go on from one another, as one line each.
 *
 * @param {{ from: number[], to: number[], y: number }[]} rails Of `railsOf`.
 * @returns {{ line: number[][], y: number }[]}
 */
export function joinRails(rails) {
  const left = [...rails],
    joined = [],
    isAt = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.03,
    take = (y, meets) =>
      left.splice(
        left.findIndex(rail => Math.abs(rail.y - y) < 0.01 && meets(rail)),
        1,
      )[0];
  while (left.length) {
    const { from, to, y } = left.pop(),
      line = [from, to],
      goesOn = meets => left.some(rail => Math.abs(rail.y - y) < 0.01 && meets(rail));
    const after = ({ from: next }) => isAt(next, line.at(-1)),
      before = ({ to: last }) => isAt(last, line[0]);
    while (goesOn(after)) line.push(take(y, after).to);
    while (goesOn(before)) line.unshift(take(y, before).from);
    joined.push({ line, y });
  }
  return joined;
}

/**
 * The side of an outline that lies nearest to a point.
 *
 * @param {number[][]} outline
 * @param {number[]} point `[x, z]`
 * @returns {{ side: number, at: number[], off: number }} The number of the corner it begins at, its nearest place, and how far that is, metres.
 */
export function nearestSide(outline, [x, z]) {
  let best = { side: 0, at: outline[0], off: Infinity };
  outline.forEach(([ax, az], side) => {
    const [bx, bz] = outline[(side + 1) % outline.length],
      [dx, dz] = [bx - ax, bz - az],
      u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))),
      at = [ax + dx * u, az + dz * u],
      off = Math.hypot(x - at[0], z - at[1]);
    if (off < best.off) best = { side, at, off };
  });
  return best;
}
