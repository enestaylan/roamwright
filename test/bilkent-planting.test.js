// What grows on the campus stands on open ground, or in its own square of earth, clear of stairs, landings and the slabs at their feet, and the main walk is a green tunnel.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plantsOfBed } from '../geometry/plants/bed-rows.js';
import { EXTRA_BLOCKS, EXTRA_ROWS } from '../examples/bilkent/extras/index.js';
import { SHRUBS } from '../geometry/plants/shrub-kinds.js';
import { GRASS_LITTER } from '../geometry/builder/city-surface.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { lineDistance } from '../geometry/ground/path-field.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { lowDecks } from '../geometry/premises/around-house.js';
import { insidePolygon, polygonCentre } from '../math/plane/polygon.js';
import { nearestOnLine, placesAlong } from '../math/plane/along-line.js';
import { aroundCampus } from '../examples/bilkent/around/country.js';
import { PARK_WIRE } from '../examples/bilkent/around/boulevard.js';
import { MEDIAN_TREES } from '../examples/bilkent/center/median.js';
import { avenueLamps } from '../examples/bilkent/center/roadside.js';
import { ROUND_ROADS } from '../examples/bilkent/outskirts.js';
import { officeRailings } from '../examples/bilkent/around/dogramaci.js';
import { buildRockOutcrop } from '../geometry/towns/rock-outcrop.js';
import { DISHES, LEDGES, VALLEY_TRACK, WEST_CUT } from '../examples/bilkent/around/west-bank.js';
import { DRY_DITCH } from '../examples/bilkent/around/eastern-verge.js';
import { HILL_TRACKS } from '../examples/bilkent/around/east-hill.js';
import { SCREENS } from '../examples/bilkent/lojmans/wood.js';
import { CLEARING, LOWER_WALL } from '../examples/bilkent/around/lower-bank.js';
import { GARDEN_TRACKS } from '../examples/bilkent/around/market-bank.js';

import marmara, { around as canteen } from '../examples/bilkent/buildings/marmara.js';
import { laidPlans } from '../examples/bilkent/buildings.js';
import { estateJobs } from '../examples/bilkent/estates/work.js';
import { coffeeGrounds } from '../examples/bilkent/coffee-house/grounds.js';
import {
  BANKS,
  BOUGHS,
  BY_EE,
  EAST_BANK,
  DRUM,
  GROUPS,
  MAIN_WALK,
  MAYFEST_LAWN,
  MAYFEST_ROW,
  MESCIT_ROW,
  SINGLES,
  SINGLES_IN_PITS,
  TREELESS,
} from '../examples/bilkent/data/planting.js';
import { ARTS_PARK, BEDS, PARKING } from '../examples/bilkent/data/map.js';
import { GUARD_RAIL } from '../examples/bilkent/data/dry-ground.js';
import { FORECOURT_TREES } from '../examples/bilkent/data/ee-forecourt.js';
import { SITE_COVER } from '../examples/bilkent/data/since-the-map.js';
import { worldOf } from '../examples/bilkent/dorms/clear.js';
import { isPlayedOn } from '../examples/bilkent/dorms/sports-ground.js';
import { campusGround, isSoil, isSwept, thingsByHouses } from '../examples/bilkent/ground.js';
import { SLOPE_BEDS } from '../examples/bilkent/lojmans/slope.js';
import { isOdeon } from '../examples/bilkent/odeon/figures.js';
import { FORMS } from '../examples/bilkent/planting-places.js';
import { views } from '../examples/bilkent/place.js';
import { KERB_WIDTH } from '../examples/bilkent/road-looks.js';
import { BAYS, PARKED_SHARE, weedsByRoads } from '../examples/bilkent/roads.js';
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

test('the complete campus planting leaves both building sites beyond the dorms clear of trees', () => {
  for (const { points } of SITE_COVER)
    assert.deepEqual(
      stems.filter(({ x, z }) => insidePolygon(points, x, z)),
      [],
    );
});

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

