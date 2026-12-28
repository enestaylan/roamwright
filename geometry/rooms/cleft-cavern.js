/**
 * A cave that stands out of the foot of a hill or a cliff and is walked into through a split in its rock, taller than it is wide. It is one closed body: an
 * outer skin, broken and stepped in ledges, whose back runs on into the hill; an inner skin, a rounded vault; and the ragged sides of the split that
 * join the two. Both skins share one grid, so the split is the same cells left out of each and its sides meet them exactly. The split looks to +z.
 * Plain arrays, the same on a page and in a worker.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { cleftCavern, layCavernSkin } from 'roamwright/geometry/rooms/cleft-cavern.js';
 *
 * const rock = new GeometryBuilder(),
 *   cave = cleftCavern({ x: -3, z: -20, wide: 8, deep: 9, high: 4, floorAt: () => 0 });
 * for (const skin of [cave.outside, cave.sides, cave.inside, cave.floor]) layCavernSkin(rock, skin, () => [0.09, 0.06, 0.04]);
 * console.log(cave.solids.length, cave.roofAt(-3, -20)); // circles that bar the way, open at the split; metres of room over its middle
 * ```
 *
 * @level part
 * @need a cave one walks into through a split in the rock, standing out of a hillside
 * @module
 */
import { createNoise } from '../../math/numbers/noise.js';
import { TAU, sstep } from '../../math/numbers/scalar.js';
import { writeShared } from '../props/shared-corners.js';

/** The grid both skins share: columns round, rows up, the columns either side of the split's middle that span it, and those past them that ease back. */
export const CAVERN_GRID = Object.freeze({ around: 160, up: 44, open: 2, bend: 8 });
const FLOOR = { rings: 16, around: 64, past: 1.25 }, // the floor's own grid, and how far it reaches under the walls, times their reach
  BAR = 1.1; // metres: the radius of the circles that bar the way

/**
 * A skin of a cavern: its corners and the triangles between them.
 *
 * @typedef {object} CavernSkin
 * @property {number[]} position x, y and z, metres.
 * @property {number[]} index Three corners to a triangle, counter-clockwise as it is seen.
 */

/**
 * Shapes it.
 *
 * @param {object} cave Metres.
 * @param {number} [cave.x=0] The middle of its floor; `z` likewise.
 * @param {number} [cave.z=0]
 * @param {number} [cave.wide=8.6] Inside, across the way in.
 * @param {number} [cave.deep=9.2] Inside, along it.
 * @param {number} [cave.high=3.9] From its floor to its vault.
 * @param {number} [cave.wall=2.4] How thick the rock round it is.
 * @param {number} [cave.over=3.2] And over it.
 * @param {{ wide: number, high: number }} [cave.cleft] The split: its breadth at the foot and its height. It narrows to nothing at its top.
 * @param {readonly (readonly [number, number])[]} [cave.ledges] Where its outer skin steps back, `[up, share]`: metres over the floor, and by what share
 *   of its reach.
 * @param {(x: number, z: number) => number} [cave.floorAt] The ground's height.
 * @param {number} [cave.lift=0.14] How far over that its own floor lies, clear of a coarser mesh of the ground under it.
 * @param {number} [cave.seed=0] Another rock of the same measures.
 * @param {(x: number, z: number, octaves: number, seed: number) => number} [cave.fbm] Smooth noise from 0 to 1.
 * @param {typeof CAVERN_GRID} [cave.grid]
 * @returns {{ inside: CavernSkin, outside: CavernSkin, sides: CavernSkin, floor: CavernSkin, base: number,
 *   solids: { x: number, z: number, r: number }[], roofAt: (x: number, z: number) => number | null }} Its skins; `base`, the ground's height at its middle;
 *   the circles that bar the way round it, open at the split; and how high its vault is over the floor at a place, or null where there is none.
 */
