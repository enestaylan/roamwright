/**
 * Where rock stands out over a trail that is cut into a slope: along each length of it, on the side where the ground goes up steeply, the outcrops the
 * frost has loosened, the largest highest up and the rest falling towards the foot. Plain numbers, for a world to stand its own rocks on. Worker-safe.
 *
 * ```js
 * import { mulberry32 } from 'roamwright';
 * import { trailCuttings } from 'roamwright/geometry/land/trail-cuttings.js';
 *
 * const ground = x => Math.max(0, x) * 0.8; // it rises to the east
 * for (const { x, z, size } of trailCuttings([[0, 0], [0, -60]], { ground, random: mulberry32(2) })) console.log(x, z, size);
 * ```
 *
 * @level part
 * @need outcrops and fallen rock along the uphill side of a mountain road
 * @module
 */

/** How they stand, metres: how far apart along the trail, least and most, how far to its side the first are, and how much higher that must be. */
export const TRAIL_CUTTING = Object.freeze({ every: [8, 16], off: 19, least: 7, most: 12, fall: 2.7, courses: 4 });

/**
 * Finds the places.
 *
 * @param {number[][]} line The trail's `[x, z]` points.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.ground The ground's height, metres.
 * @param {() => number} options.random Repeatable numbers.
 * @param {(x: number, z: number, room: number) => boolean} [options.taken] Whether something so many metres round a place is kept clear: another turn of
 *   the trail.
 * @param {Partial<typeof TRAIL_CUTTING>} [options.lay] Changes to how they stand.
 * @returns {Array<{ x: number, z: number, size: number, angle: number, side: number, course: number, length: number }>} Each outcrop's place, how large it
 *   is, the bearing of the trail there, the side it stands on, its course from the top, and the length of the trail it belongs to.
 */
export function trailCuttings(line, { ground, random, taken = () => false, lay = {} }) {
  const { every, off, least, most, fall, courses } = { ...TRAIL_CUTTING, ...lay },
    places = [];
  for (let i = 1; i < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i - 1], line[i]],
      long = Math.hypot(bx - ax, bz - az),
      [dx, dz] = [(bx - ax) / long, (bz - az) / long],
      beside = (x, z, along, out) => [x + dx * along - dz * out, z + dz * along + dx * out];
    for (let j = 0; j < long; j += every[0] + random() * (every[1] - every[0])) {
      const [x, z] = [ax + dx * j, az + dz * j];
      for (const side of [-1, 1]) {
        const [u, v] = beside(x, z, 0, off * side),
          rise = ground(u, v) - ground(x, z);
        if (rise < least || taken(u, v, 9)) continue;
        for (let course = 0; course < courses; course++) {
          const [a, b] = beside(u, v, random() * 8 - 4, -side * course * fall),
            size = (1 - course / courses) * Math.min(rise, most);
          if (!taken(a, b, size * 0.84)) places.push({ x: a, z: b, size, angle: Math.atan2(-dz, dx), side, course, length: i });
        }
      }
    }
  }
  return places;
}
