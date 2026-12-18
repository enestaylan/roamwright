import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder } from '../index.js';
import {
  EARTH_FORM,
  bankRows,
  drowning,
  earthRowArrays,
  layEarthRows,
  layPosedRows,
  rampRows,
  ridgeRows,
} from '../geometry/earth-forms.js';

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

test('a water over a form takes what it covers, settles what it leaves clear of the ground, and leaves the dry part as it was', () => {
  // a plain falling from 6 m at z = 0 to -2 m at z = 80
  const slope = (x, z) => 6 - z * 0.1,
    rows = rampRows({ from: [0, 0], to: [0, 60], wide: [12, 20], level: [8, 0], ground: slope }),
    dry = rows.map(row => row.map(p => p[1])),
    { reach, shore, clear, deep } = EARTH_FORM.drown,
    water = drowning(rows, { ground: slope });
  assert.equal(water.at(0), rows, 'the rows themselves, drowned in place');
  rows.forEach((row, i) =>
    row.forEach((p, j) => {
      const g = slope(p[0], p[2]),
        rise = g; // the water stands at 0
      if (rise >= reach) assert.equal(p[1], dry[i][j], 'dry ground: as it was laid');
      else {
        // near the water a corner either stands clear of the ground or lies deep under it: never a skin the ground's mesh can show through
        assert.ok(
          p[1] - g >= clear - 1e-9 || g - p[1] >= deep - 1e-9,
          `corner ${i},${j} stands ${(p[1] - g).toFixed(3)} m over the ground`,
        );
        assert.ok(p[1] <= dry[i][j] + 1e-12, 'it is never raised');
        if (rise <= shore || p[1] - g < clear) assert.ok(Math.abs(p[1] - (g - deep)) < 1e-9, 'taken: deep under the ground');
        else assert.ok(p[1] - g < dry[i][j] - g + 1e-12, 'settled: no more of its height than it was laid with');
      }
    }),
  );
  assert.equal(rows[0][3][1], dry[0][3], 'the head, high and dry, is untouched');
  assert.ok(rows.at(-1)[3][1] < slope(0, rows.at(-1)[3][2]), 'the foot is taken');
  // the same rows answer any level, always from the heights they were laid with
  const once = rows.map(row => row.map(p => p[1]));
  water.at(0);
  assert.deepEqual(
    rows.map(row => row.map(p => p[1])),
    once,
    'asking again changes nothing',
  );
  water.at(-100);
  assert.deepEqual(
    rows.map(row => row.map(p => p[1])),
    dry,
    'no water: dry again, exactly as laid',
  );
  water.at(4);
  assert.ok(rows[0][3][1] < dry[0][3], 'a higher water settles the head too');
  assert.equal(drowning([], { ground: slope }).at(0).length, 0);
});

test('a settling corner keeps a share of its height that eases from none at the shore to all at the reach', () => {
  const flat = () => 10,
    // a corner laid a metre over the flat ground, its row beside it
    water = drowning(
      [
        [
          [0, 11, 0],
          [4, 11, 0],
          [8, 11, 0],
        ],
      ],
      { ground: flat },
    ),
    { reach, shore, deep } = EARTH_FORM.drown,
    stand = rise => {
      const [[, middle]] = water.at(10 - rise);
      return middle[1] - 10;
    };
  assert.ok(Math.abs(stand(reach) - 1) < 1e-12, 'at the reach: all of its height');
  assert.ok(stand(reach - 0.01) <= 1 && stand(reach - 0.01) > 0.99, 'easing in');
  // half way a corner keeps half its height (an eased curve is symmetric about its middle)
  assert.ok(Math.abs(stand((reach + shore) / 2) - 0.5) < 1e-9, `half way: ${stand((reach + shore) / 2)}`);
  // a metre of height settles under EARTH_FORM.drown.clear before the shore, and is then taken rather than left as a skin
  assert.ok(Math.abs(stand(shore) + deep) < 1e-9, 'at the shore: taken');
});

