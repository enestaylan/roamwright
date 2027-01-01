import assert from 'node:assert/strict';
import test from 'node:test';
import { seatedRound, terrace } from '../geometry/rooms/furniture-groups.js';
import { atChairs, placesOf, seatParties } from '../motion/towns/chair-parties.js';

test('the people on a terrace turn with it, sit at its level and stay at their own table', () => {
  const tables = terrace(
      [
        [0, 0],
        [4, 0],
        [8, 0],
      ],
      { y: -2 },
    ),
    rows = tables.things.filter(row => row.thing === 'shellChair'),
    plan = { at: [40, 5], y: 3, turn: Math.PI / 2 },
    groups = atChairs(rows, { plan, table: 0.74, stay: { busy: 4 }, seed: 7 });
  assert.deepEqual(placesOf(plan)(4, 0), [40, 1]);
  assert.equal(groups.flatMap(group => group.spots).length, 11);
  const seen = new Set();
  for (const { busy, spots } of groups) {
    assert.equal(busy, 4);
    const table = Math.round((5 - spots[0].z) / 4);
    for (const { x, y, z, yaw, table: top } of spots) {
      assert.equal(y, 1);
      assert.ok(Math.abs(top - 0.74) < 1e-8);
      assert.ok(Math.hypot(x + 0.94 * Math.sin(yaw) - 40, z + 0.94 * Math.cos(yaw) - (5 - 4 * table)) < 1e-8);
      seen.add([x, z].join());
    }
  }
  assert.equal(seen.size, 11);
});

test('a terrace can seat different parties and leave a table free without moving its shade', () => {
  const centres = [
    [0, 0],
    [4, 0],
    [8, 0],
    [12, 0],
    [16, 0],
    [20, 0],
  ];
  const { things, parasols } = terrace(centres, { chairs: [2, 0, 2, 3] });
  const rows = things.filter(row => row.thing === 'shellChair');
  assert.deepEqual(
    rows.map(row => row.places.length),
    [2, 0, 2, 3, 4, 3],
  );
  assert.deepEqual(parasols.places, centres);
  assert.deepEqual(things.find(row => row.thing === 'roundTable').places, centres);
  assert.equal(atChairs(rows, { table: 0.74 }).flatMap(group => group.spots).length, 14);
});

test('a row of low stools without a table and a ring of high seats', () => {
  const stools = atChairs(
    [
      {
        places: [
          [1, 2],
          [2, 2],
        ],
      },
    ],
    { height: 0.35 },
  );
  assert.ok(stools.every(({ spots }) => spots.every(spot => Math.abs(spot.y + 0.1) < 1e-8 && spot.z === 1.9 && !('table' in spot))));
  const high = atChairs([seatedRound('stool', [0, 0], 6, 1)], { height: 0.7, table: 1.05 });
  assert.equal(high.flatMap(group => group.spots).length, 6);
  assert.ok(high.every(({ spots }) => spots.every(spot => Math.abs(spot.table - 0.8) < 1e-8)));
  assert.deepEqual(atChairs([]), []);
});

test('people facing one another can share a table but not a shelf between them', () => {
  const pair = [
      { x: 0, z: 0, yaw: 0 },
      { x: 0, z: 1.5, yaw: Math.PI },
    ],
    random = () => 0.75;
  assert.deepEqual(seatParties(pair, random, true), [pair]);
  assert.deepEqual(seatParties(pair, random, false), [[pair[0]], [pair[1]]]);
  assert.equal(atChairs([{ places: pair.map(({ x, z, yaw }) => [x, z, yaw]) }], { table: 0.75, seed: 1 }).length, 1);
});
