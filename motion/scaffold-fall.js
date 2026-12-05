import { clamp } from '../math/scalar.js';

const IMPACT_SHARE = 0.8,
  REBOUND_RADIANS = 0.055;

/**
 * Returns the tilt about a platform's ladder toe at any time after release. The timber
 * accelerates into its first impact, rebounds once, then comes to rest. The returned
 * sampler has no clock of its own, so it can be replayed or sampled at any beat.
 * @param {number} restAngle Tilt, in radians, at first ground contact.
 * @param {number} [seconds=1.15] Time from release to settled ground contact.
 * @returns {(elapsedSeconds: number) => number} Tilt about the toe in radians.
 */
export function createScaffoldFall(restAngle, seconds = 1.15) {
  const rebound = Math.min(restAngle * 0.05, REBOUND_RADIANS);
  return elapsed => {
    const share = clamp(elapsed / seconds, 0, 1);
    if (share <= IMPACT_SHARE) return restAngle * (share / IMPACT_SHARE) ** 2.4;
    const afterImpact = (share - IMPACT_SHARE) / (1 - IMPACT_SHARE);
    return restAngle - 4 * rebound * afterImpact * (1 - afterImpact);
  };
}
