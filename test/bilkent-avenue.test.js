// Check the actual paved surface under the visitor, including the old cut in the road above Engineering.
import { COUNTRY } from '../examples/bilkent/around/hold.js';
import { fitBoulevardMasts } from '../examples/bilkent/around/masts.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { plans } from '../examples/bilkent/buildings.js';
import { avenueCrossings, gateHump } from '../examples/bilkent/center/avenue.js';
import { SAPLINGS, tendLibraryBed } from '../examples/bilkent/center/library-bed.js';
import { hillTrees } from '../examples/bilkent/center/hill-trees.js';
import { builtAt } from '../examples/bilkent/country.js';
import { avenueSignals, junctionAreas, signalCrossings, splitterKerbs } from '../examples/bilkent/center/junctions.js';
import { avenueLamps, gateWarning, junctionPosts } from '../examples/bilkent/center/roadside.js';
import { AVENUE } from '../examples/bilkent/data/avenue.js';
import { furniture } from '../examples/bilkent/furnished.js';
import { campusGround, crossings } from '../examples/bilkent/ground.js';
import { YELLOW, classOf, roadAt } from '../examples/bilkent/road-looks.js';
import { byLibrary, LIBRARY_DRIVE, ROUND_ROADS, roadSheet } from '../examples/bilkent/outskirts.js';
import { BAYS, PARKED_SHARE } from '../examples/bilkent/roads.js';
import { HABITS } from '../examples/bilkent/life/roads.js';
import { buildThings, ROUNDED } from '../examples/bilkent/things.js';
import { standingOn } from '../examples/bilkent/standing.js';
import { RING, STOPS, buildStops } from '../examples/bilkent/stops.js';
import { markSeed, roadBrightness } from '../geometry/ground/road-marks.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { distanceToRectangle } from '../math/plane/rectangles.js';
import { FORMS, plantedPlaces } from '../examples/bilkent/planting-places.js';
import { KINDS } from '../examples/bilkent/data/planting.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { CityFaces, SURFACE, SURFACES } from '../geometry/builder/city-surface.js';
import { stopPlaces } from '../geometry/towns/street-stop.js';
import { buildFitting, signalLenses } from '../geometry/towns/street-fittings.js';
import { createVehicleMaterial } from '../rendering/vehicles/vehicle-material.js';
import { carsInBays, solidsOfCars } from '../rendering/vehicles/street-traffic-view.js';
import { createSignals, SIGNAL } from '../motion/towns/signal-phases.js';
import { insidePolygon, polygonArea } from '../math/plane/polygon.js';
import { nearestOnLine, placesAlong } from '../math/plane/along-line.js';

const ground = campusGround(plans),
  land = layCountry(ground),
  roads = ROUND_ROADS.filter(road => road.isAvenue),
  legs = Object.fromEntries(roads.filter(({ leg }) => leg).map(({ leg, line }) => [leg, line])),
  { isOnRoad } = roadSheet(),
  treesOf = isOpen => plantedPlaces(land, { isOpen, seed: 11, clear: [] }).trees;
test('campus furniture and kerb paint leave the avenue clear while both mapped library humps remain', () => {
  for (const road of ROUND_ROADS.filter(road => road.isAvenue || byLibrary(road))) assert.equal(classOf(road), null);
  // The two mapped humps still belong to opposite carriageways.
  const humps = [-7, -18].map(x => roadAt(x, -300, 12));
  assert.ok(humps.every(here => byLibrary(here.road)));
  assert.ok(humps[0].road.drive * humps[1].road.drive < 0);
  for (const {
    x,
    z,
    way: [ux, uz],
    over: [ox, oz],
  } of humps) {
    const bands = [-0.825, -0.275, 0.275, 0.825].map(d => land.areaAt(x + ox + ux * d, z + oz + uz * d).colour);
    assert.deepEqual([...new Set(bands)].sort(), [0xe2dfd4, YELLOW]);
    assert.ok(bands.slice(1).every((colour, i) => colour !== bands[i]));
  }
  const street = ROUND_ROADS.find(road => road.name === '1609. Sokak' && !road.isLane);
  assert.ok(classOf(street));
  const [x, z] = street.line[street.line.length >> 1];
  assert.equal(roadAt(x, z).road.name, street.name);
});

test('both carriageways connect the west road, main gate and two lights to the east gate and its return turn', () => {
  const mapped = Object.fromEntries(AVENUE.filter(({ leg }) => leg).map(({ leg, line }) => [leg, readMapLine(line)])),
    atPoint =
      ([x, z]) =>
      ([u, v]) =>
        x === u && z === v,
    end = leg => mapped[leg].at(-1),
    start = leg => mapped[leg][0];
  assert.deepEqual(end('out'), start('south'));
  assert.deepEqual(end('south'), start('entry'));
  assert.deepEqual(end('entry'), start('circle'));
  assert.deepEqual(end('circle'), start('circle'));
  assert.ok(mapped.circle.some(atPoint(start('exit'))));
  assert.deepEqual(end('exit'), start('north'));
  assert.deepEqual(end('north'), start('back'));
  assert.ok(mapped.south.some(([x, z]) => x === 1060.4 && z === -1605.5));
  for (const point of [legs.out[0], legs.back.at(-1)])
    assert.ok(ROUND_ROADS.some(({ line }) => line.some(([, z]) => z > ground.rect.z0) && line.some(atPoint(point))));
  // the arms beyond the lights end on the land that is laid, past where one may go
  const { hole } = COUNTRY;
  for (const { leg, line } of AVENUE)
    for (const [x, z] of leg ? readMapLine(line) : []) assert.ok(x > hole.x0 && x < hole.x1 && z > hole.z0 && z < hole.z1, [x, z].join());
});

test('no earth, missing road or kerb across either lane, including on the outer ground', () => {
  const gaps = [];
  for (const { line: points, width } of roads) {
    for (const { x, z, yaw } of placesAlong(points, 0.5)) {
      for (const side of [-1, 0, 1]) {
        const px = x + ((side * width) / 4) * Math.cos(yaw),
          pz = z - ((side * width) / 4) * Math.sin(yaw),
          surface = land.surfaceAt(px, pz);
        if (!['asphalt', 'marking'].includes(surface)) gaps.push([px.toFixed(2), pz.toFixed(2), surface]);
      }
    }
  }
  assert.equal(gaps.length, 0, JSON.stringify(gaps.slice(0, 16)));
});

