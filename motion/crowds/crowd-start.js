/**
 * How the many start at a blast: each a moment after it, by their own quickness, they duck with their knees giving, the shoulders
 * up and the arms before them, and are soon themselves again. Nobody leaves their place for it: that is an alarm (crowd-alarms.js).
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';

const DELAY = [0.12, 0.26], // seconds until the quickest start, and how much longer the slowest take, as the cast do (stage-reactions.js)
  RISE = 0.16, // seconds to be down,
  HOLDS = 0.35, // to stay so,
  EASES = 1.3, // and to straighten again
  LASTS = DELAY[0] + DELAY[1] + RISE + HOLDS + EASES,
  LEAST = 0.35, // how hard somebody at the edge of its reach starts, against one beside it,
  STEADY = 0.45; // and the steadiest, against the one who starts hardest

/**
 * The blasts a crowd has just heard. No frame allocates.
 * @returns {{ startle: (x: number, z: number, t: number, reach: number) => void, startOf: (x: number, z: number, t: number, own: number) => number,
 *   calm: () => void }} `startle` tells of a blast at (x, z) at the clock t, felt `reach` metres round; `startOf` says how far
 *   somebody at a place is into their start, 0 to 1, by their phase `own`.
 */
export function createCrowdStarts() {
  const blasts = []; // { x, z, born, reach }

  function startle(x, z, t, reach) {
    for (let i = blasts.length - 1; i >= 0; i--) if (t - blasts[i].born > LASTS || t < blasts[i].born) blasts.splice(i, 1);
    blasts.push({ x, z, born: t, reach });
  }

  function startOf(x, z, t, own) {
    let most = 0;
    for (let i = 0; i < blasts.length; i++) {
      const { x: fromX, z: fromZ, born, reach } = blasts[i],
        age = t - born - DELAY[0] - DELAY[1] * ((Math.abs(own) * 3.77) % 1);
      if (age <= 0 || age >= RISE + HOLDS + EASES) continue;
      const far = Math.sqrt((x - fromX) ** 2 + (z - fromZ) ** 2) / reach;
      if (far >= 1) continue;
      most = Math.max(most, sstep(0, RISE, age) * (1 - sstep(RISE + HOLDS, RISE + HOLDS + EASES, age)) * lerp(1, LEAST, far));
    }
    return most && most * lerp(STEADY, 1, (Math.abs(own) * 5.31) % 1);
  }

  return { startle, startOf, calm: () => void (blasts.length = 0) };
}

/** How far the knees give at the height of a start, in metres of a figure of full size: taken off the hips, so that the feet stay. */
export const START_CROUCH = 0.085;

/**
 * The trunk, head and arms of one who starts, laid over how they stand or walk.
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Of it `chest`, `head` and `arms` are turned.
 * @param {number} start How far into it they are, 0 to 1.
 * @param {boolean} laden Whether the arms hold something and stay with it.
 */
export function startPose({ chest, head, arms }, start, laden) {
  chest.rotation.x += 0.24 * start;
  head.rotation.x += 0.16 * start; // the chin goes down between the shoulders
  if (laden) return;
  for (const { upper, fore } of arms) {
    upper.rotation.x = lerp(upper.rotation.x, -0.62, start * 0.8);
    fore.rotation.x = lerp(fore.rotation.x, -1.55, start * 0.8);
  }
}
