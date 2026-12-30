import assert from 'node:assert/strict';
import test from 'node:test';
import { clubBays } from '../examples/bilkent/estates/club.js';
import { clubHalls } from '../examples/bilkent/estates/club-halls.js';
import { pondDeck, pondReeds } from '../examples/bilkent/estates/pond-deck.js';

/** How many numbers what is built holds; none of them may be without a value. */
function built(data) {
  if (ArrayBuffer.isView(data)) {
    assert.ok(data.every(Number.isFinite), 'an array holds a number without a value');
    return data.length;
  }
  if (typeof data === 'number') {
    assert.ok(Number.isFinite(data), 'a number without a value');
    return 1;
  }
  if (!data || typeof data !== 'object') return 0;
  return Object.values(data).reduce((sum, part) => sum + built(part), 0);
}

test('the sports club and the pond are built whole', () => {
  assert.ok(clubBays().length > 0);
  for (const make of [clubHalls, pondDeck, pondReeds]) assert.ok(built(make()) > 300, make.name);
});

test('the streets of the estates, their planting, houses and fences are built whole', async () => {
  const { estateJobs } = await import('../examples/bilkent/estates/work.js');
  const { estateBays, streetAreas, streetMouths } = await import('../examples/bilkent/estates/streets.js');
  const { roadSheet } = await import('../examples/bilkent/outskirts.js');
  const { campusGround } = await import('../examples/bilkent/ground.js');
  const { plans } = await import('../examples/bilkent/buildings.js');
  const { layCountry } = await import('../geometry/ground/laid-country.js');
  const { isOnRoad } = roadSheet();
  for (const places of [estateBays(isOnRoad), streetAreas(), streetMouths(isOnRoad)]) assert.ok(places.length > 0);
  for (const [name, job] of Object.entries(estateJobs(() => layCountry(campusGround(plans))))) assert.ok(built(job()) > 300, name);
});

test('the country beyond the campus is told whole, and nothing grows by itself on a court or a road of it', async () => {
  const { aroundCampus } = await import('../examples/bilkent/around/country.js');
  const { ROUND_ROADS, openPlaces } = await import('../examples/bilkent/outskirts.js');
  const { inside } = aroundCampus().woods,
    middle = points => [0, 1].map(axis => points.reduce((sum, at) => sum + at[axis], 0) / points.length);
  for (const [x, z] of [...openPlaces().map(middle), ...ROUND_ROADS.map(({ line }) => line[0])]) assert.equal(inside(x, z, 'green'), false);
});
