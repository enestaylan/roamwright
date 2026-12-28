/**
 * Where great birds nest and sit on a rock: nests in the caves and large hollows of its walls, as far in as a bird has room, and on the open ends of its
 * columns; and the bare places where the rest perch.
 *
 * ```js
 * import { rockRoosts } from 'roamwright/geometry/land/rock-roosts.js';
 * import { createTornRock } from 'roamwright/geometry/land/torn-rock.js';
 * import { createTriangleHeightField } from 'roamwright/motion/solids/triangle-height-field.js';
 * import { createSolidField } from 'roamwright/motion/solids/solid-field.js';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 *
 * const rock = createTornRock({}, { noise: createNoise(7), seed: 7 }).whole(),
 *   ground = createTriangleHeightField(); // a height field of its faces
 * ground.add(rock.position);
 * ground.seal();
 * const { distance } = createSolidField(rock.field), // of its solid: how far any point is from its face
 *   { nests, bare } = rockRoosts({ hollows: rock.hollows, perches: rock.perches, ground, distance });
 * ```
 *
 * @level part
 * @need nests and perches for ravens, eagles or gulls on a crag
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';

/** What a nest asks, metres: how wide a hollow is each way from its middle; the heights between; the room free over its floor; how level its place is. */
export const ROCK_ROOSTS = Object.freeze({
  room: 3.4,
  between: [-30, 85],
  over: 1.4, // metres over a nest's floor where `clear` metres are to be free of rock on every side: a great raven is 1.9 m long
  clear: 1.1,
  level: 0.5,
  most: 23,
  /** Where in a hollow one is tried: shares of its depth from its middle, from the back outwards. */
  inward: [0.45, 0.3, 0.15, 0, -0.15, -0.3],
});

/**
 * Finds them.
 *
 * @param {object} told
 * @param {object[]} told.hollows The rock's hollows (`createTornRockShape`).
 * @param {Float32Array} told.perches Its columns' free ends: x, y, z and the way out, four numbers each.
 * @param {{ at: (x: number, z: number, ceiling: number) => number }} told.ground The height of its faces under a ceiling.
 * @param {(x: number, y: number, z: number) => number} told.distance Metres from a point to the rock.
 * @param {object} [told.asks] Other numbers than ROCK_ROOSTS.
 * @returns {{ nests: number[][], bare: number[][] }} Each `[x, y, z, the way out in radians]`.
 */
export function rockRoosts({ hollows, perches, ground, distance, asks = {} }) {
  const { room, between, over, clear, level, most, inward } = { ...ROCK_ROOSTS, ...asks },
    isFree = (x, y, z) => distance(x, y + over, z) > clear,
    isLevel = (x, y, z) => {
      for (let a = 0; a < TAU - 0.1; a += TAU / 8)
        if (!(Math.abs(ground.at(x + 1.2 * Math.cos(a), z + 1.2 * Math.sin(a), y + 1) - y) < level)) return false;
      return true;
    },
    nests = [],
    bare = [];
  for (const h of hollows) {
    if (h.half < room || h.y > between[1] || h.y < between[0]) continue;
    for (const share of inward) {
      const x = h.x - h.c * h.deep * share,
        z = h.z - h.s * h.deep * share,
        floor = ground.at(x, z, h.y + h.tall * 0.3);
      if (!(floor > h.y - h.tall - 2) || !isFree(x, floor, z)) continue;
      nests.push([x, floor, z, Math.atan2(h.s, h.c)]);
      break;
    }
  }
  for (let i = 0; i < perches.length; i += 4) {
    const place = [...perches.subarray(i, i + 4)],
      [x, y, z] = place;
    (nests.length < most && y < between[1] && isFree(x, y, z) && isLevel(x, y, z) ? nests : bare).push(place);
  }
  return { nests, bare };
}