export function cleftCavern({
  x: midX = 0,
  z: midZ = 0,
  wide = 8.6,
  deep = 9.2,
  high = 3.9,
  wall = 2.4,
  over = 3.2,
  cleft = { wide: 1.24, high: 3.3 },
  ledges = [
    [2.4, 0.09],
    [4.9, 0.08],
  ],
  floorAt = () => 0,
  lift = 0.14,
  seed = 0,
  fbm = createNoise(0).fbm,
  grid = CAVERN_GRID,
} = {}) {
  const [reachX, reachZ] = [wide / 2, deep / 2],
    { around, up, open, bend } = grid,
    rows = up + 1,
    rowIn = j => Math.sin(((j / up) * Math.PI) / 2) * high,
    // outside the rows rise as inside up past the split's top, so that it is a passage through level rock, and then to the outer skin's top
    past = Array.from({ length: rows }, (_, j) => j).find(j => rowIn(j) > cleft.high + 0.25) ?? up - 1,
    rowOut = j => (j <= past ? rowIn(j) : rowIn(past) + (high + over - rowIn(past)) * Math.sin((((j - past) / (up - past)) * Math.PI) / 2)),
    column = c => (c < around / 2 ? c : c - around), // from the split's middle, either way round
    isOpen = (k, j) => k >= -open && k < open && rowIn(j) < cleft.high;

  // half the split's breadth on one side at a height over the floor
  function halfOpen(y, side) {
    if (y >= cleft.high) return 0;
    return (cleft.wide / 2) * (1 - y / cleft.high) ** 0.8 * (1 + (fbm(y * 1.9, side > 0 ? 7.7 : 3.1, 2, seed + 1) - 0.5) * 0.35);
  }
  // a column's angle round the cave: those that span the split lie on its edges, wider outside than in
  function angleAt(k, j, out) {
    const n = Math.abs(k),
      side = Math.sign(k) || 1;
    if (n > bend) return (k / around) * TAU;
    const edge = halfOpen(rowIn(j), side) / (out ? (reachZ + wall) * 0.82 : reachZ);
    if (n <= open) return (side * n * edge) / open;
    return side * (edge + ((n - open) / (bend - open)) * ((bend / around) * TAU - edge));
  }
  function pointAt(k, j, out) {
    const angle = angleAt(k, j, out),
      [sin, cos] = [Math.sin(angle), Math.cos(angle)],
      y = out ? rowOut(j) : rowIn(j),
      share = y / (out ? high + over : high),
      v = j / up,
      broken = out ? (fbm(cos * 9 + 2, v * 11 + sin * 9, 2, seed + 13) - 0.5) * 0.14 : 0,
      rough = 1 + (fbm(cos * 2.4 + 5, v * 3.2 + sin * 2.4, 3, seed + 2) - 0.5) * (out ? 0.22 : 0.3) + broken,
      // the outer skin is fuller and blocky, the inner a vault; by the split both keep their full reach
      round = Math.sqrt(Math.max(0, 1 - share * share)) ** (out ? 0.45 : 1),
      full = round + (1 - round) * sstep(0.75, 0.97, cos) * sstep(past + 7, past - 1, j),
      stepped = out ? ledges.reduce((left, [from, by]) => left - by * sstep(from, from + 0.3, y), 1) : 1,
      behind = out ? 1 + 0.6 * sstep(-0.2, -0.9, cos) * (1 - share) : 1, // on into the hill
      x = midX + sin * full * (out ? reachX + wall : reachX) * rough * stepped,
      z = midZ + cos * full * (out ? reachZ + wall : reachZ) * rough * stepped * behind;
    return [x, floorAt(x, z) + y * (0.92 + 0.08 * rough) - (j === 0 ? 0.35 : 0), z]; // its foot in the ground
  }

  const skin = out => ({
      position: Array.from({ length: around }, (_, c) => Array.from({ length: rows }, (_, j) => pointAt(column(c), j, out))).flat(2),
      index: [],
    }),
    [inside, outside, sides] = [skin(false), skin(true), { position: [], index: [] }],
    at = (c, j) => ((c + around) % around) * rows + j;
  // a face of the split between two corners of the grid, from the inner skin to the outer
  function sideFace(p, q) {
    const first = sides.position.length / 3;
    for (const [{ position }, corner] of [[inside, p], [inside, q], [outside, q], [outside, p]]) sides.position.push(...position.slice(corner * 3, corner * 3 + 3)); // prettier-ignore
    sides.index.push(first, first + 2, first + 1, first, first + 3, first + 2);
  }
  for (let c = 0; c < around; c++)
    for (let j = 0; j < up; j++) {
      const k = column(c),
        [low, next, nextUp, above] = [at(c, j), at(c + 1, j), at(c + 1, j + 1), at(c, j + 1)];
      if (isOpen(k, j)) {
        if (!isOpen(k - 1, j)) sideFace(above, low);
        if (!isOpen(k + 1, j)) sideFace(next, nextUp);
        if (!isOpen(k, j + 1)) sideFace(nextUp, above);
        continue;
      }
      inside.index.push(low, above, nextUp, low, nextUp, next);
      outside.index.push(low, next, nextUp, low, nextUp, above);
    }

  const floor = { position: [], index: [] };
  for (let ring = 0; ring <= FLOOR.rings; ring++)
    for (let k = 0; k < FLOOR.around; k++) {
      const angle = (k / FLOOR.around) * TAU,
        out = (FLOOR.past * ring) / FLOOR.rings,
        [x, z] = [midX + Math.sin(angle) * reachX * out, midZ + Math.cos(angle) * reachZ * out],
        [here, beside] = [ring * FLOOR.around + k, ring * FLOOR.around + ((k + 1) % FLOOR.around)];
      floor.position.push(x, floorAt(x, z) + lift, z);
      if (ring < FLOOR.rings) floor.index.push(here, beside + FLOOR.around, beside, here, here + FLOOR.around, beside + FLOOR.around);
    }

  const solids = [];
  for (let k = 0; k < 64; k++) {
    const angle = (k / 64) * TAU,
      [x, z] = [Math.sin(angle) * (reachX + 1), Math.cos(angle) * (reachZ + 1)],
      along = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) * (reachZ + 1);
    if (z > 0 && Math.abs(x) < cleft.wide / 2 + BAR + 0.15 && along < 3) continue; // the split
    solids.push({ x: midX + x, z: midZ + z, r: BAR });
  }
  const roofAt = (x, z) => {
    const away = Math.hypot((x - midX) / reachX, (z - midZ) / reachZ);
    return away < 1 ? high * 0.82 * Math.cos((Math.min(away, 0.98) * Math.PI) / 2) ** 0.5 : null;
  };
  return { inside, outside, sides, floor, base: floorAt(midX, midZ), solids, roofAt };
}

/**
 * Writes a skin into a builder, smooth across its corners.
 *
 * @param {import('../builder/builder.js').GB} builder
 * @param {CavernSkin} skin
 * @param {(x: number, y: number, z: number) => number[]} colorAt The linear colour of the rock at a corner.
 */
export function layCavernSkin(builder, { position, index }, colorAt) {
  const normal = new Float64Array(position.length),
    corner = i => position.slice(i * 3, i * 3 + 3);
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map(i => corner(index[t + i])),
      [ux, uy, uz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      [vx, vy, vz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
      face = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; // as long as the face is large, so that a large one counts for more
    for (let i = 0; i < 3; i++) for (let axis = 0; axis < 3; axis++) normal[index[t + i] * 3 + axis] += face[axis];
  }
  const corners = Array.from({ length: position.length / 3 }, (_, i) => {
    const at = corner(i),
      out = normal.slice(i * 3, i * 3 + 3),
      long = Math.hypot(...out) || 1;
    return [...at, ...out.map(value => value / long), colorAt(...at)];
  });
  writeShared(builder, corners, index, [1, 1, 1]);
}
