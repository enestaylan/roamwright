import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { skinAboutMesh } from '../rendering/skin-about-mesh.js';

// A two-bone limb skinned on a mesh standing at `place`, its second bone bent: the point at its tip, as the shader would place
// it in the mesh's space (`applyBoneTransform`), and the bone matrices the shader is given.
function bentLimb(place, aboutMesh) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.5, 0, 0, 1.5, 0.02], 3));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([0, 0, 0, 0, 1, 0, 0, 0], 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0], 4));
  const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshBasicMaterial()),
    far = new THREE.SkinnedMesh(geometry, new THREE.MeshBasicMaterial()),
    root = new THREE.Bone(),
    joint = new THREE.Bone(),
    group = new THREE.Group();
  joint.position.y = 1;
  root.add(joint);
  mesh.add(root);
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton([root, joint]);
  mesh.bind(skeleton);
  far.bind(skeleton, mesh.bindMatrix);
  if (aboutMesh) skinAboutMesh(skeleton, mesh, [far]);
  group.add(mesh, far);
  group.position.copy(place);
  group.rotation.y = 0.7;
  joint.rotation.z = 0.9;
  root.rotation.x = 0.2;
  group.updateMatrixWorld(true);
  skeleton.update();
  const tip = mesh.applyBoneTransform(1, new THREE.Vector3()),
    farTip = far.applyBoneTransform(1, new THREE.Vector3());
  return { tip, farTip, matrices: skeleton.boneMatrices };
}

test('skinAboutMesh places a skinned body as Three.js does, with bone matrices in the body’s own metres', () => {
  const near = bentLimb(new THREE.Vector3(3, 0, 4), false),
    about = bentLimb(new THREE.Vector3(3, 0, 4), true),
    farOut = bentLimb(new THREE.Vector3(44000, 12, -8000), true);
  assert.ok(about.tip.distanceTo(near.tip) < 1e-9, 'the same point as Three.js’s own skinning');
  assert.ok(about.farTip.distanceTo(near.tip) < 1e-9, 'and on a second body bound to the same bones');
  assert.ok(farOut.tip.distanceTo(near.tip) < 1e-9, 'wherever the body stands');
  // the shader sees no world coordinates: every translation in the bone matrices is a few metres at most
  for (let i = 0; i < farOut.matrices.length; i += 16)
    for (const k of [12, 13, 14]) assert.ok(Math.abs(farOut.matrices[i + k]) < 5, `bone ${i / 16} translation ${farOut.matrices[i + k]}`);
});
