/**
 * Puts a skinned mesh on a skeleton from a table of joints: the common half of every creature that is not a person.
 *
 * ```js
 * const { group, bones } = createJointedFigure({ joints: { body: [[0, 1, 0], null], arm: [[0.4, 1.2, 0], 'body'] }, geometry, material });
 * bones.arm.rotation.z = 0.5;
 * ```
 *
 * @level part
 * @need a creature or a machine of my own on bones, from a table of its joints
 * @module
 */

import * as THREE from 'three';
import { skinAboutMesh } from '../../motion/bodies/skin-about-mesh.js';

/**
 * @typedef {object} JointedFigureOptions
 * @property {Object<string, [number[], string|null]>} joints Absolute bind-pose joint positions in metres and each parent joint's
 *   name (`null` at the root). Right and left chains are already explicit; no mirroring or world data is assumed.
 * @property {THREE.BufferGeometry} geometry Skinned geometry whose bone indices follow the joints' insertion order.
 * @property {THREE.Material} material Material shared with the world's other skinned figures.
 * @property {number} [scale=1] Uniform scale applied to the whole figure.
 * @property {number} [height] Display height in metres after scaling, for labels and camera framing.
 * @property {string} [kind='creature'] Caller-defined figure kind returned unchanged.
 * @property {THREE.SkinnedMesh[]} [others=[]] Lighter skins of the same figure (a far body), bound to the same bones and
 *   placed beside the main mesh in the group; their visibility is the caller's.
 */

/**
 * Assembles one skinned mesh and a named bone hierarchy from a joint table. This is the small rendering half shared by custom
 * articulated creatures; geometry and gait remain the caller's subsystems. Every skin is bound about the main mesh
 * (`skinAboutMesh`), so the figure stays exact in a space kilometres from the origin.
 *
 * @param {JointedFigureOptions} options
 * @returns {{group: THREE.Group, mesh: THREE.SkinnedMesh, bones: Object<string, THREE.Bone>, height: number|undefined,
 *   kind: string}}
 */
export function createJointedFigure({ joints, geometry, material, scale = 1, height, kind = 'creature', others = [] }) {
  const group = new THREE.Group(),
    mesh = new THREE.SkinnedMesh(geometry, material),
    bones = {},
    names = Object.keys(joints);
  for (const name of names) bones[name] = new THREE.Bone();
  for (const name of names) {
    const [at, parentName] = joints[name],
      bone = bones[name];
    if (parentName && !bones[parentName]) throw new Error(`No joint ${parentName} to hang ${name} from`);
    const parentAt = parentName ? joints[parentName][0] : [0, 0, 0];
    bone.name = name;
    bone.position.set(at[0] - parentAt[0], at[1] - parentAt[1], at[2] - parentAt[2]);
    (parentName ? bones[parentName] : mesh).add(bone);
  }
  mesh.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(names.map(name => bones[name]));
  mesh.bind(skeleton);
  for (const other of others) other.bind(skeleton, mesh.bindMatrix);
  skinAboutMesh(skeleton, mesh, others); // exact far from the origin: every skin stands where the main mesh does
  for (const skin of [mesh, ...others]) skin.castShadow = skin.receiveShadow = true;
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  group.scale.setScalar(scale);
  group.add(mesh, ...others);
  return { group, mesh, bones, height, kind };
}
