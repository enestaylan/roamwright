/**
 * How a crowd of crawlers runs apart: each from its own place in one small patch, every way at once, along a way that bends, until it goes to ground in
 * some crack and is gone. The same seconds give the same places, so a scene can be wound back. No three.js in it, and no work kept from frame to frame.
 *
 * ```js
 * import { createCrawlerScatterMotion } from 'roamwright/motion/animals/crawler-scatter.js';
 *
 * const scatter = createCrawlerScatterMotion({ count: 120, far: [1.4, 4.8], pace: [0.9, 2.2] });
 * const { x, z, yaw, share } = scatter.at(7, 1.5); // the eighth of them, a second and a half after they were let go
 * ```
 *
 * @level part
 * @need spiders, rats or beetles that burst out of one place and are gone
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp, sstep } from '../../math/numbers/scalar.js';

const BENDS_OVER = 3; // metres within which its way has bent as far as it does

/**
 * @param {object} [options]
 * @param {number} [options.count=60] How many there are.
 * @param {number} [options.from=0.45] Metres from the middle within which they start.
 * @param {number[]} [options.far=[1.4, 4.8]] The least and the most metres one runs before it goes to ground.
 * @param {number[]} [options.pace=[0.9, 2.2]] The least and the most metres a second.
 * @param {number} [options.late=0.7] Within how many seconds each of them starts.
 * @param {number} [options.bend=0.8] How far a way may bend to either side, radians.
 * @param {number} [options.sinks=0.25] Over how many metres at its end one is gone into the ground; 0 for those that stop there and stay in sight.
 * @param {number} [options.seed=1]
 * @returns {{ count: number, at: (i: number, seconds: number, into?: object) => { x: number, z: number, yaw: number, share: number } }} Where one is: metres
 *   from the middle, the way it is headed, and how much of its size is still to be seen, 0 once it is gone. Given `into` it fills that one.
 */
export function createCrawlerScatterMotion({
  count = 60,
  from = 0.45,
  far = [1.4, 4.8],
  pace = [0.9, 2.2],
  late = 0.7,
  bend: most = 0.8,
  sinks = 0.25,
  seed = 1,
} = {}) {
  const chance = mulberry32(seed),
    runs = Array.from({ length: count }, () => ({
      towards: chance() * TAU,
      bend: (chance() * 2 - 1) * most,
      out: from * Math.sqrt(chance()),
      far: lerp(...far, chance()),
      pace: lerp(...pace, chance()),
      wait: chance() * late,
    }));
  return {
    count,
    at(i, seconds, into = {}) {
      const run = runs[i],
        gone = Math.min(run.far, Math.max(0, seconds - run.wait) * run.pace),
        away = run.out + gone,
        angle = run.towards + run.bend * Math.min(1, away / BENDS_OVER);
      into.x = Math.sin(angle) * away;
      into.z = Math.cos(angle) * away;
      into.yaw = angle + (away < BENDS_OVER ? Math.atan((run.bend / BENDS_OVER) * away) : 0); // headed the way its path runs, straight once it has bent
      into.share = sinks ? 1 - sstep(run.far - sinks, run.far, gone) : 1;
      return into;
    },
  };
}
