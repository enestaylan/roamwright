import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { MeshStandardMaterial } from 'three';
import { quarterFenceMeshes } from '../rendering/towns/quarter-fences.js';
import { clubBays } from '../examples/bilkent/estates/club.js';
import { clubHalls } from '../examples/bilkent/estates/club-halls.js';
import { pondDeck, pondReeds } from '../examples/bilkent/estates/pond-deck.js';

// Keep the bytes of each typed array separate from the small placement records.
function digest(data) {
  const hash = createHash('sha256');
  const records = JSON.stringify(data, (_, value) => {
    if (!ArrayBuffer.isView(value)) return value;
    hash.update(value);
    return [value.constructor.name, value.length];
  });
  return hash.update(records).digest('hex').slice(0, 24);
}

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
  const { MEDIAN_TREES } = await import('../examples/bilkent/center/median.js');
  // Recorded before the median and fence builders moved out of the campus.
  assert.equal(digest(MEDIAN_TREES), '9644843d58f3f608e3a42fc1');
  for (const [name, job] of Object.entries(estateJobs(() => layCountry(campusGround(plans))))) {
    const reply = job();
    assert.ok(built(reply) > 300, name);
    if (name === 'estate walls') {
      const meshes = quarterFenceMeshes(reply.meshes, new MeshStandardMaterial());
      const buffers = meshes.map(({ geometry }) => [
        geometry.index.array,
        ...Object.values(geometry.attributes).map(attribute => attribute.array),
      ]);
      assert.equal(digest(buffers), 'f27bf50d3a69a3fca04836c5');
    }
  }
});

test('the country beyond the campus is told whole, and nothing grows by itself on a court or a road of it', async () => {
  const { aroundCampus } = await import('../examples/bilkent/around/country.js');
  const { ROUND_ROADS, openPlaces } = await import('../examples/bilkent/outskirts.js');
  const { inside } = aroundCampus().woods,
    middle = points => [0, 1].map(axis => points.reduce((sum, at) => sum + at[axis], 0) / points.length);
  for (const [x, z] of [...openPlaces().map(middle), ...ROUND_ROADS.map(({ line }) => line[0])]) assert.equal(inside(x, z, 'green'), false);
});

test('nobody hangs washing out in Bilkent', async () => {
  const { estateHouses } = await import('../examples/bilkent/estates/houses.js'),
    { houseLook } = await import('../geometry/towns/city-building.js');
  for (const { style, ...house } of estateHouses())
    assert.ok(!houseLook({ ...house, height: house.storeys * 3, style }).style.balconies?.things?.washing, style.like);
  const { readdirSync, readFileSync } = await import('node:fs'),
    world = new URL('../examples/bilkent/', import.meta.url),
    files = readdirSync(world, { recursive: true }).filter(name => name.endsWith('.js') && !/node_modules|photos/.test(name));
  for (const name of files)
    assert.doesNotMatch(readFileSync(new URL(name, world), 'utf8'), /clothesLine|\bwashing: (?!false)[\d.[{]|'washing'/, name);
});

test('the contour planting leaves its glades open once the stems are on their terraces', async () => {
  const { PARTS } = await import('../examples/bilkent/estates/wood.js'),
    { estateJobs } = await import('../examples/bilkent/estates/work.js'),
    { insidePolygon } = await import('../math/plane/polygon.js'),
    trees = estateJobs()['estate trees'](),
    holes = PARTS.flatMap(part => (part.terraced && part.holes ? part.holes : []));
  assert.ok(holes.length && trees.length);
  for (const hole of holes) assert.ok(!trees.some(({ x, z }) => insidePolygon(hole, x, z)));
});
