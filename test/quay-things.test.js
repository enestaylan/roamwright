import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildFitting } from '../geometry/towns/street-fittings.js';

function built(row) {
  const faces = new CityFaces();
  buildFitting(faces, { x: 0, y: 0, z: 0, ax: 1, az: 0, pick: 0.37, ...row });
  const { position, faces: count } = faces.parts(),
    [x, y, z] = [0, 1, 2].map(axis => position.filter((_, i) => i % 3 === axis));
  assert.ok(position.every(Number.isFinite), row.kind);
  assert.ok(Math.min(...y) > -0.03, `${row.kind} stands on the ground`);
  return { count, long: Math.max(...x) - Math.min(...x), high: Math.max(...y), deep: Math.max(...z) - Math.min(...z) };
}

test('what lies on a quay is as large as it is asked for, and no two are alike', () => {
  const row = built({ kind: 'crates', across: 4, high: 3 }),
    fish = built({ kind: 'crates', across: 4, high: 3, fish: true, ice: true });
  assert.ok(row.long > 2.2 && row.long < 2.7 && row.high < 0.65);
  assert.ok(fish.count > row.count * 2, 'there are fish in them');
  const net = built({ kind: 'nets', long: 3, high: 0.8 });
  assert.ok(net.long > 2.2 && net.long < 4 && net.high > 0.5 && net.high < 1);
  const coil = built({ kind: 'coil', radius: 0.3, turns: 5, thick: 0.04 });
  assert.ok(Math.abs(coil.high - 0.2) < 0.03 && coil.deep < 0.75);
  assert.ok(built({ kind: 'drums', count: 4 }).long > built({ kind: 'drums', count: 1 }).long * 2);
  const ring = built({ kind: 'ring', radius: 0.15 });
  assert.ok(ring.high < 0.06 && ring.long < 0.5, 'a ring lies flat');
  assert.ok(built({ kind: 'ring', radius: 0.15, tied: 0.9 }).count > ring.count);
  assert.notEqual(built({ kind: 'nets', pick: 0.1 }).long, built({ kind: 'nets', pick: 0.8 }).long);
});