test('the final beds leave room around service fittings, including the hydrant at the end of the drive wall', () => {
  assert.ok(EXTRA_ROWS.some(({ kind, x, z }) => kind === 'hydrant' && x === 63.6 && z === 103.8));
  const intrusions = [];
  for (const { name, x, z, size, turn } of low.flatMap(plantsOfBed)) {
    const kind = SHRUBS[name];
    if (!kind) continue;
    const [wide, , deep] = kind.crown;
    for (const post of EXTRA_BLOCKS) {
      const dx = post.x - x,
        dz = post.z - z,
        clear = post.r + 0.23,
        reach = clear + (wide + deep) * size;
      if (Math.abs(dx) > reach || Math.abs(dz) > reach) continue;
      const along = Math.abs(dx * Math.cos(turn) - dz * Math.sin(turn)),
        across = Math.abs(dx * Math.sin(turn) + dz * Math.cos(turn)),
        gap =
          kind.build === 'box'
            ? Math.hypot(Math.max(0, along - wide * size), Math.max(0, across - deep * size))
            : Math.hypot(dx, dz) - Math.max(wide, deep) * size;
      if (gap < clear) intrusions.push({ name, x, z, post });
    }
  }
  assert.deepEqual(intrusions, []);
});

test('nobody on a bench sits in a shrub, and nobody waits or walks in one', () => {
  const stands = low.flatMap(({ names: [name], rows }) => {
      const crown = SHRUBS[name]?.crown;
      return !crown || crown[1] < 0.35 ? [] : Array.from({ length: rows.length / 8 }, (_, i) => ({ name, x: rows[i * 8], z: rows[i * 8 + 2], reach: ((crown[0] + crown[2]) / 2) * rows[i * 8 + 3] }));
    }), // prettier-ignore
    told = BENCHES.flatMap(({ x, z }) =>
      stands
        .filter(one => Math.hypot(one.x - x, one.z - z) < one.reach + 0.85)
        .map(({ name }) => `${name} at the bench ${x.toFixed(1)}, ${z.toFixed(1)}`),
    );
  assert.deepEqual(told, []);
  // what bars the way is as broad as what grows there
  const near = new Map();
  for (const { x, z, r } of blocks) if (r > 0.6) near.set(`${x.toFixed(2)},${z.toFixed(2)}`, r);
  const broad = stands.filter(({ name, reach }) => name === 'thicket' && reach > 1);
  assert.ok(broad.length > 100);
  assert.ok(broad.every(({ x, z, reach }) => near.get(`${x.toFixed(2)},${z.toFixed(2)}`) > reach * 0.85));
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
  // and no tree at all on anything laid but gravel, unless in its own square of earth: neither between the bays of a car park nor on a walk
  const paved = stems.filter(tree => !isOpen(tree.x, tree.z) && !isInPit(tree) && land.surfaceAt(tree.x, tree.z) !== 'gravel');
  assert.deepEqual(paved.map(say), []);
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
  const things = thingsByHouses(), // the benches before them, the prayer house's cage for bags of rubbish; `r` reaches 1.6 m past each
    plants = [...stems, ...shrubs],
    dorm = laidPlans.find(plan => plan.name === '78. Yurt'),
    grilles = dorm.around.things.filter(row => row.thing === 'windowGrille');
  assert.ok(things.length > 0);
  assert.ok(grilles.length > 0);
  for (const { places, wide } of grilles)
    for (const place of places) {
      const [x, z] = worldOf(dorm, place);
      assert.ok(things.some(one => Math.hypot(one.x - x, one.z - z) < 0.01 && one.r >= wide / 2 + 1.6));
    }
  // (a plant in the middle of a pot is what the pot is for)
  const isIn = (thing, { x, z }, off = Math.hypot(x - thing.x, z - thing.z)) => off > 0.05 && off < thing.r - 1.5,
    inOne = things.flatMap(thing => plants.filter(plant => isIn(thing, plant)).map(({ x, z }) => [thing, x, z]));
  assert.deepEqual(inOne, []);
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
  const told = [BY_EE, FORECOURT_TREES].flatMap(Object.values).flatMap(([line]) => readMapLine(line)),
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
  const row = readMapLine(MESCIT_ROW);
  assert.ok(row[0][0] > 218 && row[0][0] < 223 && row.at(-1)[0] > 296 && row.at(-1)[0] < 300);
  for (const [i, [x, z]] of row.entries()) {
    assert.ok(isOpen(x, z) && !insidePolygon(lawn, x, z));
    assert.equal(stems.filter(tree => Math.hypot(tree.x - x, tree.z - z) < 2).length, 1);
    if (i) assert.ok(Math.hypot(x - row[i - 1][0], z - row[i - 1][1]) < 6.5);
  }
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

test('the market bank has a shaded upper edge and dry planted rows with clear tracks from the yard', () => {
  const above = ({ x, z }) => x > 214 && x < 238 && z > -356 && z < -270,
    below = ({ x, z }) => x > 288 && x < 311 && z > -308 && z < -261;
  assert.ok(stems.filter(above).length > 40 && shrubs.filter(above).length > 40);
  assert.ok(stems.filter(below).length > 17 && shrubs.filter(below).length > 8);
  assert.ok(ground.cover.at(226, -324, [])[0] < 0.4 && ground.cover.at(308, -302, [])[0] > 0.7);
  assert.ok(land.heightAt(226, -324) > land.heightAt(308, -302) + 10);
  const near = [...stems, ...shrubs].filter(({ x, z }) => x > 242 && x < 300 && z > -360 && z < -270);
  for (const { line, width } of GARDEN_TRACKS) {
    for (const [x, z] of line) assert.ok(ground.cover.at(x, z, [])[3] > 0.8, `unworn at ${x},${z}`);
    for (const { x, z } of near) assert.ok(lineDistance(line, x, z) > width / 2 + 0.45, `blocked at ${x},${z}`);
  }
});

test('the dry ditch stays open above the road and the falling verge shelters the parking bays', () => {
  const bed = DRY_DITCH.line.map(([x, , z]) => [x, z]),
    verge = ({ x, z }) => x > 222 && x < 241 && z > -193 && z < -162;
  let previous = -Infinity;
  for (const [x, z] of bed) {
    const y = land.heightAt(x, z),
      [dry, , stony] = ground.cover.at(x, z, []);
    assert.ok(isOpen(x, z) && dry > 0.85 && stony > 0.45);
    assert.ok(y > previous && y + 0.2 < Math.min(land.heightAt(x - 4, z), land.heightAt(x + 4, z)), `ditch at ${x},${z}`);
    previous = y;
  }
  for (const { x, z } of [...stems, ...shrubs]) {
    if (x > 305 && x < 357 && z > -351 && z < -212) assert.ok(lineDistance(bed, x, z) > DRY_DITCH.width / 2);
  }
  const treesHere = stems.filter(verge),
    brush = shrubs.filter(verge);
  assert.ok(treesHere.length >= 12 && brush.length >= 40);
  assert.ok([...treesHere, ...brush].every(({ x, z }) => isOpen(x, z)));
  assert.ok(ground.cover.at(225, -178, [])[0] > 0.85 && ground.cover.unmownAt(225, -178) > 0.4);
});

test('the eastern hill has pines in the north and singly in the open, bare earth in the fork, and two clear paths to the car park', () => {
  const north = stems.filter(({ x, z }) => Math.hypot(x - 388, z - 76) < 24),
    alone = stems.filter(({ x, z }) => x > 345 && x < 400 && z > 125 && z < 200),
    south = stems.filter(({ x, z }) => Math.hypot(x - 340, z - 275) < 32),
    hollow = shrubs.filter(({ x, z }) => Math.hypot(x - 313, z - 215) < 30);
  // As on the satellite's picture: a wood that thins out into open ground (north/51).
  assert.ok(north.length >= 12 && south.length >= 25, `${north.length}, ${south.length}`);
  assert.ok(alone.length > 2 && alone.length < 24, `${alone.length}`);
  assert.ok(ground.cover.at(324, 144, [])[3] > 0.7 && land.surfaceAt(321, 135) === 'soil');
  assert.ok(['thistle', 'bunchGrass', 'bush'].every(kind => hollow.some(({ name }) => name === kind)));
  const [dry, , stony] = ground.cover.at(358, 199, []);
  assert.ok(dry > 0.85 && stony > 0.2 && ground.cover.unmownAt(266, 317) > 0.4);
  assert.ok(ground.cover.at(231, 115, [])[0] < 0.3); // still lawn across the bend
  const near = [...stems, ...shrubs].filter(({ x, z }) => x > 222 && x < 372 && z > 45 && z < 335);
  assert.equal(land.surfaceAt(...HILL_TRACKS[0].line[0]), 'setts');
  for (const { line, width } of HILL_TRACKS) {
    assert.equal(land.surfaceAt(...line.at(-1)), 'asphalt');
    for (const [x, z] of line.slice(1, -1)) {
      assert.ok(['grass', 'soil'].includes(land.surfaceAt(x, z)), `${x}, ${z}`);
      assert.ok(ground.cover.at(x, z, [])[3] > 0.8);
    }
    for (const { x, z } of near) assert.ok(lineDistance(line, x, z) > width / 2 + 0.45, `blocked at ${x},${z}`);
  }
});

test('grass crosses every side of the fine ground without a step in colour or wear', () => {
  const market = new Set([-704, -640, -416, -384, -256, -192, -128, 80, 144, 256, 352, 416]),
    { x0, z0, x1, z1 } = ground.rect;
  function crossing(x, z, dx, dz) {
    const areas = [-0.01, 0.01].map(d => land.laidAt(x + dx * d, z + dz * d));
    if (dx === 1 && market.has(z)) assert.ok(areas.every(area => area.surface === 'grass'));
    if (areas.some(area => area?.surface !== 'grass')) return;
    const [inside, outside] = [ground, ground.round].map(({ cover }, i) => {
      const area = areas[i];
      if (area.covered) return cover.colorAt(x, z, []);
      return [area.colour >> 16, (area.colour >> 8) & 255, area.colour & 255];
    });
    assert.ok(
      inside.every((channel, i) => Math.abs(channel - outside[i]) <= 4),
      `at ${x},${z}: ${inside} to ${outside}`,
    );
    assert.ok(Math.abs(ground.cover.at(x, z, [])[3] - ground.round.cover.at(x, z, [])[3]) < 0.04, `wear at ${x},${z}`);
  }
  for (let z = z0 + 4; z < z1; z += 4) {
    crossing(x0, z, -1, 0);
    crossing(x1, z, 1, 0);
  }
  for (let x = x0 + 4; x < x1; x += 4) {
    crossing(x, z0, 0, -1);
    crossing(x, z1, 0, 1);
  }
  // Three metres from the middle of the path the grass is holding, even where the ground changes slope.
  for (const x of [327, 333]) assert.ok(ground.cover.at(x, 197, [])[3] < 0.45);
});

test('the outer fields and the site south of the dormitories continue into the distant picture', () => {
  const { hole, edgeCover } = aroundCampus(),
    far = edgeCover(),
    near = ground.round.cover;
  function crossing(x, z) {
    const before = near.colorAt(x, z, []),
      after = far.colorAt(x, z, []);
    assert.ok(
      before.every((value, i) => Math.abs(value - after[i]) <= 4),
      `at ${x},${z}: ${before} to ${after}`,
    );
  }
  for (let z = hole.z0; z <= hole.z1; z += 4) {
    crossing(hole.x0, z);
    crossing(hole.x1, z);
  }
  for (let x = hole.x0; x <= hole.x1; x += 4) {
    crossing(x, hole.z0);
    crossing(x, hole.z1);
  }
  assert.ok(far.at(-130, 935, [])[3] > 0.8, 'the cut continues beyond the last tile');
});

test('the gate woods screen both sides of the boulevard and the wire follows the hedge clear of both entrances', () => {
  const woods = stems.map((tree, i) => ({ ...tree, kind: FORMS[Math.floor(trees[i * 5 + 4] * FORMS.length)].name }));
  woods.push(...estateJobs(() => land)['estate trees']());
  const hedge = shrubs.filter(({ name, x, z }) => name === 'hedge' && lineDistance(PARK_WIRE.line, x, z) < 1.5);
  assert.ok(PARK_WIRE.line.at(-1)[0] - PARK_WIRE.line[0][0] >= 95);
  for (const { x, z } of placesAlong(PARK_WIRE.line, 0.25)) {
    assert.ok(isSoil(land.surfaceAt(x, z)), 'fence on paving at ' + [x, z]);
    assert.ok(
      hedge.some(p => Math.hypot(x - p.x, z - p.z) < 3),
      'gap in hedge at ' + [x, z],
    );
  }
  for (const leg of ['out', 'back']) {
    const { line } = ROUND_ROADS.find(road => road.leg === leg);
    const kinds = new Set(),
      counts = [0, 0, 0, 0, 0];
    for (const [i, { x, z, size, kind }] of woods.entries()) {
      if (x < 490 || x > 740 || z > -1290) continue;
      const { x: east, z: north, aside } = nearestOnLine(line, x, z);
      const offset = (x - east) * aside[0] + (z - north) * aside[1];
      assert.ok(lineDistance(PARK_WIRE.line, x, z) > 0.5);
      if (offset < 4 || offset > 24 || east < 510 || east >= 732) continue;
      assert.ok(isSoil(land.surfaceAt(x, z)), kind + ' on paving at ' + [x, z]);
      if (i < stems.length && leg === 'out' && offset < 10) assert.ok(['blackPine', 'locust'].includes(kind));
      // Only the low crowns need to clear the outer edge of the walk. The tall pines shade it.
      if (['cedar', 'greenCedar', 'spruce', 'blueSpruce'].includes(kind)) {
        const reach = kind === 'spruce' ? 3.5 : BOUGHS[kind];
        assert.ok(offset - reach * size * 1.08 >= 5.5, kind + ' over the walk at ' + [x, z]);
      }
      if (i >= stems.length || east >= 710) continue; // The avenue must still screen the view before the estates load.
      counts[Math.floor((east - 510) / 40)]++;
      kinds.add(kind);
    }
    for (const kind of ['blackPine', 'locust', 'spruce']) assert.ok(kinds.has(kind), leg + ' lacks ' + kind);
    assert.ok(
      counts.every(count => count >= 12),
      leg + ' trees per 40 m: ' + counts,
    );
  }
});

test('the office railings follow the sloping east boulevard behind the walk, with the pines on the inside', () => {
  const { walls, solids } = officeRailings(land),
    { line } = ROUND_ROADS.find(road => road.leg === 'south'),
    wood = stems.filter(({ x, z }) => x > 1160 && x < 1250 && z > -1290 && z < -875);
  assert.ok(walls.every(({ near, far }) => near.position.length > far.position.length && far.position.length > 0));
  let length = 0;
  for (const { points, y1 } of solids) {
    const [[a, b], [c, d], [e, f], [g, h]] = points,
      x0 = (a + g) / 2,
      z0 = (b + h) / 2,
      x1 = (c + e) / 2,
      z1 = (d + f) / 2,
      start = land.heightAt(x0, z0),
      end = land.heightAt(x1, z1);
    assert.ok(Math.abs(y1 - Math.max(start, end) - 2.07) < 0.001);
    length += Math.hypot(x1 - x0, z1 - z0);
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const x = x0 + (x1 - x0) * t,
        z = z0 + (z1 - z0) * t;
      assert.ok(isSoil(land.surfaceAt(x, z)), 'a drive or walk is blocked at ' + [x, z]);
      assert.ok(nearestOnLine(line, x, z).away > 5);
      assert.ok(Math.abs(land.heightAt(x, z) - (start + (end - start) * t)) < 0.15);
      assert.ok(
        wood.every(tree => Math.hypot(x - tree.x, z - tree.z) > 0.55),
        'trunk in railings at ' + [x, z],
      );
    }
  }
  assert.ok(length > 352 && length < 373, length);
  assert.ok(wood.filter(({ z }) => z < -1200).length >= 90);
  assert.ok(wood.filter(({ z }) => z > -1165 && z < -1115).length >= 30);
  assert.ok(!wood.some(({ x, z }) => z > -1095 && z < -950 && nearestOnLine(line, x, z).away < 12));
});

test('the wire and ivy beside the western walk leave both drives open and keep clear of the old pines', () => {
  const { line } = ROUND_ROADS.find(road => road.leg === 'south'),
    alongWalk = (x, z) => x > 1210 && x < 1400 && z > -855 && z < -65,
    { meshes, solids } = estateJobs(() => land)['estate walls'](),
    wire = meshes.panels.filter(({ foot: [[x, , z]] }) => alongWalk(x, z)),
    barriers = solids.filter(({ points: [[x, z]] }) => alongWalk(x, z)),
    wood = stems.filter(({ x, z }) => alongWalk(x, z)),
    hedge = shrubs.filter(({ name, x, z }) => name === 'hedge' && alongWalk(x, z));
  assert.ok(meshes.posts.position.length > 0);
  assert.ok(wood.filter(({ z }) => z < -695).length > 130);
  assert.ok(wood.filter(({ z }) => z > -580 && z < -350).length > 140);
  let length = 0;
  for (const {
    foot: [[a, start, b], [c, end, d]],
  } of wire) {
    length += Math.hypot(c - a, d - b);
    const midX = (a + c) / 2,
      midZ = (b + d) / 2;
    assert.ok(barriers.some(({ points, y1 }) => insidePolygon(points, midX, midZ) && Math.abs(y1 - Math.max(start, end) - 1.75) < 0.001));
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const x = a + (c - a) * t,
        z = b + (d - b) * t;
      assert.ok(z < -685 || z > -590, 'wire across a drive');
      assert.ok(isSoil(land.surfaceAt(x, z)) && nearestOnLine(line, x, z).away > 4.88);
      assert.ok(Math.abs(start + (end - start) * t - land.heightAt(x, z) - 0.05) < 0.06);
      assert.ok(
        wood.every(p => Math.hypot(x - p.x, z - p.z) > 0.53),
        'trunk through wire at ' + [x, z],
      );
      const covered = hedge.some(p => Math.hypot(x - p.x, z - p.z) < (z < -685 ? 2 : 4) && (z >= -685 || p.size >= 1.6));
      assert.ok(covered, 'break in ivy at ' + [x, z]);
    }
  }
  // it turns in behind the cabin (road/35) and leaves the hotel's lawn and its sign open (road/23)
  assert.ok(length > 662 && length < 672, `${length}`);
});

