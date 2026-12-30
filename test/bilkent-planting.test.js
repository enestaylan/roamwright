// What grows on the campus stands on open ground, or in its own square of earth, clear of stairs, landings and the slabs at their feet, and the main walk is a green tunnel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layCountry } from '../geometry/ground/laid-country.js';
import { lineDistance } from '../geometry/ground/path-field.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { insidePolygon, polygonCentre } from '../math/plane/polygon.js';
import { plans } from '../examples/bilkent/buildings.js';
import { coffeeGrounds } from '../examples/bilkent/coffee-house/grounds.js';
import { BANKS, GROUPS, MAIN_WALK, SINGLES, SINGLES_IN_PITS } from '../examples/bilkent/data/planting.js';
import { BEDS } from '../examples/bilkent/data/map.js';
import { campusGround, isSoil, isSwept } from '../examples/bilkent/ground.js';
import { SLOPE_BEDS } from '../examples/bilkent/lojmans/slope.js';
import { isOdeon } from '../examples/bilkent/odeon/figures.js';
import { views } from '../examples/bilkent/place.js';
import { KERB_WIDTH } from '../examples/bilkent/road-looks.js';
import { LOT_TREES, weedsByRoads } from '../examples/bilkent/roads.js';
import { isOutside, standingOn } from '../examples/bilkent/standing.js';

const ground = campusGround(plans),
  land = layCountry(ground),
  standing = standingOn({ surfaceAt: land.surfaceAt, groundAt: land.heightAt }, ground.roads),
  { trees, pits, low, blocks, furnished } = standing,
  isOpen = (x, z) => isOutside(x, z) && isSoil(land.surfaceAt(x, z)),
  isInPit = ({ x, z }) => pits.some(({ half = 0, ...pit }) => Math.hypot(pit.x - x, pit.z - z) < 0.01 + half * 1.5),
  stems = Array.from({ length: trees.length / 5 }, (_, i) => ({ x: trees[i * 5], z: trees[i * 5 + 2], size: trees[i * 5 + 3] })),
  shrubs = low.flatMap(({ names, rows }) =>
    Array.from({ length: rows.length / 8 }, (_, i) => ({ name: names[0], x: rows[i * 8], z: rows[i * 8 + 2], size: rows[i * 8 + 3] })),
  ),
  lines = MAIN_WALK.map(({ line }) => readMapLine(line)),
  byWalk = stems.filter(({ x, z }) => Math.abs(x + 27) < 25 && z > 145 && z < 330);

test('along the main walk a tree stands on either side of whoever goes there, and none in the way', () => {
  for (const { x, z } of byWalk)
    assert.ok(
      lines.every(line => lineDistance(line, x, z) > 3),
      `${x.toFixed(1)},${z.toFixed(1)}`,
    );
  // the bed in the south has one on its own side alone: the paving before the sports hall is a square
  const places = lines.slice(0, 2).flatMap(line =>
      line.slice(1).flatMap(([bx, bz], i) => {
        const [ax, az] = line[i],
          count = Math.ceil(Math.hypot(bx - ax, bz - az));
        return Array.from({ length: count }, (_, n) => [ax + ((bx - ax) * n) / count, az + ((bz - az) * n) / count]);
      }),
    ),
    shareOf = side => places.filter(([x, z]) => byWalk.some(tree => (tree.x - x) * side > 0 && Math.hypot(tree.x - x, tree.z - z) < 8)).length / places.length; // prettier-ignore
  assert.ok(shareOf(1) > 0.9, `east: ${shareOf(1)}`);
  assert.ok(shareOf(-1) > 0.75, `west: ${shareOf(-1)}`);
});

test('a tree stands on open ground or in a square of earth, a shrub on open ground or in such a square', () => {
  assert.ok(pits.length > 8);
  for (const [line] of Object.values(SINGLES_IN_PITS))
    for (const [x, z] of readMapLine(line)) assert.ok(isInPit({ x, z }), `none at ${x},${z}`);
  for (const { lean } of pits) assert.ok(Math.hypot(...lean) < 0.25);
  for (const tree of byWalk) assert.ok(isOpen(tree.x, tree.z) || isInPit(tree), `${tree.x.toFixed(1)},${tree.z.toFixed(1)}`);
  // but for what the gardeners grow under glass
  const isUnderGlass = (x, z) => SLOPE_BEDS.some(([bx, bz]) => Math.hypot(bx - x, bz - z) < 0.01);
  for (const { name, x, z } of shrubs) assert.ok(isOpen(x, z) || isUnderGlass(x, z) || isInPit({ x, z }), `${name} at ${x},${z}`);
});

