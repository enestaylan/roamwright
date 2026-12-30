/**
 * Places in rows offset from a road or path. Spacing carries round bends, with gaps where another road comes in.
 *
 * ```js
 * import { kerbPlaces, kerbBays } from 'roamwright/geometry/ground/kerb-rows.js';
 * const road={line:[[0,0],[30,0],[30,90]],width:7,park:'lr',taken:0.4};
 * const posts=[...kerbPlaces(road,{every:3,sides:'r'})];
 * const parking=kerbBays([road],{every:6});
 * ```
 *
 * @level part
 * @need positions beside a curved kerb, or parallel parking clear of junctions
 * @module
 */
import { createHash } from '../../math/numbers/random.js';
import { lineDistance } from './path-field.js';

/**
 * @param {{line:number[][],width:number}} street Centre line and full road width.
 * @param {object} [options]
 * @param {number} [options.back=0.5] Metres outside the kerb, negative on the road.
 * @param {number} [options.every=2] Metres between sites on one side.
 * @param {number} [options.from] Distance to the first site, by default half a step.
 * @param {object[]} [options.others] Other roads and paths to keep clear.
 * @param {number} [options.clear=0] Extra metres beyond their edges.
 * @param {(x:number,z:number)=>boolean} [options.isOpen] Whether a site is usable.
 * @param {string} [options.sides=rl] Sides in order, r on the right and l on the left.
 * @returns {Generator<object>} Sites with x,z, unit direction ux,uz, yaw, side (+1 right) and at, a key for grouping nearby points on one segment.
 */
export function* kerbPlaces(
  street,
  { back = 0.5, every = 2, from = every / 2, others = [], clear = 0, isOpen = () => true, sides = 'rl' } = {},
) {
  if (!(every > 0) || !Number.isFinite(from) || from < 0)
    throw new RangeError('Kerb places need a positive step and nonnegative finite start');
  const { line, width } = street;
  let left = from;
  for (let i = 1; i < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i - 1], line[i]],
      long = Math.hypot(bx - ax, bz - az),
      [ux, uz] = [(bx - ax) / long, (bz - az) / long];
    if (!long) continue;
    for (; left < long; left += every)
      for (const hand of sides) {
        const side = hand === 'r' ? 1 : -1;
        const off = side * (width / 2 + back),
          [x, z] = [ax + ux * left - uz * off, az + uz * left + ux * off];
        if (others.some(other => other !== street && lineDistance(other.line, x, z) < other.width / 2 + clear)) continue;
        if (!isOpen(x, z)) continue;
        yield { x, z, side, ux, uz, yaw: Math.atan2(-uz, ux), at: left + i * 1000 };
      }
    left -= long;
  }
}

/**
 * @param {{line:number[][],width:number,park?:string,taken?:number}[]} streets Each park string names the sides in order, taken the share occupied.
 * @param {object} [options]
 * @param {number} [options.every=5.9] Length reserved for a car.
 * @param {number} [options.from=4] Metres to the first bay.
 * @param {number} [options.inset=1.05] Metres from the kerb to the centre.
 * @param {number} [options.clear=5] Clearance at junctions.
 * @param {number} [options.reverse=0.85] Share on the left facing back along the street.
 * @param {number} [options.seed=1] Variation in direction.
 * @param {(x:number,z:number)=>boolean} [options.isOpen] Where parking is allowed.
 * @returns {object[]} Parallel bays for carsInBays.
 */
export function kerbBays(streets, { every = 5.9, from = 4, inset = 1.05, clear = 5, reverse = 0.85, seed = 1, isOpen } = {}) {
  const chance = createHash(seed),
    places = [];
  for (const street of streets) {
    if (!street.park) continue;
    for (const { x, z, ux, uz, side } of kerbPlaces(street, {
      every,
      from,
      back: -inset,
      others: streets,
      isOpen,
      clear,
      sides: street.park,
    }))
      places.push({
        x,
        z,
        yaw: Math.atan2(ux, uz) + (side < 0 && chance(x, z, 2) < reverse ? Math.PI : 0),
        way: [ux, uz],
        taken: street.taken,
      });
  }
  return places;
}