test('a corner laid under clear over the ground is taken near the water, though the water has not risen to settle it', () => {
  const flat = () => 10,
    // a corner laid 0.2 m over the flat ground: a ramp's thin edge, on ground that will stand over the flood
    corner = () => [
      [
        [0, 10.2, 0],
        [4, 10.2, 0],
        [8, 10.2, 0],
      ],
    ],
    skin = (water = {}) => drowning(corner(), { ground: flat, ...water }),
    { deep, reach } = EARTH_FORM.drown,
    over = (water, rise) => {
      const [[, middle]] = water.at(10 - rise);
      return middle[1] - 10;
    };
  assert.ok(Math.abs(over(skin(), reach + 0.5) - 0.2) < 1e-9, 'by default only where the water has risen to settle it');
  assert.ok(Math.abs(over(skin(), reach - 0.5) + deep) < 1e-9, 'within the reach: taken, thin as it is');
  assert.ok(Math.abs(over(skin({ thin: 8 }), 5) + deep) < 1e-9, '5 m over the water, under a thin reach of 8: taken');
  assert.ok(Math.abs(over(skin({ thin: 8 }), 9) - 0.2) < 1e-9, '9 m over the water: as it was laid');
  const whole = () =>
    drowning(
      [
        [
          [0, 11.5, 0],
          [4, 11.5, 0],
          [8, 11.5, 0],
        ],
      ],
      { ground: flat, thin: 8 },
    );
  assert.ok(Math.abs(over(whole(), 5) - 1.5) < 1e-9, 'a corner standing clear of the ground is not touched there');
});

test('posed rows lay the triangles layEarthRows lays, and pose again from the rows', () => {
  const slope = (x, z) => 6 - z * 0.1,
    a = rampRows({ from: [0, 0], to: [0, 60], wide: [12, 20], level: [8, 0], ground: slope }),
    b = bankRows({
      line: [
        [-40, 10],
        [40, 10],
      ],
      ground: slope,
      crown: 6,
      height: 1.5,
    }),
    tone = (x, y, z, across) => [0.5 + 0.1 * Math.sin(x), 0.4, 0.3 + across * 0.02];
  const builder = new GeometryBuilder();
  layEarthRows(builder, a, tone);
  layEarthRows(builder, b, tone);
  const plain = builder.parts(true),
    { parts, pose } = layPosedRows([a, b], tone, slope);
  assert.deepEqual(parts.position, plain.position, 'the dry pose is the dry laying, vertex for vertex');
  assert.deepEqual(parts.normal, plain.normal, 'the same face normals');
  assert.deepEqual(parts.color, plain.color, 'the same colours');
  // the water stands at 0: what it took lies collapsed under the ground, what it left stands as its rows do
  const drownA = drowning(a, { ground: slope }),
    drownB = drowning(b, { ground: slope });
  drownA.at(0);
  drownB.at(0);
  pose();
  const standing = [],
    collapsed = [];
  for (let q = 0; q < parts.position.length / 18; q++) {
    const v = q * 18,
      same = [3, 6, 9, 12, 15].every(
        o => parts.position[v + o] === parts.position[v] && parts.position[v + o + 2] === parts.position[v + 2],
      );
    (same ? collapsed : standing).push(q);
    for (let k = 0; k < 6; k++) assert.ok(parts.normal[v + k * 3 + 1] >= 0, 'every face still looks up');
  }
  assert.ok(collapsed.length > 0 && standing.length > 0, 'some quads taken, some left');
  // every corner the water took lies deep under the ground, and no standing quad is whole under it
  const under = rows => rows.flat().filter(p => slope(p[0], p[2]) - p[1] >= EARTH_FORM.sink - 1e-4).length;
  assert.ok(under(a) + under(b) > 0);
  // dry again: the arrays come back to the laying, byte for byte
  drownA.at(-100);
  drownB.at(-100);
  pose();
  assert.deepEqual(parts.position, plain.position);
  assert.deepEqual(parts.normal, plain.normal);
});
