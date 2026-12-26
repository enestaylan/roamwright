'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');

test('the ground is the same for the same numbers, and swells as high as it is told', async () => {
  const { rollingGround } = await import('./rolling-ground.mjs'),
    side = 257,
    ground = rollingGround(side);
  assert.equal(ground.length, side * side);
  assert.deepEqual(rollingGround(side), ground);
  assert.equal(ground[0], 9); // the middle's six metres and the top of the swell from row to row
  assert.ok(Math.min(...ground) > 1 && Math.max(...ground) <= 11);
  const flat = rollingGround(4, { height: 2, across: { metres: 0, turn: 1 }, down: { metres: 0, turn: 1 } });
  assert.deepEqual([...flat], new Array(16).fill(2));
});