test('the two carriageways on the hill carry straight over the change of terrain grid', () => {
  for (const centre of [143.2, 133.2])
    for (const x of [centre - 1.75, centre, centre + 1.75]) {
      const z = ground.rect.z0;
      for (const dz of [-0.001, 0.001]) assert.ok(['asphalt', 'marking'].includes(land.surfaceAt(x, z + dz)));
      assert.ok(Math.abs(land.heightAt(x, z - 0.001) - land.heightAt(x, z + 0.001)) < 0.001);
    }
});

test('the surface, walk and island run on over the border onto the other grid', () => {
  const boundary = ground.rect.z0,
    pale = land.areaAt(46, -847).colour;
  for (const x of [128, 131, 135, 138.2, 141, 145, 149]) {
    const at = dz => land.areaAt(x, boundary + dz);
    for (const dz of [-0.001, 0.001]) {
      const area = at(dz);
      if (x === 128 || x === 149) assert.equal(area.seed, 6);
      else if (x === 138.2) assert.equal(area.seed, 7);
      else assert.equal(area.colour, pale);
    }
  }
  for (const line of Object.values(LIBRARY_DRIVE)) {
    for (const { x, z, yaw } of placesAlong(line, 0.5))
      for (const d of [-1.75, 0, 1.75]) {
        const area = land.areaAt(x + d * Math.cos(yaw), z - d * Math.sin(yaw));
        assert.ok(area?.colour === pale || area?.surface === 'marking', [x, z, d].join());
      }
  }
  for (const [x, z] of [
    [-17.2, -416.8],
    [-4, -405],
  ]) {
    assert.ok(!isOnRoad(x, z));
    const island = roadSheet().kerbs.find(line => polygonArea(line) < 0 && insidePolygon(line, x, z));
    assert.ok(island);
    for (const [i, [u, v]] of island.entries()) {
      const [a, b] = island.at(i - 1),
        scale = 0.34 / Math.hypot(u - a, v - b),
        px = (u + a) / 2 + (v - b) * scale,
        pz = (v + b) / 2 - (u - a) * scale;
      assert.ok(isOnRoad(px, pz));
      assert.equal(land.areaAt(px, pz).colour, 0xe0b857);
    }
  }
});

test('the three narrow medians by the library carry lamps and leave the crossings open', () => {
  for (const [x, z] of [
    [-10, -315],
    [-8, -231],
    [-9, -165],
  ])
    assert.equal(land.areaAt(x, z).seed, 7);
  const lamps = avenueLamps(land.heightAt).filter(({ x, z }) => x < 0 && z > LIBRARY_DRIVE.out.at(-1)[1]);
  assert.ok(lamps.length >= 9);
  for (const [i, { x, z }] of lamps.entries()) {
    assert.ok([-231, -111].every(cross => Math.abs(z - cross) > 4));
    assert.ok(roadSheet().kerbs.every(line => nearestOnLine(line, x, z).away > 0.32));
    if (i) assert.ok(Math.abs(Math.hypot(x - lamps[i - 1].x, z - lamps[i - 1].z) - 31) < 2);
  }
  for (const [line, x, z] of [
    [LIBRARY_DRIVE.out, -3.6, -231],
    [LIBRARY_DRIVE.back, -12.8, -231],
    [legs.out, -14.2, -451],
    [legs.back, -34.5, -515.8],
  ]) {
    const at = nearestOnLine(line, x, z);
    let count = 0,
      painted = false;
    for (let i = -30; i <= 30; i++) {
      const next = land.surfaceAt(at.x + (i * at.aside[0]) / 10, at.z + (i * at.aside[1]) / 10) === 'marking';
      if (next && !painted) count++;
      painted = next;
    }
    assert.equal(count, 7, [at.x, z].join());
  }
});

test('lamps from adjoining roads stay out of staked trees on the island', () => {
  const standing = [...ROUNDED, ...avenueLamps(land.heightAt), ...junctionPosts(land.heightAt)],
    rows = furniture({
      standing,
      crossings: crossings(),
      surfaceAt: land.surfaceAt,
      isFree: (x, z) => land.surfaceAt(x, z) === 'grass' && !builtAt(x, z),
    });
  const masts = rows.filter(row => row.kind === 'roadLamp' && row.arms === 2);
  assert.ok(masts.length);
  for (const { x, z } of SAPLINGS) assert.ok(masts.every(mast => Math.hypot(x - mast.x, z - mast.z) > 2));
});

test('the planted library median leaves the crossing and lamps clear to the nose', () => {
  const faces = new CityFaces(),
    solids = tendLibraryBed(faces, land.heightAt),
    lamps = avenueLamps(land.heightAt),
    trees = treesOf(() => false);
  assert.equal(solids.length, SAPLINGS.length);
  for (const [i, { x, z, size }] of SAPLINGS.entries()) {
    assert.ok(insidePolygon(solids[i].points, x, z));
    assert.ok(lamps.every(p => Math.hypot(x - p.x, z - p.z) > 1.4));
    assert.ok(
      trees.some(
        (u, j) =>
          j % 5 === 0 &&
          u === Math.fround(x) &&
          trees[j + 2] === Math.fround(z) &&
          trees[j + 3] === Math.fround(size) &&
          FORMS[Math.floor(trees[j + 4] * FORMS.length)].name === SAPLINGS[i].kind,
      ),
    );
    assert.equal(land.heightAt(x, z), land.bareAt(x, z));
  }
  const obstacles = [
    ...lamps.filter(({ x, z }) => x < 0 && z > -160).map(({ x, z }) => ({ x, z, r: 0.15 })),
    ...SAPLINGS.map(({ x, z }) => ({ x, z, r: 0.08 })),
  ];
  for (let i = 0; i < faces.faces * 4; i++) {
    const [x, y, z] = faces.position.subarray(i * 3, i * 3 + 3);
    if (faces.kind[i * 4] === SURFACE.wood && y < land.heightAt(x, z)) obstacles.push({ x, z, r: 0.01 });
  }
  for (let i = 0; i < faces.faces * 4; i++) {
    const x = faces.position[i * 3],
      z = faces.position[i * 3 + 2];
    assert.equal(land.surfaceAt(x, z), 'gravel', [x, z].join());
    // The braces lean in from the soil. Check the whole length of each hose against their feet, even on the wide end of the island.
    if (faces.kind[4 * i] !== SURFACE.paint || i % 4 > 1) continue;
    const u = faces.position[i * 3 + 6],
      v = faces.position[i * 3 + 8];
    for (const p of obstacles) {
      if (Math.abs(p.z - z) > 0.5) continue;
      assert.ok(
        nearestOnLine(
          [
            [x, z],
            [u, v],
          ],
          p.x,
          p.z,
        ).away > p.r,
      );
    }
  }
  for (const [x, z] of [
    [-10, -135.6],
    [-11, -129.1],
    [-15, -115],
    [-19, -92],
  ])
    assert.equal(land.surfaceAt(x, z), 'gravel');
});

