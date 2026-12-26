/**
 * Hands that open and close, one or a hundred at a draw: a giant's that reach out of the sea, a statue's that wakes, the dead's in a crypt. They
 * are the engine's sculpted hand and arm (hand-part.js, arm-part.js), bent on the graphics card from one grip to another, so that a finger
 * turns at its joints and keeps its length.
 *
 * ```js
 * import { Matrix4, Scene } from 'three';
 * import { createOpeningHands } from 'roamwright/rendering/effects/opening-hands.js';
 *
 * const scene = new Scene();
 * const hands = createOpeningHands({ count: 2, color: 0x7d8f86, arm: { gaunt: 0.5 }, parent: scene });
 * const place = new Matrix4().makeScale(90, 90, 90); // as tall as a tower
 * function frame(seconds) {
 *   for (let i = 0; i < 2; i++) hands.set(i, place.setPosition(i * 40, 0, 0), 0.5 + 0.5 * Math.sin(seconds + i));
 * }
 * ```
 *
 * @level part
 * @need hands that open or close by themselves, a giant's or a statue's, many at one draw
 * @module
 */
import * as THREE from 'three';
import { GeometryBuilder } from '../../geometry/builder/builder.js';
import { arm as armPart } from '../../geometry/people/arm-part.js';
import { hand as handPart } from '../../geometry/people/hand-part.js';

const UPRIGHT = new THREE.Matrix4().makeRotationX(-Math.PI / 2), // a hand reaches along z: here its fingers point up and its palm looks to +z
  vector = new THREE.Vector3();

// The arm and its hand at one grip, their wrist at the origin.
function reaching(grip, side, { hand, arm, color, detail }) {
  const into = new GeometryBuilder(),
    told = { skin: color, side, detail },
    wrist = new THREE.Matrix4();
  if (arm) {
    const { at } = armPart(new GeometryBuilder(), { ...told, ...arm }).wrist;
    vector.setFromMatrixPosition(at).negate();
    wrist.makeTranslation(vector.x, vector.y, vector.z);
    const joints = armPart(into, { ...told, ...arm, at: UPRIGHT.clone().multiply(wrist) });
    handPart(into, { ...told, ...hand, at: joints.wrist.at, fits: joints.wrist, grip });
  } else handPart(into, { ...told, ...hand, at: UPRIGHT.clone(), grip });
  return into.build();
}

/**
 * The shape of one, bent from a grip to another by way of a third: what `createOpeningHands` draws.
 *
 * @param {object} [options] `closed`, `through`, `open`, `hand`, `arm`, `color`, `detail` and `side`, as `createOpeningHands` takes them.
 * @returns {THREE.BufferGeometry} The closed hand, with where each corner is bound for: `bendTo` and `bendToNormal` when it is open, `bendBy`
 *   and `bendByNormal` what draws it out of the straight way there.
 */
export function openingHandGeometry({
  closed = 0.012,
  through = 'cradle',
  open = 'spread',
  hand = {},
  arm = null,
  color = 0xb9846b,
  detail = 0,
  side = 'right',
} = {}) {
  const [from, by, to] = [closed, through, open].map(grip => reaching(grip, side, { hand, arm, color, detail }));
  for (const name of ['position', 'normal']) {
    const [a, b, c] = [from, by, to].map(geometry => geometry.attributes[name].array),
      over = Float32Array.from(b, (value, i) => 2 * value - (a[i] + c[i]) / 2), // so that half the way it is just as `through` holds it
      tail = name === 'normal' ? 'Normal' : '';
    from.setAttribute(`bendBy${tail}`, new THREE.BufferAttribute(over, 3));
    from.setAttribute(`bendTo${tail}`, new THREE.BufferAttribute(Float32Array.from(c), 3));
  }
  by.dispose();
  to.dispose();
  return from;
}

const BEND_DECLARED = /* glsl */ `
attribute vec3 bendBy, bendTo, bendByNormal, bendToNormal;
attribute float handOpen;
varying vec3 vRest;
vec3 bendWay(vec3 from, vec3 by, vec3 to) {
  float t = clamp(handOpen, 0.0, 1.0), s = 1.0 - t;
  return s * s * from + 2.0 * s * t * by + t * t * to;
}
#include <common>`;

const VEINS_DECLARED = /* glsl */ `
uniform vec3 uVein;
uniform vec4 uVeins; // how many, how far they wind on in a metre, how wide, how bright
varying vec3 vRest;
#include <common>`;

