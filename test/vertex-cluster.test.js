import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clusterTriangleMesh } from '../geometry/meshes/vertex-cluster.js';

function fixture(seamed = false) {
  return {
    position: new Float32Array([0, 0, 0, 0.01, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0]),
    normal: new Float32Array([0, 0, 1, seamed ? 0 : 0, seamed ? 1 : 0, seamed ? 0 : 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]),
    index: new Uint16Array([0, 1, 2, 0, 2, 3]),
  };
}

test('spatial clustering respects its position-error budget and drops collapsed triangles', () => {
  const result = clusterTriangleMesh(fixture(), { errorAt: 0.1 });
  assert.equal(result.sourceTriangles, 2);
  assert.equal(result.triangles, 1);
  assert.equal(result.sourceVertices, 5);
  assert.equal(result.vertices, 3);
  assert.deepEqual([...result.parts.index], [0, 1, 2]);
  const centre = result.parts.position;
  for (const source of [
    [0, 0, 0],
    [0.01, 0, 0],
  ]) {
    const distance = Math.hypot(source[0] - centre[0], source[1] - centre[1], source[2] - centre[2]);
    assert.ok(distance <= 0.1 + 1e-6, `source moved ${distance}`);
  }
  assert.deepEqual([...result.parts.normal], [0, 0, 1, 0, 0, 1, 0, 0, 1]);
});

test('different attribute records keep their seam vertices in separate surviving triangles', () => {
  const parts = fixture(true);
  parts.index = new Uint16Array([0, 2, 3, 1, 3, 4]);
  parts.position = new Float32Array([0, 0, 0, 0.01, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0]);
  const result = clusterTriangleMesh(parts, { errorAt: 0.1 });
  assert.equal(result.triangles, 2);
  assert.equal(result.vertices, 5);
  assert.deepEqual([...result.parts.index], [0, 2, 3, 1, 3, 4]);
  assert.equal(result.parts.normal[4], 1, 'the second normal is not welded to the first');
  const repeat = clusterTriangleMesh(parts, { errorAt: 0.1 });
  assert.deepEqual(result.parts, repeat.parts, 'identical inputs make identical bytes');
});

test('per-vertex budgets are evaluated at source positions and unindexed input is accepted', () => {
  const depths = [];
  const result = clusterTriangleMesh(
    {
      position: new Float32Array([0, 0, -10, 0.01, 0, -10, 0, 1, -10, 0, 0, -10, 0, 1, -10, 1, 0, -10]),
    },
    {
      errorAt(x, y, z) {
        depths.push(z);
        return 0.2;
      },
    },
  );
  assert.equal(depths.length, 6);
  assert.ok(depths.every(depth => depth === -10));
  assert.equal(result.triangles, 1);
  assert.ok(result.parts.index instanceof Uint16Array);
});

test('empty input and invalid error budgets are explicit', () => {
  const empty = clusterTriangleMesh({ position: new Float32Array(0) }, { errorAt: 1 });
  assert.equal(empty.triangles, 0);
  assert.equal(empty.vertices, 0);
  assert.throws(() => clusterTriangleMesh(fixture(), { errorAt: 0 }), RangeError);
  assert.throws(() => clusterTriangleMesh({ position: new Float32Array([0, 0]) }, { errorAt: 1 }), TypeError);
});
