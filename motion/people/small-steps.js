/**
 * The small steps of somebody who stands: now and then the foot that bears nothing is lifted a little, set down a hand's breadth from where it was and turned a little, as
 * people do who have stood for a while. A foot moves only while the weight is on the other, and never while it is on the ground.
 *
 * ```js
 * import { createSmallSteps } from 'roamwright/motion/people/small-steps.js';
 *
 * const steps = createSmallSteps({ seed: 0.3 }),
 *   feet = { ahead: 0.06, moved: steps.moved }; // what `plantBothFeet` and the movement `stand` take
 * steps.update(12, -0.8); // each frame: the clock, and which leg bears them (standing-weight.js)
 * ```
 *
 * @level part
 * @need somebody who stands for a long time and does not look rooted to the ground
 * @module
 */
import { drawOf } from '../bodies/wander.js';

const BEARS = 0.42, // how far over the other leg the weight is before a foot is lifted
  WAITS = [6, 15], // seconds from one step to the next: the least, and how much more
  TAKES = [0.42, 0.2], // and that one takes
  HIGH = 0.028, // metres the foot is lifted
  REACH = { x: 0.035, z: 0.06, turn: 0.13 }; // how far from its place a foot is set down at most: metres, radians

/**
 * @param {object} [options]
 * @param {number} [options.seed=0.5] Their own draw, 0 to 1.
 * @param {number} [options.reach=1] How far they step, times a common person's.
 * @returns {{ moved: { x: number, z: number, up: number, turn: number }[], update: (seconds: number, weight: number) => void }} `moved` is written by `update`, which is told the
 *   clock and where the weight is: -1 on the leg at -x to 1 on that at +x.
 */
export function createSmallSteps({ seed = 0.5, reach = 1 } = {}) {
  const moved = [-1, 1].map(() => ({ x: 0, z: 0, up: 0, turn: 0 })),
    from = { x: 0, z: 0, turn: 0 },
    to = { x: 0, z: 0, turn: 0 };
  let count = 0,
    foot = -1, // the one that is lifted
    began = 0,
    takes = 0,
    next = null;
  const drawn = salt => 2 * drawOf(count, seed * 31 + salt) - 1;

  return {
    moved,
    update(t, weight) {
      next ??= t + WAITS[0] * seed + WAITS[1] * drawOf(0, seed * 31);
      if (foot < 0) {
        if (t < next || Math.abs(weight) < BEARS) return;
        foot = weight < 0 ? 1 : 0;
        count++;
        began = t;
        takes = TAKES[0] + TAKES[1] * drawOf(count, seed * 31 + 7);
        for (const way in from) {
          from[way] = moved[foot][way];
          to[way] = REACH[way] * reach * drawn(way === 'x' ? 1 : way === 'z' ? 3 : 5);
        }
      }
      const u = Math.min(1, Math.max(0, (t - began) / takes)),
        share = u * u * u * (10 + u * (6 * u - 15)),
        own = moved[foot];
      for (const way in from) own[way] = from[way] + (to[way] - from[way]) * share;
      own.up = HIGH * Math.sin(Math.PI * u) ** 2 * (1 - 0.3 * u);
      if (u < 1) return;
      own.up = 0;
      foot = -1;
      next = t + WAITS[0] + WAITS[1] * drawOf(count, seed * 31 + 9);
    },
  };
}
