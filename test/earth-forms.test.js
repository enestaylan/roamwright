import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder } from '../index.js';
import { EARTH_FORM, bankRows, driftRows, moundRows, rampRows, ridgeRows } from '../geometry/land/earth-rows.js';
import { earthRowArrays, layEarthRows, layPosedRows } from '../geometry/land/earth-forms.js';
import { drowning } from '../geometry/land/earth-drowning.js';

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

test('a drift swells to its middle and dies into the ground all round, turned as it is told', () => {
  const told = { x: 30, z: -4, wide: 6, deep: 3, height: 0.4, ground, turn: Math.PI / 2, across: 9, along: 9 },
    rows = driftRows(told),
    over = ([x, y, z]) => y - ground(x, z);
  assert.ok(Math.abs(over(rows[4][4]) - 0.38) < 1e-9, 'its middle');
  for (const p of [...rows[0], ...rows.at(-1), ...rows.map(row => row[0]), ...rows.map(row => row.at(-1))])
    assert.ok(over(p) < 0 && over(p) > -0.03, 'its edge lies just under the ground');
  // its breadth runs along z when it is turned a quarter round
  assert.ok(Math.abs(rows[0][0][2] - rows[0].at(-1)[2]) > 5.9 && Math.abs(rows[0][0][0] - rows[0].at(-1)[0]) < 1e-9);
  const leaning = driftRows({ ...told, lean: 0.5 })[4];
  assert.ok(over(leaning[6]) > over(leaning[2]), 'and it may lean');
});

test('a mound is level round what stands in it, dies into the ground all round and leaves its way in open', () => {
  const told = { x: 5, z: -3, wide: 20, deep: 16, height: 2, ground, open: { wide: 5, from: 0 } },
    rows = moundRows(told),
    over = ([x, y, z]) => y - ground(x, z);
  assert.ok(Math.abs(over(rows[8][10]) - 1.86) < 1e-9 && Math.abs(over(rows[7][12]) - 1.86) < 1e-9, 'its top is level');
  for (const p of [...rows[0], ...rows.at(-1), ...rows.map(row => row[0]), ...rows.map(row => row.at(-1))])
    assert.ok(over(p) < 0, 'its foot lies under the ground');
  assert.ok(over(rows[11][10]) < 0 && over(rows[5][10]) > 1, 'open on one side alone');
  const laid = turned => {
    const builder = Object.assign(new GeometryBuilder(), { ox: 100, oy: 3, oz: -40 });
    assert.equal(
      layEarthRows(builder, turned, () => [0.5, 0.4, 0.3], { smooth: true }),
      640,
    );
    return builder;
  };
  for (const builder of [laid(rows), laid([...rows].reverse())]) {
    assert.equal(builder.p.length, 640 * 9);
    for (let i = 1; i < builder.n.length; i += 3) assert.ok(builder.n[i] > 0, 'lit from above, whichever way its rows run');
    assert.ok(Math.min(...builder.p.filter((_, i) => i % 3 === 0)) >= 95 - 1e-6, 'and in the frame of its builder');
  }
});

