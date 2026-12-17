/**
 * The far ridges the sky paints along an open horizon (sky.js): which ridges a space shows, and the sky's ridge uniforms.
 * @module
 */

import { clamp } from '../math/scalar.js';

/** How far the sky's ridge noise is reckoned across the land: the viewer's metres over this give the parallax shift. */
const RIDGE_PARALLAX_METRES = 6000;

/**
 * The ridges a space shows when the world gives no choice of its own: none in an enclosed space, the space's own on a
 * flyable land (none if it has none), and the space's own or the default round any other open space.
 *
 * @param {{ flyable?: boolean, env?: { ridges?: object } | null }} space Active space descriptor.
 * @param {boolean} enclosed True in a room, a flight room or under a ceiling.
 * @param {object | null} defaultRidges Fallback ridge descriptor.
 * @returns {object | null}
 */
export function spaceRidges(space, enclosed, defaultRidges) {
  if (enclosed) return null;
  return space.flyable ? space.env?.ridges : (space.env?.ridges ?? defaultRidges);
}

/**
 * Sets the sky's ridge uniforms for a ridge descriptor, or clears them when there is none. In a scene a long lens draws
 * the ridges a little stronger, as a long lens shows the far hills larger against the sky.
 *
 * @param {{ uRidges: { value: import('three').Vector4 }, uRidgeTint: { value: import('three').Color }, uViewerXZ: { value: import('three').Vector2 } }} uniforms Sky uniforms.
 * @param {{ strength: number, seed: number, scale: number, mist: number, tint: [number, number, number] } | null | undefined} ridges
 * @param {import('three').PerspectiveCamera} camera Viewer camera (position and field of view).
 * @param {boolean} inScene True while a scene's camera is shooting.
 */
export function layRidges(uniforms, ridges, camera, inScene) {
  if (!ridges) {
    uniforms.uRidges.value.set(0, 0, 1, 0);
    return;
  }
  const lensBoost = inScene ? 1 + 0.16 * clamp((56 - camera.fov) / 32, 0, 1) : 1;
  uniforms.uRidges.value.set(ridges.strength * lensBoost, ridges.seed, ridges.scale, ridges.mist);
  uniforms.uRidgeTint.value.setRGB(ridges.tint[0], ridges.tint[1], ridges.tint[2]);
  uniforms.uViewerXZ.value.set(camera.position.x / RIDGE_PARALLAX_METRES, camera.position.z / RIDGE_PARALLAX_METRES);
}
