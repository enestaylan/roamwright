/**
 * What burst or was flung from one point over the walls, the roof and the floor round it: streaks that run out from there and thin with the distance, flecks
 * between them, and heavy splashes high on a wall that have run down in drips. It is a share by place, for a vertex colour: blood, paint, pitch or mud.
 * Worker-safe.
 *
 * ```js
 * import { createSprayStain } from 'roamwright/geometry/land/spray-stain.js';
 *
 * const paint = createSprayStain({ from: [0, 1.4, 2], reach: 6.5 });
 * console.log(paint.on(1, 2.6, -1), paint.under(0.5, 2)); // 0 to 1, on a wall and on the floor
 * ```
 *
 * @level part
 * @need blood, paint or mud sprayed over the walls and the ceiling of a room or a cave
 * @module
 */
import { createNoise } from '../../math/numbers/noise.js';
import { sstep } from '../../math/numbers/scalar.js';

/**
 * Makes it.
 *
 * @param {object} [options] Metres, in the frame it is asked in: the walls stand round its upright axis.
 * @param {[number, number, number]} [options.from=[0, 1.4, 0]] Where it was flung from, its height over the floor.
 * @param {number} [options.reach=6.5] How far it went.
 * @param {number} [options.runs=3.2] How high over the floor the drips begin to thin.
 * @param {number} [options.seed=0]
 * @param {(x: number, z: number, octaves: number, seed: number) => number} [options.fbm] Smooth noise from 0 to 1.
 * @returns {{ on: (x: number, y: number, z: number) => number, under: (x: number, z: number) => number }} The share of the place that is stained: `on`
 *   the walls and the roof, `y` over the floor; and spattered on the floor `under` it.
 */
export function createSprayStain({ from: [x0, y0, z0] = [0, 1.4, 0], reach = 6.5, runs = 3.2, seed = 0, fbm = createNoise(0).fbm } = {}) {
  const on = (x, y, z) => {
      const [dx, dy, dz] = [x - x0, y - y0, z - z0],
        bearing = Math.atan2(dx, dz),
        rise = Math.atan2(dy, Math.hypot(dx, dz)),
        fan = fbm(bearing * 2.2, rise * 2.2, 2, seed + 4),
        streaks = sstep(0.52, 0.7, fbm(bearing * 9, rise * 9, 3, seed)) * sstep(0.35, 0.75, fan),
        flecks = sstep(0.78, 0.86, fbm(x * 9, y * 9 + z * 9, 1, seed + 5)) * sstep(0.4, 0.7, fan),
        spray = Math.min(1, streaks + flecks * 0.8) * sstep(reach, reach * 0.385, Math.hypot(dx, dy, dz)) * sstep(-0.6, 0.1, rise),
        // the splashes, each running down in long drips under it
        round = Math.atan2(x, z),
        splash = sstep(0.66, 0.76, fbm(round * 3.1, y * 0.7, 2, seed + 1)) * sstep(0.8, 2, y),
        drips =
          sstep(0.6, 0.72, fbm(round * 24, 0.5, 1, seed + 2)) * sstep(0.62, 0.7, fbm(round * 3.1, 2.6, 2, seed + 1)) * sstep(runs, 0.6, y);
      return Math.min(1, spray * 0.95 + Math.min(1, splash + drips));
    },
    under = (x, z) => sstep(0.68, 0.78, fbm(x * 6, z * 6, 2, seed + 7)) * sstep(4, 1, Math.hypot(x - x0, z - z0));
  return { on, under };
}