test('the two zebras below Engineering are step free across both kerbs of each lane and the full skew of the refuge', () => {
  for (const [leg, line] of Object.entries(LIBRARY_DRIVE)) {
    for (const {
      x,
      z,
      aside: [dx, dz],
    } of avenueCrossings({ leg, line, hill: true })) {
      if (z < -300) continue;
      for (const offset of [-0.8, 0, 0.8]) {
        let last;
        // From the other lane to the far side of the ramp, stopping short of the raised edging behind the walk.
        for (let i = -375; i <= 262; i++) {
          const u = x + (dx * i) / 50 - dz * offset,
            v = z + (dz * i) / 50 + dx * offset,
            y = land.heightAt(u, v);
          if (last !== undefined) assert.ok(Math.abs(y - last) < 0.009, `step of ${y - last} at ${u},${v}`);
          last = y;
        }
      }
    }
  }
  assert.equal(land.surfaceAt(-13, -110.6), 'asphalt');
  assert.equal(land.surfaceAt(-10, -132.5), 'gravel');
});

test('a change of paving below the gate leaves no gap across the bend', () => {
  for (const leg of ['out', 'back']) {
    const line = legs[leg];
    for (const { x, z, yaw } of placesAlong(line, 0.2)) {
      if (x < 288 || x > 311) continue;
      for (const d of [-2, 2, 4.5]) {
        const area = land.areaAt(x + d * Math.cos(yaw), z - d * Math.sin(yaw));
        assert.ok([0xada9a8, 0xf7f6ef, 0x8c8983, 0xc3c1bc].includes(area?.colour), [x, z, d, area?.colour].join());
      }
    }
  }
});

test('the campus shuttle still runs past the library and turns back at the north car parks', () => {
  const circuit = ROUND_ROADS.filter(road => road.ring);
  assert.deepEqual(RING[0], circuit.find(road => road.ring === 1).line[0]);
  assert.deepEqual(RING.at(-1), circuit.find(road => road.ring === 5).line.at(-1));
  for (const point of [
    [-166.9, 337.9],
    [-62.5, -52.8],
    [-12.7, -259.1],
    [-179.5, 344.4],
  ])
    assert.ok(nearestOnLine(RING, ...point).away < 0.25, point.join());
  assert.ok(RING.every(([x, z]) => x > ground.rect.x0 && x < ground.rect.x1 && z > ground.rect.z0 && z < ground.rect.z1));
  for (const { x, z } of placesAlong(RING, 1)) {
    assert.ok(isOnRoad(x, z), [x, z].join());
    assert.ok(
      circuit.some(({ line }) => nearestOnLine(line, x, z).away < 0.03),
      [x, z].join(),
    );
  }
  assert.equal(STOPS.length, 6);
  for (const { x, z } of STOPS) assert.ok(Math.abs(nearestOnLine(RING, x, z).away - 3.9) < 0.1);
  assert.ok(Math.hypot(STOPS[0].x + 64.4, STOPS[0].z + 44.1) < 7);
});

test('the two through roads leave a continuous median between the carriageways', () => {
  for (const [a, b] of [
    ['out', 'back'],
    ['north', 'south'],
  ]) {
    const combined = (AVENUE.find(r => r.leg === a).width + AVENUE.find(r => r.leg === b).width) / 2;
    for (const [one, other] of [
      [a, b],
      [b, a],
    ]) {
      for (const { x, z } of placesAlong(legs[one], 1)) {
        const gap = nearestOnLine(legs[other], x, z).away - combined;
        assert.ok(gap > 0.65, [one, x, z, gap].join());
      }
    }
  }
});

test('the east walk has flags on either side of a ribbed strip and the gate has a continuous walk', () => {
  for (const [leg, stand] of [
    ['north', [1253, -1105]],
    ['south', [1246, -1105]],
    ['back', [596, -1361]],
    ['out', [565, -1337]],
  ]) {
    const { x, z, aside } = nearestOnLine(legs[leg], ...stand),
      half = AVENUE.find(road => road.leg === leg).width / 2;
    const across = offset => land.surfaceAt(x + aside[0] * (half + offset), z + aside[1] * (half + offset));
    assert.deepEqual(
      [0.2, 0.6, 1.15].map(across),
      ['north', 'south'].includes(leg) ? ['flags', 'tactile', 'flags'] : ['asphalt', 'asphalt', 'asphalt'],
    );
    // Locate the laid kerb. A rounded corner can move it a few centimetres from the mapped line.
    const at = d => [x + aside[0] * (half + d), z + aside[1] * (half + d)],
      height = d => land.bareAt(...at(d));
    let lo = -0.1,
      hi = 0.1;
    assert.ok(isOnRoad(...at(lo)) && !isOnRoad(...at(hi)), leg);
    while (hi - lo > 0.0001) {
      const mid = (lo + hi) / 2;
      if (isOnRoad(...at(mid))) lo = mid;
      else hi = mid;
    }
    assert.ok(Math.abs(height(hi) - height(lo) - 0.13) < 0.001, leg);
    assert.ok(Math.abs(height(0.55) - height(-0.55) - 0.13) / 1.1 < 0.02, leg);
  }
});

test('the two flag courses meet the guide at full joints and only the carriageway carries wheel wear', () => {
  for (const leg of ['north', 'south', 'back']) {
    const { x, z, aside } = nearestOnLine(legs[leg], ...(leg === 'back' ? [596, -1361] : [1253, -1105])),
      half = AVENUE.find(road => road.leg === leg).width / 2,
      at = offset => land.areaAt(x + aside[0] * (half + offset), z + aside[1] * (half + offset));
    if (leg === 'back') {
      assert.ok(at(0.5).wear < at(-1).wear);
      continue;
    }
    const guide = at(0.6);
    assert.equal(guide.seed, 6);
    assert.equal(guide.width, 0.3);
    for (const [offset, joint] of [
      [0.3, 0],
      [1, 1.2],
    ]) {
      const course = at(offset);
      assert.ok(course.follows);
      assert.equal(course.seed, 1);
      assert.ok(Math.abs(nearestOnLine(course.line, x, z).away - half - joint) < 0.001);
    }
    assert.deepEqual(
      [0.449, 0.451, 0.749, 0.751, 1.649, 1.651].map(d => at(d).surface),
      ['flags', 'tactile', 'tactile', 'flags', 'flags', 'granite'],
    );
  }
});

