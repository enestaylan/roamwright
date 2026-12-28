/**
 * Steam that rises without end from where it is hot: a manhole in a street in winter, a pipe over a kitchen, the grill of a food cart, a cup. Soft puffs
 * that widen, lean with the air and thin out, all in one draw and moved by the card alone; in a town of today they take the light of its screens and its
 * lamps (`cityUniforms`).
 *
 * ```js
 * const steam = createSteam([
 *   { x: 0, y: 0, z: 0 }, // from a manhole
 *   { x: 4, y: 2.7, z: 1, wide: 0.12, high: 1.6, seconds: 2.6, much: 0.7 }, // from a cart's flue
 *   { x: 9, y: 0, z: -3, wide: 0.9, high: 7, seconds: 9, much: 1.4 }, // a leak under the road, as high as a house
 * ], { wind: [0.5, 0.1] });
 * scene.add(steam.mesh);
 * onFrame(seconds => steam.update(seconds, 1)); // 1 by day, 0 by night
 * ```
 *
 * @level part
 * @need steam from a manhole, a pipe, a food cart
 * @module
 */

import * as THREE from 'three';
import { createHash } from '../../math/numbers/random.js';
import { screenLightRead, screenLightUniforms } from '../light/screen-light-read.js';

const PUFFS = 11, // of one plume at once
  USUAL = { wide: 0.38, high: 3.2, seconds: 5.5, much: 1 },
  LAMPS = 0xffd2a0, // what lamps and windows lend it by night
  DAY = 0xeef1f4;

const placed = /* glsl */ `
  float age = fract(uSteamSeconds / aHow.w + aFrom.w), wide = aHow.x * (0.55 + 2.6 * age), climbs = 1.0 - pow(1.0 - age, 1.6);
  vec3 stands = aFrom.xyz + vec3(uSteamWind.x, 0.0, uSteamWind.y) * age * age * aHow.w * 0.6;
  stands += vec3(sin(aTurn * 6.28 + age * 4.0), 0.0, cos(aTurn * 9.42 + age * 3.0)) * aHow.x * age * 1.1;
  stands.y += aHow.y * climbs;
  float turn = aTurn * 6.28 + age * (aTurn - 0.5) * 2.4;
  vPuff = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy * 2.0; vSeed = aTurn * 17.0 + aFrom.w * 5.0;
  vMuch = aHow.z * smoothstep(0.0, 0.14, age) * pow(1.0 - age, 1.5);
  vStands = stands;
  vec4 mvPosition = viewMatrix * vec4(stands, 1.0);
  vMuch *= smoothstep(0.3, 1.6, -mvPosition.z); // one may walk through it
  mvPosition.xy += position.xy * wide * 2.0;
  gl_Position = projectionMatrix * mvPosition;`;

const drawn = /* glsl */ `
  float off = dot(vPuff, vPuff);
  if (off > 1.0) discard;
  vec2 at = vPuff * 1.7 + vSeed;
  float curls = steamNoise(at) * 0.6 + steamNoise(at * 2.3 + 7.0) * 0.4;
  diffuseColor.a = clamp(vMuch * 0.42 * smoothstep(1.0, 0.1, off + (curls - 0.5) * 1.1), 0.0, 0.9);
  diffuseColor.rgb = uSteamDay * uSteamLit + uSteamLamps * (1.0 - uSteamLit) + screenLightAt(vStands, vec3(0.0, 0.6, 0.0)) * 0.8;`;

const noise = /* glsl */ `
  float steamHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float steamNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(steamHash(i), steamHash(i + vec2(1.0, 0.0)), f.x), mix(steamHash(i + vec2(0.0, 1.0)), steamHash(i + 1.0), f.x), f.y); }`;

/**
 * One place that steam rises from.
 * @typedef {object} SteamSource
 * @property {number} x Metres. @property {number} y @property {number} z
 * @property {number} [wide=0.38] Half the breadth of a puff as it sets out, metres. @property {number} [high=3.2] How high it is seen, metres.
 * @property {number} [seconds=5.5] How long a puff lasts. @property {number} [much=1] How thick it is.
 */

/**
 * Makes the plumes.
 *
 * @param {SteamSource[]} sources Where it rises.
 * @param {object} [o]
 * @param {number[]} [o.wind=[0.3, 0.1]] The way the air goes, x and z, metres a second.
 * @param {object} [o.uniforms] What the town's surfaces share (`cityUniforms`), for the light of its screens.
 * @param {number} [o.day=0xeef1f4] Its colour in daylight, 0xrrggbb. @param {number} [o.lamps=0xffd2a0] The colour of what lights it by night.
 * @param {number} [o.puffs=11] How many puffs one plume has at once. @param {number} [o.seed=1]
 * @returns {{ mesh: THREE.Mesh, update: (seconds: number, day: number) => void, setWind: (x: number, z: number) => void, dispose: () => void }} `update`, once a frame, takes the clock and
 *   how light it is, 0 by night to 1.
 */
export function createSteam(sources, { wind = [0.3, 0.1], uniforms, day = DAY, lamps = LAMPS, puffs = PUFFS, seed = 1 } = {}) {
  const rolled = createHash(seed),
    hash = (which, salt) => rolled(which, salt, 0),
    count = sources.length * puffs,
    [from, how, turn] = [new Float32Array(count * 4), new Float32Array(count * 4), new Float32Array(count)];
  sources.forEach((source, i) => {
    const { x, y, z, wide, high, seconds, much } = { ...USUAL, ...source },
      late = hash(i, 1);
    for (let k = 0; k < puffs; k++) {
      const at = i * puffs + k;
      from.set([x, y, z, (k + 0.4 * hash(at, 3)) / puffs + late], at * 4);
      how.set([wide, high * (0.75 + 0.5 * hash(at, 5)), much, seconds], at * 4);
      turn[at] = hash(at, 7);
    }
  });
  const geometry = new THREE.InstancedBufferGeometry(),
    { uScreenLight, uScreenLightRect, uScreenLightGrid } = uniforms?.uScreenLight ? uniforms : screenLightUniforms(),
    own = {
      uSteamSeconds: { value: 0 },
      uSteamLit: { value: 1 },
      uSteamWind: { value: new THREE.Vector2(...wind) },
      uSteamDay: { value: new THREE.Color(day).multiplyScalar(0.72) },
      uSteamLamps: { value: new THREE.Color(lamps).multiplyScalar(0.16) },
      ...{ uScreenLight, uScreenLightRect, uScreenLightGrid },
    },
    material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('aFrom', new THREE.InstancedBufferAttribute(from, 4));
  geometry.setAttribute('aHow', new THREE.InstancedBufferAttribute(how, 4));
  geometry.setAttribute('aTurn', new THREE.InstancedBufferAttribute(turn, 1));
  geometry.instanceCount = count;
  material.customProgramCacheKey = () => 'steam';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, own);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 aFrom, aHow; attribute float aTurn; uniform float uSteamSeconds; uniform vec2 uSteamWind; varying vec2 vPuff; varying float vMuch, vSeed; varying vec3 vStands;',
      )
      .replace('#include <project_vertex>', placed);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec2 vPuff; varying float vMuch, vSeed; varying vec3 vStands; uniform vec3 uSteamDay, uSteamLamps; uniform float uSteamLit;\n${screenLightRead}${noise}`,
      )
      .replace('#include <map_fragment>', drawn);
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'steam';
  mesh.frustumCulled = false;
  return {
    mesh,
    update(seconds, light) {
      own.uSteamSeconds.value = seconds;
      own.uSteamLit.value = light;
    },
    setWind: (x, z) => own.uSteamWind.value.set(x, z),
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
