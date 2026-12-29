/**
 * How far the many go with each stride: the near figures' own rule (figure-stride.js), so that a street, a marching company and
 * the cast keep the same step at the same pace.
 *
 * ```js
 * const metres = crowdStride(1.4);
 * ```
 *
 * @level matter
 * @need how long the step of somebody of a crowd is at a speed
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';
import { FIGURE_STRIDE } from './figure-stride.js';

const { baseStep, stepGain, runGain, maxStep } = FIGURE_STRIDE.pace;

/** The pace, in metres a second at full size, over which a crowd's walk becomes a run. */
export const CROWD_RUN = Object.freeze([1.85, 2.8]);

/** The pace a marching company's members are planned at (`CrowdFigure.stride`); what they really do is told as a share of it. */
export const MARCH_PACE = 1.5;

/**
 * The ground a member of a crowd covers with a whole stride (two steps).
 * @param {number} speed Metres a second.
 * @param {number} [size=1] Their scale.
 * @returns {number} Metres.
 */
export function crowdStride(speed, size = 1) {
  const pace = speed / size;
  return 2 * size * Math.min(maxStep, baseStep + (stepGain + runGain * sstep(CROWD_RUN[0], CROWD_RUN[1], pace)) * pace);
}
