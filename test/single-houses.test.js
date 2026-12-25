/**
 * Houses of a list set down one by one: each told to the town near and far, where its row says.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { standHouses } from '../geometry/towns/single-houses.js';

test('each house stands on its place, turned as its row says, with the blocks it is from afar', () => {
  const houses = createHouseKit({ shapes: createUnitShapes() }),
    blocks = [],
    told = [],
    town = { add: (shape, ...where) => blocks.push([shape, ...where]) },
    quarter = { add: (spec, ids) => told.push([spec, ids]) };
  const [inn, tower] = standHouses({ houses, quarter, town }, { x: 100, y: 4, z: -30 }, [
    { x: 2, z: 3, up: 1, turn: 0.5, wide: 12, deep: 9, high: 7, rise: 4, across: true, wall: 0xc79f66, roof: 0x7c3d2b, seed: 1, n: 2 },
    { form: 'round', wide: 9, deep: 9, high: 12, rise: 6, wall: 0xa79b86, roof: 0x3f6e68, seed: 2 },
  ]);
  assert.deepEqual([inn.x, inn.y, inn.z, inn.rot, inn.w, inn.d, inn.h, inn.n], [102, 5, -27, 0.5, 12, 9, 7, 2]);
  assert.equal(inn.turn, true, 'its ridge along its front');
  assert.equal(tower.form, 'round');
  assert.deepEqual(
    told.map(([spec, ids]) => [spec, ids.length]),
    [
      [inn, 3],
      [tower, 2],
    ],
  );
  assert.deepEqual(
    blocks.map(([shape]) => shape),
    ['box', 'eaves', 'gable', 'cyl16', 'cone'],
  );
  const { kits } = houses.housesFromSpecs([inn, tower]);
  assert.ok(
    kits.some(({ position } = {}) => position?.length),
    'and both are built near by',
  );
});