test('paired lights stand on the median clear of the turns, from Engineering to the east gate', () => {
  const lamps = avenueLamps(land.bareAt);
  assert.ok(lamps.some(({ x, z, bow }) => bow && Math.abs(x - 1253) < 6 && z < -1119 && z > -1128));
  for (const { x, y, z, twin, ax, az } of lamps) {
    assert.ok(twin);
    assert.ok(!isOnRoad(x, z), [x, z].join());
    assert.equal(y, land.heightAt(x, z));
    assert.ok(Math.abs(Math.hypot(ax, az) - 1) < 1e-6);
    assert.ok(
      roads.every(({ line, width }) => nearestOnLine(line, x, z).away >= width / 2 + 0.25),
      [x, z].join(),
    );
    const east = x > 1190 && z > -1290;
    assert.equal(land.surfaceAt(x, z), east ? 'setts' : x >= 300 ? 'grass' : z > -152 ? 'gravel' : 'setts', [x, z].join());
  }
  for (const [x, z, swept] of [
    [46, -847, false],
    [649, -1385, false],
    [1253, -1105, true],
    [1402, -17, true],
  ]) {
    assert.ok(
      lamps.some(item => !!item.bow === swept && Math.hypot(item.x - x, item.z - z) < 29),
      [x, z].join(),
    );
  }
});

test('the inbound hump finishes before both yellow lines with the iron cover in the walk', () => {
  const {
      x,
      z,
      aside: [ax, az],
    } = gateHump(legs.back),
    across = d => [x + ax * d, z + az * d],
    height = d => land.heightAt(...across(d));
  for (const d of [-2.95, 0, 2.95]) assert.ok(land.areaAt(...across(d)).crown);
  for (const d of [-3.16, 3.16]) {
    const stripe = land.areaAt(...across(d));
    assert.equal(stripe.surface, 'marking');
    assert.ok(!stripe.crown);
  }
  assert.equal(land.surfaceAt(...across(4.28)), 'metal');
  assert.ok(
    Math.abs(height(0) - (land.heightAt(x + az * 0.4, z - ax * 0.4) + land.heightAt(x - az * 0.4, z + ax * 0.4)) / 2 - 0.055) < 0.002,
  );
});

test('the warning stands on the outside verge facing the traffic still to reach the hump', () => {
  const sign = gateWarning(land.heightAt),
    road = nearestOnLine(legs.back, sign.x, sign.z),
    ahead = gateHump(legs.back).along - road.along;
  assert.equal(sign.name, 'HIZ KASİSİ');
  assert.equal(sign.wide, 0.7);
  assert.equal(sign.y, land.heightAt(sign.x, sign.z));
  assert.equal(land.surfaceAt(sign.x, sign.z), 'grass');
  assert.ok(road.away > 5.6 && ahead > 40 && ahead < 55);
  assert.ok(sign.ax * road.aside[0] + sign.az * road.aside[1] > 0.8);
});

test('twelve crossing halves have bare gaps and a stop bar before the stripes, with rubber strips at the gate', () => {
  for (const leg of ['out', 'back', 'south', 'north']) {
    const gate = leg === 'out' || leg === 'back',
      places = avenueCrossings({ leg, line: legs[leg] });
    assert.equal(places.length, gate ? 1 : 5);
    for (const {
      x,
      z,
      aside: [ax, az],
      stop,
      hump,
    } of places) {
      const at = (d, ahead) => land.areaAt(x + d * ax + ahead * az, z + d * az - ahead * ax),
        where = [leg, x, z].join();
      for (const d of [-2.4, 0, 2.4]) {
        assert.equal(at(d, stop).surface, 'marking', where);
        assert.equal(at(d, stop).seed, markSeed(roadBrightness(at(d, -1.78).colour)), where);
        assert.equal(at(d, -1.78).surface, 'asphalt', where);
        if (gate) assert.ok(at(d, hump).crown, where);
      }
      // Each pair of bars is separated by the same worn road the cars drive on.
      const count = gate ? 7 : 6;
      for (let i = 0; i < count; i++) {
        const d = (i - (count - 1) / 2) * 0.87;
        for (const ahead of [-1.45, 1.45]) {
          const bar = at(d, ahead);
          assert.equal(bar.surface, 'marking', where);
          assert.equal(bar.rise, -0.13);
          assert.equal(bar.seed, at(d, stop).seed, where);
          if (i) assert.equal(at(d - 0.435, ahead).surface, 'asphalt', where);
        }
      }
      if (gate) {
        const arm = leg === 'out' ? [484.9, -1296.7] : [479.1, -1309.5];
        assert.ok(Math.hypot(x - arm[0], z - arm[1]) > 4.5);
        assert.equal(land.surfaceAt(...arm), 'asphalt');
      }
    }
  }
});

test('the yellow bay dashes on the west side run from the railing past the drives to the hotel, stop at the crossings and give way to plain lanes along the ivy', () => {
  const on = placesAlong(legs.south, 0.25).filter(p => p.z > -1260 && p.z < -470);
  for (const [from, to, bay] of [
    [-1240, -1200, true],
    [-1120, -965, false],
    [-950, -730, true],
    [-660, -620, true],
    [-560, -480, false],
  ]) {
    const marks = on
      .filter(p => p.z > from && p.z < to)
      .map(({ x, z, yaw }) => land.areaAt(x + 1.57 * Math.cos(yaw), z - 1.57 * Math.sin(yaw)));
    const yellow = marks.filter(p => p.surface === 'marking' && p.colour === 0xe0b857);
    if (bay) assert.ok(yellow.length > marks.length * 0.23 && yellow.length < marks.length * 0.58, from.toString());
    else assert.equal(yellow.length, 0);
  }
  for (const {
    x,
    z,
    aside: [dx, dz],
  } of avenueCrossings({ leg: 'south', line: legs.south })) {
    for (const t of [-1.8, 1.8]) assert.equal(land.surfaceAt(x + 1.57 * dx + t * dz, z + 1.57 * dz - t * dx), 'asphalt');
  }
});

