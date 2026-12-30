// A city as one sees it from a roof or from the air: how its towers are put together, what lies on their roofs, its plain far houses, its shadow and its light at dusk.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildHouse, homesOf, housePartsOf } from '../geometry/towns/city-building.js';
import { buildPlainHouse } from '../geometry/towns/city-plain.js';
import { prismsOf } from '../geometry/towns/city-prisms.js';
import { LEVEL } from '../geometry/towns/city-window.js';
import { clearGround } from '../geometry/towns/clear-ground.js';
import { fingerPiers } from '../geometry/towns/finger-piers.js';
import { massesOf } from '../geometry/towns/tower-masses.js';
import { TOWER_STYLES, towerStyle } from '../geometry/towns/tower-styles.js';
import { mulberry32 } from '../math/numbers/random.js';
import { insidePolygon, polygonArea } from '../math/plane/polygon.js';
import { createCityAir } from '../rendering/towns/city-air.js';
import { cityGlassUniforms } from '../rendering/towns/city-glass.js';
import { cityUniforms } from '../rendering/towns/city-material.js';

const LOT = [
    [0, 0],
    [48, 0],
    [48, -44],
    [0, -44],
  ],
  ALL_STREETS = LOT.map(() => 'street'),
  spec = more => ({ footprint: LOT, sides: ALL_STREETS, x: 24, z: -22, y: 0, height: 150, use: 'office', age: 40, seed: 7, ...more }),
  facesOf = (...parts) => parts.reduce((sum, { position }) => sum + position.length / 12, 0);

test('a tower stands on its lot, each part within the one below it, up to its very top', () => {
  const masses = { foot: [20, 30], steps: [3, 4], inset: [3, 5], corners: 'notch', cut: 3, cap: { steps: 2, high: 5, inset: 1.5 } };
  for (let seed = 1; seed < 40; seed++) {
    const parts = massesOf({ footprint: LOT, sides: ALL_STREETS, height: 150 }, masses, seed);
    assert.ok(parts.length >= 4, `${parts.length} parts`);
    assert.equal(parts.at(-1).top, 150);
    parts.forEach(({ outline = LOT, top }, i) => {
      assert.ok(polygonArea(outline) > 0, 'counter-clockwise from above');
      if (!i) return;
      const below = parts[i - 1];
      assert.ok(top > below.top, 'each part rises over the last');
      assert.ok(Math.abs(polygonArea(outline)) <= Math.abs(polygonArea(below.outline ?? LOT)) + 1e-6, 'and is no broader');
    });
    assert.deepEqual(massesOf({ footprint: LOT, sides: ALL_STREETS, height: 150 }, masses, seed), parts, 'the same seed, the same tower');
  }
});

test('every age and height has its kind of tower, and every kind can be built near and far', () => {
  const random = mulberry32(3),
    met = new Set();
  for (const height of [12, 40, 70, 120, 200, 300]) for (const age of [3, 25, 50, 80, 110]) for (let i = 0; i < 12; i++) met.add(towerStyle({ height, age }, random)); // prettier-ignore
  assert.ok(met.size >= Object.keys(TOWER_STYLES).length - 1, `${met.size} kinds met`);
  for (const [name, style] of Object.entries(TOWER_STYLES)) {
    const [near, far] = [LEVEL.near, LEVEL.far].map(level => {
      const { walls, glass } = buildHouse(spec({ style }), { level });
      return facesOf(walls, glass);
    });
    assert.ok(far < near / 3, `${name}: ${far} faces from afar, ${near} near by`);
  }
});

test('a house beyond the walk is a few dozen faces', () => {
  for (const style of Object.values(TOWER_STYLES)) {
    const [walls, glass] = [new CityFaces(), new CityFaces({ panes: true })];
    buildPlainHouse(spec({ style }), { walls, glass });
    const count = facesOf(walls.parts(), glass.parts());
    assert.ok(count > 4 && count < 220, `${count} faces`);
  }
});

test('what throws the shadow of a house is as high and as broad as the house', () => {
  const house = spec({ y: 3 }),
    corners = prismsOf([house]);
  let [low, high, right] = [Infinity, -Infinity, -Infinity];
  for (let i = 0; i < corners.length; i += 3) {
    right = Math.max(right, corners[i]);
    low = Math.min(low, corners[i + 1]);
    high = Math.max(high, corners[i + 1]);
  }
  assert.deepEqual([low, high, right], [3, 153, 48]);
  assert.equal(homesOf([house]).length, housePartsOf(house).length);
  assert.equal(Math.max(...homesOf([house]).map(({ h }) => h)), 150);
});

test('ground is clear away from roads and houses alone', () => {
  const isFree = clearGround({ roads: [{ width: 20, line: [[-50, 0], [50, 0]] }], houses: [{ footprint: LOT.map(([x, z]) => [x, z - 30]) }] }); // prettier-ignore
  assert.deepEqual([isFree(0, 13), isFree(0, 15), isFree(20, -50), isFree(-5, -50), isFree(-7, -50)], [false, true, false, false, true]);
});

test('piers run out over the water, one clear of the next', () => {
  const shore = [
      [0, 0],
      [0, -900],
    ],
    piers = fingerPiers({ shore, seed: 2, sheds: 0 });
  assert.ok(piers.length > 7);
  for (const { footprint, x } of piers) {
    assert.ok(x < -40, 'to the left of who walks along the shore');
    assert.ok(polygonArea(footprint) > 0);
    assert.equal(piers.filter(other => footprint.some(([px, pz]) => insidePolygon(other.footprint, px, pz))).length <= 1, true);
  }
});

const sky = (high, horizon, zenith) => ({
  env: { ...{ day: 0.5, damp: 0, rain: 0, wet: 0 }, lightDir: new THREE.Vector3(-Math.sqrt(1 - high * high), high, 0), horizon: new THREE.Color(...horizon), zenith: new THREE.Color(...zenith) },
  ...{ sun: { color: new THREE.Color(1, 0.46, 0.17), intensity: 0.3 }, getHour: () => 17.8, lightOfSky: () => 1, skyPicture: () => new THREE.Texture() },
}); // prettier-ignore

test('at dusk a wall turned from the sun loses the glow and by day nothing changes, where a town asks for it', () => {
  const glow = [0.88, 0.43, 0.21],
    over = [0.12, 0.13, 0.32],
    unglowAt = (high, light) => {
      const uniforms = cityGlassUniforms(cityUniforms(), null);
      createCityAir({ sky: sky(high, glow, over), uniforms, light });
      return uniforms.uUnglow.value.toArray();
    },
    [r, g, b] = unglowAt(0.03, { clears: 0.9 });
  assert.ok(r < g && g < b && r < 1 && b > 1, `${[r, g, b]}`);
  assert.deepEqual(unglowAt(0.8, { clears: 0.9 }), [1, 1, 1]);
  assert.deepEqual(unglowAt(0.03, {}), [1, 1, 1]);
});
