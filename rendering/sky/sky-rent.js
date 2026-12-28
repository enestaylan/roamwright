/**
 * A rent torn in the sky, or in the air of a room: a ragged hole into some other place. Its lips are shreds that glow and thin out into
 * the air round it, light winds about it as cloud does about a storm's eye, and what lies behind stands back in layers, so that the
 * hole has a depth as one walks past. All of it drifts, slowly and for ever. Its lips may burn, and storms may wind out of it in long arms. One draw, no
 * texture.
 *
 * ```js
 * import { createSkyRent } from 'roamwright/rendering/sky/sky-rent.js';
 *
 * const rent = createSkyRent({ width: 210, height: 100, edge: [0.45, 0.8, 0.2], ragged: 0.4 });
 * rent.mesh.position.set(0, 180, -400); // it faces +z
 * rent.update(12.5); // each frame, with the clock's seconds
 * rent.update(13, 0.5); // half torn open
 *
 * const wound = createSkyRent({ reach: 2.4, flames: { high: 0.3 }, arms: { count: 9 } }); // fire along its lips, and arms of cloud
 * ```
 *
 * @level part
 * @need a tear in the sky, a wound between worlds, a rent that opens in the air
 * @module
 */

import * as THREE from 'three';
import { driftNoiseGLSL } from '../materials/drift-noise-glsl.js';

/** Default look of a rent. Colours are linear RGB. */
export const SKY_RENT_LOOK = Object.freeze({
  edge: Object.freeze([0.62, 0.95, 0.34]), // the light on its torn lips
  glow: Object.freeze([0.16, 0.34, 0.1]), // the light that winds about it in the air
  deep: Object.freeze([0.02, 0.045, 0.03]), // the walls one sees through it
  dark: Object.freeze([0.002, 0.004, 0.004]), // what lies at the end
  ragged: 0.42, // how far its lips are torn, as a share of its half height
  taper: 0.7, // 0 an oval, 1 a slit drawn out to two points
  reach: 1.9, // how far the light goes out into the air, in halves of its size
  opacity: 0.85, // of the light in the air, where it is thickest
  depth: 0.8, // how far back the walls behind it stand, as a share of its smaller side
  swirl: 1.5, // turns of the light about it, in radians for each doubling of the way out
  pace: 1, // how fast it all drifts; 1 a turn in about six minutes
});

/** The fire along the lips of a rent that burns. Colours are linear RGB. */
export const RENT_FLAMES = Object.freeze({
  color: Object.freeze([3.6, 0.8, 0.12]), // at the tips
  root: Object.freeze([4, 2.4, 0.7]), // at the lip
  high: 0.22, // how far the tongues reach, in halves of the rent's size
  close: 14, // how many tongues, about: this many to each radian
  pace: 1.2, // how fast they lick
});

/** The arms of storm that wind out of a rent. */
export const RENT_ARMS = Object.freeze({
  color: Object.freeze([0.26, 0.24, 0.25]), // linear RGB
  count: 7,
  wind: 2.2, // how far they are wound: radians for each doubling of the way out
  thin: 5, // how thin: 1 broad bands, 12 threads
  opacity: 0.55,
  pace: 0.006, // radians a second they go round
});

const TURN = 0.018; // radians a second the light goes round at pace 1

const vertexShader = /* glsl */ `
varying vec2 vAt;
varying vec3 vRay;
void main() {
  vAt = position.xy;
  vRay = position - (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const fragmentShader = /* glsl */ `
