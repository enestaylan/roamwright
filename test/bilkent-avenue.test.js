// Check the actual paved surface under the visitor, including the old cut in the road above Engineering.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { plans } from '../examples/bilkent/buildings.js';
import { AVENUE } from '../examples/bilkent/data/avenue.js';
import { campusGround } from '../examples/bilkent/ground.js';
import { layCountry } from '../geometry/ground/laid-country.js';
import { readMapLine } from '../geometry/maps/map-features.js';
import { placesAlong } from '../math/plane/along-line.js';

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
  for (const { line } of AVENUE)
    for (const [x, z] of readMapLine(line)) assert.ok(Math.hypot(x, z) < ground.bound, 'inside the flight limit');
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