// Strands that wind up the arm and run out at the fingers' ends, as light does in a stone that lets it through.
const VEINS = /* glsl */ `
#include <emissivemap_fragment>
if (uVeins.w > 0.0) {
  float round = atan(vRest.x, vRest.z) / 6.2831853 + vRest.y * uVeins.y,
    wander = 0.07 * sin(vRest.y * 37.0 + 5.0 * sin(vRest.x * 41.0)) + 0.035 * sin(vRest.y * 91.0 + vRest.z * 60.0),
    off = abs(fract((round + wander) * uVeins.x) - 0.5),
    strand = smoothstep(uVeins.z, uVeins.z * 0.25, off) * (1.0 - smoothstep(-0.02, 0.05, vRest.y)),
    ends = smoothstep(0.13, 0.19, vRest.y) * 0.7;
  totalEmissiveRadiance += uVein * uVeins.w * max(strand, ends);
}`;

/**
 * Makes them. Each stands with its wrist at its own place's origin, its fingers up and its palm to +z, as large as a grown person's hand: the
 * place says how large it really is.
 *
 * @param {object} [options]
 * @param {number} [options.count=1] How many there are.
 * @param {string | number} [options.closed=0.012] The grip they close to, as `hand` takes it: a word, or half the thickness of what is held.
 * @param {string | number} [options.through='cradle'] The grip they pass halfway.
 * @param {string | number} [options.open='spread'] And the one they open to.
 * @param {object} [options.hand] What else the hand is told: `build`, `age`, `fingers`, `nail`.
 * @param {object | null} [options.arm=null] What an arm under it is told (`long`, `bend`, `gaunt`), `{}` for one as it is; without one there is
 *   only the hand.
 * @param {number} [options.color=0xb9846b] What they are of.
 * @param {THREE.Material} [options.material] A lit material of the world's own that shows a geometry's colours; it is bent and veined too.
 * @param {number} [options.emissive=0] What they shine with all over; `material.emissive` changes it.
 * @param {{ color?: number, count?: number, winds?: number, wide?: number, bright?: number } | null} [options.veins=null] Strands of light that
 *   wind up them to the fingers' ends: how many, how often round in a metre of arm, how wide (a share of the space between), how bright.
 * @param {boolean} [options.pairs=false] Every other one is a left hand.
 * @param {number} [options.detail=0] 0 close by, 1 across a street, 2 far.
 * @param {string} [options.name='Opening hands'] What the meshes are called.
 * @param {THREE.Object3D | null} [options.parent=null] What they are added to.
 * @returns {{ group: THREE.Group, meshes: THREE.InstancedMesh[], material: THREE.Material, set: (i: number, place: THREE.Matrix4, open: number) => void, shine: (bright: number) => void, dispose: () => void }}
 *   `set` puts one at its place, open from 0 to 1; `shine` says how bright the veins are now.
 */
export function createOpeningHands({
  count = 1,
  closed,
  through,
  open,
  hand,
  arm = null,
  color = 0xb9846b,
  material = new THREE.MeshLambertMaterial({ vertexColors: true }),
  emissive = 0,
  veins = null,
  pairs = false,
  detail = 0,
  name = 'Opening hands',
  parent = null,
} = {}) {
  const lit = { color: 0xffffff, count: 7, winds: 1.6, wide: 0.12, bright: 1, ...veins },
    uVeins = { value: new THREE.Vector4(lit.count, lit.winds, lit.wide, veins ? lit.bright : 0) },
    uVein = { value: new THREE.Color(lit.color) },
    group = new THREE.Group(),
    kinds = pairs ? ['right', 'left'] : ['right'];
  material.emissive?.set(emissive);
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { uVeins, uVein });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', BEND_DECLARED)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(bendWay(normal, bendByNormal, bendToNormal));')
      .replace('#include <begin_vertex>', 'vec3 transformed = bendWay(position, bendBy, bendTo);\nvRest = bendTo;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', VEINS_DECLARED)
      .replace('#include <emissivemap_fragment>', VEINS);
  };
  material.customProgramCacheKey = () => 'opening-hands';
  const meshes = kinds.map((side, nth) => {
    const geometry = openingHandGeometry({ closed, through, open, hand, arm, color, detail, side }),
      own = Math.max(1, Math.ceil((count - nth) / kinds.length)),
      mesh = new THREE.InstancedMesh(geometry, material, own);
    geometry.setAttribute('handOpen', new THREE.InstancedBufferAttribute(new Float32Array(own), 1).setUsage(THREE.DynamicDrawUsage));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false; // they go wherever they are put
    mesh.name = name;
    group.add(mesh);
    return mesh;
  });
  parent?.add(group);
  return {
    group,
    meshes,
    material,
    set(i, place, share) {
      const mesh = meshes[i % kinds.length],
        at = Math.floor(i / kinds.length),
        { handOpen } = mesh.geometry.attributes;
      mesh.setMatrixAt(at, place);
      mesh.instanceMatrix.needsUpdate = true;
      handOpen.setX(at, share);
      handOpen.needsUpdate = true;
    },
    shine(bright) {
      uVeins.value.w = bright;
    },
    dispose() {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
      material.dispose();
      group.removeFromParent();
    },
  };
}
