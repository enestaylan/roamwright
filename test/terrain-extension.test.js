import assert from 'node:assert/strict';
import test from 'node:test';
import { terrainExtension } from 'roamwright/geometry/land/terrain-extension.js';

test('terrain rings join every boundary vertex once and face upwards on all four sides', () => {
  const { positions, indices, boundary } = terrainExtension({ centerX: 11, centerZ: -8, size: 8, segments: 4, reach: 15, growth: 2 });
  assert.equal(positions.length, 16 * 3 * 3);
  assert.equal(indices.length, 16 * 2 * 6);
  assert.equal(new Set(boundary).size, 16);
  for (let t = 0; t < boundary.length; t++) {
    const ix = boundary[t] % 5;
    const iz = Math.floor(boundary[t] / 5);
    assert.ok(ix === 0 || ix === 4 || iz === 0 || iz === 4);
    assert.equal(positions[3 * t], 7 + ix * 2);
    assert.equal(positions[3 * t + 2], -12 + iz * 2);
  }
  let area = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = indices.slice(i, i + 3).map(index => index * 3);
    const twiceArea =
      (positions[b + 2] - positions[a + 2]) * (positions[c] - positions[a]) -
      (positions[b] - positions[a]) * (positions[c + 2] - positions[a + 2]);
    assert.ok(twiceArea > 0);
    area += twiceArea / 2;
  }
  assert.equal(area, 32 ** 2 - 8 ** 2);
});

test('large resolutions retain indices past 65535 and invalid dimensions are rejected', () => {
  const options = { size: 8, segments: 9000, reach: 8, growth: 2 };
  const { indices } = terrainExtension(options);
  assert.ok(indices instanceof Uint32Array);
  assert.equal(indices.at(-1), 71999);
  for (const overrides of [{ reach: 4 }, { segments: 0 }, { growth: 1 }, { centerZ: Infinity }]) {
    assert.throws(() => terrainExtension({ ...options, ...overrides }), RangeError);
  }
});

test('graded rings keep the edge, cover the annulus exactly and avoid long radial triangles', () => {
  for (const segments of [91, 288]) {
    const options = { size: 180, segments, reach: 4500 };
    const { positions, indices, boundary } = terrainExtension(options);
    const fixed = terrainExtension({ ...options, growth: 1.3 });
    assert.deepEqual(boundary, fixed.boundary);
    assert.deepEqual(positions.slice(0, 3 * boundary.length), fixed.positions.slice(0, 3 * boundary.length));
    assert.ok(positions.length < fixed.positions.length);
    let area = 0;
    const edges = new Set();
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i] * 3,
        b = indices[i + 1] * 3,
        c = indices[i + 2] * 3;
      const twice =
        (positions[b + 2] - positions[a + 2]) * (positions[c] - positions[a]) -
        (positions[b] - positions[a]) * (positions[c + 2] - positions[a + 2]);
      assert.ok(twice > 0);
      area += twice / 2;
      for (const [u, v] of [
        [a, b],
        [b, c],
        [c, a],
      ]) {
        const length2 = (positions[u] - positions[v]) ** 2 + (positions[u + 2] - positions[v + 2]) ** 2;
        assert.ok(length2 < 12 * twice, 'longest side stays within twelve altitudes');
        if (!edges.delete(v + ',' + u)) edges.add(u + ',' + v);
      }
    }
    const radius = -positions.at(-3);
    assert.ok(radius >= options.reach);
    assert.ok(Math.abs(area - (4 * radius ** 2 - options.size ** 2)) < 1e-4);
    assert.equal(edges.size, boundary.length + 4 * 20, 'only the inner and outer rings are open');
  }
});
