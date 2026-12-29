/**
 * Vertex tag constants and helpers for procedural per-pixel skin patterns on figures.
 *
 * Patterned skin vertices carry tags in `[SKIN_PATTERN_TAG, SKIN_PATTERN_TAG + SKIN_PATTERN_MAX]`,
 * strictly above near-hair tags (`[3, 4)`). The figure vertex shader splits this range back into
 * plain skin smoothness (`vSk = 1`) plus a smooth per-vertex pattern weight (`vPat`), so triangles
 * bridging patterned skin and clothing never interpolate across eye or hair tag bands.
 *
 * ```js
 * const { parts } = buildBody({ garb: 'tunic', skin: 0x6f8f5a }, 3, 1);
 * applySkinPattern(parts, (x, y) => (y > 1.5 ? 1 : 0.4)); // strongest on the face
 * ```
 *
 * @level matter
 * @need scales, stripes or spots on somebody's skin, on the parts I choose
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';

/** Base vertex tag for patterned skin, placed above near-hair tags (`[3, 4)`). */
const SKIN_PATTERN_TAG = 5;

/** Maximum fractional pattern weight encoded in `aTag`. */
const SKIN_PATTERN_MAX = 0.99;

/** Default plain-skin vertex tag written by figure builders. */
const PLAIN_SKIN_TAG = 1;

/**
 * Encodes a skin pattern weight in `[0, 1]` as a figure vertex `aTag` value.
 *
 * @param {number} [weight=1] Pattern strength at this vertex (`0` = clear, `1` = full).
 * @returns {number} Vertex tag value in `[SKIN_PATTERN_TAG, SKIN_PATTERN_TAG + SKIN_PATTERN_MAX]`.
 */
function skinPatternTag(weight = 1) {
  return SKIN_PATTERN_TAG + clamp(weight, 0, SKIN_PATTERN_MAX);
}

/**
 * Tests whether a figure vertex tag belongs to the procedural skin-pattern range.
 *
 * @param {number} tag Vertex tag (`aTag`).
 * @returns {boolean} True when `tag` lies in the patterned-skin band.
 */
function isSkinPattern(tag) {
  return tag >= SKIN_PATTERN_TAG - 0.5 && tag < SKIN_PATTERN_TAG + 1.5;
}

/**
 * Tags plain-skin vertices (`aTag === 1`) in a built geometry `parts` object for procedural
 * per-pixel skin patterning. Runs in place on typed arrays (worker-safe).
 *
 * @param {{ position: Float32Array, aTag: Float32Array }} parts Built figure geometry arrays (`GB.parts`).
 * @param {number | ((x: number, y: number, z: number, vertex: number) => number)} [weight=1]
 *   Constant pattern weight in `[0, 1]`, or a callback evaluated per skin vertex in bind-pose figure units.
 * @returns {number} Number of skin vertices tagged.
 */
function applySkinPattern(parts, weight = 1) {
  const { position, aTag } = parts;
  if (!aTag || !position) return 0;
  const byVertex = typeof weight === 'function';
  let tagged = 0;
  for (let v = 0; v < aTag.length; v++) {
    if (aTag[v] !== PLAIN_SKIN_TAG) continue;
    const i = v * 3;
    const w = byVertex ? weight(position[i], position[i + 1], position[i + 2], v) : weight;
    if (w > 0) {
      aTag[v] = skinPatternTag(w);
      tagged++;
    }
  }
  return tagged;
}

export { PLAIN_SKIN_TAG, SKIN_PATTERN_MAX, SKIN_PATTERN_TAG, applySkinPattern, isSkinPattern, skinPatternTag };