test('the east reservation follows both kerbs, leaving the turns at the hotel open', () => {
  const width = AVENUE.find(road => road.leg === 'south').width;
  for (const { x, z } of placesAlong(legs.south, 1)) {
    if (z < -1250 || z > -150) continue;
    const opposite = nearestOnLine(legs.north, x, z),
      gap = opposite.away - width;
    assert.ok(gap > 2 && gap < 3.5, [x, z, gap].join());
    for (const d of [0.42, gap / 2, gap - 0.42]) {
      const t = (width / 2 + d) / opposite.away,
        u = x + (opposite.x - x) * t,
        v = z + (opposite.z - z) * t;
      if (v > -613 && v < -591 && isOnRoad(u, v)) continue;
      assert.ok(['setts', 'flags'].includes(land.surfaceAt(u, v)), [u, v, land.surfaceAt(u, v)].join());
    }
  }
  for (const [x, z] of [
    [1288.5, -606.5],
    [1291, -595.7],
  ]) {
    const turn = roads.find(({ leg, line }) => !leg && line.some(([u, v]) => Math.hypot(x - u, z - v) < 0.7));
    assert.ok(turn);
    for (const { x: u, z: v } of placesAlong(turn.line, 0.2)) {
      assert.ok(isOnRoad(u, v) && ['asphalt', 'marking'].includes(land.surfaceAt(u, v)), [u, v].join());
    }
  }
});

test('the paired east crossings meet on paved refuges without a lamp in the way', () => {
  const [south, north] = ['south', 'north'].map(leg => avenueCrossings({ leg, line: legs[leg] })),
    lamps = avenueLamps(land.heightAt);
  for (const [i, start] of south.entries()) {
    const end = north[i],
      path = [
        [start.x, start.z],
        [end.x, end.z],
      ];
    for (const { x, z } of placesAlong(path, 0.1)) {
      const d = Math.min(Math.hypot(x - start.x, z - start.z), Math.hypot(x - end.x, z - end.z));
      if (d > 3.15) assert.equal(land.surfaceAt(x, z), 'flags', [x, z].join());
    }
    for (const { x, z } of lamps) assert.ok(nearestOnLine(path, x, z).away > 2, [x, z].join());
  }
});

test('at both sets of lights people cross by paved islands and every arm that enters has a line to stop at', () => {
  const rows = roads,
    entering = ['out', 'back', 'north', 'lights in', 'lights from east', 'west in', 'north in', 'south right'];
  assert.ok(
    signalCrossings(rows.find(road => road.leg === 'south')).every(({ stop, bare }) => !stop && !bare),
    'traffic leaving the junction has no second stop',
  );
  for (const name of entering) {
    const row = rows.find(({ leg, arm }) => (arm ?? leg) === name),
      stops = signalCrossings(row).filter(({ stop, bare }) => stop || bare);
    assert.ok(stops.length, name);
    // paint from lane to lane, a little behind the crossing
    for (const { x, z, aside, stop } of stops)
      assert.equal(
        land.surfaceAt(x + aside[0] * 1.2 + aside[1] * stop, z + aside[1] * 1.2 - aside[0] * stop),
        'marking',
        `${name} ${x} ${z}`,
      );
  }
  for (const [x, z] of [
    [731, -1436],
    [757, -1446],
    [1024, -1656],
    [1050, -1690],
  ]) {
    // prettier-ignore
    const { colour, group } = land.areaAt(x, z);
    assert.deepEqual([colour, group], [0x8b8985, 'paving'], [x, z].join());
  }
});

test('the junction fills leave the lawns between the arms open in the drawing, before the road mask', () => {
  const { corners } = junctionAreas(roads, {});
  for (const [x, z] of [
    [680, -1496],
    [739, -1494],
    [971, -1747],
    [1080, -1730],
  ]) {
    assert.ok(!isOnRoad(x, z), [x, z].join());
    for (const { points, line, width } of corners)
      assert.ok(points ? !insidePolygon(points, x, z) : nearestOnLine(line, x, z).away > width / 2, [x, z].join());
  }
});

test('each paved splitter at the two lights has a single stripe following the stone round both tips', () => {
  const kerbs = splitterKerbs();
  assert.equal(kerbs.length, 9);
  assert.ok(kerbs.some(line => insidePolygon(line, 694, -1481)));
  for (const line of kerbs) {
    for (const [i, [x, z]] of line.entries()) {
      const [a, b] = line.at(i - 1),
        length = Math.hypot(x - a, z - b),
        at = d => land.areaAt((x + a) / 2 + (d * (z - b)) / length, (z + b) / 2 - (d * (x - a)) / length),
        where = [x, z].join();
      assert.equal(at(-0.16)?.group, 'paving', where);
      assert.equal(at(0.24)?.colour, 0xe0b857, where);
      // The only other paint is white where a crossing or its stop bar comes up to the edge.
      assert.ok([0x8c8983, 0xfffefc].includes(at(0.44)?.colour), where);
    }
  }
});

test('no lane line or edge line runs into the open middle of the junctions', () => {
  for (const [x, z] of [[752, -1429], [1025, -1686]]) // prettier-ignore
    for (let turn = 0; turn < 6.28; turn += 0.1)
      for (const r of [0, 2, 4, 6]) assert.equal(land.surfaceAt(x + Math.cos(turn) * r, z + Math.sin(turn) * r), 'asphalt');
});

test('the lights stand beside the zebras and turn with the same clock on both sides of each carriageway', () => {
  const posts = junctionPosts(land.heightAt),
    faces = new CityFaces(),
    signals = createSignals(avenueSignals),
    seen = new Set();
  for (const post of posts) {
    const { x, y, z, leg, end, kind } = post,
      where = [kind, x, z].join();
    assert.equal(y, land.heightAt(x, z));
    assert.ok(!isOnRoad(x, z), where);
    assert.equal(land.areaAt(x, z)?.group, 'paving', where);
    assert.notEqual(land.surfaceAt(x, z), 'tactile', where);
    assert.ok(
      roads.every(r => nearestOnLine(r.line, x, z).away >= r.width / 2 + 0.25),
      where,
    );
    assert.ok(
      posts.every(q => q === post || Math.hypot(x - q.x, z - q.z) > 1),
      where,
    );
    const before = faces.faces;
    buildFitting(faces, post);
    assert.ok(faces.faces > before, where);
    if (kind !== 'signal') continue;
    seen.add(leg);
    const heads = signalLenses(post);
    assert.equal(heads.length, post.only ? 1 : 2);
    for (const { who, lenses } of heads) {
      const { nx, nz } = lenses[0];
      assert.equal(lenses.length, who === 'drive' ? 3 : 2);
      assert.ok(Math.abs(Math.hypot(nx, nz) - 1) < 1e-6);
      if (who === 'walk') {
        const other = posts.find(q => q.leg === leg && q.side !== post.side && q.only === post.only && Math.hypot(x - q.x, z - q.z) < 9);
        assert.ok(other && (other.x - x) * nx + (other.z - z) * nz > 5, where);
      }
    }
    const states = new Set();
    for (let t = 0; t < 60; t++) {
      const state = signals.at(leg, end, t);
      states.add(state);
      if (signals.walk(leg, end, t)) assert.equal(state, SIGNAL.stop);
    }
    assert.equal(states.size, 3);
  }
  assert.equal(seen.size, 8);
  assert.ok(faces.position.subarray(0, faces.faces * 12).every(Number.isFinite));
});

