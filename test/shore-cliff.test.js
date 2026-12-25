import assert from 'node:assert/strict';
import test from 'node:test';
import { buildShoreCliff, SHORE_CLIFF_DEFAULTS, shoreCliffWork } from '../geometry/land/shore-cliff.js';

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

test('a weathered shore cliff is streaked down its face and pitted, and is the plain one where it asks for neither', () => {
  const colourKeeper = () => {
    const v = [];
    return { v, raw: (x, y, z, nx, ny, nz, r, g, b) => v.push({ x, y, z, r, g, b }) };
  };
  const plain = colourKeeper(),
    unasked = colourKeeper(),
    weathered = colourKeeper();
  buildShoreCliff(plain, line, { top, water: 0 });
  buildShoreCliff(unasked, line, { top, water: 0, look: { streaks: 0, pocks: 0 } });
  buildShoreCliff(weathered, line, { top, water: 0, look: { streaks: 0.5, pocks: 0.2, shift: 0 } });
  assert.deepEqual(unasked.v, plain.v, 'no streaks and no pits leave the face as it was');
  assert.equal(weathered.v.length, plain.v.length, 'the same face');
  const darker = weathered.v.filter((p, i) => p.r < plain.v[i].r * 0.9).length;
  assert.ok(darker > weathered.v.length * 0.1, `parts of it are darker (${darker} of ${weathered.v.length})`);
  const pitted = weathered.v.filter((p, i) => Math.abs(p.z - plain.v[i].z) > 0.5).length;
  assert.ok(pitted > 0, `some of it is dented in (${pitted})`);
  // a fluted face: its breaking changes slowly up the face, the same face otherwise
  const fluted = colourKeeper();
  buildShoreCliff(fluted, line, { top, water: 0, look: { grain: 0.1 } });
  assert.equal(fluted.v.length, plain.v.length);
  assert.notDeepEqual(fluted.v, plain.v, 'the grain changes the face');
});

test('a proud face is broken only out of its line, never back behind it', () => {
  const plain = keeper(),
    proud = keeper(),
    look = { lean: 0, pocks: 0 };
  buildShoreCliff(plain, line, { top, water: 0, look });
  buildShoreCliff(proud, line, { top, water: 0, look: { ...look, proud: 1 } });
  assert.equal(proud.v.length, plain.v.length, 'the same face');
  // below the lip (which lies back on the land 0.3 m under its top) nothing stands inland of the line (z > 0)
  const behind = b => b.v.filter(p => p.z > 1e-9 && p.y < 20 - 0.31).length;
  assert.ok(behind(plain) > 0, 'an even face falls back behind its line in places');
  assert.equal(behind(proud), 0, 'a proud one never does');
});

test('a long shore cliff may be shaped in steps, and is the same cliff', () => {
  const whole = keeper(),
    stepped = keeper(),
    long = [
      [0, 0],
      [3000, 0],
    ],
    high = (x, z) => (z > 0 ? 20 : 0),
    work = shoreCliffWork(stepped, long, { top: high, water: 0 }),
    columns = buildShoreCliff(whole, long, { top: high, water: 0 });
  let step = work.next(),
    most = 0;
  while (!step.done) {
    const before = stepped.v.length;
    step = work.next();
    most = Math.max(most, stepped.v.length - before);
  }
  assert.equal(step.value, columns);
  assert.deepEqual(stepped.v, whole.v);
  assert.ok(most < whole.v.length / 3, `no step shapes the most of it (${most} of ${whole.v.length} corners)`);
});

test('no hollow of a cliff falls back behind the land it covers, whose cells slope down to the sea before the line', () => {
  const plateau = 20,
    slope = (x, z) => Math.min(plateau, Math.max(-5, plateau - (plateau + 5) * ((6.5 - z) / 6))), // down over the 6 m to z = 0.5
    b = keeper();
  buildShoreCliff(b, line, { top: slope, water: 0, look: { bulge: 4, lip: 14, read: 14, pocks: 0.3 } });
  const face = b.v.filter(p => p.y >= 0 && p.y < plateau - 3 && p.x > 1 && p.x < 159);
  assert.ok(face.length > 300);
  for (const { x, y, z } of face) assert.ok(slope(x, z) <= y + 1e-6, `the land stands ${slope(x, z) - y} m over the face at ${x}, ${y}`);
  assert.ok(new Set(face.map(p => p.z.toFixed(1))).size > 30, 'the face is broken as before');
});
