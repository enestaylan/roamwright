/** A fountain in a wall, for people and for herds. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { wallFountain } from '../geometry/towns/wall-fountain.js';

const houses = createHouseKit({ shapes: createUnitShapes() }),
  made = words => wallFountain(houses.site(houses.kitNew(), { seed: 5 }), words);

test('its spouts stand over its trough, whatever its breadth', () => {
  for (const words of [{}, { wide: 1.5, high: 1.6, trough: 0.4, pointed: 0 }, { wide: 7, spouts: 4, trough: 5.6 }]) {
    const { spouts, water, solids } = made(words),
      middle = water.at.elements[12];
    assert.equal(spouts.length, words.spouts ?? 1);
    assert.equal(solids.length, 1);
    for (const { at } of spouts) {
      assert.ok(Math.abs(at.elements[12] - middle) < water.wide / 2 + 0.1);
      assert.ok(at.elements[13] > water.at.elements[13]);
    }
  }
});
