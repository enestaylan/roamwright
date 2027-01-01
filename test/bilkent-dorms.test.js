import assert from 'node:assert/strict';
import test from 'node:test';
import { shellPlan, baysOf } from '../geometry/premises/shell-plan.js';
import { plantedBeds } from '../geometry/land/planted-beds.js';
import { rowHouses } from '../examples/bilkent/dorms/row.js';
import { bars, yurt75, yurt76 } from '../examples/bilkent/dorms/single.js';
import { DORMITORIES } from '../examples/bilkent/dorms/index.js';
import { worldOf } from '../examples/bilkent/dorms/clear.js';
import { PLAIN, RAISED } from '../examples/bilkent/outskirts.js';
import { insidePolygon } from '../math/plane/polygon.js';

test('a footing and a cellar shift door and bay storeys together', () => {
  const house = shellPlan({
    outline: [
      [0, 0],
      [0, 8],
      [12, 8],
      [12, 0],
    ],
    foot: 2,
    cellars: 1,
    storeys: [{ height: 3 }, { height: 4 }],
    bays: baysOf(1, [['gate', 4, 8, 1]]),
    looks: { gate: { storeys: [-1, 0] } },
    doors: [[6, 7]],
  });
  assert.equal(house.storeys[0].height, 2);
  assert.deepEqual(house.fronts[0].storeys, [1, 2]);
  assert.deepEqual(
    house.storeys.map(row => row.rooms.doors.length),
    [0, 0, 1],
  );
  assert.equal(house.storeys[2].rooms.doors[0].barred, true);
});
test('the stepped row keeps each sign and approach with its own house', () => {
  assert.deepEqual(
    rowHouses.map(({ around }) => around.things.find(t => t.thing === 'wallName').letters.text),
    ['71', '72', '73', '74'],
  );
  assert.deepEqual(
    rowHouses.map(({ around }) => around.ways[0].line.at(-1)[1]),
    [19.4, 17.6, 15.8, 13.4],
  );
  assert.deepEqual(
    rowHouses.map(h => h.y),
    [31.55, 34.15, 38.35, 41.35],
  );
});
test('the integral and detached wings share four exposed stair gables', () => {
  const stairs = [yurt75, yurt76, ...bars].flatMap(h => h.around.things.filter(t => t.thing === 'spiralFireStair'));
  assert.equal(stairs.length, 4);
  assert.ok(stairs.every(s => s.floors === 4 && s.places.length === 1));
  assert.deepEqual(
    [yurt75, yurt76].map(h => h.roof.parts.length),
    [2, 1],
  );
});
test('a bent hedge leaves the path open and plants the corner once', () => {
  const beds = plantedBeds({
    hedges: [
      {
        kind: 'privet',
        line: [
          [0, 0],
          [2, 0],
          [2, 2],
        ],
        every: 1,
        size: 1,
      },
    ],
    isClear: x => x !== 1,
  });
  assert.deepEqual(
    beds.map(({ x, z }) => [x, z]),
    [
      [0, 0],
      [2, 0],
      [2, 1],
    ],
  );
});

test('no plain house of the map still stands where a dormitory is built', () => {
  const middle = points => [0, 1].map(axis => points.reduce((sum, point) => sum + point[axis] / points.length, 0)),
    built = DORMITORIES.map(plan => ({ name: plan.name, points: plan.outline.map(point => worldOf(plan, point).slice(0, 2)) })),
    twice = PLAIN.filter(({ way }) => !RAISED.has(way)).flatMap(({ name = 'a house', points }) =>
      built
        .filter(plan => insidePolygon(plan.points, ...middle(points)) || insidePolygon(points, ...middle(plan.points)))
        .map(plan => `${name} in ${plan.name}`),
    );
  assert.deepEqual(twice, []);
});
