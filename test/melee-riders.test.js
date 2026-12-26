import assert from 'node:assert/strict';
import test from 'node:test';
import { BODY_GAP, HORSES_GAP, standingApart } from '../motion/fights/melee-reach.js';

const rider = (x, over = {}) => ({ x, z: 0, speed: 0, mount: {}, ...over });

test('riders whose horses stand side by side keep that distance for a blow, and all others part', () => {
  assert.equal(standingApart(rider(0), rider(1.2)), 1.2);
  assert.equal(standingApart(rider(0), rider(0.2)), BODY_GAP);
  assert.equal(standingApart(rider(0), rider(HORSES_GAP + 0.1)), Infinity);
  assert.equal(standingApart(rider(0), rider(1.2, { speed: 4 })), Infinity);
  assert.equal(standingApart(rider(0), rider(1.2, { mount: null })), Infinity);
});
