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

// These are the street and worker outputs from before their placement code moved into the shared kits.
test('mapped streets, planting, houses and fences retain their geometry and solids', async () => {
  const { estateJobs } = await import('../examples/bilkent/estates/work.js');
  const { estateBays, streetAreas, streetMouths } = await import('../examples/bilkent/estates/streets.js');
  const { roadSheet } = await import('../examples/bilkent/outskirts.js');
  const { isOnRoad } = roadSheet(),
    jobs = estateJobs();
  assert.equal(digest(estateBays(isOnRoad)), 'c710481b4329e4dab8ace0821303aa8880f42adadb3e6847aba4d5ecbb0caa99');
  assert.equal(digest(streetAreas()), '73699ad3264ba7b53677dc5c187fa5081a52b164d90d3bdff6900ae03d3947b6');
  assert.equal(digest(streetMouths(isOnRoad)), 'c27bfa88db4cb8f157d2286d220a49a17d5022d11443ea56f7bf03c66875cd54');
  assert.equal(digest(jobs['estate houses']()), '4a6bac48688009717184b473daa1c9fea707c188fcbb8f318dd96e1feff64c7c');
  assert.equal(digest(jobs['estate hedges']()), '03b9b7135c8f7215db64321e022ca53a5bba66c375bd3e03ea4f47be6d528cd7');
  assert.equal(digest(jobs['estate walls']()), '5864b2b783f62232a257061c46c48d7b2ebb54e762ba133ff67a326a063f6133');
  assert.equal(digest(jobs['estate trees']()), '299db4217bfe6d19048f7d493c3feb93ae555c497aeec90630bdf28ffbeef92f');
});

test('the country beyond the campus is told whole, and nothing grows by itself on a court or a road of it', async () => {
  const { aroundCampus } = await import('../examples/bilkent/around/country.js');
  const { ROUND_ROADS, openPlaces } = await import('../examples/bilkent/outskirts.js');
  const { inside } = aroundCampus().woods,
    middle = points => [0, 1].map(axis => points.reduce((sum, at) => sum + at[axis], 0) / points.length);
  for (const [x, z] of [...openPlaces().map(middle), ...ROUND_ROADS.map(({ line }) => line[0])]) assert.equal(inside(x, z, 'green'), false);
});