test('the poplars and young trees stand in the paved east reservation, clear of lamps and refuges', () => {
  const lamps = avenueLamps(land.bareAt).filter(post => post.bow);
  assert.ok(MEDIAN_TREES.filter(({ name, z }) => /poplar/i.test(name) && z > -790 && z < -715).length >= 4);
  assert.ok(MEDIAN_TREES.filter(({ name, z }) => name === 'ash' && z > -580 && z < -200).length >= 10);
  for (const { x, z, name, half } of MEDIAN_TREES) {
    const stem = stems.findIndex(p => Math.hypot(x - p.x, z - p.z) < 0.001),
      pit = pits.find(p => x === p.x && z === p.z);
    assert.ok(stem >= 0 && pit, [x, z].join());
    assert.equal(FORMS[Math.floor(trees[stem * 5 + 4] * FORMS.length)].name, name);
    assert.ok(blocks.some(p => Math.hypot(x - p.x, z - p.z) < 0.001));
    assert.ok(lamps.every(p => Math.hypot(x - p.x, z - p.z) > 3));
    assert.equal(pit.half, half);
    assert.equal(pit.y, land.heightAt(x, z));
    const rim = half + 0.07;
    for (const dx of [-rim, rim])
      for (const dz of [-rim, rim]) {
        assert.equal(land.surfaceAt(x + dx, z + dz), 'setts');
        assert.ok(Math.abs(pit.y + pit.lean[0] * dz - pit.lean[1] * dx - land.heightAt(x + dx, z + dz)) < 0.01, [x, z].join());
      }
  }
});

