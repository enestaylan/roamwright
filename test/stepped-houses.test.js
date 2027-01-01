import assert from 'node:assert/strict';
import test from 'node:test';
import { groundAround } from '../geometry/premises/around-house.js';
import { pierWindows, steppedHouses } from '../geometry/premises/stepped-houses.js';

test('each house meets its own street level without changing the shared entrance', () => {
  const door = [5, 0],
    landing = {
      outline: [
        [3, -2],
        [3, 0],
        [7, 0],
        [7, -2],
      ],
    },
    stair = { from: [5, -3], to: [5, -2], y0: -0.45, y1: 0, steps: 3, width: 3 },
    pot = { thing: 'planter', places: [[3.5, -1, 0]] },
    plan = {
      outline: [
        [0, 0],
        [0, 6],
        [10, 6],
        [10, 0],
      ],
      levels: [3, 3],
      piers: { out: 0.12 },
      window: { width: 0.8 },
      doors: [door],
      sign: { place: [5, -0.15, Math.PI], y: 2.5, high: 0.3 },
      way: { from: stair.from, width: 3, surface: 'flags' },
      around: { aprons: [landing], flights: [stair], things: [{ thing: 'doormat', places: [[5, -0.6, 0]] }] },
    },
    sites = [
      { name: 'Up', number: 1, at: [0, 0], y: 2, out: -6 },
      { name: 'Level', number: 2, at: [10, 0], y: 3, out: -5, way: { from: stair.to }, around: { flights: [], things: [pot] } },
      {
        name: 'Down',
        number: 3,
        at: [20, 0],
        y: 4,
        out: -8,
        way: { from: [5, -4] },
        around: { flights: [{ ...stair, from: [5, -4], y0: 0.9, steps: 6 }] },
      },
      {
        name: 'Slope',
        number: 4,
        at: [30, 0],
        y: 5,
        out: -10,
        way: { from: [5, -7] },
        around: { aprons: [], flights: [], ramps: [{ from: [5, -7], to: stair.to, width: 3, y0: 0.3, y1: 0 }] },
      },
      {
        name: 'Opposite',
        number: 5,
        at: [40, 0],
        y: 6,
        out: 11,
        doors: [[5, 6]],
        sign: { place: [5, 6.15, 0] },
        way: { from: [5, 6], width: 2 },
        around: { flights: [], aprons: [], things: [] },
      },
    ],
    row = steppedHouses(plan, sites),
    ground = row.map(house => groundAround(house, house.around));
  assert.deepEqual(
    ground.map(g => g.areas[0].line),
    [
      [
        [5, -3],
        [5, -6],
      ],
      [
        [15, -2],
        [15, -5],
      ],
      [
        [25, -4],
        [25, -8],
      ],
      [
        [35, -7],
        [35, -10],
      ],
      [
        [45, 6],
        [45, 11],
      ],
    ],
  );
  assert.deepEqual(
    ground.map(g => g.flights.map(f => [f.y0, f.y1])),
    [[[1.55, 2]], [], [[4.9, 4]], [[5.3, 5]], []],
  );
  assert.equal(ground[3].flights[0].isRamp, true);
  assert.equal(ground[1].grades[0].y, 3);
  assert.equal(ground[4].grades.length, 0);
  assert.equal(ground[4].areas[0].width, 2);
  assert.ok(ground.every(g => g.areas[0].surface === 'flags'));
  const signs = row.map(house => house.around.things.find(t => t.thing === 'wallName'));
  assert.deepEqual(
    signs.map(t => t.letters.text),
    ['1', '2', '3', '4', '5'],
  );
  assert.deepEqual(signs[4].places, [[5, 6.15, 0]]);
  assert.equal(signs[4].letters.high, 0.3);
  assert.deepEqual(
    row.map(h => h.around.things.includes(pot)),
    [false, true, false, false, false],
  );
  assert.deepEqual(row[4].around.things, [signs[4]]);
  assert.deepEqual(plan.around.flights, [stair]);
});

test('the full window frame fits between piers at both ends of a wall and through its middle', () => {
  for (const long of [3.45, 4.1, 6.58, 7.6, 9.45, 13.7, 18]) {
    const width = 0.86,
      [{ piers }, ...rows] = pierWindows({ near: [0, 0], long }, { levels: [3, 3, 3, 3], window: { width }, piers: { out: 0.2 } });
    const centres = piers.at;
    assert.equal(centres[0], piers.width / 2);
    assert.ok(Math.abs(centres.at(-1) + piers.width / 2 - long) < 1e-8);
    for (const { windows } of rows) {
      assert.equal(windows.at.length, centres.length - 1);
      for (const [i, middle] of windows.at.entries()) {
        const clearance = Math.min(middle - centres[i], centres[i + 1] - middle) - (width + piers.width) / 2;
        assert.ok(clearance >= 0.0199, `wall ${long}, window ${i}, clearance ${clearance}`);
      }
    }
    if (long === 7.6) assert.notDeepEqual(rows[0].windows.at, rows[1].windows.at);
  }
});
