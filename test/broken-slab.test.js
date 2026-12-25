import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBrokenSlab } from '../geometry/land/broken-slab.js';
import { mulberry32 } from '../math/numbers/random.js';

const cut = (seed, piece) => {
  const at = [],
    normals = [];
  buildBrokenSlab(
    {
      raw: (x, y, z, nx, ny, nz) => {
        at.push([x, y, z]);
        normals.push([nx, ny, nz]);
      },
    },
    mulberry32(seed),
    { at: [0, 0, 0], long: 1.4, wide: 0.9, thick: 0.2, color: [0.1, 0.1, 0.1], ...piece },
  );
  return { at, normals };
};

test('a broken slab is one closed body that faces outwards and keeps to its size', () => {
  const { at, normals } = cut(5);
  let volume = 0;
  const edges = new Map(),
    key = p => p.map(v => v.toFixed(5)).join();
  for (let i = 0; i < at.length; i += 3) {
    const [a, b, c] = [at[i], at[i + 1], at[i + 2]];
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    for (const [p, q] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      edges.set(`${key(p)}|${key(q)}`, (edges.get(`${key(p)}|${key(q)}`) ?? 0) + 1);
    }
  }
  assert.ok(volume > 0.05 && volume < 1.4 * 0.9 * 0.2 * 1.2, `volume ${volume}`);
  for (const edge of edges.keys()) {
    const [p, q] = edge.split('|');
    assert.ok(edges.has(`${q}|${p}`), 'every edge is shared by two faces');
  }
  assert.ok(normals.every(n => Math.abs(Math.hypot(...n) - 1) < 1e-6));
  assert.ok(at.every(([x, y, z]) => Math.abs(x) < 0.85 && Math.abs(z) < 0.6 && Math.abs(y) < 0.13));
});

test('two pieces differ, one seed gives one piece, and a turned piece stands where it is put', () => {
  assert.deepEqual(cut(5), cut(5));
  assert.notDeepEqual(cut(5).at, cut(6).at);
  const turned = cut(5, { at: [10, 2, -4], turn: [0.4, 1.2, 0.3] }).at,
    middle = [0, 1, 2].map(i => turned.reduce((sum, p) => sum + p[i], 0) / turned.length);
  assert.ok(Math.hypot(middle[0] - 10, middle[1] - 2, middle[2] + 4) < 0.2);
});