test('the ribbed wall above the return lane stands clear of roots with its step inside the concrete', () => {
  const {
    solids: [{ points, y0, y1 }],
  } = LOWER_WALL.build();
  assert.ok(![...stems, ...shrubs].some(({ x, z }) => insidePolygon(points, x, z)));
  const young = stems.filter(({ x, z }) => insidePolygon(CLEARING, x, z));
  assert.ok(young.length > 30 && young.every(({ size }) => size < 0.8));
  for (let i = 0; i <= 20; i++) {
    const at = (a, b) => a.map((n, k) => n + ((b[k] - n) * i) / 20);
    const back = at(points[0], points[1]),
      front = at(points[3], points[2]);
    assert.ok(Math.abs(land.heightAt(...back) - y1) < 0.1);
    if (i >= 4 && i <= 16) assert.ok(Math.abs(land.heightAt(...front) - y0 - 0.4) < 0.05);
    assert.ok(isSoil(land.surfaceAt(...front)));
  }
});

test('the valley track climbs out of the bays clear of planting and the ledges above it', () => {
  const { line, width } = VALLEY_TRACK;
  assert.equal(land.surfaceAt(...line[0]), 'asphalt');
  assert.ok(insidePolygon(readMapLine(MAYFEST_LAWN), ...line.at(-1)));
  for (const [i, [x, z]] of line.entries()) {
    if (i === 0) continue;
    const [a, b] = line[i - 1],
      n = Math.ceil(Math.hypot(x - a, z - b));
    let last = land.heightAt(a, b);
    for (let k = 1; k <= n; k++) {
      const u = a + ((x - a) * k) / n,
        v = b + ((z - b) * k) / n,
        y = land.heightAt(u, v);
      assert.ok((Math.abs(y - last) * n) / Math.hypot(x - a, z - b) < 0.32, `steep track at ${u}, ${v}`);
      if (i > 1) assert.equal(land.surfaceAt(u, v), 'soil');
      last = y;
    }
  }
  const plants = [...stems, ...shrubs].filter(({ x, z }) => x > 160 && x < 235 && z > -210 && z < 90);
  assert.ok(plants.every(({ x, z }) => lineDistance(line, x, z) > width / 2 + 0.49));
  const cut = shrubs.filter(({ x, z }) => insidePolygon(WEST_CUT, x, z)),
    shoots = cut.filter(({ name }) => name === 'ailanthusShoot');
  assert.ok(cut.length > 60 && !cut.some(({ name }) => name === 'broom'));
  assert.ok(shoots.some(({ size }) => size < 0.5) && shoots.some(({ size }) => size > 1));
  assert.ok(shoots.every(({ x, z }) => isOpen(x, z) && DISHES.every(post => Math.hypot(x - post.x, z - post.z) > 0.7)));
  // Broken stone under the ledge, fine earth down the fan beside it, and both worn bare.
  const [shoulder, fan] = [[203, -141], [197, -154.5]].map(at => ground.cover.at(...at, [])); // prettier-ignore
  assert.ok(shoulder[2] > fan[2] + 0.12 && Math.min(shoulder[3], fan[3]) > 0.6, `${shoulder} | ${fan}`);
  for (const post of DISHES) {
    assert.ok(furnished.some(({ kind, x, z }) => kind === post.kind && Math.hypot(x - post.x, z - post.z) < 0.5));
    assert.ok(isOpen(post.x, post.z));
  }
  const { solids } = buildRockOutcrop({ ...LEDGES, heightAt: land.heightAt });
  assert.ok(solids.length > 0);
  for (const { points } of solids) {
    assert.ok(points.every(([x, z]) => isOpen(x, z) && lineDistance(line, x, z) > width / 2));
    assert.ok(!plants.some(({ x, z }) => insidePolygon(points, x, z)));
  }
});

