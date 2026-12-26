/**
 * Round rooms made of straight walls: a tower's chamber, a cave, a well house. The ring is planned here and each wall is run by
 * the room kit (`wallRun` of geometry/rooms/room-surfaces.js) or by whatever else builds a wall between two corners. Worker-safe.
 *
 * ```js
 * const walls = roundWalls({ x: 0, z: 0, radius: 4 }, [{ i: 3, w: 1.1, h: 2.1, sill: 0 }]); // a door in the fourth wall
 * walls[3]; // `from`, `to` and `holes`, for whatever builds a wall between two corners
 * ```
 *
 * @level place
 * @need a round room: a tower's chamber, a cave, a well house
 * @module
 */

import { createHash } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';

/** The number of straight walls a round room has unless it asks for another. */
export const ROUND_SIDES = 16;

const ROUGH = 0.12, // the share of the radius the corners of an uneven ring are spread over, in and out together
  defaultHash = createHash();

/**
 * One wall of a round room.
 *
 * @typedef {object} RoundWall
 * @property {[number, number]} from The corner it begins at, [x, z] in the room's frame, the room on its right.
 * @property {[number, number]} to The corner it ends at.
 * @property {{ at: number, w: number, h: number, sill: number }[]} holes Its openings as `wallRun` takes them, in metres, each in
 * the middle of the wall.
 */

/**
 * Plans the walls of a round room.
 *
 * @param {object} place
 * @param {number} place.x The room's middle in the room's frame, metres.
 * @param {number} place.z
 * @param {number} place.radius From the middle to a corner, metres.
 * @param {{ i: number, w: number, h: number, sill: number }[]} [holes] Its doorways and windows, each in the middle of the wall
 * numbered `i`: how wide and how high, and its foot over the floor (0 for a door), metres. Wall i faces the bearing
 * (i + 0.5) / sides of a turn from +x toward +z, before `turn`.
 * @param {object} [options]
 * @param {number} [options.sides=16] How many straight walls go round.
 * @param {number} [options.turn=0] Turns the ring, radians.
 * @param {boolean} [options.rough=false] Sets its corners in and out a little, as in a cave. The first wall and the last then meet
 * at corners drawn apart, up to an eighth of the radius: run the walls thick enough to cover it.
 * @param {(ix: number, iz: number, seed: number) => number} [options.hash] The world's numbers from 0 to 1 (`createHash`).
 * @param {number} [options.seed=9501] Another seed sets other corners in and out.
 * @returns {RoundWall[]} Its walls in order.
 */
export function roundWalls(
  { x, z, radius },
  holes = [],
  { sides = ROUND_SIDES, turn = 0, rough = false, hash = defaultHash, seed = 9501 } = {},
) {
  const uneven = corner => (rough ? 1 + ROUGH * (hash(corner, 3, seed) - 0.5) : 1),
    cornerAt = i => {
      const bearing = (i / sides) * TAU + turn;
      return [x + Math.cos(bearing) * radius * uneven(i), z + Math.sin(bearing) * radius * uneven(i)];
    };
  return Array.from({ length: sides }, (_, i) => {
    const from = cornerAt(i),
      to = cornerAt(i + 1),
      at = Math.hypot(to[0] - from[0], to[1] - from[1]) / 2;
    return { from, to, holes: holes.filter(hole => hole.i === i).map(({ w, h, sill }) => ({ at, w, h, sill })) };
  });
}
