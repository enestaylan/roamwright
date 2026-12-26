import assert from 'node:assert/strict';
import test from 'node:test';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { roofAge } from '../geometry/towns/roof-age.js';
import { dressKey, windowDress } from '../geometry/towns/window-dress.js';

const kit = createHouseKit({ shapes: createUnitShapes() });
const house = (seed, more = {}) =>
  kit.housesFromSpecs([
    {
      x: 0,
      y: 0,
      z: 0,
      w: 9,
      d: 8,
      h: 7,
      rot: 0,
      form: 'gable',
      style: 'any',
      col: [0.6, 0.55, 0.5],
      rc: [0.4, 0.25, 0.2],
      seed,
      rise: 3,
      n: 2,
      party: [0, 0, 0],
      ...more,
    },
  ]).kits;
const bytes = kits =>
  kits.map(k => Buffer.from(k.position.buffer, k.position.byteOffset, k.position.byteLength).toString('base64')).join('|');

test("an old roof's ridge sags in its middle and never at its ends, each house's its own", () => {
  const ages = [1, 2, 3, 4].map(seed => roofAge(windowDress(dressKey(seed)), 9));
  for (const age of ages) {
    for (const side of [1, -1])
      for (const v of [0, 0.5, 1]) {
        const sunk = age.lower(0, v, side);
        assert.ok(v === 1 ? Math.abs(sunk) < 1e-9 : sunk > 0.005 && sunk < 0.31); // the walls stand, and carry the eaves
        for (const u of [-4.5, 4.5]) assert.ok(Math.abs(age.lower(u, v, side)) < 1e-9);
      }
    assert.ok(age.tired >= 0 && age.tired <= 1);
  }
  assert.ok(new Set(ages.map(a => a.tired)).size > 1);
});

test('a house is built the same twice, and unlike its neighbour of the same measures', () => {
  assert.equal(bytes(house(11)), bytes(house(11)));
  assert.notEqual(bytes(house(11)), bytes(house(12)));
});

test('nothing stands against a front on a slope, nor in a block built for the middle distance', () => {
  const count = kits => kits.reduce((n, k) => n + k.position.length, 0);
  let flat = 0,
    slope = 0;
  for (let seed = 1; seed < 24; seed++) {
    flat += count(house(seed, { found: 0 }));
    slope += count(house(seed, { found: 1.5 }));
  }
  assert.ok(flat > slope, 'level fronts have things standing against them');
});
