// Check the actual paved surface under the visitor, including the old cut in the road above Engineering.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { plans } from '../examples/bilkent/buildings.js';
import { avenueCrossings, gateHump } from '../examples/bilkent/center/avenue.js';
import { avenueSignals, signalCrossings } from '../examples/bilkent/center/junctions.js';
import { avenueLamps, gateWarning, junctionPosts } from '../examples/bilkent/center/roadside.js';
import { AVENUE } from '../examples/bilkent/data/avenue.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { RING, STOPS } from '../examples/bilkent/stops.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildFitting, signalLenses } from '../geometry/towns/street-fittings.js';
import { createSignals, SIGNAL } from '../motion/towns/signal-phases.js';
import { nearestOnLine, placesAlong } from '../math/plane/along-line.js';

const ground = campusGround(plans),
  land = layCountry(ground),
  legs = Object.fromEntries(AVENUE.filter(({ leg }) => leg).map(({ leg, line }) => [leg, readMapLine(line)])),
  atPoint =
    ([x, z]) =>
    ([u, v]) =>
      x === u && z === v,
  end = leg => legs[leg].at(-1),
  start = leg => legs[leg][0];

test('both carriageways connect the west road, main gate and two lights to the east gate and its return turn', () => {
  assert.deepEqual(end('out'), start('south'));
  assert.deepEqual(end('south'), start('entry'));
  assert.deepEqual(end('entry'), start('circle'));
  assert.deepEqual(end('circle'), start('circle'));
  assert.ok(legs.circle.some(atPoint(start('exit'))));
  assert.deepEqual(end('exit'), start('north'));
  assert.deepEqual(end('north'), start('back'));
  assert.ok(legs.south.some(([x, z]) => x === 1060.4 && z === -1605.5));
  for (const point of [start('out'), end('back')])
    assert.ok(ground.roads.some(({ line }) => line.some(([, z]) => z > -416) && line.some(atPoint(point))));
  // the arms beyond the lights go on into the haze
  for (const { leg, line } of AVENUE)
    for (const [x, z] of leg ? readMapLine(line) : []) assert.ok(Math.hypot(x, z) < ground.bound, 'inside the flight limit');
});

test('no earth, missing road or kerb across either lane, including on the outer ground', () => {
  const gaps = [];
  for (const { line, width } of AVENUE) {
    const points = readMapLine(line);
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

test('the two approaches above Engineering carry straight over the change of terrain grid', () => {
  for (const centre of [-10.3, -24.2])
    for (const x of [centre - 1.75, centre, centre + 1.75]) {
      const z = -ground.size / 2;
      for (const dz of [-0.001, 0.001]) assert.equal(land.surfaceAt(x, z + dz), 'asphalt');
      assert.ok(Math.abs(land.heightAt(x, z - 0.001) - land.heightAt(x, z + 0.001)) < 0.001);
    }
});

test('the campus shuttle still runs past the library and turns back at the north car parks', () => {
  assert.deepEqual(RING[0], [-166.9, 337.9]);
  assert.deepEqual(RING.at(-1), [-179.5, 344.4]);
  assert.ok(RING.some(atPoint([-62.5, -52.8])));
  assert.ok(RING.some(atPoint([-12.7, -259.1])));
  assert.ok(RING.every(([x, z]) => Math.max(Math.abs(x), Math.abs(z)) < ground.size / 2));
  const roads = ground.roads.filter(road => !road.isPath);
  for (const { x, z } of placesAlong(RING, 1))
    assert.ok(
      roads.some(({ line }) => nearestOnLine(line, x, z).away < 0.001),
      [x, z].join(),
    );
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
    ['out', [595, -1350]],
  ]) {
    const { x, z, aside } = nearestOnLine(legs[leg], ...stand),
      half = AVENUE.find(road => road.leg === leg).width / 2;
    const across = offset => land.surfaceAt(x + aside[0] * (half + offset), z + aside[1] * (half + offset));
    assert.deepEqual(
      [0.2, 0.6, 1.15].map(across),
      ['north', 'south'].includes(leg) ? ['flags', 'tactile', 'flags'] : ['asphalt', 'asphalt', 'asphalt'],
    );
    // Measure across the joint itself so the crossfall of the underlying ground cancels out.
    const height = offset => land.heightAt(x + aside[0] * (half + offset), z + aside[1] * (half + offset));
    assert.ok(Math.abs(height(0.001) - height(-0.001) - 0.13) < 0.001);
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
  const lamps = avenueLamps(land.heightAt),
    roads = AVENUE.map(({ line, width }) => ({ line: readMapLine(line), width }));
  assert.ok(lamps.some(({ x, z, bow }) => bow && Math.abs(x - 1253) < 6 && z < -1119 && z > -1128));
  for (const { x, y, z, twin, ax, az } of lamps) {
    assert.ok(twin);
    assert.equal(y, land.heightAt(x, z));
    assert.ok(Math.abs(Math.hypot(ax, az) - 1) < 1e-6);
    assert.ok(
      roads.every(({ line, width }) => nearestOnLine(line, x, z).away >= width / 2 + 0.25),
      [x, z].join(),
    );
    assert.equal(land.surfaceAt(x, z), 'grass', [x, z].join());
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

test('eight crossing halves have bare gaps and a stop bar before the stripes, with rubber strips at the gate', () => {
  for (const leg of ['out', 'back', 'south', 'north']) {
    const gate = leg === 'out' || leg === 'back',
      places = avenueCrossings({ leg, line: legs[leg] });
    assert.equal(places.length, gate ? 1 : 3);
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
        assert.ok(at(d, stop).seed > 90 && at(d, stop).seed < 100, where);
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
  const rows = AVENUE.map(road => ({ ...road, line: readMapLine(road.line) })),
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
    assert.deepEqual([colour, group], [0xa09d9a, 'paving'], [x, z].join());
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
    roads = AVENUE.map(r => ({ ...r, line: readMapLine(r.line) })),
    seen = new Set();
  for (const post of posts) {
    const { x, y, z, leg, end, kind } = post,
      where = [kind, x, z].join();
    assert.equal(y, land.heightAt(x, z));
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
