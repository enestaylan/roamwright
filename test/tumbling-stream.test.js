import assert from 'node:assert/strict';
import test from 'node:test';
import { BoxGeometry, Group, Matrix4, MeshBasicMaterial, Vector3 } from 'three';
import { createTumblingStream } from '../rendering/effects/tumbling-stream.js';

const material = new MeshBasicMaterial(),
  shape = new BoxGeometry(1, 2, 1).translate(0, 1, 0), // it stands on its foot
  stream = more =>
    createTumblingStream({ from: [0, 0, 0], to: [0, 0, 100], speed: 10, sorts: [{ shape, material, count: 12, size: [4, 6] }], ...more });
const middles = mesh => {
  const matrix = new Matrix4();
  return Array.from({ length: mesh.count }, (_, i) => {
    mesh.getMatrixAt(i, matrix);
    return new Vector3(0, 1, 0).applyMatrix4(matrix);
  });
};
const tall = (mesh, i) => {
  const matrix = new Matrix4();
  mesh.getMatrixAt(i, matrix);
  return 2 * new Vector3().setFromMatrixScale(matrix).x;
};

test('each goes along the way at its speed, turning about its own middle', () => {
  const { meshes, update } = stream({ aside: [0, 0], above: [0, 0], fades: 0 }),
    before = middles(meshes[0]);
  update(1);
  middles(meshes[0]).forEach((after, i) => {
    assert.ok(Math.abs(after.x) < 1e-3 && Math.abs(after.y) < 1e-3, 'on the line, however it lies');
    const gone = (after.z - before[i].z + 100) % 100;
    assert.ok(Math.abs(gone - 10) < 1e-3, `${gone} m in a second`);
  });
});

test('who comes to the end begins again, at any hour and before the first', () => {
  const { meshes, update } = stream();
  for (const seconds of [-37, 0, 9.9, 12345]) {
    update(seconds);
    for (const { z } of middles(meshes[0])) assert.ok(z > -0.01 && z < 100.01);
  }
});

test('its sizes are metres, and none is suddenly there', () => {
  const { meshes, update } = stream({ fades: 0.1 });
  update(4);
  middles(meshes[0]).forEach(({ z }, i) => {
    if (z > 10 && z < 90) assert.ok(tall(meshes[0], i) >= 4 - 1e-3 && tall(meshes[0], i) <= 6 + 1e-3);
    if (z < 1 || z > 99) assert.ok(tall(meshes[0], i) < 1);
  });
});

test('it strays to the right as it goes, and only once it has opened', () => {
  const { meshes } = stream({ aside: [20, 20], above: [3, 3], opens: 0.5 });
  for (const { x, y, z } of middles(meshes[0])) {
    if (z >= 50) assert.ok(Math.abs(x + 20) < 1e-3 && Math.abs(y - 3) < 1e-3, 'going +z, the right hand is -x');
    else assert.ok(x > -20 && x <= 0);
  }
});

test('its bounds hold all of it, it can fall upright, and it goes when it is let go', () => {
  const parent = new Group(),
    { meshes, dispose, update } = stream({ to: [0, -80, 0], parent });
  update(3);
  for (const at of middles(meshes[0])) assert.ok(meshes[0].boundingSphere.containsPoint(at));
  dispose();
  assert.equal(parent.children.length, 0);
  assert.throws(() => stream({ to: [0, 0, 0] }), /two ends/);
});
