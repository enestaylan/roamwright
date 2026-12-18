import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder } from '../index.js';
import { EARTH_FORM, bankRows, earthRowArrays, layEarthRows, rampRows, ridgeRows, rowsSurface } from '../geometry/earth-forms.js';

// A plain at 2 m with a long low swell across it.
const ground = (x, z) => 2 + Math.sin(x * 0.05) * 0.8 + z * 0;

test('a ramp falls from its head to its foot, never under the ground, its flanks sunk at their edges', () => {
  const rows = rampRows({ from: [0, 0], to: [0, 60], wide: [12, 20], level: [10, 2.5], ground });
  assert.equal(rows.length, EARTH_FORM.rampAlong + 1);
  const mid = row => row[Math.floor(row.length / 2)];
  assert.ok(Math.abs(mid(rows[0])[1] - 10) < 1e-9);
  for (let i = 1; i < rows.length; i++) assert.ok(mid(rows[i])[1] <= mid(rows[i - 1])[1] + 1e-9, 'it never climbs');
  for (const row of rows) {
    assert.ok(row[0][1] < ground(row[0][0], row[0][2]), 'the flank is sunk at its edge');
    for (const p of row.slice(1, -1)) assert.ok(p[1] >= ground(p[0], p[2]), 'the surface stands on the ground');
  }
  const head = rows[0],
    foot = rows.at(-1);
  assert.ok(
    Math.hypot(foot[1][0] - foot.at(-2)[0], foot[1][2] - foot.at(-2)[2]) >
      Math.hypot(head[1][0] - head.at(-2)[0], head[1][2] - head.at(-2)[2]),
    'it fans out',
  );
});

test("a bank's crown runs evenly over the swell and stands over the ground", () => {
  const rows = bankRows({
    line: [
      [0, 0],
      [300, 0],
    ],
    ground,
    crown: 6,
    height: 1.5,
  });
  const crowns = rows.map(r => r[1][1]);
  const spread = Math.max(...crowns) - Math.min(...crowns);
  assert.ok(spread < 1.6, `evened out (${spread.toFixed(2)} m against the swell's 1.6)`);
  for (const r of rows) assert.ok(r[1][1] >= ground(r[1][0], r[1][2]) + EARTH_FORM.least - 1e-9);
});

test('a ridge stands along its line and is laid as lit triangles facing up', () => {
  const rows = ridgeRows({
    line: [
      [0, 0],
      [40, 10],
      [80, 0],
    ],
    ground,
    height: 3,
    base: 4,
  });
  for (const r of rows) assert.ok(r[1][1] > ground(r[1][0], r[1][2]));
  const builder = new GeometryBuilder(),
    laid = layEarthRows(builder, rows, () => [0.5, 0.4, 0.3]);
  assert.equal(laid, (rows.length - 1) * 2 * 2);
  assert.equal(builder.p.length, laid * 9);
  for (let i = 1; i < builder.n.length; i += 3) assert.ok(builder.n[i] >= 0, 'faces up');
});

test('a broad ridge laid with more points across follows the ground under it and swells to its crest', () => {
  const line = [
      [0, 0],
      [80, 0],
    ],
    narrow = ridgeRows({ line, ground, height: 3, base: 20 }),
    broad = ridgeRows({ line, ground, height: 3, base: 20, across: 9 });
  assert.equal(narrow[0].length, 3);
  assert.equal(broad[0].length, 9);
  assert.equal(broad.length, narrow.length);
  for (const row of broad) {
    assert.ok(row[0][1] < ground(row[0][0], row[0][2]) && row[8][1] < ground(row[8][0], row[8][2]), 'its feet are sunk');
    const over = row.map(p => p[1] - ground(p[0], p[2]));
    for (let j = 1; j < 8; j++) assert.ok(over[j] >= 0, 'every point between stands on the ground');
    assert.ok(Math.abs(over[4] - 3) < 1e-9, 'the crest stands its height over the ground');
    assert.ok(over[2] < over[4] && over[6] < over[4] && over[1] < over[2], 'it swells to the crest');
  }
});

test('earthRowArrays merges row strips into smooth upward-wound indexed geometry with world UVs', () => {
  const a = ridgeRows({
      line: [
        [0, 0],
        [40, 0],
      ],
      ground,
      height: 3,
      base: 10,
      across: 5,
    }),
    b = ridgeRows({
      line: [
        [0, 30],
        [40, 30],
      ],
      ground,
      height: 2,
      base: 8,
      across: 5,
    }),
    arrays = earthRowArrays([a, b], { grain: 10 });
  const expectedVerts = (a.length + b.length) * 5;
  assert.equal(arrays.position.length, expectedVerts * 3);
  assert.equal(arrays.normal.length, expectedVerts * 3);
  assert.equal(arrays.uv.length, expectedVerts * 2);
  assert.equal(arrays.index.length, (a.length - 1 + (b.length - 1)) * 4 * 2 * 3);
  for (let i = 0; i < expectedVerts; i++) {
    const nx = arrays.normal[i * 3],
      ny = arrays.normal[i * 3 + 1],
      nz = arrays.normal[i * 3 + 2];
    assert.ok(Math.abs(Math.hypot(nx, ny, nz) - 1) < 1e-5, 'unit normal');
    assert.ok(ny > 0, 'faces up');
    assert.ok(Math.abs(arrays.uv[i * 2] - arrays.position[i * 3] / 10) < 1e-5, 'world-space U');
    assert.ok(Math.abs(arrays.uv[i * 2 + 1] - arrays.position[i * 3 + 2] / 10) < 1e-5, 'world-space V');
  }
  const empty = earthRowArrays([]);
  assert.equal(empty.position.length, 0);
  assert.equal(empty.index.length, 0);
});

test('the surface of laid rows is read back where they stand, and nothing off them', () => {
  const flat = () => 2,
    rows = rampRows({ from: [0, 0], to: [0, 60], wide: [12, 20], level: [10, 2.5], ground: flat }),
    bank = bankRows({
      line: [
        [100, 0],
        [160, 0],
      ],
      ground: flat,
      crown: 6,
      height: 1.5,
    }),
    surface = rowsSurface([rows, bank]);
  assert.ok(Math.abs(surface(rows[7][3][0], rows[7][3][2]) - rows[7][3][1]) < 1e-9, 'a corner of the mesh: its own height');
  const a = rows[7][3],
    b = rows[8][3];
  assert.ok(Math.abs(surface((a[0] + b[0]) / 2, (a[2] + b[2]) / 2) - (a[1] + b[1]) / 2) < 1e-9, "a quad's middle: between its corners");
  assert.equal(surface(100, 30), -Infinity, 'off every strip');
  assert.equal(surface(0, -5), -Infinity, 'before the head');
  assert.equal(surface(30, 30), -Infinity, 'past the flank');
  assert.ok(Math.abs(surface(130, 0) - 3.5) < 1e-9, "the bank's crown over a plain at 2 m");
  const turned = rows.map(row => [...row].reverse());
  assert.ok(
    Math.abs(rowsSurface([turned])(a[0] + 0.3, a[2] - 0.2) - surface(a[0] + 0.3, a[2] - 0.2)) < 1e-9,
    'a strip laid the other way round reads the same',
  );
  assert.equal(rowsSurface([])(0, 0), -Infinity, 'nothing laid');
});