uniform vec3 uEdge, uGlow, uDeep, uDark;
uniform vec2 uHalf;
uniform float uTime, uRagged, uTaper, uReach, uOpacity, uDepth, uSwirl, uOpen;
#ifdef FLAMES
uniform vec3 uFlame, uFlameRoot, uLick; // uLick: how far, how close, how fast
#endif
#ifdef ARMS
uniform vec4 uArm; // colour, opacity
uniform vec3 uWind; // how far wound, how thin, how fast
#endif
varying vec2 vAt;
varying vec3 vRay;
${driftNoiseGLSL}
// how far out of the hole a place lies, in halves of its size: under 0 within it
float outOf(vec2 at) {
  vec2 e = at / uHalf;
  return length(vec2(e.x, e.y * (1.0 + 1.6 * uTaper * e.x * e.x))) - uOpen;
}
void main() {
  float least = min(uHalf.x, uHalf.y);
  vec2 q = vAt / least, e = vAt / uHalf;
  float far = max(length(e), 1e-3), whole = outOf(vAt);
  // the air is bent by slow currents, and the lips with it
  vec2 bend = vec2(fbm2(q * 1.3 + uTime * 0.021), fbm2(q * 1.3 + 7.3 - uTime * 0.017)) - 0.47;
  // light and lips are drawn out into fibres that wind about the middle
  float turn = uSwirl * log2(far) - uTime * ${TURN.toFixed(3)}, c = cos(turn), s = sin(turn);
  vec2 wound = mat2(c, s, -s, c) * e / far;
  float fibre = noise2(wound * 7.0 + bend * 3.0 + far * 0.9) * 0.6 + noise2(wound * 17.0 + bend * 5.0 + far * 1.7) * 0.4;
  float shreds = fbm2(q * 2.6 + bend * 2.4 + uTime * 0.013) - 0.47;
  float d = whole + uRagged * (1.5 * shreds + 0.7 * (fibre - 0.5) + 0.5 * bend.x);
  float soft = max(0.02, fwidth(d));
  float hole = smoothstep(soft + 0.03, -soft, d) * step(0.001, uOpen);

  // two walls further in, each seen past the lip before it and torn after its own fashion
  vec2 back = vRay.xy / max(abs(vRay.z), 1e-3) * uDepth;
  vec2 first = vAt + back * 0.4, last = vAt + back;
  float tornFirst = noise2(first / least * 3.1 + bend * 3.0 + 3.1) + 0.5 * noise2(first / least * 7.7 - uTime * 0.02) - 0.75;
  float tornLast = noise2(last / least * 2.3 - bend * 3.0 + 11.7) + 0.5 * noise2(last / least * 6.1 + uTime * 0.015) - 0.75;
  float dFirst = outOf(first) + 0.2 + uRagged * tornFirst, dLast = outOf(last) + 0.44 + uRagged * tornLast;
  float past = smoothstep(0.09, -0.09, dFirst), end = smoothstep(0.16, -0.16, dLast);
  float cloud = fbm2(last / least * 1.7 + bend * 1.6 + vec2(uTime * 0.01, 0.0));
  // a wall is lit from the lip in front of it, and falls away into the dark
  vec3 wall = uDeep * (0.7 + 1.1 * cloud) + uGlow * 0.55 * exp(-max(-d, 0.0) * 7.0) * (0.4 + fibre);
  vec3 inner = uDeep * (0.25 + 0.7 * cloud) + uGlow * 0.2 * exp(-max(-dFirst, 0.0) * 9.0);
  vec3 within = mix(wall, mix(inner, uDark + uDeep * 0.35 * cloud * cloud, end), past);

  // the light in the air: strands of it, thinning to nothing well before the sheet ends
  float out_ = max(d, 0.0), fade = smoothstep(uReach, 1.0 + 0.15 * (uReach - 1.0), length(e) + 0.3 * (bend.y + 0.47));
  float strands = smoothstep(0.18, 0.85, fibre * 0.62 + (shreds + 0.47) * 0.62);
  float haze = exp(-out_ * 2.1) * (0.2 + 0.8 * strands) * fade * uOpen;
  float lip = exp(-abs(d) * 13.0) * (0.3 + 0.9 * fibre) + exp(-out_ * 34.0) * 0.45 * (1.0 - hole);
  vec3 air = uGlow * (0.8 + 0.9 * strands) + uEdge * lip * fade;
  vec3 colour = mix(air, within + uEdge * lip * 0.5, hole);
  float solid = max(hole, uOpacity * clamp(haze + 0.6 * lip * fade * uOpen, 0.0, 1.0));
#ifdef ARMS
  // log spirals, torn by the currents, that spring at the lips and thin out to points; they pass behind the lips' own light
  float about = atan(e.y, e.x) + uTime * uWind.z, arm = 0.5 + 0.5 * cos(ARMS * (about - uWind.x * log2(far)) + 2.2 * bend.x + 1.4 * shreds);
  float outward = clamp((far - 0.8) / (uReach * 0.96 - 0.8), 0.0, 1.0), torn = noise2(wound * 5.0 + far * 3.0 - uTime * 0.03);
  arm = pow(arm, uWind.y * (1.0 + 5.0 * outward)) * smoothstep(0.0, 0.08, outward) * (1.0 - outward) * smoothstep(0.1, 0.55, torn + 0.35 * (1.0 - outward));
  float cloudy = arm * uArm.a * uOpen * (1.0 - hole);
  colour = mix(uArm.rgb * (0.7 + 0.6 * torn), colour, solid / max(solid + cloudy * (1.0 - solid), 1e-4));
  solid += cloudy * (1.0 - solid);
#endif
#ifdef FLAMES
  // tongues that stand outward from the lip, each of its own length, and lick; the fire is light added to what is there
  vec2 spoke = e / far * uLick.y;
  float t = uTime * uLick.z, tongue = noise2(spoke + vec2(t, -0.6 * t)) * noise2(spoke * 0.43 + vec2(-0.7 * t, t) + 5.3) * 1.5 + 0.18;
  float up = d / (uLick.x * tongue), burning = smoothstep(1.0, 0.1, up) * smoothstep(-0.35, 0.0, up) * uOpen;
  colour = mix(colour, mix(uFlameRoot, uFlame, smoothstep(0.0, 0.6, up)), burning);
  solid = max(solid, burning);
#endif
  gl_FragColor = vec4(colour, solid);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * Tears a rent. It stands upright about its middle and faces +z; place and turn its `mesh`.
 *
 * @param {object} [options] What differs from {@link SKY_RENT_LOOK}, and its size.
 * @param {number} [options.width=20] Metres across the hole, its shreds left out.
 * @param {number} [options.height=10] Metres from its foot to its head.
 * @param {number[]} [options.edge] The light on its torn lips, linear RGB.
 * @param {number[]} [options.glow] The light that winds about it, linear RGB.
 * @param {number[]} [options.deep] The walls behind it, linear RGB.
 * @param {number[]} [options.dark] What lies at the end, linear RGB.
 * @param {number} [options.ragged] How far its lips are torn: 0 a clean cut, 1 in tatters.
 * @param {number} [options.taper] 0 an oval, 1 a slit drawn out to two points.
 * @param {number} [options.reach] How far its light goes out, in halves of its size; over 1.
 * @param {number} [options.opacity] Of the light in the air, 0 to 1.
 * @param {number} [options.depth] How far back its walls stand, as a share of its smaller side.
 * @param {number} [options.swirl] How far the light is wound about it; under 0 the other way round.
 * @param {number} [options.pace] How fast it drifts; 0 stands still.
 * @param {object | null} [options.flames=null] Fire along its lips: what differs from {@link RENT_FLAMES}; none unless given.
 * @param {object | null} [options.arms=null] Arms of storm that wind out of it as far as its `reach`: what differs from {@link RENT_ARMS}; none unless given.
 * @param {THREE.Object3D | null} [options.parent=null] Where to add the mesh.
 * @returns {{ mesh: THREE.Mesh, update: (seconds: number, open?: number) => void, dispose: () => void }} `update` sets it to a moment;
 *   `open` (0 shut, 1 whole) lets it tear open or heal.
 */
export function createSkyRent({ width = 20, height = 10, parent = null, flames = null, arms = null, ...options } = {}) {
  const look = { ...SKY_RENT_LOOK, ...options },
    reach = Math.max(1.05, look.reach),
    geometry = new THREE.PlaneGeometry(width * reach, height * reach),
    uniforms = {
      uEdge: { value: new THREE.Vector3(...look.edge) },
      uGlow: { value: new THREE.Vector3(...look.glow) },
      uDeep: { value: new THREE.Vector3(...look.deep) },
      uDark: { value: new THREE.Vector3(...look.dark) },
      uHalf: { value: new THREE.Vector2(width / 2, height / 2) },
      uTime: { value: 0 },
      uRagged: { value: look.ragged },
      uTaper: { value: look.taper },
      uReach: { value: reach },
      uOpacity: { value: look.opacity },
      uDepth: { value: look.depth * Math.min(width, height) },
      uSwirl: { value: look.swirl },
      uOpen: { value: 1 },
    },
    defines = {};
  if (flames) {
    const { color, root, high, close, pace } = { ...RENT_FLAMES, ...flames };
    defines.FLAMES = 1;
    uniforms.uFlame = { value: new THREE.Vector3(...color) };
    uniforms.uFlameRoot = { value: new THREE.Vector3(...root) };
    uniforms.uLick = { value: new THREE.Vector3(high, close, pace) };
  }
  if (arms) {
    const { color, count, wind, thin, opacity, pace } = { ...RENT_ARMS, ...arms };
    defines.ARMS = Math.max(1, Math.round(count)).toFixed(1); // whole, or they would not meet where the circle closes
    uniforms.uArm = { value: new THREE.Vector4(...color, opacity) };
    uniforms.uWind = { value: new THREE.Vector3(wind, thin, pace) };
  }
  const material = new THREE.ShaderMaterial({
      uniforms,
      defines,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
    mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'A rent in the sky';
  mesh.castShadow = mesh.receiveShadow = false;
  if (parent) parent.add(mesh);
  return {
    mesh,
    update(seconds, open = 1) {
      uniforms.uTime.value = seconds * look.pace;
      uniforms.uOpen.value = open;
      mesh.visible = open > 0;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
