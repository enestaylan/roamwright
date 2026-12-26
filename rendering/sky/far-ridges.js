/**
 * The far ridges the sky paints along an open horizon (sky.js): which ridges a space shows, how far under the eye's level the
 * horizon they stand on is seen, and the sky's ridge uniforms.
 *
 * @level world
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';
import { CLIP_FADE } from './height-haze.js';

/** How far the sky's ridge noise is reckoned across the land: the viewer's metres over this give the parallax shift. */
const RIDGE_PARALLAX_METRES = 6000;

const LOST = CLIP_FADE[1], // the share of the far plane's distance at which the land is wholly lost in the haze
  AROUND = 8, // places round the eye whose mean height is the level of the land it looks out over
  AROUND_METRES = 1500;

/**
 * How far under the eye's own level the drawn land is lost in the haze, for each metre ahead: nothing on the ground, a few
 * degrees from high up. The sky's horizon and the far ridges are laid there, or a pale empty band would stand between the land's end and them.
 * The land's level is taken from places well round the eye, so that the horizon neither jumps as a hill passes under a flight
 * nor sinks for whoever stands on a high plain.
 *
 * @param {{ flyable?: boolean, rim?: number, waterLevel?: number, ground: (x: number, z: number) => number }} space A land that ends at the
 *   far plane; one with a rim of its own, or that is no open land, has its horizon level with the eye.
 * @param {{ x: number, y: number, z: number }} eye
 * @param {number} far Metres to the far plane.
 * @returns {number}
 */
export function horizonDip(space, eye, far) {
  if (!space.flyable || space.rim || !(far > 0)) return 0;
  let sum = 0,
    found = 0;
  for (let i = 0; i < AROUND; i++) {
    const bearing = (i / AROUND) * Math.PI * 2,
      height = space.ground(eye.x + Math.cos(bearing) * AROUND_METRES, eye.z + Math.sin(bearing) * AROUND_METRES);
    if (!Number.isFinite(height)) continue;
    sum += Math.max(height, space.waterLevel ?? -Infinity);
    found++;
  }
  const over = found ? Math.max(0, eye.y - sum / found) : 0;
  return over / (far * LOST);
}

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