test('the hill has four rows of pale flags, a white edge, yellow beside the hexagons and paired lights', () => {
  for (const leg of ['out', 'back']) {
    const {
      x,
      z,
      aside: [ax, az],
    } = nearestOnLine(legs[leg], 46, -847);
    const across = d => land.areaAt(x + ax * d, z + az * d);
    for (const d of [3.75, 4.25, 4.75, 5.25]) {
      const slab = across(d);
      assert.equal(slab.surface, 'flags');
      assert.equal(slab.seed, 6);
      assert.ok(slab.kerbNose > 0);
    }
    const lip = d => land.heightAt(x + ax * d, z + az * d) - land.bareAt(x + ax * d, z + az * d);
    assert.ok(lip(5.56) > 0.07 && lip(5.56) < 0.12);
    assert.equal(lip(3.58), 0);
    assert.equal(lip(5.4), 0);
    assert.equal(across(3.16).colour, 0xf5f4f1);
    assert.equal(across(-3.16).colour, 0xe0b857);
    const stone = across(-4.15);
    assert.equal(stone.surface, 'setts');
    assert.equal(ground.fans[stone.seed - 4].pattern, 'hexagons');
    assert.ok(stone.kerbNose > 0 && stone.kerbColour !== across(4.25).kerbColour);
  }
  // A short piece of the bend used to turn the back kerb across the walk.
  for (const [x, z] of [
    [-32.58, -687.5],
    [-32.78, -686.63],
  ]) {
    assert.equal(land.surfaceAt(x, z), 'flags');
    assert.equal(land.heightAt(x, z), land.bareAt(x, z));
  }
  const lamps = avenueLamps(land.heightAt).filter(({ x, z }) => Math.hypot(x - 46, z + 847) < 60);
  assert.ok(lamps.length >= 3);
  for (const [i, lamp] of lamps.entries()) {
    assert.ok(lamp.twin && lamp.armRise >= 0.45);
    if (i) assert.ok(Math.abs(Math.hypot(lamp.x - lamps[i - 1].x, lamp.z - lamps[i - 1].z) - 33) < 1.6);
  }
});

test('no edge line or paving crosses a drive or a break in the hill median', () => {
  for (const [leg, side, point] of [
    ['out', -1, [-36.3, -692.7]],
    ['out', -1, [-38.9, -681.2]],
    ['back', -1, [-47.9, -697.8]],
    ['back', -1, [-52.6, -680.3]],
    ['out', 1, [409.8, -1249.9]],
    ['out', 1, [595, -1350]],
  ]) {
    const {
      x,
      z,
      aside: [ax, az],
    } = nearestOnLine(legs[leg], ...point);
    for (const off of [3.16, 3.8, 4.4]) {
      const u = x + side * ax * off,
        v = z + side * az * off;
      assert.ok(isOnRoad(u, v), point.join());
      assert.equal(land.surfaceAt(u, v), 'asphalt', point.join());
    }
  }
});

test('both banks screen the housing and leave the walks, side mouths and stops open', () => {
  const trees = hillTrees([], (x, z) => !builtAt(x, z) && ['grass', 'soil', 'unpaved'].includes(land.surfaceAt(x, z)));
  for (const { kind } of trees) assert.ok(KINDS[kind], kind);
  for (const { x, z } of trees) {
    assert.ok(!isOnRoad(x, z));
    assert.ok(STOPS.every(stop => Math.hypot(x - stop.x, z - stop.z) >= 5));
  }
  for (const leg of ['back', 'out']) {
    const along = trees
      .map(({ x, z, kind }) => {
        const { x: u, z: v, aside } = nearestOnLine(legs[leg], x, z);
        return { z, kind, off: (x - u) * aside[0] + (z - v) * aside[1] };
      })
      .filter(({ off }) => off > 0);
    for (let south = -490; south >= -690; south -= 50) {
      const behind = along.filter(({ z, off }) => z <= south && z > south - 50 && off > 16);
      assert.ok(behind.length >= 10, `${leg} bank at ${south} has ${behind.length} trees`);
    }
    const front = along.filter(({ z, off }) => z < -780 && z > -950 && off < 11);
    assert.ok(front.some(({ kind }) => kind === (leg === 'back' ? 'whitePoplar' : 'willow')));
    assert.ok(front.some(({ kind }) => kind === 'creepingJuniper'));
    const closest = front.filter(({ off, kind }) => off < 8 && kind !== 'creepingJuniper');
    if (leg === 'back') assert.ok(closest.length >= 15 && closest.every(({ kind }) => kind === 'whitePoplar'));
    else assert.equal(closest.length, 0);
  }
});

test('the low white wall on the library hill leaves the crossing and the boarding pad clear', () => {
  for (const north of [-300, -254, -236, -224, -186]) {
    const {
      x,
      z,
      aside: [ax, az],
    } = nearestOnLine(LIBRARY_DRIVE.back, -12, north);
    const rise = d => land.heightAt(x + ax * d, z + az * d) - land.bareAt(x + ax * d, z + az * d);
    assert.equal(rise(4.5), 0);
    if (north === -236 || north === -224) assert.equal(rise(5.55), 0);
    else assert.ok(rise(5.55) > 0.2 && rise(5.55) < 0.25, `wall at ${north}`);
  }
});

test('the low branches of the woods keep clear of every shelter', () => {
  const trees = treesOf((x, z) => !builtAt(x, z) && ['grass', 'soil', 'unpaved'].includes(land.surfaceAt(x, z)));
  for (let i = 0; i < trees.length; i += 5) {
    const { name } = FORMS[Math.floor(trees[i + 4] * FORMS.length)];
    if (!['blackPine', 'cedar', 'blueSpruce', 'spruce', 'maple'].includes(name)) continue;
    const reach = name === 'maple' ? 2.79 : 3.99;
    for (const { shelters } of STOPS)
      for (const { x, z, nx, nz, form } of shelters)
        assert.ok(distanceToRectangle(x, z, form.long / 2, form.deep / 2, Math.atan2(nx, nz), trees[i], trees[i + 2]) >= reach);
  }
});

