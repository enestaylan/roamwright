import * as THREE from 'three';

/**
 * @typedef {object} JointedFigureOptions
 * @property {Object<string, [number[], string|null]>} joints Absolute bind-pose joint positions in metres and each parent joint's
 *   name (`null` at the root). Right and left chains are already explicit; no mirroring or world data is assumed.
 * @property {THREE.BufferGeometry} geometry Skinned geometry whose bone indices follow the joints' insertion order.
 * @property {THREE.Material} material Material shared with the world's other skinned figures.
 * @property {number} [scale=1] Uniform scale applied to the whole figure.
 * @property {number} [height] Display height in metres after scaling, for labels and camera framing.
 * @property {string} [kind='creature'] Caller-defined figure kind returned unchanged.
 */

/**
 * Assembles one skinned mesh and a named bone hierarchy from a joint table. This is the small rendering half shared by custom
 * articulated creatures; geometry and gait remain the caller's subsystems.
 *
 * @param {JointedFigureOptions} options
 * @returns {{group: THREE.Group, mesh: THREE.SkinnedMesh, bones: Object<string, THREE.Bone>, height: number|undefined,
 *   kind: string}}
 */
export function createJointedFigure({ joints, geometry, material, scale = 1, height, kind = 'creature' }) {
  const group = new THREE.Group(),
    mesh = new THREE.SkinnedMesh(geometry, material),
    bones = {},
    names = Object.keys(joints);
  for (const name of names) {
    const [at, parentName] = joints[name],
      parentAt = parentName ? joints[parentName][0] : [0, 0, 0],
      bone = new THREE.Bone();
    if (parentName && !bones[parentName]) throw new Error(`Joint parent must precede ${name}`);
    bone.name = name;
    bone.position.set(at[0] - parentAt[0], at[1] - parentAt[1], at[2] - parentAt[2]);
    bones[name] = bone;
    (parentName ? bones[parentName] : mesh).add(bone);
  }
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(names.map(name => bones[name])));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  group.scale.setScalar(scale);
  group.add(mesh);
  return { group, mesh, bones, height, kind };
}
