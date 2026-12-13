/**
 * The levels a crowd draws its people at: the handover distances between the near, medium and light rigged forms and the
 * shared walker beyond, widened by a zoomed camera's magnification (capped for the nearer forms).
 * @module
 */

import { clamp } from '../math/scalar.js';
import { detailLens, detailLevel } from './detail-range.js';

const NEAR = [15.3, 16.5];
const MEDIUM = [25, 27];
const LIGHT = [39, 41];
const NEAR_LENS_CAP = 1.5;
const MEDIUM_LENS_CAP = 1.85;
const REFERENCE_FOV = 68;

/**
 * The level for `d2` square metres already divided by the square of a detail scale: 3 near, 2 medium, 1 light, 0 beyond, with
 * the handover's slack from `previous`, at a camera magnified `lens` times.
 *
 * @param {number} d2 Squared distance from the camera over the squared detail scale.
 * @param {number} previous The level last chosen, or 0.
 * @param {number} lens The camera's magnification against the crowds' reference view.
 * @returns {number}
 */
export function crowdTier(d2, previous, lens) {
  return detailLevel(d2, previous, lens, NEAR, MEDIUM, LIGHT, NEAR_LENS_CAP, MEDIUM_LENS_CAP);
}

/**
 * The level a crowd draws a person at, `d2` square metres from a camera whose magnification is `lens` (`crowdLens`): 3 near,
 * 2 medium (the far body), 1 light, 0 beyond (the crowds' shared walker), at the handover distances the crowds use, scaled by
 * the preset's `detailScale` as theirs are. For other figures drawn as a crowd's are (rendering/cast-still.js).
 *
 * @param {number} d2 Squared distance from the camera, in square metres.
 * @param {number} previous The level last chosen (the handover's slack), or 0.
 * @param {number} lens The camera's magnification against the crowds' reference view (`crowdLens`).
 * @param {number} [detailScale=1] The preset's crowd detail (`createCrowdUpdater`'s `getDetailScale`).
 * @returns {number}
 */
export function crowdLevel(d2, previous, lens, detailScale = 1) {
  const scale = clamp(detailScale, 0.25, 2);
  return crowdTier(d2 / (scale * scale), previous, lens);
}

/** The camera's magnification as the crowds reckon it, for {@link crowdLevel}. */
export const crowdLens = camera => detailLens(camera, REFERENCE_FOV);
