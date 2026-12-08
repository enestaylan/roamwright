import assert from 'node:assert/strict';
import test from 'node:test';
import { buildShoreCliff, SHORE_CLIFF_DEFAULTS } from '../geometry/shore-cliff.js';

// A builder that keeps every vertex it is given.
function keeper() {
  const v = [];
  return { v, raw: (x, y, z, nx, ny, nz) => v.push({ x, y, z, nx, ny, nz }) };
}

// A shore running east along z = 0, the sea to the north (z < 0) and a plateau 20 m high inland, falling low past x = 120.
const line = [
  [0, 0],
  [60, 0],
  [160, 0],
];
const top = (x, z) => (z > 0 ? (x < 120 ? 20 : 1.5) : 0);

test('a shore cliff rises from under the water to the land, facing the sea', () => {
  const b = keeper(),
    cols = buildShoreCliff(b, line, { top, water: 0 });
  assert.ok(cols > 30, `it stands along the high land (${cols} columns)`);
  const ys = b.v.map(p => p.y);
  assert.ok(Math.min(...ys) <= -SHORE_CLIFF_DEFAULTS.depth + 1e-9, 'its foot is under the water');
  assert.ok(Math.max(...ys) > 19 && Math.max(...ys) <= 20, 'its top meets the land');
  let seaward = 0;
  for (const p of b.v) if (p.nz < 0) seaward++;
  assert.ok(seaward / b.v.length > 0.8, `its face looks out to sea (${seaward} of ${b.v.length})`);
  assert.ok(
    b.v.every(p => p.x < 126),
    'it ends where the land falls low',
  );
});

test('a shore cliff leaves out what it is told to and is the same each time', () => {
  const a = keeper(),
    b = keeper(),
    c = keeper();
  buildShoreCliff(a, line, { top, water: 0 });
  buildShoreCliff(b, line, { top, water: 0 });
  assert.deepEqual(a.v, b.v);
  buildShoreCliff(c, line, { top, water: 0, skip: x => x > 40 && x < 70 });
  assert.ok(c.v.length < a.v.length && c.v.every(p => p.x < 43 || p.x > 67), 'nothing stands in the gap');
  assert.equal(buildShoreCliff(keeper(), line, { top: () => 1, water: 0 }), 0, 'no cliff where the land lies low');
});

test("a cliff along a river reads the river's level along it", () => {
  const b = keeper(),
    water = x => 10 - x * 0.05; // falling 5 m over the first 100 m
  buildShoreCliff(b, line, { top: (x, z) => (z > 0 ? 30 : 0), water });
  const foot = x => Math.min(...b.v.filter(p => Math.abs(p.x - x) < 2).map(p => p.y));
  assert.ok(Math.abs(foot(0) - (10 - SHORE_CLIFF_DEFAULTS.depth)) < 2, `its foot is under the water where it is high (${foot(0)})`);
  assert.ok(Math.abs(foot(140) - (3 - SHORE_CLIFF_DEFAULTS.depth)) < 2, `and where it has fallen (${foot(140)})`);
});
