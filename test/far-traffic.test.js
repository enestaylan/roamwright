import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { WAY_POINTS, planFarTraffic } from '../geometry/towns/far-traffic.js';
import { createFarTraffic } from '../rendering/towns/far-traffic.js';

const heightAt = x => x * 0.01,
  hole = { x0: -500, z0: -500, x1: 500, z1: 500 };

test('roads that meet end to end are one way, and nobody drives where the world has roads of its own', () => {
  const lines = [[[-2000, 0], [-1200, 0]], [[-1200, 0], [900, 0]], [[1500, 40], [900, 0]]], // prettier-ignore
    { ways, count, cars } = planFarTraffic({ roads: [{ width: 11, cars: 10, lines }], heightAt, hole });
  assert.equal(count, 2); // one on each side of the hole
  for (let i = 0; i < ways.length; i += 4) {
    assert.ok(Math.abs(ways[i]) >= 500);
    assert.ok(Math.abs(ways[i + 1] - heightAt(ways[i])) < 1e-3);
  }
  const step = k => Math.hypot(ways[k * 4 + 4] - ways[k * 4], ways[k * 4 + 6] - ways[k * 4 + 2]);
  for (let k = 0; k < WAY_POINTS - 1; k++) assert.ok(Math.abs(step(k) - ways[3] / (WAY_POINTS - 1)) < 2);
  assert.ok(cars.length / 4 >= 23 && cars.length / 4 <= 26, `${cars.length / 4} cars on 2.5 km`);
  const speeds = Array.from({ length: cars.length / 4 }, (_, i) => cars[i * 4 + 2]);
  assert.ok(speeds.some(speed => speed > 5) && speeds.some(speed => speed < -5));
});

test('the lamps of far traffic are lit at night only', () => {
  const parent = new THREE.Group(),
    uNight = { value: 0 },
    plan = planFarTraffic({ roads: [{ width: 11, cars: 10, lines: [[[700, 0], [3000, 0]]] }], heightAt }), // prettier-ignore
    traffic = createFarTraffic({ parent, ...plan, uniforms: { uNight }, pointScale: { value: 600 } }),
    [bodies, lamps] = traffic.group.children;
  traffic.update(1);
  assert.deepEqual([bodies.visible, lamps.visible], [true, false]);
  uNight.value = 1;
  traffic.update(1);
  assert.equal(lamps.visible, true);
  traffic.dispose();
  assert.equal(parent.children.length, 0);
});
