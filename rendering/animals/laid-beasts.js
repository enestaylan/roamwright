/**
 * Small animals that do not move: a catch of fish on a bank, spiders hung to dry, a dead toad. Many of a kind are one draw.
 *
 * ```js
 * import { creatureMaterial } from 'roamwright/rendering/animals/creature-material.js';
 * import { layFish } from 'roamwright/rendering/animals/laid-beasts.js';
 *
 * scene.add(layFish([[0, 0, 0, 0.4, 0.3], [0.2, 0, 0.1, 1.2, 0.25]], { material: creatureMaterial(true) }));
 * ```
 *
 * @level whole
 * @need dead fish or other small animals that lie where they were put
 * @module
 */
import * as THREE from 'three';
import { smallFish } from '../../geometry/animals/fish-body.js';
import { fishKind } from '../../geometry/animals/fish-kinds.js';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';

const SLACK = 0.12; // radians one lies over further than the next

function instances(arrays, material, count) {
  const mesh = new THREE.InstancedMesh(geometryOf(arrays), material, count);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/**
 * Dead fish.
 *
 * @param {Array<[number, number, number, number, number]>} rows Each fish: x, y, z, yaw and its length in metres.
 * @param {object} options
 * @param {THREE.Material} options.material What they are drawn with.
 * @param {string} [options.kind='herring'] Which fish (geometry/animals/fish-kinds.js).
 * @param {object} [options.colours] Their colours where they are not the kind's.
 * @param {boolean} [options.flat=true] Whether they lie on their sides, each as slack as it fell; if not, they float upright.
 * @returns {THREE.Group} The group.
 */
export function layFish(rows, { material, kind = 'herring', colours, flat = true }) {
  const mesh = instances(smallFish(fishKind(kind).form, false, colours), material, rows.length),
    at = new THREE.Object3D();
  rows.forEach(([x, y, z, yaw, length], i) => {
    at.position.set(x, y, z);
    at.rotation.set(0, yaw, flat ? Math.PI / 2 - SLACK * ((i % 3) - 1) : 0, 'YXZ');
    at.scale.setScalar(length);
    at.updateMatrix();
    mesh.setMatrixAt(i, at.matrix);
  });
  return new THREE.Group().add(mesh);
}

/**
 * One or many of any small animal, each where a matrix puts it.
 *
 * @param {Promise<object>} skin Its arrays, now being made: the group stays empty until they come.
 * @param {object} options
 * @param {THREE.Material} options.material What they are drawn with.
 * @param {number} [options.size=1] Metres one is long, against its skin.
 * @param {THREE.Matrix4[]} [options.places] Where each lies, over its size; one at the group's middle if not given.
 * @returns {THREE.Group} The group.
 */
export function layStill(skin, { material, size = 1, places = [new THREE.Matrix4()] }) {
  const group = new THREE.Group();
  skin.then(arrays => {
    const mesh = instances(arrays, material, places.length),
      scale = new THREE.Matrix4().makeScale(size, size, size),
      whole = new THREE.Matrix4();
    places.forEach((at, i) => mesh.setMatrixAt(i, whole.multiplyMatrices(at, scale)));
    mesh.computeBoundingSphere();
    group.add(mesh);
  });
  return group;
}
