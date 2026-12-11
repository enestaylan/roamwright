import * as THREE from 'three';
import { geometryOf } from '../geometry/builder.js';
import { NO_ANIMAL_OPTIONS } from '../geometry/animal-options.js';
import { HABITS, SEAT, WITHERS, anatomy, buildOf, headMatrix, horseParts, jointsAt } from '../geometry/animal-horse-body.js';
import { bindRig, makeRig } from '../motion/quadruped.js';

/**
 * A horse on its own skeleton, with a saddle, its cloth and a bridle when it is ridden: a near and a far skin for one mesh
 * (`horsePose` of motion/animal-bearing.js shows the one that suits the distance), and the rig that moves it.
 * @param {THREE.Material | null} material The skin's material; null for a horse that is only posed and cast, never drawn.
 * @param {number | number[] | null} hex Its coat's colour (sRGB hex, or linear [r, g, b]); null for a coded coat (`codedCoat`).
 * @param {number} [cloth] The saddle cloth's colour (sRGB hex).
 * @param {boolean} [tack] Saddled and bridled.
 * @param {string} [build] Its build's name (`buildOf` of geometry/animal-horse-body.js).
 * @param {boolean | number} [marked] With the white socks and blaze its colour gives it; a number picks which.
 * @param {number[]} [detail] The two skins' levels of detail, [near, far] (0 far, 1 between, 2 near).
 * @param {object[] | null} [parts] The two skins' arrays, if a pool's workers built them (`horseParts`).
 * @param {import('../geometry/animal-options.js').AnimalKitOptions} [options]
 * @param {number | null} [barding] Its armour's colour (sRGB hex), when it is a barded warhorse (`horseParts`).
 * @returns {{ mesh: THREE.SkinnedMesh, rig: object, near: THREE.BufferGeometry, far: THREE.BufferGeometry, seat: number, s: Float32Array }}
 *   seat: how high its rider sits, metres; s: the channels of its bearing.
 */
function rigHorse(
  material,
  hex,
  cloth = 0x6a2a26,
  tack = true,
  build = 'riding',
  marked = true,
  detail = [2, 0],
  parts = null,
  options = NO_ANIMAL_OPTIONS,
  barding = null,
) {
  const p = buildOf(build, options),
    K = WITHERS * p.size,
    A = anatomy(p),
    HM = headMatrix(A, K),
    { joints, feet } = jointsAt(A, p, K, (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(HM).toArray()),
    rig = makeRig(joints, feet, HABITS),
    skin = (k, q) => geometryOf(parts?.[k] || horseParts(hex, cloth, tack, p, q, marked, options, barding)),
    near = skin(0, detail[0]),
    far = detail[1] === detail[0] ? near : skin(1, detail[1]),
    mesh = new THREE.SkinnedMesh(near, material);
  bindRig(mesh, rig);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.1, 0.2).multiplyScalar(Math.max(1, p.size)), 2.6 * Math.max(1, p.size));
  return { mesh, rig, near, far, seat: SEAT * K, s: new Float32Array(6) };
}

export { rigHorse };
