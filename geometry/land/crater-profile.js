/**
 * Pure impact-crater height-profile function: ragged bowl depression with a thrown-subsoil lip.
 * Zero Three.js dependencies so terrain-height workers can import it without pulling Three.js.
 *
 * ```js
 * const dug = craterDip({ x: 0, z: 0, r: 14, depth: 5 }, 3, 0); // metres under the ground as it was
 * ```
 *
 * @level matter
 * @need the hole a great blow has left in the ground
 * @module
 */

import { defaultValueNoise } from '../builder/defaults.js';

/**
 * Compute the height offset (in metres) of an impact crater's ragged bowl and thrown-earth lip at
 * local offset `(dx, dz)` from the crater centre. Negative inside the bowl (down to `-crater.deep`),
 * rising cleanly along the rim near radius `crater.r * 1.06`.
 *
 * @param {{ x: number, z: number, r: number, deep: number }} crater - Crater centre (`x, z`), radius `r` and depth `deep` in metres.
 * @param {number} dx - Offset east from crater centre in metres.
 * @param {number} dz - Offset south from crater centre in metres.
 * @param {(x: number, z: number, salt?: number) => number} [vnoise] - Seeded value noise in `[0, 1)`.
 * @returns {number} Vertical height displacement in metres.
 */
export function craterDip(crater, dx, dz, vnoise = defaultValueNoise()) {
  const d = Math.hypot(dx, dz) || 1e-3;
  const t = d / (crater.r * (0.86 + 0.28 * vnoise((dx / d) * 1.6 + crater.x, (dz / d) * 1.6 + crater.z, 381)));
  return (t < 1 ? -crater.deep * (1 - t * t) : 0) + crater.deep * 0.42 * Math.exp(-(((t - 1.06) / 0.3) ** 2));
}
