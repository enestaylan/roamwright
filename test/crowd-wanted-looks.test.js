import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWantedLooks } from '../rendering/people/crowd-wanted-looks.js';

// Workers that make a look when they are told to, in the order they were asked.
function workers() {
  const asked = [];
  return {
    asked,
    order(variant) {
      let done;
      const order = { bodies: null, failed: false, done: new Promise(resolve => (done = resolve)) };
      asked.push(variant.i);
      order.make = () => {
        order.bodies = [variant.i];
        done();
      };
      variant.order = order;
      return order;
    },
  };
}
const looks = count => Array.from({ length: count }, (_, i) => ({ i }));

test('only so many looks are out at once, those of the nearest first, and each that comes makes room for the next', () => {
  const { asked, order } = workers(),
    made = new Set(),
    wanted = createWantedLooks({ order, isMade: i => made.has(i), getAtOnce: () => 2 }),
    [far, none, near, middle] = looks(4);
  wanted.want(far, 400);
  wanted.want(none);
  wanted.want(near, 4);
  wanted.want(middle, 90);
  wanted.want(near, 25); // another who wears the same stands farther off
  assert.equal(wanted.due(), null);
  assert.deepEqual(asked, [near.i, middle.i]);
  middle.order.make();
  assert.equal(wanted.due(), middle);
  made.add(middle.i);
  wanted.settle(middle.i);
  wanted.drop(middle);
  assert.equal(wanted.due(), null);
  assert.deepEqual(asked, [near.i, middle.i, far.i]);
});

test('the next look is asked for as one comes, though the page draws no frame', async () => {
  const { asked, order } = workers(),
    wanted = createWantedLooks({ order, isMade: () => false, getAtOnce: () => 1 }),
    [first, second] = looks(2);
  wanted.want(first, 4);
  wanted.want(second, 9);
  wanted.due();
  first.order.make();
  await first.order.done;
  assert.deepEqual(asked, [first.i, second.i]);
});

test('without a bound each look is asked for as soon as it is wanted, and all are waited for', async () => {
  const { asked, order } = workers(),
    wanted = createWantedLooks({ order, isMade: () => false }),
    all = looks(3);
  all.forEach(variant => wanted.want(variant));
  assert.deepEqual(asked, [0, 1, 2]);
  all.forEach(variant => variant.order.make());
  assert.deepEqual(await wanted.allMade(), all);
});

test('where no worker makes a look it is due at once, and drawn by whoever asks', () => {
  for (const order of [null, () => null]) {
    const wanted = createWantedLooks({ order, isMade: () => false, getAtOnce: () => 1 }),
      [only] = looks(1);
    wanted.want(only, 9);
    assert.equal(wanted.due(), only);
  }
});
