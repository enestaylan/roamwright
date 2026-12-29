/**
 * Dogs, wolves, foxes and their kin as figures that stand near the visitor: skinned meshes on a skeleton that a gait or a pose can
 * move.
 *
 * ```js
 * const dog = buildCanineAtOnce({ breed: 'wolf', h: 0.9 }, material);
 * scene.add(dog.group); // `dog.rig` is what a gait or a pose moves
 * ```
 *
 * @level whole
 * @need a dog, a wolf or a fox near the visitor that walks, sits and lies down
 * @module
 */

import * as THREE from 'three';
import { SHAPES } from '../../geometry/animals/animal-shapes.js';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { NO_ANIMAL_OPTIONS } from '../../geometry/animals/animal-options.js';
import { canineBodies, canineRig } from '../../geometry/animals/canine-body.js';
import { canineEyeLost } from '../../geometry/animals/canine-face.js';
import { BONE, bindRig } from '../../motion/animals/quadruped-rig.js';

// ════════════════════════════════════════════════════════════════════════
//  A canine, built on the four-legged skeleton (motion/animals/quadruped-rig.js): a wolf, a herding dog, a lapdog, a cur, a cat, a bear,
//  each from its breed's numbers (geometry/animals/animal-canine-breeds.js). Its body is built in geometry/animals/canine-body.js (on a
//  pool's workers where it can be); here it is put together on its skeleton.
// ════════════════════════════════════════════════════════════════════════

const SET_IN = 0.82; // how far out from its ball's middle a burning pupil lies, against a pupil's own place: its front is just under the lids

// Eyes that burn: a lit point in each eyeball, where its pupil is, on layer 1 for a bloom pass to catch at night. It turns with the ball.
function burningEyes(look, pupils, { bones }, joints) {
  const iris = [look.glow].flat();
  pupils.forEach(({ at, r: radius }, i) => {
    if (canineEyeLost(look, i ? 1 : -1)) return;
    const own = joints[BONE.eyeL + i] !== joints[BONE.head]; // a kin without eye bones has them on its head
    const mesh = new THREE.Mesh(
      SHAPES.sph,
      new THREE.MeshBasicMaterial({ color: new THREE.Color(iris[i % iris.length]).multiplyScalar(2.2) }),
    );
    mesh.position.fromArray(at.map((v, c) => (v - joints[BONE.eyeL + i][c]) * (own ? SET_IN : 1)));
    mesh.scale.setScalar(2 * radius); // a full eyeball here would shine through the lids of an almond eye
    mesh.layers.set(1);
    bones[BONE.eyeL + i].add(mesh);
  });
}

/**
 * A canine of the breed its look names, as a figure: a near and a far mesh on one skeleton (the far one hidden; a caller shows
 * the one that suits the distance), and the rig that moves it (`caninePose` of motion/animals/animal-canine-bearing.js).
 * Start with `wolf`, `hound` (a drop-eared scent hound) or `streetDog`. Set `c1` for the coat, `c2` for the saddle
 * and `c3` for pale markings (sRGB hex). A look can override breed traits such as `muzzle`, `jowl` or `agouti` (0–1 for
 * banded guard hairs). A world's own breeds are kinds it tells with `defineKind('creature', …)`.
 * @param {{ breed?: string, h?: number, c1?: number, c2?: number, c3?: number, glow?: number | number[], blind?: number | number[] }} look Its look: its breed and colours
 *   (`canineBodies`), its height against its breed's (h), and the colours of eyes that burn, if they do (glow, sRGB hex, one or
 *   one an eye). `blind` names a side sign (-1 left, +1 right), or both in an array, whose sockets stay closed.
 * @param {THREE.Material} material The skins' material, which reads the colours and tags of the arrays' vertices.
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} options The world's breeds and girth.
 * @param {object[]} bodies The meshes' arrays, [far, near], as `canineWork` gives them: a worker shapes them, or the page in steps.
 * @returns {{ group: THREE.Group, hi: THREE.SkinnedMesh, lo: THREE.SkinnedMesh, rig: object }}
 */
function buildCanine(look, material, options, bodies) {
  const { rig, pupils, joints } = canineRig(look, options),
    group = new THREE.Group(),
    near = new THREE.SkinnedMesh(geometryOf(bodies[1]), material),
    far = new THREE.SkinnedMesh(geometryOf(bodies[0]), material);
  bindRig(near, rig, [far]);
  for (const mesh of [near, far]) {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0.2), 2.8);
    group.add(mesh);
  }
  far.visible = false;
  if (look.glow !== undefined) burningEyes(look, pupils, rig, joints);
  group.scale.setScalar((look.h || 1) * (options.canineGirth ?? 1));
  return { group: group, hi: near, lo: far, rig };
}

/**
 * `buildCanine` with its bodies shaped here and now, where nothing waits for a frame: a test, an example, a tool.
 *
 * @param {object} L The animal's look, as `buildCanine` takes it.
 * @param {import('three').Material} material What it is drawn with.
 * @param {object} [options] As for `buildCanine`.
 * @returns {object} What `buildCanine` returns. Shaping takes long enough to be seen as a stutter, so a page that is being walked
 *   through takes `buildCanine` with bodies a worker made.
 */
const buildCanineAtOnce = (L, material, options = NO_ANIMAL_OPTIONS) =>
  buildCanine(L, material, options, canineBodies(L, undefined, options));

export { buildCanine, buildCanineAtOnce };
