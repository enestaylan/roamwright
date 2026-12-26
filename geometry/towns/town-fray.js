/**
 * How the bare ground about a dry land's town ends: out from where feet and herds have trodden it, in tongues and notches, so that no
 * edge of a field or of the scrub runs square round a town. Never nearer the walls than the mask it is given: what stands there stands
 * on bare ground still.
 *
 * ```js
 * import { createTownFray } from 'roamwright/geometry/towns/town-fray.js';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 *
 * const wornAbout = createTownFray({ noise: createNoise(7).vnoise });
 * wornAbout(0.4, 210, -80); // 0.4 or more: how far the ground is worn there
 * ```
 *
 * @level part
 * @need trodden ground about a town that ends in tongues and not in a square
 * @module
 */
import { clamp, sstep } from '../../math/numbers/scalar.js';

/** The figures of {@link createTownFray}. */
export const TOWN_FRAY = Object.freeze({
  /** How far the tongues reach, in shares of the mask. */
  most: 0.62,
  /** Metres to a tongue, and to a notch in it. */
  tongue: 170,
  notch: 52,
  /** How sharply the noise is cut into them. */
  steep: 1.9,
  seed: 7711,
});

/**
 * Makes the worn edge of a land's towns.
 * @param {object} options
 * @param {(x: number, z: number, seed: number) => number} options.noise - Seeded value noise, 0 to 1.
 * @param {Partial<typeof TOWN_FRAY>} [options.shape] - Changes to {@link TOWN_FRAY}.
 * @returns {(worn: number, x: number, z: number) => number} Takes how far a place is a town's ground by its walls alone (`townMask`, 1 at them to 0) and returns it with its tongues.
 */
export function createTownFray({ noise, shape = {} }) {
  const { most, tongue, notch, steep, seed } = { ...TOWN_FRAY, ...shape };
  return function wornAbout(worn, x, z) {
    if (worn <= 0 || worn >= 1) return worn;
    const n = 0.62 * noise(x / tongue, z / tongue, seed) + 0.38 * noise(x / notch, z / notch, seed + 1);
    return Math.min(1, worn + most * clamp(0.5 + steep * (n - 0.5), 0, 1) * sstep(0, 0.16, worn));
  };
}
