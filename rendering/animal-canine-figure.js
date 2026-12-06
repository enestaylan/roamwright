import * as THREE from 'three';
import { SHAPES } from '../geometry/animal-shapes.js';
import { geometryOf } from '../geometry/builder.js';
import { NO_ANIMAL_OPTIONS } from '../geometry/animal-options.js';
import { WITHERS, canineBodies, canineRig } from '../geometry/animal-canine-body.js';
import { canineEyeLost } from '../geometry/animal-canine-head.js';
import { BONE, bindRig } from '../motion/quadruped.js';

// ════════════════════════════════════════════════════════════════════════
//  A canine, built on the four-legged skeleton (motion/quadruped.js): a wolf, a herding dog, a lapdog, a cur, a cat, a bear,
//  each from its breed's numbers (geometry/animal-canine-breeds.js). Its body is built in geometry/animal-canine-body.js (on a
//  pool's workers where it can be), its head in geometry/animal-canine-head.js; here it is put together on its skeleton.
// ════════════════════════════════════════════════════════════════════════

// Eyes that burn: a pair of lit points on the head's bone, where the head's plan sets its pupils (geometry/animal-canine-head.js),
// on layer 1 for a bloom pass to catch at night.
function burningEyes(L, H, HM, headBone, joints) {
  const iris = [L.glow].flat(),
    { ball, eye } = H,
    g = new THREE.Group();
  [-1, 1].forEach((s, i) => {
    if (canineEyeLost(L, s)) return;
    const at = new THREE.Vector3(s * (ball.x + ball.pupilAt[0]), eye[1], eye[2] + ball.pupilAt[1]).applyMatrix4(HM),
      m = new THREE.Mesh(SHAPES.sph, new THREE.MeshBasicMaterial({ color: new THREE.Color(iris[i % iris.length]).multiplyScalar(2.2) }));
    m.position.set(at.x - joints[BONE.head][0], at.y - joints[BONE.head][1], at.z - joints[BONE.head][2]);
    m.scale.setScalar(0.02 * H.size * WITHERS);
    m.layers.set(1);
    g.add(m);
  });
  headBone.add(g);
}

/**
 * A canine of the breed its look names, as a figure: a near and a far mesh on one skeleton (the far one hidden; a caller shows
 * the one that suits the distance), and the rig that moves it (`caninePose` of motion/animal-canine-bearing.js).
 * @param {{ breed?: string, h?: number, glow?: number | number[], blind?: number | number[] }} L Its look: its breed and colours
 *   (`canineBodies`), its height against its breed's (h), and the colours of eyes that burn, if they do (glow, sRGB hex, one or
 *   one an eye). `blind` names a side sign (-1 left, +1 right), or both in an array, whose sockets stay closed.
 * @param {THREE.Material} material The skins' material, which reads the colours and tags of the arrays' vertices.
 * @param {import('../geometry/animal-options.js').AnimalKitOptions} [options] The world's breeds and girth.
 * @param {object[]} [bodies] The meshes' arrays, [far, near], if a pool's workers built them (`canineBodies`).
 * @returns {{ group: THREE.Group, hi: THREE.SkinnedMesh, lo: THREE.SkinnedMesh, rig: object }}
 */
function buildCanine(L, material, options = NO_ANIMAL_OPTIONS, bodies = canineBodies(L, undefined, undefined, options)) {
  const { rig, H, HM, joints } = canineRig(L, options),
    g = new THREE.Group(),
    hi = new THREE.SkinnedMesh(geometryOf(bodies[1]), material),
    lo = new THREE.SkinnedMesh(geometryOf(bodies[0]), material),
    skeleton = bindRig(hi, rig);
  lo.bind(skeleton, hi.bindMatrix);
  for (const m of [hi, lo]) {
    m.castShadow = m.receiveShadow = true;
    m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0.2), 2.8);
    g.add(m);
  }
  lo.visible = false;
  if (L.glow !== undefined) burningEyes(L, H, HM, rig.bones[BONE.head], joints);
  g.scale.setScalar((L.h || 1) * (options.canineGirth ?? 1));
  return { group: g, hi, lo, rig };
}

export { buildCanine };
