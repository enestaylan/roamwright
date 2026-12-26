/**
 * Share the same horizontal wind between simulation code and shader effects.
 *
 * ```js
 * const { wind, uniforms, update } = createWind({ speed: 1.5, direction: 0.4 });
 * update(seconds, 0); // once a frame; `uniforms` go into any material that sways
 * ```
 *
 * @level matter
 * @need one wind for the trees, the sails and the smoke
 * @module
 */

import { Vector2, Vector3 } from 'three';
import { clamp } from '../../math/numbers/scalar.js';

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
 *   `uWind.xy` is X/Z velocity, `uWind.z` is gust, `uWindAxis` is the fixed prevailing direction,
 *   and `uWindDrift` is accumulated displacement in metres.
 */
export function createWind({ speed: BREEZE = 1, swing: SWING = 0.16, direction: QUARTER = 0, squallGain: SQUALL = 1 } = {}) {
  const wind = { x: 1, z: 0, speed: BREEZE, gust: 0.5 }; // (x, z): the way it blows, a unit vector; speed in metres a second; gust 0 to 1
  // For shaders: xy the wind's velocity in metres a second (world x, z), z its gust from 0 to 1
  // uWindDrift: how far the air has carried anything since the page opened (world x, z, in metres), for patterns that run with it
  // A wave rotating with the breeze would race across distant plants as its phase grew with distance from the origin.
  const windU = {
    uWindAxis: { value: new Vector2(Math.cos(QUARTER), Math.sin(QUARTER)) },
    uWind: { value: new Vector3(BREEZE, 0, 0.5) },
    uWindDrift: { value: new Vector2() },
  };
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
 * GLSL for the gusts that cross the land the way the wind blows, as fronts some hundred metres apart, each bent and broken along
 * its length: `windGust(at, clock)`, 0 in the still air between two fronts to 1 under one, at a place in world metres (x, z).
 * Everything the wind moves reads this one field, so grass, washing, flags and smoke are seen to bow under one passing gust.
 * Declare `uniform vec2 uWindAxis;` beside it; `clock` is the world's seconds (times a plant's own `waveRate`).
 */
export const WIND_GUST_GLSL = /* glsl */ `
float windGust(vec2 at, float clock) {
  float run = dot(at, uWindAxis), side = dot(at, vec2(-uWindAxis.y, uWindAxis.x));
  float front = run * 0.047 - clock * 0.36 + 1.9 * sin(side * 0.021 + clock * 0.05) + 0.8 * sin(side * 0.057 - clock * 0.09);
  return 0.5 + 0.5 * sin(front + 0.6 * sin(front));   // steep on its lee side, long behind
}
`;

/**
 * GLSL for a plant's sway in the shared wind (`createWind`'s uniforms): every part leans downwind, more in a gust. Gusts cross
 * the land the way it blows as fronts some hundred metres apart, each bent and broken along its length, with shorter ripples
 * running inside them and stiller air between: grass, crops and tree leaves that all use it are seen to bow and rise under one
 * passing gust. Declare `uniform float uTime; uniform vec3 uWind; uniform vec2 uWindAxis;` beside it and call
 * `windSway(root, height, lean, wave, waveRate, flutter, flutterRate, flutterSpread, phase)`:
 * - `root`: the plant's place in world metres (x, y, z: an instance's translation);
 * - `height`: how far the vertex stands above its root;
 * - `lean`: the share of that height it leans in a steady wind (about 0.04 for grass, 0.004 for a tree's leaves);
 * - `wave`: wave amplitude in multiples of twice the steady lean (3.6 times the lean in a full gust);
 * - `waveRate`: how fast the ripples travel, in radians a second (lower is slower), and with them the gusts;
 * - `flutter`: the share of height it flutters across the wind;
 * - `flutterRate`: its flutter's speed in radians a second;
 * - `flutterSpread`: how fast its flutter's phase changes across the ground, as a multiple of 0.9 rad per metre
 *   along z and 0.4 along x (0.1 makes neighbours move together; 0 all as one);
 * - `phase`: shifts its flutter (a leaf's height in a crown, so a crown's leaves do not flutter as one; 0 for a blade).
 * It returns the vertex's horizontal displacement along the world's x and z, in the units of `height`. An instance turned about
 * its own axis wants it in its own frame, or each plant leans its own way: `inInstance(instanceMatrix, displacement)` turns it
 * back (the instance's scale stays the caller's).
 */