test('at both library hill shelters the walk stays asphalt and the trees stand off the slab', () => {
  for (const {
    shelters: [frame],
  } of [STOPS[2], STOPS[5]]) {
    const { x, z, ax, az, nx, nz } = frame,
      surface = (u, v) => land.surfaceAt(x + u * ax + v * nx, z + u * az + v * nz);
    for (const side of [-1, 1]) {
      for (const u of [0, 1, 2, 2.6, 3, 3.5, 4]) {
        const at = v => land.heightAt(x + side * u * ax + v * nx, z + side * u * az + v * nz);
        assert.ok(Math.abs(at(-0.931) - at(-0.929)) < 0.001);
      }
      const depth = frame.x > 5 ? (side < 0 ? 1.69 : 1.28) : 1.53;
      for (const along of [4.14, 4.16]) {
        assert.equal(surface(side * along, depth - 0.04), 'grass');
        assert.equal(surface(side * along, depth + 0.04), 'asphalt');
      }
    }
    for (const along of [-4.3, -3.5, 0, 3.5, 4.3]) {
      assert.equal(surface(along, 0), along ? 'grass' : 'concrete');
      assert.equal(surface(along, -1.6), 'grass');
      for (const across of [1.9, 2.2, 2.6]) assert.equal(surface(along, across), 'asphalt');
    }
  }
});

test('every ring shelter has a level bench beside a walk graded to the bus', () => {
  for (const { shelters } of STOPS)
    for (const { x, z, ax, az, nx, nz, form } of shelters) {
      const at = (u, v) => land.heightAt(x + ax * u + nx * v, z + az * u + nz * v);
      const floor = at(0, 0);
      const hillside = shelters.length > 1;
      for (const [u, v] of stopPlaces(form).sits) assert.equal(at(u, v), floor);
      if (!hillside)
        for (const u of [-form.long / 2, 0, form.long / 2])
          for (const v of [-form.deep / 2, 0, form.deep / 2])
            assert.ok(Math.abs(at(u, v) - floor) < 0.001, `support at ${x},${z} off by ${at(u, v) - floor}`);
      for (const u of [-form.long / 2, 0, form.long / 2]) {
        for (let i = 16; i < 57; i++) {
          const step = Math.abs(at(u, (i + 1) / 20) - at(u, i / 20));
          assert.ok(step < 0.013, `step of ${step} at ${x},${z} along ${u},${i / 20}`);
        }
      }
      if (form.post && !hillside) assert.ok(Math.abs(at(form.long / 2 + 0.32, form.deep / 2 - 0.05) - floor) < 0.001);
      assert.ok(Math.abs(floor - at(0, 2)) < 0.04, `approach at ${x},${z}`);
      assert.ok(Math.abs(at(0, 2) - at(0, 4) - 0.13) < 0.06, `kerb at ${x},${z}`);
    }
});

test('the outer posts of the long stop reach the paving at both ends of each roof', () => {
  const faces = new CityFaces();
  buildStops(faces, land.heightAt);
  const { position, kind } = faces.parts();
  for (const { shelters } of STOPS) {
    if (shelters.length < 2) continue;
    for (const { x, z, ax, az, nx, nz, form } of shelters) {
      const end = form.long / 2,
        depth = form.deep / 2;
      for (const [u, v] of [
        [-end, -depth],
        [end, -depth],
        [-end, depth - 0.085],
        [end, depth - 0.085],
        ...(form.post ? [[end + 0.32, depth - 0.05]] : []),
      ]) {
        const east = x + ax * u + nx * v,
          south = z + az * u + nz * v;
        let foot = Infinity;
        for (let i = 0; i < position.length; i += 3) {
          if (kind[(4 * i) / 3] % SURFACES !== SURFACE.metal || Math.hypot(position[i] - east, position[i + 2] - south) > 0.052) continue;
          foot = Math.min(foot, position[i + 1]);
        }
        const gap = foot - land.heightAt(east, south);
        assert.ok(gap <= 0.001 && gap >= -0.013, `foot off by ${gap} at ${east},${south}`);
      }
    }
  }
});

test('the walk stays continuous along the row of shelters, including the joints between roofs', () => {
  for (const { shelters } of STOPS) {
    if (shelters.length < 2) continue;
    for (const { x, z, ax, az, nx, nz, form } of shelters) {
      for (const v of [-0.75, 0, 0.9, 1.2, 2, 2.5, 3]) {
        const at = u => land.heightAt(x + ax * u + nx * v, z + az * u + nz * v);
        const end = form.long / 2 + 1;
        let y = at(-end);
        for (let u = -end + 0.05; u < end; u += 0.05) {
          const next = at(u);
          assert.ok(Math.abs(next - y) < 0.011, `jump of ${next - y} at ${x},${z} along ${u},${v}`);
          y = next;
        }
      }
    }
  }
});

test('the two strips of parallel parking leave room for the bus and for a walk beside the kerb', () => {
  const { out } = LIBRARY_DRIVE;
  assert.ok(ground.flights.some(({ from, to }) => [from, to].some(([x, z]) => x >= 3.5 && x < 4.3 && Math.abs(z + 181) < 1)));
  for (const [start, end, minimum] of [
    [-375, -272, 10],
    [-192, -137, 4],
  ]) {
    const bays = BAYS.filter(({ x, z }) => z >= start && z <= end && Math.abs(x) < 5);
    assert.ok(bays.length >= minimum, `only ${bays.length} at ${start}`);
    for (const {
      x,
      z,
      way: [dx, dz],
    } of bays) {
      assert.ok(dz < -0.98 && Math.abs(dx) < 0.14);
      assert.ok(nearestOnLine(out, x, z).away > 4.45);
      assert.ok(Math.abs(z - STOPS.at(-1).z) > 4);
    }
    for (let z = start; z <= end; z++) {
      let edge = nearestOnLine(out, -5, z).x;
      while (edge < 7 && isOnRoad(edge, z)) edge += 0.05;
      assert.ok(edge < 7);
      for (const d of [0.5, 0.9, 1.55]) {
        assert.equal(land.surfaceAt(edge + d, z), 'asphalt', `walk ${edge + d},${z}`);
        assert.ok(Math.abs(land.heightAt(edge + d, z) - land.bareAt(edge + d, z)) < 0.01, `lip at ${z}`);
      }
    }
  }
});

