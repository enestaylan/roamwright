import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import { clubBays } from '../examples/bilkent/estates/club.js';
import { clubHalls } from '../examples/bilkent/estates/club-halls.js';
import { pondDeck, pondReeds } from '../examples/bilkent/estates/pond-deck.js';

// The original mapped sites, including colours, mesh panels, near and far geometry, and collision footprints.
function digest(data) {
  const hash = value => createHash('sha256').update(value).digest('hex');
  return hash(JSON.stringify(data, (_, value) => (ArrayBuffer.isView(value) ? hash(value) : value)));
}

test('the shared parts reproduce the sports club and pond workers byte for byte', () => {
  assert.equal(digest(clubBays()), '429b0f8af50abe26f9db27a317bfca45465dbb39361129efd71abc07cc92843a');
  assert.equal(digest(clubHalls()), '727dd261a13b5883ebc28cd4bd183e18c4ce93c7c965cbe2197734dc5ddad785');
  assert.equal(digest(pondDeck()), '92bfbc915e8ee592493522f1e64e3ebb3f658244159086fe0d0515a584959cbb');
  assert.equal(digest(pondReeds()), '2c29bce0e636607c0103c784319d0e43a13b2e9552d9b412d1e9a78444c8c650');
});
