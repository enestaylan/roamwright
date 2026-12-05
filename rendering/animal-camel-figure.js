import * as THREE from 'three';
import { NO_ANIMAL_OPTIONS, animalNoise } from '../geometry/animal-options.js';
import { GRAZE_BEND, HABITS, WITHERS, camelMesh, headMatrix, jointsAt } from '../geometry/animal-camel-body.js';
import { bindRig, makeRig } from '../motion/quadruped.js';

/**
 * A camel on its own skeleton: a near and a far skin for one mesh, and the rig that moves it; `horsePose`
 * (motion/animal-bearing.js) gives it its bearing. The mesh has no material: it is only posed and cast
 * (motion/animal-herd-cast.js), never drawn itself.
 * @param {number[]} [detail] The two skins' levels of detail, [near, far] (0 far, 1 between, 2 near).
 * @param {boolean} [packed] Carrying a caravan's load.
 * @param {import('../geometry/animal-options.js').AnimalKitOptions} [options] The world's noise and the load's colours.
 * @returns {{ mesh: THREE.SkinnedMesh, rig: object, near: object, far: object, s: Float32Array, grazeBend: number[] }}
 */
function buildCamel(detail = [2, 0], packed = false, options = NO_ANIMAL_OPTIONS) {
  const K = WITHERS,
    { vnoise } = animalNoise(options),
    HM = headMatrix(K),
    { joints, feet } = jointsAt(K, (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(HM).toArray()),
    rig = makeRig(joints, feet, HABITS),
    near = camelMesh(detail[0], packed, vnoise, options.camelPack),
    far = detail[1] === detail[0] ? near : camelMesh(detail[1], packed, vnoise, options.camelPack),
    mesh = new THREE.SkinnedMesh(near);
  bindRig(mesh, rig);
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.3, 0.2), 2.6);
  return { mesh, rig, near, far, s: new Float32Array(6), grazeBend: GRAZE_BEND };
}

export { buildCamel };