test('a form is laid in the frame of its builder, wherever that begins', () => {
  const rows = driftRows({ x: 0, z: 0, wide: 4, deep: 4, height: 0.5, ground: () => 0 }),
    [plain, moved] = [new GeometryBuilder(), Object.assign(new GeometryBuilder(), { ox: 100, oy: 3, oz: -40 })];
  for (const builder of [plain, moved]) layEarthRows(builder, rows, () => [0.5, 0.4, 0.3]);
  const [from, to] = [plain, moved].map(builder => [...builder.p]);
  assert.ok(from.length && from.every((n, i) => Math.abs(to[i] - n - [100, 3, -40][i % 3]) < 1e-3));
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

test('a water over a form dives it into the land: as laid on dry ground, never raised, taken at the shore, and the dry part as it was', () => {
  // a plain falling from 6 m at z = 0 to -2 m at z = 80
  const slope = (x, z) => 6 - z * 0.1,
    rows = rampRows({ from: [0, 0], to: [0, 60], wide: [12, 20], level: [8, 0], ground: slope }),
    dry = rows.map(row => row.map(p => p[1])),
    { reach, shore, deep, clear } = EARTH_FORM.drown,
    water = drowning(rows, { ground: slope });
  assert.equal(water.at(0), rows, 'the rows themselves, drowned in place');
  rows.forEach((row, i) =>
    row.forEach((p, j) => {
      const g = slope(p[0], p[2]); // the water stands at 0
      if (g >= reach + 1) assert.equal(p[1], dry[i][j], 'dry ground: as it was laid');
      else assert.ok(p[1] <= Math.max(dry[i][j], g + clear) + 1e-9, 'it is never raised past what it was laid or the floor near the water');
      if (g <= shore) assert.ok(Math.abs(p[1] - (g - deep)) < 1e-9, 'at the shore: taken, deep under the ground');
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
  assert.ok(water.changed, 'a water at the form moved it');
  water.at(-100);
  assert.deepEqual(
    rows.map(row => row.map(p => p[1])),
    dry,
    'no water: dry again, exactly as laid',
  );
  assert.ok(water.changed, 'the water going out of reach moved it back');
  water.at(-200);
  assert.ok(!water.changed, 'a water out of reach and out of reach again moves nothing');
  water.at(4);
  assert.ok(rows[0][3][1] < dry[0][3], 'a higher water settles the head too');
  assert.equal(drowning([], { ground: slope }).at(0).length, 0);
});

test('a corner dives in one continuous fall at the water: no jump between standing and taken, the form held up to the dive', () => {
  // ground rising 0.2 m for each metre of run
  const hill = x => 10 + x * 0.2,
    { reach, deep, dive, cut, clear } = EARTH_FORM.drown,
    span = 0.2 * dive,
    // corners laid a hand's depth, a metre and a half over the ground, and one laid sunk at a form's edge
    stand = (laid, rise) => drowning([[[0, 10 + laid, 0]]], { ground: hill }).at(10 - rise)[0][0][1] - 10;
  for (const laid of [0.05, 0.25, 1.8, -0.45]) {
    let last = -Infinity;
    for (let rise = 0; rise <= reach + span + 1; rise += 0.005) {
      const h = stand(laid, rise);
      if (rise < cut + span - 0.01)
        assert.ok(h >= last - 1e-9, `laid ${laid} over: a lower water never leaves it lower in the dive (rise ${rise.toFixed(2)})`);
      assert.ok(Math.abs(h - last) < 0.1 || last === -Infinity, `laid ${laid} over: no jump at rise ${rise.toFixed(2)} (${last} to ${h})`);
      assert.ok(h <= Math.max(laid, clear) + 1e-9, `laid ${laid} over: never raised past what it was laid or the floor (${h})`);
      last = h;
    }
    assert.ok(Math.abs(stand(laid, reach + span + 0.01) - laid) < 1e-9, `laid ${laid} over: as laid out of the water's reach`);
    assert.ok(Math.abs(stand(laid, 0) + deep) < 1e-9, `laid ${laid} over: taken at the water`);
  }
  // a thin edge is no skin: a corner laid 5 cm over lies under the ground from the dive's start to the shore, while one laid a metre
  // and a half stands there; and the floor is gone well before the reach
  assert.ok(stand(0.05, cut + span + 0.01) < 0, 'a skin is taken under the ground near the water');
  assert.ok(stand(1.8, cut + span + 0.01) > 0.2, 'what stands thick stays');
  assert.ok(stand(0.001, reach * 0.8) < 0.01, 'no skin held up on the sand far from the water');
  // every corner laid a hand or more over the ground ends at the water (a thinner one is a skin, taken sooner): crossing the ground between the shore and the end of its dive
  const crossing = laid => {
    let rise = 0;
    while (rise < reach && stand(laid, rise) < 0) rise += 0.005;
    return rise;
  };
  for (const laid of [1.8])
    assert.ok(crossing(laid) > EARTH_FORM.drown.shore && crossing(laid) < cut + span, `laid ${laid}: ends at the water`);
});

test('the dive is as short along the ground as it is told, whatever the ground rises: its run, not the rise, sets it', () => {
  const { dive } = EARTH_FORM.drown;
  for (const slope of [0.05, 0.5]) {
    const ground = x => 10 + x * slope,
      row = Array.from({ length: 800 }, (_, i) => [i * 0.25, ground(i * 0.25) + 1.8, 0]),
      // the water at the ground's height at x = 20: where a crown's dive begins is a little over it
      drowned = drowning([row], { ground }).at(ground(20))[0],
      lies = drowned.map(p => p[1] - ground(p[0], p[2])),
      taken = lies.lastIndexOf(-EARTH_FORM.drown.deep),
      standing = lies.findIndex(h => h >= 0),
      run = (standing - taken) * 0.25;
    assert.ok(taken > 0 && standing > taken, `slope ${slope}: taken, then standing`);
    assert.ok(run <= dive, `slope ${slope}: the dive from taken to over the ground runs ${run} m`);
  }
});

test("a ramp laid in closer rows is dived along the ground's own contour: its edge follows it, not the rows", () => {
  // a plain rising 1 m in 10 to the south, the water along its 4 m contour
  const plain = (x, z) => 0.1 * z + 0.2 * Math.sin(x * 0.2),
    cut = along => {
      const rows = rampRows({ from: [0, 0], to: [0, 100], wide: [20, 40], level: [5, 3], ground: plain, along });
      drowning(rows, { ground: plain }).at(4);
      // where each column's surface crosses the ground: the ground's height there
      const heights = [];
      for (let j = 1; j < rows[0].length - 1; j++)
        for (let i = 1; i < rows.length; i++) {
          const a = rows[i - 1][j],
            b = rows[i][j],
            fa = a[1] - plain(a[0], a[2]),
            fb = b[1] - plain(b[0], b[2]);
          if (fa < 0 !== fb < 0) {
            const t = fa / (fa - fb);
            heights.push(plain(a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t));
            break;
          }
        }
      return Math.max(...heights) - Math.min(...heights);
    };
  assert.ok(cut(56) <= cut(EARTH_FORM.rampAlong) + 1e-9, 'closer rows end the ramp along a contour at least as even');
  assert.equal(
    rampRows({ from: [0, 0], to: [0, 60], wide: [12, 20], level: [8, 0], ground: plain, along: 40 }).length,
    41,
    'rows: one more than the pieces along it',
  );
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
