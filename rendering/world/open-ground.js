/**
 * Where the trees and the grass of a whole world may stand (world.js).
 *
 * @level place
 * @module
 */
import { keptBefore } from '../../motion/towns/kept-free.js';
import { nearestOnRoads } from '../../geometry/towns/home-rows.js';

const SHORE = 1.5, // metres over the sea from which trees grow
  VERGE = 7, // metres from the middle of a road
  CROWN = 3.5, // and from a house
  GLADE = 16, // and from where the visitor begins
  EYE = 1.7, // metres over the ground at which one begins who is not told how high, on foot or just off it
  ON_FOOT = 3.4, // metres over the ground under which one looks through the trees, not over them
  VIEW = { far: 45, side: 5 }; // what no tree stands in of what they first look at, and to either side of it

/**
 * Whether a tree may stand at a point: off the roads and the houses, out of the sea, and not before the visitor's eyes as they begin.
 *
 * @param {{ groundAt: (x: number, z: number) => number, seaLevel?: number | null }} land
 * @param {Array<{ x: number, z: number, w: number, d: number }>} homes
 * @param {object[]} roads
 * @param {{ x: number, z: number, look: number[] }} start Where the visitor begins, and what they look at.
 * @param {{ eye: number[], look: number[] }[]} [views=[]] The world's named views: none stands before those at the height of a walker's eyes.
 * @returns {(x: number, z: number) => boolean}
 */
export function openGround({ groundAt, seaLevel }, homes, roads, start, views = []) {
  const dry = seaLevel === null || seaLevel === undefined ? -Infinity : seaLevel + SHORE,
    seen = [
      { ...start, glade: GLADE },
      ...views
        .filter(({ eye }) => eye[1] < ON_FOOT)
        .map(({ eye, look }) => ({ x: eye[0], z: eye[2], look: [look[0], look[2]], glade: VIEW.side })),
    ].map(({ x, z, look, glade }) => {
      const [lookX, lookZ] = [look[0] - x, look[1] - z],
        away = Math.hypot(lookX, lookZ) || 1;
      return { x, z, glade, aheadX: lookX / away, aheadZ: lookZ / away };
    });
  const isInView = (x, z) =>
    seen.some(from => {
      const [dx, dz] = [x - from.x, z - from.z],
        ahead = dx * from.aheadX + dz * from.aheadZ;
      return (
        Math.hypot(dx, dz) < from.glade || (ahead > 0 && ahead < VIEW.far && Math.abs(dx * from.aheadZ - dz * from.aheadX) < VIEW.side)
      );
    });
  return (x, z) =>
    groundAt(x, z) > dry &&
    !isInView(x, z) &&
    !(roads.length && nearestOnRoads(roads, x, z).away < VERGE) &&
    !homes.some(home => Math.hypot(home.x - x, home.z - z) < Math.hypot(home.w, home.d) / 2 + CROWN);
}

/**
 * Whether grass may stand at a point: on no road that was laid.
 * @param {{ line: number[][], width?: number }[]} roads
 * @param {number} usual The width of a road that says none, metres.
 * @returns {(x: number, z: number) => boolean}
 */
export const offRoads = (roads, usual) => (x, z) => !roads.some(road => nearestOnRoads([road], x, z).away < (road.width ?? usual) / 2);

/**
 * What is kept free of people as a world opens: the ground before its opening view, about the eye and between it and what it looks at, for the first half minute.
 *
 * @param {{ views?: object[] } | false} views The world's named views: it opens at the one its address names, else at the first, whose own `free` says what is unlike
 *   `KEPT_FREE` (motion/towns/kept-free.js), or `{ seconds: 0 }` that nothing is.
 * @param {{ start: { x: number, z: number, up?: number, look: number[] }, named?: ?string }} o Where the visitor begins in a world without views, and the view the page's address names (`viewInAddress`).
 * @returns {?ReturnType<typeof keptBefore>} Null where the world opens high over people's heads.
 */
export function freeBefore(views, o) {
  const { free, ...opening } = openingView(views, o);
  return keptBefore(opening, free);
}

/**
 * The view a world opens at.
 *
 * @param {{ views?: object[] } | false} views As `freeBefore` takes them. @param {{ start: object, named?: ?string }} o As there.
 * @returns {{ eye: number[], look: number[], level?: number }} A row of its views, or one of the visitor's `start` in a world without any.
 */
export function openingView(views, { start, named = null }) {
  const rows = views?.views ?? [],
    { x, z, up = EYE, look } = start;
  return rows.find(({ name }) => name === named) ?? rows[0] ?? { eye: [x, up, z], look: [look[0], 0, look[1]] };
}
