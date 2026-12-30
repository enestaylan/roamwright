// What grows on the campus stands on open ground, or in its own square of earth, clear of stairs, landings and the slabs at their feet, and the main walk is a green tunnel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GRASS_LITTER } from '../geometry/builder/city-surface.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { lineDistance } from '../geometry/ground/path-field.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { insidePolygon, polygonCentre } from '../math/plane/polygon.js';
import { laidPlans } from '../examples/bilkent/buildings.js';
import marmara, { around as canteen } from '../examples/bilkent/buildings/marmara.js';
import { coffeeGrounds } from '../examples/bilkent/coffee-house/grounds.js';
import {
  BANKS,
  BY_EE,
  EAST_BANK,
  DRUM,
  GROUPS,
  MAIN_WALK,
  MAYFEST_LAWN,
  MAYFEST_ROW,
  SINGLES,
  SINGLES_IN_PITS,
  TREELESS,
} from '../examples/bilkent/data/planting.js';
import { ARTS_PARK, BEDS, PARKING } from '../examples/bilkent/data/map.js';
import { isPlayedOn } from '../examples/bilkent/dorms/sports-ground.js';
import { campusGround, isSoil, isSwept, thingsByHouses } from '../examples/bilkent/ground.js';
import { SLOPE_BEDS } from '../examples/bilkent/lojmans/slope.js';
import { isOdeon } from '../examples/bilkent/odeon/figures.js';
import { FORMS } from '../examples/bilkent/planting-places.js';
import { views } from '../examples/bilkent/place.js';
import { KERB_WIDTH } from '../examples/bilkent/road-looks.js';
import { BAYS, LOT_TREES, PARKED_SHARE, weedsByRoads } from '../examples/bilkent/roads.js';
import { MESCIT } from '../examples/bilkent/stops.js';
import { BENCHES, ROUNDED } from '../examples/bilkent/things.js';
import { carsInBays } from '../rendering/vehicles/street-traffic-view.js';
import { isOutside, standingOn } from '../examples/bilkent/standing.js';

const ground = campusGround(laidPlans),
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

test('the trees below Marmara clear both the terrace and its glass rail', () => {
  const [east, south] = marmara.at,
    deck = canteen.decks[0].outline.map(([x, z]) => [x + east, z + south]),
    rail = [...deck, deck[0]];
  for (const { x, z } of stems) {
    if (Math.abs(x - east) > 40 || Math.abs(z - south) > 50) continue;
    assert.ok(!insidePolygon(deck, x, z) && lineDistance(rail, x, z) >= 2.7, `tree at ${x}, ${z}`);
  }
});

test('the pine bend has a dry needle bed, while the lawns carry scattered leaves', () => {
  const wood = ground.areas.find(area => area.seed === GRASS_LITTER.needles && area.surface === 'grass');
  assert.ok(wood.covered && insidePolygon(wood.points, 55, -420));
  assert.ok(ground.areas.some(area => area.surface === 'grass' && area.seed === GRASS_LITTER.leaves));
  const [dry, damp, , worn] = ground.cover.at(55, -420, []);
  assert.ok(dry > 0.8 && damp < 0.15 && worn < 0.5);
  const [r, g, b] = ground.cover.colorAt(55, -420, []);
  assert.ok(r > g && g > b);
  const forms = new Set();
  for (let i = 0; i < trees.length; i += 5) {
    if (trees[i + 2] <= -450 || !insidePolygon(wood.points, trees[i], trees[i + 2])) continue;
    const form = FORMS[Math.floor(trees[i + 4] * FORMS.length)];
    assert.equal(form.name, 'blackPine');
    forms.add(form.index);
  }
  assert.ok(forms.size > 1);
});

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

