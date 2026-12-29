// The bird of a world: where its sounds go, who sees it, and its keys.
import assert from 'node:assert/strict';
import test from 'node:test';
import { birdIn, flyerIn, flyerKeys } from '../rendering/world/world-flyer.js';

test('a world gives its bird a place, a name and its own sound, which may come later', () => {
  const heard = [],
    world = { sound: null, bird: null, visitor: null },
    given = birdIn(world, about => about, { parent: 'group', name: 'valley' })({ fastest: 70 });
  assert.deepEqual([given.fastest, given.parent, given.name], [70, 'group', 'valley']);
  given.onStroke(0.5);
  given.onCall();
  world.sound = { wing: strength => heard.push(['wing', strength]), yelp: strength => heard.push(['yelp', strength]) };
  given.onStroke(0.5);
  given.onCall();
  assert.deepEqual(heard, [
    ['wing', 0.5],
    ['yelp', 1],
  ]);
});

test('people see the bird only while it is shown, and a world without one tells no keys of it', () => {
  const player = { x: 1, y: 20, z: 3 };
  let isShown = false;
  const world = { bird: { isShown: () => isShown }, visitor: { player } };
  assert.equal(flyerIn(world), null);
  isShown = true;
  assert.equal(flyerIn(world), player);
  assert.equal(flyerIn({ bird: null, visitor: null }), null);
  assert.ok(flyerKeys(world).length > 0);
  assert.deepEqual(flyerKeys({ bird: null }), []);
});