export const WIND_SWAY_GLSL =
  WIND_GUST_GLSL +
  /* glsl */ `
vec2 windSway(vec3 root, float height, float lean, float wave, float waveRate, float flutter, float flutterRate, float flutterSpread, float phase) {
  vec2 down = uWind.xy / max(length(uWind.xy), 0.01);
  float run = dot(root.xz, uWindAxis), side = dot(root.xz, vec2(-uWindAxis.y, uWindAxis.x)), clock = uTime * waveRate;
  float gust = windGust(root.xz, clock);
  float ripple = sin(run * 0.31 - clock + root.x * 0.07 + 1.3 * sin(side * 0.11 + clock * 0.13));
  float travel = (ripple * (0.35 + 0.65 * gust) + 1.1 * (gust - 0.42)) * (0.1 + 0.08 * uWind.z);
  float across = sin(uTime * flutterRate + (root.z * 0.9 + root.x * 0.4) * flutterSpread + phase) * flutter * (0.6 + 0.8 * gust);
  return height * (down * (lean * (1.0 + 1.6 * uWind.z) + travel * wave * lean * 20.0) + vec2(-down.y, down.x) * across);
}
vec2 inInstance(mat4 instance, vec2 displacement) {
  return vec2(dot(normalize(instance[0].xz), displacement), dot(normalize(instance[2].xz), displacement));
}
`;

/**
 * GLSL for a whole tree in the shared wind: `treeSway(instanceMatrix, position, leaf)`, how far a vertex of an instanced tree
 * moves, in the instance's own frame. One smooth field of place moves bole, limbs, twigs and leaves together, so nothing parts
 * where they join, and each at its own pace: the bole bends slowly as a beam fixed at its foot, limbs heave as they stand out
 * from it, those on one side after those on the other, and where `leaf` is not 0 (twigs and leaves) the fine shoots stir besides.
 * A gust (`windGust`) reaches the near side of a crown before the far one. Follows `WIND_SWAY_GLSL`, whose functions it reads.
 */
export const TREE_SWAY_GLSL = /* glsl */ `
vec3 treeSway(mat4 instance, vec3 at, float leaf) {
  float blow = min(length(uWind.xy), 2.4) * (0.4 + 0.3 * uWind.z);
  if (blow < 0.001) return vec3(0.0);
  float size = length(instance[1].xyz);
  vec3 p = at * size, root = instance[3].xyz;
  vec2 down = normalize(uWind.xy), across = vec2(-down.y, down.x);
  float high = max(p.y, 0.0), out0 = length(p.xz), own = root.x * 0.37 + root.z * 0.53;
  float gust = windGust(root.xz + p.xz, uTime);
  // the bole: a beam fixed at its foot
  float beam = high * high / (high + 9.0);
  vec2 way = down * beam * (0.006 + 0.017 * gust + 0.007 * sin(uTime * 1.7 + own)) + across * beam * 0.006 * sin(uTime * 1.33 + own * 1.7);
  // the limbs: heaving more the further they stand from the bole, each side of the crown in its own time
  float reach = out0 / (1.0 + 0.09 * out0), beat = dot(p, vec3(0.43, 0.29, 0.38)) + own, stir = 0.3 + gust;
  way += (down * sin(uTime * 2.6 + beat) + across * 0.6 * sin(uTime * 2.1 + beat * 1.4)) * reach * 0.011 * stir;
  float rise = sin(uTime * 2.3 + beat * 1.2) * reach * 0.013 * stir;
  // the twigs and what hangs on them
  if (leaf != 0.0) {
    float twig = dot(p, vec3(2.3, 1.9, 2.7)) + own;
    way += (down * sin(uTime * 4.7 + twig) + across * sin(uTime * 5.6 + twig * 1.3)) * 0.011 * stir;
    rise += sin(uTime * 5.1 + twig * 1.2) * 0.012 * stir;
  }
  return vec3(inInstance(instance, way), rise) .xzy * blow / size;
}
`;
