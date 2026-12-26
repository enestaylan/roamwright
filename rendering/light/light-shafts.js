/**
 * Shafts of light that stream from one place, soft at their sides and fading as they go: from the palm of a hand, a lamp that is a wonder, a
 * gate, a gem. As tongues they burn along what they stand on, as fire does. Many such bundles are one draw.
 *
 * ```js
 * import { Matrix4, Scene } from 'three';
 * import { createLightShafts, shaftsAbout } from 'roamwright/rendering/light/light-shafts.js';
 *
 * const scene = new Scene();
 * const rays = createLightShafts({ shafts: shaftsAbout({ count: 7, long: [4, 7], wide: 0.6, leans: 0.2, colors: [0x76ffad] }), parent: scene });
 * rays.set(0, new Matrix4().makeTranslation(0, 1.2, 0));
 * rays.shine(0.8);
 * ```
 *
 * @level part
 * @need beams of light that stream out of a hand, a lamp, a gem or a gate, or tongues of cold fire along something
 * @module
 */
import * as THREE from 'three';
import { TAU, lerp } from '../../math/numbers/scalar.js';

const SIDES = 10,
  GOLDEN = 2.4, // radians from one to the next, so that no two stand in a row
  up = new THREE.Vector3(0, 1, 0);

/**
 * @typedef {object} LightShaft
 * @property {number[]} from Where it begins, `[x, y, z]` metres.
 * @property {number[]} way Which way it streams.
 * @property {number} long Metres.
 * @property {number} wide Metres across where it is widest.
 * @property {number} color sRGB hex.
 */

/**
 * Shafts set round an upright line: a bundle over a palm, or, with a `rise`, tongues that climb a post.
 *
 * @param {object} [options]
 * @param {number} [options.count=7]
 * @param {number} [options.out=0] How far from the line they begin, metres.
 * @param {number} [options.from=0] The height of the lowest, metres, and `rise` how much higher each next one is.
 * @param {number} [options.rise=0]
 * @param {[number, number]} [options.long=[2, 4]] The shortest and the longest, metres.
 * @param {number} [options.wide=0.4] Metres across.
 * @param {number} [options.leans=0.15] How far they lean outwards, radians.
 * @param {number[]} [options.colors=[0xffffff]] By turns.
 * @returns {LightShaft[]} For `createLightShafts`.
 */
export const shaftsAbout = ({
  count = 7,
  out = 0,
  from = 0,
  rise = 0,
  long = [2, 4],
  wide = 0.4,
  leans = 0.15,
  colors = [0xffffff],
} = {}) =>
  Array.from({ length: count }, (_, i) => {
    const a = i * GOLDEN,
      [x, z] = [Math.cos(a), Math.sin(a)];
    return {
      from: [out * x, from + rise * i, out * z],
      way: [x * Math.sin(leans), Math.cos(leans), z * Math.sin(leans)],
      long: lerp(...long, (i % 4) / 3),
      wide,
      color: colors[i % colors.length],
    };
  });

// A spindle for each: narrow where it begins, widest a third of the way up, nothing at its end.
function spindles(shafts) {
  const position = [],
    normal = [],
    color = [],
    along = [],
    index = [],
    rings = [
      [0, 0.35],
      [0.12, 0.8],
      [0.34, 1],
      [0.7, 0.62],
      [1, 0.03],
    ],
    turn = new THREE.Quaternion(),
    spot = new THREE.Vector3(),
    tint = new THREE.Color();
  for (const { from, way, long, wide, color: hex } of shafts) {
    const first = position.length / 3;
    turn.setFromUnitVectors(up, spot.set(...way).normalize());
    tint.set(hex);
    for (const [share, girth] of rings)
      for (let i = 0; i <= SIDES; i++) {
        const a = (i / SIDES) * TAU,
          half = (wide / 2) * girth;
        spot.set(Math.sin(a) * half, share * long, Math.cos(a) * half).applyQuaternion(turn);
        position.push(spot.x + from[0], spot.y + from[1], spot.z + from[2]);
        spot.set(Math.sin(a), 0, Math.cos(a)).applyQuaternion(turn);
        normal.push(spot.x, spot.y, spot.z);
        color.push(tint.r, tint.g, tint.b);
        along.push(share);
      }
    for (let r = 0; r < rings.length - 1; r++)
      for (let i = 0; i < SIDES; i++) {
        const a = first + r * (SIDES + 1) + i,
          b = a + SIDES + 1;
        index.push(a, a + 1, b + 1, a, b + 1, b);
      }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setAttribute('along', new THREE.Float32BufferAttribute(along, 1));
  geometry.setIndex(index);
  return geometry;
}

const VERTEX = /* glsl */ `
attribute vec3 color;
attribute float along;
varying vec3 vColor;
varying float vLight;
uniform float uBright, uFade;
#include <fog_pars_vertex>
void main() {
  vec4 at = instanceMatrix * vec4(position, 1.0);
  vec4 mvPosition = modelViewMatrix * at;
  vec3 out_ = normalize(normalMatrix * mat3(instanceMatrix) * normal);
  float facing = abs(dot(out_, normalize(-mvPosition.xyz)));
  vColor = color;
  vLight = uBright * facing * facing * smoothstep(0.0, 0.08, along) * pow(1.0 - along, uFade);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FRAGMENT = /* glsl */ `
varying vec3 vColor;
varying float vLight;
#include <fog_pars_fragment>
void main() {
  gl_FragColor = vec4(vColor * vLight, 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/**
 * Makes bundles of them.
 *
 * @param {object} options
 * @param {LightShaft[]} [options.shafts] What one bundle is of; `shaftsAbout()` if not said.
 * @param {number} [options.count=1] How many bundles.
 * @param {number} [options.bright=1] How bright they are; `shine` changes it.
 * @param {number} [options.fade=1.2] How soon they fade on their way: 0 is not at all.
 * @param {string} [options.name='Shafts of light']
 * @param {boolean} [options.fogFades=false] They fade in the world's haze, where its fog knows the define `FOG_FADES`.
 * @param {THREE.Object3D | null} [options.parent=null] What they are added to.
 * @returns {{ mesh: THREE.InstancedMesh, set: (i: number, place: THREE.Matrix4) => void, shine: (bright: number) => void, dispose: () => void }}
 *   `set` puts one bundle at its place.
 */
export function createLightShafts({
  shafts = shaftsAbout(),
  count = 1,
  bright = 1,
  fade = 1.2,
  name = 'Shafts of light',
  fogFades = false,
  parent = null,
} = {}) {
  const uBright = { value: bright },
    material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: { ...(fogFades && THREE.UniformsUtils.clone(THREE.UniformsLib.fog)), uBright, uFade: { value: fade } },
      defines: fogFades ? { FOG_FADES: '' } : {},
      fog: fogFades,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
    mesh = new THREE.InstancedMesh(spindles(shafts), material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; // they go wherever they are put
  mesh.name = name;
  parent?.add(mesh);
  return {
    mesh,
    set(i, place) {
      mesh.setMatrixAt(i, place);
      mesh.instanceMatrix.needsUpdate = true;
    },
    shine(value) {
      uBright.value = value;
      mesh.visible = value > 0;
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
      mesh.dispose();
      mesh.removeFromParent();
    },
  };
}