test('one three-arm mast lights the roundabout, with the parking sign visible across the open loop', () => {
  const island = furnished.filter(({ x, z }) => Math.hypot(x + 171.5, z - 346.4) < 4),
    atBend = furnished.filter(({ x, z }) => nearestOnLine(GUARD_RAIL.line, x, z).away < 1.5);
  assert.deepEqual(
    island.map(({ kind, arms }) => [kind, arms]),
    [['roadLamp', 3]],
  );
  assert.equal(land.surfaceAt(island[0].x, island[0].z), 'setts');
  assert.deepEqual(
    atBend.map(({ kind, face }) => [kind, face]),
    [['roadSign', 'parking']],
  );
  const [{ x, z, ax, az }] = atBend;
  assert.ok(nearestOnLine(GUARD_RAIL.line, x, z).away > 0.5);
  assert.ok((x + 173) * az + (353 - z) * ax > 58);
  assert.equal(stems.filter(({ x, z }) => x > -156 && x < -134 && z > 303 && z < 333).length, 0);
  for (const [x, z] of [
    [-139, 288.2],
    [-127.4, 298.9],
    [-124, 322.2],
  ]) {
    assert.equal(land.surfaceAt(x, z), 'soil');
    assert.ok(ground.cover.at(x, z, [])[2] > 0.7);
  }
});

