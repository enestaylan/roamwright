import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cityHouseJobs, orderStreetThings } from '../geometry/towns/city-house-jobs.js';
import { planQuarter } from '../geometry/towns/city-quarter.js';
import { createStreetComers } from '../rendering/towns/street-comers.js';

// A street of squares forty metres apart, whose things a worker makes in a turn.
function street() {
  let added = 0;
  const held = new Map(),
    batch = {
      add: () => (held.set(added, true), added++),
      remove: id => held.delete(id),
      show: (id, isShown) => held.set(id, isShown),
    },
    { fittings } = planQuarter({ seed: 7 }),
    leg = fittings.items[0].leg,
    things = orderStreetThings({ run: async (name, given) => cityHouseJobs()[name](structuredClone(given)) }),
    comers = createStreetComers({
      batch,
      fits: () => true,
      rows: Array.from({ length: 60 }, (_, i) => ({
        ...{ x: i * 40, z: 0, up: 0, radius: 28, reach: 260 },
        make: () => things(fittings.items.filter(item => item.leg === leg)).then(parts => ({ ...parts, sphere: [i * 40, 0, 0, 20] })),
      })),
    });
  return { comers, held };
}
const turns = async (comers, x, times = 60, pace = 0) => {
  for (let i = 0; i < times; i++) {
    comers.follow(1 / 60, { x: x + pace * i, y: 1.7, z: 0 });
    comers.makeSome(Infinity);
    await new Promise(setImmediate);
  }
};

test('the things of a street are made as one comes near, stand before they are within reach, and are let go behind', async () => {
  const { comers, held } = street();
  await turns(comers, 0);
  assert.ok(held.size >= 8 && held.size <= 9, `${held.size} squares of sixty`);
  for (let i = 0; i < 900; i++) {
    await turns(comers, i * 2, 1); // 120 m a second, as fast as anybody flies
    if (i > 30)
      assert.ok(
        comers.squares().every(({ stands }) => stands),
        `${i * 2} m`,
      );
    assert.ok(held.size <= 28, `${held.size} at ${i * 2} m`);
  }
});

test('who is set down far off finds the things of its streets there, and nobody waits where they stand already', async () => {
  const { comers, held } = street();
  await turns(comers, 0);
  const ready = comers.readyBefore({ x: 2000, z: 0 });
  let isReady = false;
  void ready.then(() => (isReady = true));
  await turns(comers, 0, 1);
  assert.equal(isReady, false);
  await turns(comers, 0);
  assert.equal(isReady, true);
  await turns(comers, 2000, 1);
  assert.ok(comers.squares().length > 10 && comers.squares().every(({ stands }) => stands));
  assert.equal([...held.values()].filter(Boolean).length, comers.squares().length);
  assert.equal(comers.readyBefore({ x: 2000, z: 0 }), null);
});
