// The bird of a world: where its call goes and who sees it.
import assert from 'node:assert/strict';
import test from 'node:test';
import { birdIn, flyerIn } from '../rendering/world/world-flyer.js';

test('a world gives its bird a place and its own sound, which may come later', () => {
  const heard = [],
    world = { sound: null, bird: null, visitor: null },
    given = birdIn(world, about => about, { parent: 'group' })({ input: 'asked' });
  assert.deepEqual([given.input, given.parent], ['asked', 'group']);
  given.onCall();
  world.sound = { yelp: strength => heard.push(strength) };
  given.onCall();
  assert.deepEqual(heard, [1]);
});

test('people see the bird only while it is shown', () => {
  const player = { x: 1, y: 20, z: 3 };
  let isShown = false;
  const world = { bird: { isShown: () => isShown }, visitor: { player } };
  assert.equal(flyerIn(world), null);
  isShown = true;
  assert.equal(flyerIn(world), player);
  assert.equal(flyerIn({ bird: null, visitor: null }), null);
});