test('the east footway follows both kerb returns and meets the two side drives', () => {
  for (const [south, north] of [
    [-122, -136],
    [-191, -196],
    [-203, -208],
    [-251, -255],
    [-263, -272],
    [-375, -386],
  ]) {
    for (let z = south; z >= north; z -= 0.25) {
      let x = -5.5;
      while (x < 6 && isOnRoad(x, z)) x += 0.02;
      assert.ok(x < 6);
      for (const d of [0.14, 0.65, 1.45]) {
        const surface = land.surfaceAt(x + d, z);
        assert.ok(['flags', 'asphalt', 'marking'].includes(surface), `gap at ${x + d},${z} (${surface})`);
      }
    }
  }
  // The first parallel bay opens straight onto the running lane, without a second kerb between them.
  for (let z = -133; z >= -142; z -= 0.2) {
    let beyond = false;
    for (let x = -4; x < 5; x += 0.1) {
      if (!isOnRoad(x, z)) beyond = true;
      else assert.ok(!beyond, `spur at ${x},${z}`);
    }
    assert.ok(beyond);
  }
  for (const z of [-199, -259]) for (const x of [0, 1, 2, 3, 4]) assert.ok(isOnRoad(x, z) && land.heightAt(x, z) === land.bareAt(x, z));
});

test('the light road surface reaches the kerbs of the bays and the rounded island ends', () => {
  const pale = land.areaAt(46, -847).colour;
  for (const z of [-370, -320, -275, -269, -268.75, -268.5, -268.25, -268, -266, -253, -252, -206, -193, -181, -145]) {
    for (let i = -160; i <= 30; i++) {
      const x = i / 10;
      if (!isOnRoad(x, z)) continue;
      const area = land.areaAt(x, z);
      if (area.surface === 'asphalt') assert.equal(area.colour, pale, `at ${x},${z}`);
    }
  }
});

test('the fleet material accepts all campus registrations', () => {
  assert.ok(HABITS.plates.filter(plate => plate.startsWith('06 ')).length >= HABITS.plates.length * 0.8);
  createVehicleMaterial({}, HABITS).dispose();
});

test('parked cars leave the library kerb, bus door and running lanes clear', () => {
  const cars = carsInBays(BAYS, { seed: 5, taken: PARKED_SHARE, heightAt: land.heightAt, steepest: Infinity });
  for (const lot of new Set(BAYS.map(b => b.lot))) {
    const group = BAYS.filter(b => b.lot === lot);
    const used = cars.filter(car => group.some(b => Math.hypot(car.x - b.x, car.z - b.z) < 0.5));
    assert.ok(used.length >= group.length / 4 && used.length <= Math.max(1, group.length / 2), [lot, used.length, group.length].join());
    if (!group[0].directed) continue;
    for (const { points } of solidsOfCars(used))
      for (const [x, z] of points) {
        assert.ok(isOnRoad(x, z), `parked on walk ${x},${z}`);
        // the widest car, askew in the narrowest bay, comes to 3.28 m of the lane's middle: a bus needs 1.3 m of it and as much again to spare
        assert.ok(nearestOnLine(LIBRARY_DRIVE.out, x, z).away >= 3.2, `in lane ${x},${z}`);
        assert.ok(Math.abs(z - STOPS.at(-1).z) > 2);
      }
  }
  for (const z of [-325, -226, -171]) {
    const at = nearestOnLine(LIBRARY_DRIVE.out, -4, z);
    let edge = at.x;
    while (edge < 7 && isOnRoad(edge, z)) edge += 0.02;
    assert.equal(land.surfaceAt(edge + 0.31, z), 'marking', `yellow strip ${z}`);
    let dashes = 0;
    for (let i = -6; i <= 6; i++) {
      const { x } = nearestOnLine(LIBRARY_DRIVE.out, -4, z + i);
      if (land.surfaceAt(x, z + i) === 'marking') dashes++;
    }
    assert.ok(dashes > 0 && dashes < 11, `dashes ${z}`);
  }
});

test('the two uphill flags and the crossing sign stand clear of the walk with a solid post on their own grade', () => {
  const flags = STOPS.filter(stop => stop.flag),
    { trees } = standingOn({ surfaceAt: land.surfaceAt, groundAt: land.heightAt }, ground.roads),
    sign = ROUNDED.find(({ x, z }) => x === 2.4 && z === -230.8),
    { solids } = buildThings(new CityFaces(), land.heightAt);
  assert.equal(flags.length, 2);
  assert.ok(sign && sign.r >= 0.4);
  for (const {
    flag,
    shelters: [frame],
  } of flags) {
    assert.equal(frame.form.post, false);
    assert.ok(flag.ax * frame.ax + flag.az * frame.az > 0.98);
    assert.ok(Math.hypot(flag.x - frame.x, flag.z - frame.z) > frame.form.long / 2 + 1);
  }
  for (const { x, z, form } of [sign, ...flags.map(stop => stop.flag)]) {
    const y = land.heightAt(x, z),
      post = solids.find(({ points }) => insidePolygon(points, x, z));
    assert.equal(land.surfaceAt(x, z), 'grass', `${x},${z}`);
    assert.ok(post && post.y0 < y);
    for (let i = 0; i < trees.length; i += 5) {
      const distance = Math.hypot(x - trees[i], z - trees[i + 2]);
      assert.ok(distance > 2.8, `tree ${distance} m from ${x},${z}`);
    }
    assert.ok(Math.abs(post.y1 - y - (form?.postHeight ?? 2.4)) < 1e-5);
    assert.ok(!isOnRoad(x, z));
  }
});

test('the advertisements and antenna on the east boulevard fit the median between the two traffic streams', () => {
  const lamps = avenueLamps(land.bareAt).filter(post => post.bow),
    faces = new CityFaces(),
    solids = fitBoulevardMasts(faces, land.bareAt);
  assert.equal(solids.length, 10);
  for (const { points, y0, y1 } of solids) {
    const post = lamps.find(({ x, z }) => insidePolygon(points, x, z));
    assert.ok(post);
    assert.equal(post.y, land.heightAt(post.x, post.z));
    assert.ok(y0 > post.y + 1.5 && y1 < post.y + post.up - 0.8);
    for (const [x, z] of points) assert.ok(!isOnRoad(x, z), [x, z].join());
  }
  for (const [x, z] of [
    [1258, -758],
    [1315, -501],
    [1332, -421],
    [1342, -382],
    [1380, -224],
  ]) {
    const post = lamps.find(p => Math.hypot(x - p.x, z - p.z) < 2);
    assert.ok(post);
    const sign = solids.find(({ points }) => insidePolygon(points, post.x, post.z));
    assert.ok(sign && sign.y0 - post.y > 5 === (z === -382));
  }
  assert.ok(faces.parts().position.every(Number.isFinite));
});
