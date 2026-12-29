// Fires in the open: a thing stands there, its flames and smoke are sites, and its light is a lamp's row.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHouseKit, createUnitShapes } from '../index.js';
import { planOpenFires, standOpenFires } from '../geometry/towns/open-fires.js';

test('each stands on the ground, burns on it, and lights as far as it is told', () => {
  const houses = createHouseKit({ shapes: createUnitShapes() }),
    kit = houses.kitNew(),
    fires = [{ thing: 'cookfire', x: 4, z: 9, smoke: 1.4 }, { thing: 'brazier', x: -6, z: 2, reach: 5 }]; // prettier-ignore
  const sites = standOpenFires(fires, () => houses.site({ ...kit, groundAt: () => 3 }), { groundAt: () => 3 });
  assert.deepEqual(sites.map(({ type }) => type), ['fire', 'smoke', 'fire']); // prettier-ignore
  assert.ok(sites.every(({ y }) => y > 3 && y < 4.5) && kit.wood.count > 0);
  const lamps = planOpenFires(fires);
  assert.equal(lamps[1].reach, 5);
  assert.ok(lamps[0].reach > 8 && lamps.every(({ up }) => up > 0.4 && up < 2));
  assert.throws(() => planOpenFires([{ thing: 'volcano', x: 0, z: 0 }]), /there is none "volcano"/);
});