test('beside-houses: no hedge or trunk stands in what a house has on the ground before it', () => {
  const things = thingsByHouses(),
    cage = things.find(({ x, z }) => Math.hypot(x - 132.1, z - 198.5) < 0.5), // the prayer house's, for bags of rubbish
    plants = [
      ...stems,
      ...low.flatMap(({ rows }) => Array.from({ length: rows.length / 8 }, (_, i) => ({ x: rows[i * 8], z: rows[i * 8 + 2] }))),
    ];
  assert.ok(cage);
  const inIt = plants.filter(({ x, z }) => Math.hypot(x - cage.x, z - cage.z) < 1.6);
  assert.deepEqual(inIt, []);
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

test('trees stand all over the campus, and none on a pitch', () => {
  const many = (x0, z0, x1, z1) => stems.filter(({ x, z }) => x > x0 && x < x1 && z > z0 && z < z1).length;
  const { eye } = views.find(({ name }) => name === 'dormitories');
  for (const { x, z } of stems) assert.ok(Math.hypot(x - eye[0], z - eye[2]) > 5, `a tree over the crossing by Çatı at ${x}, ${z}`);
  assert.ok(isPlayedOn(-490, 530), 'the field is played on');
  assert.ok(many(-330, -450, 330, 390) > 800, `the campus has ${many(-330, -450, 330, 390)} trees`);
  assert.ok(many(-330, 396, 80, 700) > 300, `the dormitories have ${many(-330, 396, 80, 700)}`);
  assert.ok(many(-570, 444, -342, 732) > 100, 'the banks round the track and the courts are planted');
  assert.deepEqual(stems.filter(({ x, z }) => isPlayedOn(x, z)), []); // prettier-ignore
});

test("on the bank before EE's east front only the few trees told one by one stand", () => {
  const told = Object.values(BY_EE).flatMap(([line]) => readMapLine(line)),
    bank = readMapLine(EAST_BANK),
    there = stems.filter(({ x, z }) => insidePolygon(bank, x, z));
  assert.equal(there.length, told.length);
  for (const [x, z] of told) assert.ok(there.some(tree => Math.hypot(tree.x - x, tree.z - z) < 0.01), `none at ${x},${z}`); // prettier-ignore
});

test('the three saplings share a raised bed with the junipers and the bench stands off its rim', () => {
  const { x, z, r } = DRUM,
    near = one => Math.hypot(x - one.x, z - one.z),
    fringe = shrubs.filter(one => near(one) < r);
  assert.equal(stems.filter(one => near(one) < r).length, 3);
  assert.ok(fringe.length >= 12 && fringe.every(one => one.name === 'spreadingJuniper'));
  const bench = BENCHES.find(one => near(one) < r + 1.4);
  assert.ok(Math.cos(bench.looks) < -0.9);
  for (const end of [-0.95, 0.95])
    assert.ok(near({ x: bench.x - end * Math.cos(bench.looks), z: bench.z + end * Math.sin(bench.looks) }) > r + 0.2);
  assert.ok(near(bench) > r + 0.5 && ROUNDED.some(one => near(one) === 0 && one.r >= r));
  const floor = land.heightAt(bench.x, bench.z);
  assert.equal(land.surfaceAt(bench.x, bench.z), 'setts');
  for (const plant of [...fringe, ...DRUM.stems]) {
    assert.equal(land.surfaceAt(plant.x, plant.z), 'soil');
    assert.ok(land.heightAt(plant.x, plant.z) > floor + 0.44);
  }
});

test('the Mayfest field stays open behind the shelter, with trees along its western edge', () => {
  const lawn = readMapLine(MAYFEST_LAWN);
  assert.ok(!shrubs.some(({ x, z }) => insidePolygon(lawn, x, z)));
  for (const field of TREELESS.map(readMapLine)) assert.ok(!stems.some(({ x, z }) => insidePolygon(field, x, z)));
  for (const [x, z] of readMapLine(MAYFEST_ROW)) assert.ok(stems.some(tree => Math.hypot(tree.x - x, tree.z - z) < 0.01));
  const near = standing.furnished.filter(({ x, z }) => Math.hypot(x - MESCIT.x, z - MESCIT.z) < 10);
  assert.equal(near.filter(one => one.kind === 'stop').length, 1);
  assert.equal(land.surfaceAt(MESCIT.x, MESCIT.z), 'concrete');
  assert.ok(near.some(one => one.kind === 'roadLamp' && one.arms === 2));
  assert.ok(near.some(one => one.kind === 'postBin'));
});

test('bays face three edges of the arts court, with a clear crossing, cars and posts above the barberry', () => {
  const lot = readMapLine(ARTS_PARK),
    bays = BAYS.filter(b => b.lot === PARKING.indexOf(ARTS_PARK));
  assert.equal(new Set(bays.map(({ yaw }) => yaw)).size, 3);
  assert.ok(bays.every(({ x }) => x < 48 || x > 53));
  const cars = carsInBays(BAYS, { heightAt: land.heightAt, seed: 5, taken: PARKED_SHARE });
  assert.ok(cars.filter(({ x, z }) => insidePolygon(lot, x, z)).length >= 3);
  const byKerb = ({ x, z }) => x > 51 && x < 79 && z > 337 && z < 341.8;
  assert.ok(shrubs.filter(byKerb).length >= 10);
  const posts = ROUNDED.filter(byKerb);
  assert.ok(posts.length >= 2 && posts.every(({ x, z }) => land.surfaceAt(x, z) === 'grass'));
});
