import assert from 'node:assert/strict';
import test from 'node:test';
import { BufferGeometry, Float32BufferAttribute, Matrix4, MeshBasicMaterial, SkinnedMesh, Uint16BufferAttribute, Vector3 } from 'three';
import { createJointedFigure } from '../rendering/bodies/jointed-figure.js';

// Three points, the first on the hips and the other two on the chest.
function twoBoneGeometry() {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 0, 1, 0, 0, 0, 1], 3));
  geometry.setAttribute('skinIndex', new Uint16BufferAttribute([0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
  geometry.setAttribute('skinWeight', new Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
  return geometry;
}

test('a named joint table assembles a skinned figure with relative bone offsets', () => {
  const geometry = twoBoneGeometry(),
    figure = createJointedFigure({
      joints: { hips: [[0, 1, 0], null], chest: [[0, 2, 0], 'hips'] },
      geometry,
      material: new MeshBasicMaterial(),
      scale: 2,
      height: 4,
      kind: 'test',
    }),
    world = new Vector3();
  figure.group.updateMatrixWorld(true);
  figure.bones.chest.getWorldPosition(world);
  assert.deepEqual(world.toArray(), [0, 4, 0]);
  assert.equal(figure.mesh.skeleton.bones.length, 2);
  assert.equal(figure.bones.chest.parent, figure.bones.hips);
  assert.equal(figure.height, 4);
  assert.equal(figure.kind, 'test');
  assert.ok(geometry.boundingSphere);
});

test('a joint may be told before the one it hangs from, which must be there', () => {
  const made = joints => createJointedFigure({ joints, geometry: twoBoneGeometry(), material: null }),
    { bones } = made({ child: [[0, 1, 0], 'later'], later: [[0, 0.4, 0], null] });
  assert.equal(bones.child.parent, bones.later);
  assert.deepEqual(bones.child.position.toArray(), [0, 0.6, 0]);
  assert.throws(() => made({ child: [[0, 1, 0], 'nobody'] }), /No joint nobody to hang child from/);
});

// A figure with a far skin, standing at `place` with its chest bent: the chest's last point in the mesh's space, as the
// shader places it on each skin, the same point by the bones' own world matrices, and the bone matrices the shader is given.
function bentFigure(place) {
  const geometry = twoBoneGeometry(),
    material = new MeshBasicMaterial(),
    far = new SkinnedMesh(geometry, material),
    figure = createJointedFigure({
      joints: { hips: [[0, 1, 0], null], chest: [[0, 2, 0], 'hips'] },
      geometry,
      material,
      scale: 1.5,
      others: [far],
    }),
    { group, mesh, bones } = figure;
  group.position.copy(place);
  group.rotation.y = 0.7;
  bones.hips.rotation.x = 0.2;
  bones.chest.rotation.z = 0.9;
  group.updateMatrixWorld(true);
  mesh.skeleton.update();
  const expected = new Vector3(0, 0, 1)
    .applyMatrix4(mesh.skeleton.boneInverses[1])
    .applyMatrix4(bones.chest.matrixWorld)
    .applyMatrix4(new Matrix4().copy(mesh.matrixWorld).invert());
  return {
    tip: mesh.applyBoneTransform(2, new Vector3(0, 0, 1)),
    farTip: far.applyBoneTransform(2, new Vector3(0, 0, 1)),
    expected,
    far,
    group,
    matrices: mesh.skeleton.boneMatrices,
  };
}

test('every skin of a jointed figure is bound about its mesh, exact kilometres from the origin', () => {
  const home = bentFigure(new Vector3(3, 0, 4)),
    away = bentFigure(new Vector3(44000, 12, -8000));
  assert.equal(away.far.parent, away.group, 'the far skin stands beside the near one');
  assert.ok(away.far.castShadow && away.far.receiveShadow);
  assert.ok(home.tip.distanceTo(home.expected) < 1e-9, 'the point the bones place');
  assert.ok(away.tip.distanceTo(home.tip) < 1e-9, 'wherever the figure stands');
  assert.ok(away.farTip.distanceTo(away.tip) < 1e-9, 'and on the far skin bound to the same bones');
  // the shader sees no world coordinates: every translation in the bone matrices is a few metres at most
  for (let i = 0; i < away.matrices.length; i += 16)
    for (const k of [12, 13, 14]) assert.ok(Math.abs(away.matrices[i + k]) < 5, `bone ${i / 16} translation ${away.matrices[i + k]}`);
});
