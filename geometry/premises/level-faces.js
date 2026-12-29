/**
 * Level things of any outline: a piece of floor or roof seen from above or below, a block with its sides, and the rail along an edge. Worker-safe.
 *
 * @level part
 * @module
 */
import { OPEN_SKY, SIDE, SURFACE, wallFrame } from '../builder/city-surface.js';
import { layBentBoard, laySheet, layTube, roundLine } from '../builder/city-tube.js';
import { C } from '../builder/primitives.js';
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

/**
 * A block over an outline: its top, its underside and its sides.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces Its stuff set.
 * @param {number[][]} outline Counter-clockwise from above.
 * @param {number[]} high `[low, top]`, metres.
 */
export function buildBlock(faces, outline, [low, top]) {
  faces.place(wallFrame([0, 0], [1, 0], 0).frame, OPEN_SKY);
  for (const piece of convexParts(outline)) {
    lay(faces, piece, () => top);
    lay(faces, piece, () => low, -1);
  }
  outline.forEach((from, i) => {
    const { frame, length } = wallFrame(from, outline[(i + 1) % outline.length], 0);
    faces.place(frame, OPEN_SKY);
    faces.panel(0, low, length, top);
  });
}

const FOOT = -SLAB - 0.014, // metres: how far a closed parapet goes down, a little under the ceiling below, for in one plane with it the two would flicker
  SPAN = 1.4, // metres from post to post; and light is baked at the corners of faces, and those at a wall's end stand in it
  INNER = 0.05, // metres from the edge of the floor to the middle of a post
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
 * A rail along the edge of a floor, in one piece round its corners: steel posts and bars, a closed sheet, or panes between posts, all under a wooden hand.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {{ line: number[][], y: number }} edge The line it follows in the plan, `[x, z]`, the drop to its right, and the height of the floor.
 * @param {{ high: number, colour: number, hand: number, filled?: boolean, glass?: boolean }} look Metres, and the colours of the steel and the hand, sRGB; `filled`, and it is one
 *   closed sheet of that colour under its hand, as a balcony of masonry is; `glass`, and there are panes between its posts in place of bars.
 * @param {{ front?: boolean, back?: boolean, panes?: import('../builder/city-surface.js').CityFaces }} [seen] Of one that is filled, whether the side over the drop is built, and the one within with the
 *   hand; and where panes of glass go.
 */
export function buildRail(faces, { line, y }, look, { front = true, back = true, panes } = {}) {
  const { high, colour, hand, filled, glass } = look;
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
      begins = side > 1 ? Math.min(SOFT, length / 3) : 0.03,
      ends = length - (isLast ? 0.03 : Math.min(SOFT, length / 3)),
      posts = Math.max(1, Math.round(length / SPAN)),
      at = k => begins + ((ends - begins) * k) / posts;
    faces.place(frame, OPEN_SKY);
    // at a corner the first of the next side stands for both
    for (let i = side > 1 && length < SPAN / 2 ? 1 : 0; i <= posts - (isLast ? 0 : 1); i++)
      layTube(faces, [[at(i), -INNER, -INNER], [at(i), high, -INNER]], 0.019, { closed: false }); // prettier-ignore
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
    for (const up of [0.12, 0.34, 0.56, 0.78]) layBentBoard(faces, soft, [up - 0.009, up + 0.009], [-INNER - 0.009, 0.009 - INNER], { round: 0.009, steps: 2 }); // prettier-ignore
  faces.use(SURFACE.wood, C(hand), 0.2, 0);
  layBentBoard(faces, soft, [high - 0.02, high + 0.03], [-INNER - 0.035, 0.035 - INNER], { round: 0.022 });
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
