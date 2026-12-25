/**
 * What is left of a beast somebody has killed: its head, held or thrown down, and its skin with the head still on it (geometry/animals/pelt.js).
 *
 * ```js
 * import { createBeastSkin, createBeastTrophy } from 'roamwright/rendering/animals/beast-remains.js';
 * import { atOnce } from 'roamwright/runtime/frames/in-steps.js';
 * import { beastHeadWork } from 'roamwright/rendering/animals/still-beast.js';
 *
 * const head = atOnce(beastHeadWork({ look: { kind: 'hound', breed: 'bear', h: 1 }, long: 0.42, detail: 1 }));
 * scene.add(createBeastSkin(head, { sleepers: [0] }));
 * ```
 *
 * @level whole
 * @need the head of a killed beast, or its skin with the head on
 * @module
 */
import * as THREE from 'three';
import { peltGeometry } from '../../geometry/animals/pelt.js';

const coat = (side = THREE.FrontSide) => new THREE.MeshLambertMaterial({ vertexColors: true, side });

/**
 * A head for two hands, taken under its cheekbones.
 *
 * @param {THREE.BufferGeometry} head The head (`beastHeadWork`); it is moved so that its jaw's foot lies under the hands.
 * @param {{ under?: number, before?: number, wide?: number }} [grip] Metres from the hands down to the jaw's foot, how far before them its middle is, and how far each is from the middle.
 * @returns {() => THREE.Group} Makes one, with what a scene reads of how it is carried in its `userData` (`twoHanded`, `grip`, `carryGrips`, `carryOffset`).
 */
export function createBeastTrophy(head, { under = 0.24, before = 0.1, wide = 0.27 } = {}) {
  head.computeBoundingBox();
  const { min, max } = head.boundingBox;
  head.translate(0, -under - min.y, -(min.z + max.z) / 2 + before);
  return () => {
    const trophy = new THREE.Group(),
      face = new THREE.Mesh(head, coat());
    face.castShadow = true;
    trophy.add(face);
    Object.assign(trophy.userData, {
      twoHanded: true,
      grip: 0.075,
      carryGrips: [-wide, wide].map(x => [x, 0.04, 0.01]),
      carryOffset: [0, -0.04, 0.06],
    });
    return trophy;
  };
}

/**
 * A skin with its head on, spread out.
 *
 * @param {THREE.BufferGeometry} head The head (`beastHeadWork`), its nose to +z.
 * @param {Partial<typeof import('../../geometry/animals/pelt.js').PELT> & { sunk?: number, neck?: [number, number, number] }} [options] The skin's, and of the head how high it still
 *   stands with no skull in it (0.62), and where its neck lies: under the fur of the cut.
 * @returns {THREE.Group} The group, as `peltGeometry` lies.
 */
export function createBeastSkin(head, { sunk = 0.62, neck = [0, 0.06, -0.8], ...pelt } = {}) {
  const face = new THREE.Mesh(head, coat());
  face.scale.y = sunk;
  face.rotation.y = Math.PI;
  face.position.set(...neck);
  return new THREE.Group().add(new THREE.Mesh(peltGeometry(pelt), coat(THREE.DoubleSide)), face);
}
