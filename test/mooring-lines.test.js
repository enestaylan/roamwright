import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Box3, Group, Matrix4 } from 'three';
import { createMooringLines } from '../rendering/ships/mooring-lines.js';

test('hawsers run from the bollard to where she rides, and are left out from far off', () => {
  const quay = new Group(),
    matrix = new Matrix4().makeTranslation(0, 0, 8),
    lines = createMooringLines(quay, { leads: [{ from: [0, 2, 0], to: [1, 3, -4] }], name: 'The Gull' }),
    reach = () =>
      new Box3().setFromBufferAttribute(
        lines.ropes[0].children[0]?.geometry.attributes.position ?? lines.ropes[0].geometry.attributes.position,
      );
  assert.equal(quay.children[0].name, 'The Gull hawser');
  lines.update(matrix, { x: 10, z: 0 });
  assert.ok(lines.ropes[0].visible);
  assert.ok(Math.abs(reach().max.z - 4) < 0.2 && Math.abs(reach().min.z) < 0.2, JSON.stringify(reach()));
  matrix.setPosition(0, 1, 9);
  lines.update(matrix, { x: 10, z: 0 });
  assert.ok(Math.abs(reach().max.z - 5) < 0.2);
  lines.update(matrix, { x: 900, z: 0 });
  assert.equal(lines.ropes[0].visible, false);
});
