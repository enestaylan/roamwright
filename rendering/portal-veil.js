/**
 * A gateway's veil (`createPortalVeil`): a round-headed wall of mist that fills an arch and swirls about its middle, slowly and
 * for ever: a sealed gate into another realm, a wizard's veil, a door made of weather. One draw, no texture.
 * @module
 */

import * as THREE from 'three';
import { PORTAL_VEIL_DEFAULTS, portalVeilArrays } from '../geometry/portal-veil.js';

/** Default look of a gateway's veil. Colours are linear RGB. */
export const PORTAL_VEIL_LOOK = Object.freeze({
  color: Object.freeze([0.42, 0.42, 0.45]), // the mist's lit folds
  deep: Object.freeze([0.06, 0.06, 0.07]), // its depths
  glow: 0, // light of its own (0: lit only by the scene's light, given as `light`)
  opacity: 0.94, // at its thickest
  turn: 0.08, // turns a second about its middle, in radians
  scale: 3, // swirls across the opening
  edge: 0.06, // the share of the opening over which it thins at the jambs and the arch
});

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const fragmentShader = /* glsl */ `
uniform vec3 uColor, uDeep;
uniform float uTime, uTurn, uScale, uOpacity, uGlow, uLight, uEdge, uAspect;
varying vec2 vUv;
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + 1.0), f.x), f.y);
}
float fbm2(vec2 p) {
  float sum = 0.0, weight = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += weight * noise2(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    weight *= 0.5;
  }
  return sum;
}
void main() {
  // about the opening's middle, the inner folds turning faster than the outer, so the mist winds in on itself
  vec2 p = (vUv - vec2(0.5, 0.5)) * vec2(1.0, uAspect);
  float r = length(p), angle = atan(p.y, p.x) + uTime * uTurn * (1.0 + 1.6 / (1.0 + 6.0 * r));
  vec2 wound = vec2(cos(angle), sin(angle)) * r * uScale;
  vec2 bend = vec2(fbm2(wound + uTime * 0.03), fbm2(wound + 5.2 - uTime * 0.02));
  float folds = fbm2(wound * 1.4 + bend * 2.2);
  vec3 colour = mix(uDeep, uColor, smoothstep(0.25, 0.8, folds)) * (uLight + uGlow);
  float edge = smoothstep(0.0, uEdge, vUv.x) * smoothstep(1.0, 1.0 - uEdge, vUv.x) * smoothstep(1.0, 1.0 - uEdge, vUv.y);
  gl_FragColor = vec4(colour, uOpacity * edge * (0.75 + 0.25 * folds));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * Creates a veil of swirling mist filling a round-headed opening, standing on its threshold at the origin and facing +z (place
 * its `mesh`). Call `update(seconds, light)` each frame: the clock turns it, and `light` (0 to 1, the scene's light on it) dims it
 * at night unless it has a glow of its own.
 *
 * @param {object} [options]
 * @param {number} [options.width=PORTAL_VEIL_DEFAULTS.width] - Metres between the jambs.
 * @param {number} [options.height=PORTAL_VEIL_DEFAULTS.height] - Metres from the threshold to the crown.
 * @param {number[]} [options.color] - The mist's lit folds, linear RGB.
 * @param {number[]} [options.deep] - Its depths, linear RGB.
 * @param {number} [options.glow] - Light of its own.
 * @param {number} [options.opacity] - How much it hides at its thickest.
 * @param {number} [options.turn] - Radians a second it turns.
 * @param {number} [options.scale] - Swirls across the opening.
 * @param {number} [options.edge] - The share over which it thins at its edges.
 * @param {THREE.Object3D | null} [options.parent=null] - Where to add the mesh.
 * @returns {{ mesh: THREE.Mesh, update: (seconds: number, light?: number) => void, dispose: () => void }}
 */
export function createPortalVeil(options = {}) {
  const look = { ...PORTAL_VEIL_LOOK, ...options },
    width = options.width ?? PORTAL_VEIL_DEFAULTS.width,
    height = Math.max(options.height ?? PORTAL_VEIL_DEFAULTS.height, width / 2),
    arrays = portalVeilArrays({ width, height }),
    geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(arrays.position, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(arrays.uv, 2));
  geometry.setIndex(new THREE.BufferAttribute(arrays.index, 1));
  geometry.computeBoundingSphere();
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Vector3(...look.color) },
      uDeep: { value: new THREE.Vector3(...look.deep) },
      uTime: { value: 0 },
      uTurn: { value: look.turn },
      uScale: { value: look.scale },
      uOpacity: { value: look.opacity },
      uGlow: { value: look.glow },
      uLight: { value: 1 },
      uEdge: { value: look.edge },
      uAspect: { value: height / width },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = false;
  if (options.parent) options.parent.add(mesh);
  return {
    mesh,
    update: (seconds, light = 1) => {
      material.uniforms.uTime.value = seconds;
      material.uniforms.uLight.value = light;
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
