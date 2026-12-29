/**
 * A gateway's veil (`createPortalVeil`): a round-headed wall of mist that fills an arch and swirls about its middle, slowly and
 * for ever: a sealed gate into another realm, a wizard's veil, a door made of weather. Or (`kind: 'water'`) a wall of standing
 * water held back in the opening by a power: a river or a sea stopped where it stands, deep and dark at its foot, lit from a
 * surface above by threads of light that drift across it, silt hanging in it, and a skin that runs slowly down its face.
 * With `curl` its top leans over, as a wave's does before it breaks; several, one behind another, are a wave of mist. One draw, no texture.
 *
 * ```js
 * const veil = createPortalVeil({ width: 2.4, height: 3.2 });
 * scene.add(veil.mesh);
 * veil.update(seconds);
 * ```
 *
 * @level part
 * @need a magic gate that is filled with mist or standing water
 * @module
 */

import * as THREE from 'three';
import { PORTAL_VEIL_DEFAULTS, portalVeilArrays } from '../../geometry/rooms/portal-veil.js';
import { driftNoiseGLSL } from '../materials/drift-noise-glsl.js';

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

/** Default look of a wall of standing water (`kind: 'water'`). Colours are linear RGB. */
export const PORTAL_WATER_LOOK = Object.freeze({
  color: Object.freeze([0.1, 0.2, 0.17]), // the water as the light from above shows it, high on the wall
  deep: Object.freeze([0.012, 0.028, 0.03]), // at its foot, where none comes
  glow: 0, // light of its own
  opacity: 0.97, // nearly nothing shows through it
  flow: 0.06, // metres a second its skin runs down its face
  scale: 1.6, // threads of light across a metre
  edge: 0.035, // metres of the bright rim where it meets the stone of the opening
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
${driftNoiseGLSL}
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

// The water's wall is measured in metres (vMetres: across from the middle, up from the threshold), so its threads of light,
// silt and skin keep their size whatever the opening's.
const waterVertexShader = /* glsl */ `
varying vec2 vUv, vMetres;
void main() {
  vUv = uv;
  vMetres = vec2(position.x, position.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const waterFragmentShader = /* glsl */ `
uniform vec3 uColor, uDeep;
uniform float uTime, uScale, uOpacity, uGlow, uLight, uEdge, uFlow, uHeight, uHalf;
varying vec2 vUv, vMetres;
${driftNoiseGLSL}
// a ridge where the noise crosses its middle: two of them drifting against each other make the net light draws through water
float ridge(vec2 p) { return 1.0 - abs(2.0 * noise2(p) - 1.0); }
void main() {
  vec2 m = vMetres;
  float up = clamp(m.y / uHeight, 0.0, 1.0);
  // the body: the light from the surface above reaches its upper part, its foot stays dark
  vec3 body = mix(uDeep, uColor, 0.08 + 0.92 * pow(up, 1.7));
  // threads of light from that moving surface, netted across the face and strongest high up
  vec2 c = m * uScale;
  float net = ridge(c + vec2(uTime * 0.13, uTime * 0.05)) * ridge(c * 1.37 + vec2(-uTime * 0.09, uTime * 0.07) + 4.3);
  float threads = smoothstep(0.8, 0.97, net);
  threads *= 1.0 - smoothstep(0.0, 1.2, fwidth(c.x) * 6.0); // gone where they would shimmer, far off
  vec3 colour = body + uColor * threads * (0.2 + 2.2 * up * up);
  // the skin running slowly down the face: fine streaks that catch the light as they pass
  float skin = noise2(vec2(m.x * 11.0, (m.y + uTime * uFlow) * 1.6)) * noise2(vec2(m.x * 23.0 + 7.0, (m.y + uTime * uFlow * 1.4) * 2.6));
  colour += uColor * smoothstep(0.35, 0.7, skin) * (0.06 + 0.12 * up);
  // silt hanging in it: a mote in some cells of a 12 cm grid, drifting slowly up
  vec2 cell = (m + vec2(0.0, uTime * 0.012)) / 0.12, home = floor(cell);
  float h = hash2(home), mote = 0.0;
  if (h > 0.82) {
    vec2 at = vec2(hash2(home + 3.7), hash2(home + 9.1)) * 0.6 + 0.2;
    float d = length(fract(cell) - at), w = max(fwidth(cell.x), 0.02);
    mote = (1.0 - smoothstep(0.05, 0.05 + w, d)) * (0.4 + 0.6 * hash2(home + 1.3));
  }
  colour += uColor * mote * 0.35;
  // murk stirred up along the threshold
  colour = mix(colour, uDeep * 1.6 + vec3(0.02, 0.016, 0.01), (1.0 - smoothstep(0.0, 0.35, m.y)) * 0.6);
  // a bright rim where the water meets the stone of the jambs and the arch, the face bending to it
  float inset = uHalf * min(vUv.x, 1.0 - vUv.x) * 2.0, rim = min(inset, uHeight * (1.0 - vUv.y));
  colour += uColor * (1.0 - smoothstep(0.0, uEdge, rim)) * (0.3 + 0.6 * up);
  colour *= uLight + uGlow;
  gl_FragColor = vec4(colour, uOpacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Leans it over: the higher the more, and its crest a little down.
function curled(position, height, curl) {
  for (let i = 0; i < position.length; i += 3) {
    const share = position[i + 1] / height;
    position[i + 1] = height * (share - 0.12 * share ** 6);
    position[i + 2] += curl * share ** 2.2;
  }
}

/**
 * Creates a veil of swirling mist (or a wall of standing water) filling a round-headed opening, standing on its threshold at the origin and facing +z (place
 * its `mesh`). Call `update(seconds, light)` each frame: the clock turns it, and `light` (0 to 1, the scene's light on it) dims it
 * at night unless it has a glow of its own.
 *
 * @param {object} [options]
 * @param {number} [options.width=PORTAL_VEIL_DEFAULTS.width] - Metres between the jambs.
 * @param {number} [options.height=PORTAL_VEIL_DEFAULTS.height] - Metres from the threshold to the crown.
 * @param {'mist'|'water'} [options.kind='mist'] - Swirling mist ({@link PORTAL_VEIL_LOOK}), or a wall of standing water
 *   ({@link PORTAL_WATER_LOOK}): the defaults of the look options below follow it.
 * @param {number[]} [options.color] - The mist's lit folds, linear RGB (the water's lit upper part).
 * @param {number[]} [options.deep] - Its depths, linear RGB (the water's dark foot).
 * @param {number} [options.glow] - Light of its own.
 * @param {number} [options.opacity] - How much it hides at its thickest.
 * @param {number} [options.turn] - Radians a second it turns (mist).
 * @param {number} [options.flow] - Metres a second the water's skin runs down its face (water).
 * @param {number} [options.scale] - Swirls across the opening (mist), or threads of light across a metre (water).
 * @param {number} [options.edge] - The share over which it thins at its edges (mist), or metres of the bright rim where the
 *   water meets the stone (water).
 * @param {number} [options.curl=0] - How far its top leans over towards +z, metres, as a wave's does that is about to break; under 0, to its back.
 * @param {THREE.Object3D | null} [options.parent=null] - Where to add the mesh.
 * @returns {{ mesh: THREE.Mesh, update: (seconds: number, light?: number) => void, dispose: () => void }}
 */
export function createPortalVeil(options = {}) {
  const water = options.kind === 'water',
    look = { ...(water ? PORTAL_WATER_LOOK : PORTAL_VEIL_LOOK), ...options },
    width = options.width ?? PORTAL_VEIL_DEFAULTS.width,
    height = Math.max(options.height ?? PORTAL_VEIL_DEFAULTS.height, width / 2),
    arrays = portalVeilArrays({ width, height }),
    geometry = new THREE.BufferGeometry();
  if (options.curl) curled(arrays.position, height, options.curl);
  geometry.setAttribute('position', new THREE.BufferAttribute(arrays.position, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(arrays.uv, 2));
  geometry.setIndex(new THREE.BufferAttribute(arrays.index, 1));
  geometry.computeBoundingSphere();
  const uniforms = {
    uColor: { value: new THREE.Vector3(...look.color) },
    uDeep: { value: new THREE.Vector3(...look.deep) },
    uTime: { value: 0 },
    uScale: { value: look.scale },
    uOpacity: { value: look.opacity },
    uGlow: { value: look.glow },
    uLight: { value: 1 },
    uEdge: { value: look.edge },
  };
  if (water) Object.assign(uniforms, { uFlow: { value: look.flow }, uHeight: { value: height }, uHalf: { value: width / 2 } });
  else Object.assign(uniforms, { uTurn: { value: look.turn }, uAspect: { value: height / width } });
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: water ? waterVertexShader : vertexShader,
    fragmentShader: water ? waterFragmentShader : fragmentShader,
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
