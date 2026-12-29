/**
 * Where a road was dug up and mended, as areas for a laid ground: squares and short lengths of newer or older asphalt, and now and then a narrow trench from kerb to kerb where a pipe
 * was laid. They lie on the road's own area and under its marks. Worker-safe.
 *
 * ```js
 * import { roadMends } from 'roamwright/geometry/ground/road-mends.js';
 *
 * const mends = roadMends({ line: [[0, 0], [80, 0]], width: 7 }, { seed: 4 }); // after the road's own area in `layGround`, before `roadMarks`
 * console.log(mends.length > 3, mends[0].surface); // true 'asphalt'
 * ```
 *
 * @level part
 * @need an old street whose asphalt was dug up and patched
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';

const TONES = [0x7f7d79, 0x8d8b86, 0xb0ada5, 0x747370], // of asphalt, sRGB: newer ones are darker
  LEAST = 1.2; // metres a mended length is long

/**
 * @param {{ line: number[][], width: number }} road Its middle, `[x, z]` points, metres, and how broad it is.
 * @param {object} [o]
 * @param {number} [o.every=16] Metres from one to the next, about. @param {number} [o.trenches=0.25] The share of them that go across the whole road.
 * @param {number} [o.longest=7] Metres one is long at most. @param {number[]} [o.tones] Their colours, sRGB. @param {number} [o.wear=0.6] 0 to 1.
 * @param {number} [o.rise=0] How high they lie over the land, metres, as the road does. @param {number} [o.seed=0]
 * @param {(x: number, z: number) => boolean} [o.isOpen] Whether one may lie there: not over the mouth of another road.
 * @returns {object[]} Areas for `layGround`.
 */
export function roadMends({ line, width }, o = {}) {
  const { every = 16, trenches = 0.25, longest = 7, tones = TONES, wear = 0.6, rise = 0, seed = 0, isOpen = () => true } = o,
    random = mulberry32(seed + 733),
    areas = [];
  let left = every * random();
  line.slice(1).forEach(([bx, bz], i) => {
    const [ax, az] = line[i],
      long = Math.hypot(bx - ax, bz - az),
      [ux, uz] = [(bx - ax) / long, (bz - az) / long];
    for (; left < long; left += every * (0.5 + random())) {
      const isTrench = random() < trenches,
        half = isTrench ? 0.35 + 0.2 * random() : Math.min((LEAST + (longest - LEAST) * random() ** 2) / 2, left, long - left),
        across = isTrench ? width / 2 - 0.02 : width * (0.1 + 0.14 * random()),
        // against the kerb, or somewhere in the lane
        aside = isTrench
          ? 0
          : (random() < 0.5 ? -1 : 1) * (random() < 0.4 ? width / 2 - across - 0.02 : random() * (width / 2 - across - 0.02)),
        colour = tones[Math.floor(random() * tones.length)];
      if (half < LEAST / 4) continue;
      const points = [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([u, v]) => {
        const [along, off] = [left + u * half, aside + v * across];
        return [ax + ux * along - uz * off, az + uz * along + ux * off];
      }); // prettier-ignore
      if (points.every(([x, z]) => isOpen(x, z)))
        areas.push({ surface: 'asphalt', points, colour, wear, rise, seed: areas.length % 7, group: 'road' });
    }
    left -= long;
  });
  return areas;
}
