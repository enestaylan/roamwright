/**
 * Where a stone sits in a wall of the land: how far in the rock begins behind the length of a pilaster, a cornice or a beam's end, so that it goes into the
 * wall all along and stands out of it evenly, however the wall leans and curves. `faceOpening` is for what is cut into it. Plain arithmetic.
 *
 * ```js
 * import { wallSeat } from 'roamwright/geometry/land/wall-seat.js';
 *
 * const wall = (x, z) => Math.max(0, z * 5); // it climbs towards +z
 * const seat = wallSeat(wall, { x: 0, z: 0, nx: 0, nz: -1 }, { wide: 4, low: 5, high: 6 });
 * // seat.near and seat.far about 1.2, seat.bend 0: looked for every 0.4 m, the rock is 1.2 m in
 * ```
 *
 * @level part
 * @need a pilaster, a cornice or a beam seated in a cliff's face
 * @module
 */

const LOOKED = 4; // so many lengths the seat is looked at over

/**
 * Looks for the seat of a length of stone in a wall.
 *
 * @param {(x: number, z: number) => number} wallAt The ground's height with the wall in it, metres.
 * @param {object} foot
 * @param {number} foot.x A spot before the wall, metres, from which `aside` and what is given back are measured.
 * @param {number} foot.z
 * @param {number} foot.nx The way the wall faces, a level unit vector out of the rock.
 * @param {number} foot.nz
 * @param {object} length
 * @param {number} [length.aside=0] How far along the wall its middle is, metres, to the right of whoever stands before the wall and looks at it.
 * @param {number} length.wide How long it is, metres.
 * @param {number} length.low The heights of its under and its upper side, as `wallAt` counts them; `high` likewise.
 * @param {number} length.high
 * @param {boolean} [length.bends=false] It is turned along with the wall there, as a long cornice is.
 * @param {number} [length.reach=60] How far in the wall is looked for, metres.
 * @returns {{ near: number, far: number, bend: number } | null} How many metres in from the foot the rock begins at the nearest and the farthest, measured at the
 *   stone's middle where it bends, and the radians it is turned by. None, where some of it has no wall behind it.
 */
export function wallSeat(wallAt, { x, z, nx, nz }, { aside = 0, wide, low, high, bends = false, reach = 60 }) {
  const step = 0.4,
    rockAt = (u, y) => {
      let far = 0;
      while (far < reach && wallAt(x + nz * u - nx * far, z - nx * u - nz * far) < y) far += step;
      return far;
    },
    seats = Array.from({ length: LOOKED + 1 }, (_, i) => {
      const off = (i / LOOKED - 0.5) * wide;
      return { off, under: rockAt(aside + off, low), over: rockAt(aside + off, high) };
    });
  if (seats.some(({ under, over }) => Math.max(under, over) >= reach)) return null;
  const [start, end] = [seats[0], seats[LOOKED]].map(({ under, over }) => Math.max(under, over)),
    slope = bends ? (end - start) / wide : 0,
    fars = seats.flatMap(({ off, under, over }) => [under - slope * off, over - slope * off]);
  return { near: Math.min(...fars), far: Math.max(...fars), bend: Math.atan(slope) };
}
