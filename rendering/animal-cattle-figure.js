import * as THREE from 'three';
import { NO_ANIMAL_OPTIONS, animalNoise, presetOf } from '../geometry/animal-options.js';
import { hideOf } from '../geometry/animal-cattle-coat.js';
import { CATTLE_BUILDS, GRAZE_BEND, HABITS, anatomy, cattleMesh, headMatrix, jointsAt, withersOf } from '../geometry/animal-cattle-body.js';
import { bindRig, makeRig } from '../motion/quadruped.js';

/**
 * A beast of the cattle kind on its own skeleton (a cow, an ox, a sheep, or a world's own build): a near and a far skin for one
 * mesh, and the rig that moves it; `horsePose` (motion/animal-bearing.js) gives it its bearing. The mesh has no material: it is
 * only posed and cast (motion/animal-cattle-cast.js, motion/animal-herd-cast.js), never drawn itself.
 * @param {string} [build] Its build's name: the world's own (`options.cattleBuilds`), else the kit's (`CATTLE_BUILDS`), else a cow.
 * @param {number[]} [detail] The two skins' levels of detail, [near, far] (0 far, 1 between, 2 near).
 * @param {import('../geometry/animal-options.js').AnimalKitOptions} [options]
 * @returns {{ mesh: THREE.SkinnedMesh, rig: object, near: object, far: object, s: Float32Array, grazeBend: number[] }}
 *   near, far: the skins' arrays; s: the channels of its bearing; grazeBend: how its neck and head bend to graze.
 */
function buildCattle(build = 'cow', detail = [2, 0], options = NO_ANIMAL_OPTIONS) {
  const kind = presetOf(build, options.cattleBuilds, CATTLE_BUILDS, 'cow'),
    { vnoise } = animalNoise(options),
    { hide, bare } = kind.coat ? kind.coat(kind, vnoise) : hideOf(kind, vnoise),
    p = { ...kind, hide, bareHide: bare },
    K = withersOf(p),
    A = anatomy(p),
    HM = headMatrix(A, K, p.dip),
    { joints, feet } = jointsAt(A, p, K, (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(HM).toArray()),
    rig = makeRig(joints, feet, HABITS),
    near = cattleMesh(p, detail[0], vnoise),
    far = detail[1] === detail[0] ? near : cattleMesh(p, detail[1], vnoise),
    mesh = new THREE.SkinnedMesh(near);
  bindRig(mesh, rig);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0.1), 2.4);
  return { mesh, rig, near, far, s: new Float32Array(6), grazeBend: p.grazeBend ?? GRAZE_BEND };
}

export { buildCattle };
