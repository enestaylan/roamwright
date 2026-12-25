import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { createBlownLeaves } from '../rendering/index.js';

test('blown leaves run with the wind, never under the ground, and are where the clock has them', () => {
  const leaves = createBlownLeaves({ count: 12, seed: 4 }),
    matrix = new Matrix4(),
    at = new Vector3(),
    places = () =>
      Array.from({ length: 12 }, (_, i) => {
        leaves.mesh.getMatrixAt(i, matrix);
        return at.setFromMatrixPosition(matrix).toArray();
      });
  const before = places();
  leaves.update(2.9);
  const later = places();
  assert.ok(later.every(([, y]) => y > 0));
  assert.ok(later.filter(([, , z], i) => z > before[i][2]).length > 6);
  leaves.update(0);
  assert.deepEqual(places(), before);
  leaves.dispose();
});