test('northern verges have open ash rows, young pines and brush clear of the walk and drive', () => {
  const ways = ROUND_ROADS.filter(({ name, isLane }) => !isLane && ['1598. Cadde', '1609. Sokak', '1610. Sokak'].includes(name)),
    treesHere = stems
      .map((stem, i) => ({ ...stem, name: FORMS[Math.floor(trees[5 * i + 4] * FORMS.length)].name }))
      .filter(({ x, z }) => x > -30 && x < 250 && z < -140 && z > -700);
  for (const { name, x, z } of treesHere)
    if (name === 'plum' || name === 'redPlum')
      assert.ok(
        ways.every(({ line, width }) => lineDistance(line, x, z) > width / 2 + 11),
        `plum at ${x},${z}`,
      );

  for (const [start, end, least] of [
    [[95.8, -520], [102.8, -530], 3],
    [[110.4, -541], [119.7, -554.5], 3],
    [[139, -444], [151, -435], 3],
  ]) {
    const row = treesHere.filter(({ name, x, z }) => name === 'ash' && lineDistance([start, end], x, z) < 1).sort((a, b) => a.x - b.x);
    assert.ok(row.length >= least, `ash by ${start}`);
    for (let i = 1; i < row.length; i++) {
      const gap = Math.hypot(row[i].x - row[i - 1].x, row[i].z - row[i - 1].z);
      assert.ok(gap > 3 && gap < 5.6, `ash spacing ${gap}`);
    }
  }
  assert.ok(treesHere.filter(({ name, x, z }) => name === 'blackPine' && x > 25 && x < 45 && z < -470 && z > -490).length >= 5);
  const byDrive = shrubs.filter(({ name, x, z }) => name === 'saltbush' && x > 102 && x < 114 && z > -357 && z < -348),
    heights = byDrive.map(({ size }) => size * SHRUBS.saltbush.crown[1]),
    bank = shrubs.filter(({ name, x, z }) => name === 'thicket' && x > 146 && x < 167 && z < -412 && z > -425);
  assert.ok(byDrive.length >= 6 && Math.max(...heights) <= 4 && Math.max(...heights) > 3.5 && Math.min(...heights) < 1.6);
  assert.ok(bank.length >= 10);
  assert.ok(
    bank.every(({ x, z, size }) => Math.hypot(x - 157.5, z + 420) > size + 0.4),
    'parking sign',
  );
  assert.ok(treesHere.filter(({ name, x, z }) => name === 'youngBirch' && x > 102 && x < 110 && z > -357 && z < -350).length >= 3);
  assert.ok(shrubs.some(({ name, x, z }) => name === 'thorn' && x > 102 && x < 106 && z > -357 && z < -352));
  for (const { x, z, size, name } of [...byDrive, ...bank]) {
    const spread = size * SHRUBS[name].crown[0];
    assert.ok(isOpen(x, z));
    assert.ok(
      ways.every(({ line, width }) => lineDistance(line, x, z) > width / 2 + spread + (name === 'saltbush' ? 1.8 : 0)),
      `brush at ${x},${z}`,
    );
    if (name === 'saltbush') assert.ok(z - spread > -357);
  }
});

test('nothing grows under a deck that lies low over the land', () => {
  const decks = laidPlans.flatMap(plan => lowDecks(plan, land.heightAt));
  assert.ok(decks.length > 2);
  const under = [...stems, ...shrubs].filter(({ x, z }) => decks.some(points => insidePolygon(points, x, z)));
  assert.deepEqual(under.map(({ name = "tree", x, z }) => `${name} at ${x.toFixed(1)}, ${z.toFixed(1)}`), []); // prettier-ignore
});

test('a closed green screen stands before the houses of stone', () => {
  const near = (plants, { x, z }, within) => plants.filter(plant => Math.hypot(plant.x - x, plant.z - z) < within).length,
    bare = SCREENS.flatMap(line => placesAlong(line, 2)).filter(at => near(stems, at, 4.5) < 2 || near(shrubs, at, 2.6) < 3);
  assert.deepEqual(bare.map(at => `${at.x.toFixed(1)}, ${at.z.toFixed(1)}: ${near(stems, at, 4.5)} trees, ${near(shrubs, at, 2.6)} shrubs`), []); // prettier-ignore
});
