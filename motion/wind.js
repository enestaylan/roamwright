/**
 * Share the same horizontal wind between simulation code and shader effects.
 * @module
 */

import { Vector2, Vector3 } from 'three';
import { clamp } from '../math/scalar.js';

/**
 * Create a wind field with a slowly varying heading and gust strength. The
 * returned wind state and uniforms keep their identity across updates. Bind the
 * uniforms to materials once, then call `update(elapsedSeconds, squall, calm)` per frame.
 * @param {object} [options] - Prevailing wind and its variation.
 * @param {number} [options.speed] - Base speed in metres per second.
 * @param {number} [options.direction] - Heading in radians from +X toward +Z.
 * @param {number} [options.swing] - Maximum angular deviation from the heading in radians.
 * @param {number} [options.squallGain] - Fractional speed increase at full squall strength.
 * @returns `wind` holds a unit direction (x, z), speed and gust. In the shader,
 *   `uWind.xy` is X/Z velocity, `uWind.z` is gust, and `uWindDrift` is accumulated displacement in metres.
 */
export function createWind({ speed: BREEZE = 1, swing: SWING = 0.16, direction: QUARTER = 0, squallGain: SQUALL = 1 } = {}) {
  const wind = { x: 1, z: 0, speed: BREEZE, gust: 0.5 }; // (x, z): the way it blows, a unit vector; speed in metres a second; gust 0 to 1
  // For shaders: xy the wind's velocity in metres a second (world x, z), z its gust from 0 to 1
  // uWindDrift: how far the air has carried anything since the page opened (world x, z, in metres), for patterns that run with it
  const windU = { uWind: { value: new Vector3(BREEZE, 0, 0.5) }, uWindDrift: { value: new Vector2() } };
  let lastT = 0;

  /**
   * @param {number} elapsedSeconds - Total elapsed simulation time in seconds. Drift advances by at most 0.25 seconds per update.
   * @param {number} squall - Squall strength from 0 to 1. Pass zero for fair weather.
   * @param {boolean} [calm=false] - A dead calm, for a scene held still: the shaders' wind (`uWind`) falls to nothing, so
   *   no plant sways nor leaf flutters, and nothing drifts; `wind` keeps the air's own state for sound and weather.
   */
  function updateWind(elapsedSeconds, squall, calm = false) {
    const heading = QUARTER + SWING * Math.sin(elapsedSeconds * 0.071),
      gustStrength = clamp(
        0.5 +
          0.22 * Math.sin(elapsedSeconds * 0.21) +
          0.18 * Math.sin(elapsedSeconds * 0.077 + 1.3) +
          0.1 * Math.sin(elapsedSeconds * 0.53 + 2.1),
        0,
        1,
      );
    wind.x = Math.cos(heading);
    wind.z = Math.sin(heading);
    wind.gust = Math.max(gustStrength, squall);
    wind.speed = BREEZE * (0.75 + 0.5 * gustStrength) * (1 + SQUALL * squall);
    const deltaSeconds = Math.min(0.25, Math.max(0, elapsedSeconds - lastT)); // a long pause carries nothing far
    lastT = elapsedSeconds;
    if (calm) {
      windU.uWind.value.set(0, 0, 0);
      return;
    }
    windU.uWind.value.set(wind.x * wind.speed, wind.z * wind.speed, wind.gust);
    windU.uWindDrift.value.x += wind.x * wind.speed * deltaSeconds;
    windU.uWindDrift.value.y += wind.z * wind.speed * deltaSeconds;
  }
  return { wind, uniforms: windU, update: updateWind };
}

/**
 * GLSL for a plant's sway in the shared wind (`createWind`'s uniforms): every part leans downwind, more in a gust, waves of
 * gust travel across the land the way it blows, and a quick flutter runs across the wind. Grass, crops and tree leaves that
 * all use it are seen to move under one passing gust. Declare `uniform float uTime; uniform vec3 uWind;` beside it and call
 * `windSway(root, height, lean, flutter, phase)`: `root` is the plant's place in world metres (x, y, z: an instance's translation),
 * `height` how far the vertex stands above its root, `lean` the share of that height it leans in a steady wind (about 0.05 for
 * grass, 0.004 for a tree's leaves), `flutter` the share it flutters across the wind, and `phase` shifts its flutter (a leaf's
 * height in a crown, so a crown's leaves do not flutter as one; 0 for a blade). It returns the vertex's horizontal
 * displacement (x, z) in metres.
 */
export const WIND_SWAY_GLSL = /* glsl */ `
vec2 windSway(vec3 root, float height, float lean, float flutter, float phase) {
  vec2 down = uWind.xy / max(length(uWind.xy), 0.01);
  float wave = sin(dot(root.xz, down) * 0.31 - uTime * 1.6 + root.x * 0.07) * (0.1 + 0.08 * uWind.z);
  float across = sin(uTime * 3.3 + root.z * 0.9 + root.x * 0.4 + phase) * flutter;
  return height * (down * (lean * (1.0 + 1.6 * uWind.z) + wave * lean * 20.0) + vec2(-down.y, down.x) * across);
}
`;
