import assert from 'node:assert/strict';
import test from 'node:test';
import { BufferGeometry, Float32BufferAttribute, MeshBasicMaterial, Uint16BufferAttribute, Vector3 } from 'three';
import { createJointedFigure } from '../rendering/jointed-figure.js';

test('a named joint table assembles a skinned figure with relative bone offsets', () => {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 0, 1, 0, 0, 0, 1], 3));
  geometry.setAttribute('skinIndex', new Uint16BufferAttribute([0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
  geometry.setAttribute('skinWeight', new Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
  const figure = createJointedFigure({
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

test('a joint parent must already exist', () => {
  assert.throws(
    () =>
      createJointedFigure({
        joints: { child: [[0, 1, 0], 'later'], later: [[0, 0, 0], null] },
        geometry: new BufferGeometry(),
        material: null,
      }),
    /parent must precede/,
  );
});