test('the junipers of the square fill their beds to the rim, where no tree stands', () => {
  const outlines = BEDS.map(readMapLine);
  for (const place of BANKS[0].beds) {
    const [x, z] = place.split(',').map(Number),
      away = bed => Math.hypot(polygonCentre(bed)[0] - x, polygonCentre(bed)[1] - z),
      bed = outlines.reduce((best, one) => (away(one) < away(best) ? one : best)),
      rim = [...bed, bed[0]],
      within = shrubs.filter(one => insidePolygon(bed, one.x, one.z));
    assert.ok(!stems.some(one => insidePolygon(bed, one.x, one.z)));
    const places = rim.slice(1).flatMap(([bx, bz], i) => [0.25, 0.75].map(share => [rim[i][0] + (bx - rim[i][0]) * share, rim[i][1] + (bz - rim[i][1]) * share])), // prettier-ignore
      covered = places.filter(([px, pz]) => within.some(one => Math.hypot(one.x - px, one.z - pz) < 1.2 * one.size));
    assert.ok(covered.length > places.length * 0.85, `${covered.length} of ${places.length} at ${place}`);
  }
});

test('each group of shrubs and each single tree told one by one stands', () => {
  for (const { at, reach, count } of GROUPS)
    for (const [x, z] of readMapLine(at)) {
      const near = shrubs.filter(one => Math.hypot(one.x - x, one.z - z) < reach + 0.1).length;
      assert.ok(near >= count / 2, `${near} at ${x},${z}`);
    }
  for (const [line] of Object.values(SINGLES))
    for (const [x, z] of readMapLine(line)) assert.ok(stems.some(tree => Math.hypot(tree.x - x, tree.z - z) < 0.01), `none at ${x},${z}`); // prettier-ignore
});

test('all that stands there can come from a worker, and whoever walks goes round every trunk', () => {
  assert.deepEqual(structuredClone(standing), standing);
  const barred = new Set(blocks.map(({ x, z }) => `${x},${z}`));
  for (const { x, z } of coffeeGrounds.trees)
    assert.ok(
      stems.some(tree => Math.hypot(tree.x - x, tree.z - z) < 0.01),
      `none by the coffee house at ${x},${z}`,
    );
  assert.ok(stems.every(({ x, z }) => barred.has(`${x},${z}`)));
});

test('no shrub, sign or post stands on a stair, a landing or the slabs before a door', () => {
  const onStairs = ({ x, z }) => isSwept(land.surfaceAt(x, z)) || !!land.areaAt(x, z)?.stepAt,
    say = ({ x, z }) => `${land.surfaceAt(x, z)} at ${x.toFixed(1)}, ${z.toFixed(1)}`;
  assert.deepEqual(shrubs.filter(onStairs).map(say), []);
  assert.deepEqual(furnished.filter(onStairs).map(say), []);
  // the trees seen one by one in the photographs and those of the car parks stand where they are told
  const paved = stems.filter(
    tree => !isOpen(tree.x, tree.z) && !isInPit(tree) && !LOT_TREES.some(({ x, z }) => Math.hypot(tree.x - x, tree.z - z) < 0.1),
  );
  assert.ok(paved.length < 60, `${paved.length} trees on paving`);
  assert.deepEqual(paved.filter(({ x, z }) => ['asphalt', 'paint', 'tile'].includes(land.surfaceAt(x, z))).map(say), []);
  // and the woods and the greens are as thick as they were
  assert.ok(stems.length > 21000 && shrubs.length > 10000, `${stems.length} trees, ${shrubs.length} shrubs`);
});

test('the weeds along a road stand in the joints on both sides of its kerbstone, not on it', () => {
  const { weeds } = weedsByRoads();
  assert.ok(weeds.length > 10 && weeds.length % 2 === 0);
  for (let i = 0; i < weeds.length; i += 2) {
    const [gutter, behind] = [weeds[i], weeds[i + 1]],
      between = Math.hypot(gutter.line[0][0] - behind.line[0][0], gutter.line[0][1] - behind.line[0][1]);
    assert.ok(between - gutter.reach - behind.reach > KERB_WIDTH - 1e-6, `${between} m between the two rows`);
  }
});

test('no tree stands on the setts before the Odeon, nor in the first 25 metres before whoever comes to its address', () => {
  const { eye, look } = views.find(({ name }) => name === 'odeon'),
    long = Math.hypot(look[0] - eye[0], look[2] - eye[2]),
    [ux, uz] = [(look[0] - eye[0]) / long, (look[2] - eye[2]) / long];
  for (const { x, z } of stems) {
    const [dx, dz] = [x - eye[0], z - eye[2]],
      ahead = dx * ux + dz * uz,
      aside = Math.abs(dx * uz - dz * ux);
    assert.ok(Math.hypot(dx, dz) > 5 && !(ahead > 0 && ahead < 25 && aside < 6 + ahead * 0.6), `a tree at ${x}, ${z}`);
    if (isOdeon(x, z)) assert.ok(isSoil(land.surfaceAt(x, z)), `a tree in the paving at ${x}, ${z}`);
  }
});
