// A place's own country: its ground, the land round it, finer ground, its waters and what its group remembers of them.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createNoise } from '../math/numbers/noise.js';
import { createCountryGroundMaterial } from '../rendering/land/country-ground-material.js';
import { OPEN_SEA, createCountryside, meanGroundColor, waterLevelOf } from '../rendering/world/countryside.js';

const material = new THREE.MeshStandardMaterial({ vertexColors: true }),
  water = new THREE.MeshBasicMaterial(),
  heightAt = (x, z) => Math.sin(x * 0.05) * 2 + z * 0.01,
  tint = () => [110, 120, 70],
  square = { x: 100, z: -40, size: 80, cells: 8, heightAt, tint },
  country = createCountryside({ ground: material, water: () => water, noise: createNoise(), level: 0.5 }),
  heights = mesh => [...mesh.geometry.attributes.position.array];

test('the same ground is laid at once, over frames and with the land that runs on round it', async () => {
  const atOnce = new THREE.Group(),
    slowly = new THREE.Group(),
    landscape = { seed: 5 };
  let breaths = 0;
  country.ground(atOnce, { ...square, reach: 1200, landscape });
  await country.groundAsync(slowly, { ...square, reach: 1200, landscape, breathe: async () => void breaths++ });
  assert.equal(atOnce.children.length, 2, 'the square and its skirt');
  assert.ok(breaths > 1);
  atOnce.children.forEach((mesh, i) => {
    assert.equal(mesh.material, material);
    assert.ok(mesh.receiveShadow);
    assert.deepEqual(heights(mesh), heights(slowly.children[i]));
  });
  assert.equal(atOnce.userData.mapTint, tint, 'its map is drawn in its own colours');
  assert.equal(country.ground(new THREE.Group(), { ...square, reach: 40 }).parent.children.length, 1, 'no land within the square itself');
});

test('finer ground takes the place of a few cells', () => {
  const place = new THREE.Group(),
    ground = country.ground(place, square);
  country.refine(place, ground, { x: 110, z: -30, cells: 2, subdivisions: 4, height: heightAt, tint });
  assert.equal(place.children.length, 2);
  const { array } = ground.geometry.index,
    gone = array.filter((v, i) => i % 3 === 0 && v === array[i + 1] && v === array[i + 2]).length;
  assert.equal(gone, 2 * 2 * 2, 'the coarse cells are gone from under it');
  assert.ok(place.children[1].geometry.attributes.position.count >= 81);
});

test('a water is noted with its span, level and box, and an open sea deepens the floor of the land round', () => {
  const place = new THREE.Group();
  country.ground(place, { ...square, reach: 3000 });
  const floor = place.children[1].geometry.attributes.position,
    lowest = () => floor.array.reduce((least, v, i) => (i % 3 === 1 ? Math.min(least, v) : least), Infinity),
    was = lowest(),
    pond = country.shoreSea(place, {
      x: 100,
      z: -40,
      outline: [
        [-6, -4],
        [7, -3],
        [5, 6],
        [-5, 5],
      ],
    });
  assert.equal(pond.position.y, 0.5, "the world's own level");
  assert.equal(pond.material, water);
  assert.equal(lowest(), was);
  country.sea(place, { x: 0, z: 0, width: OPEN_SEA, depth: 100, y: 40 });
  assert.ok(lowest() < was);
  assert.deepEqual(
    place.userData.waters.map(({ y }) => y),
    [0.5, 40],
  );
  assert.deepEqual(place.userData.waters[1].over, [-OPEN_SEA / 2, -50, OPEN_SEA / 2, 50]);
});

const sheet = (span, y) => ({ span, y });

test("a sea or a lake is a place's level, however high the visitor arrives and whatever pools lie by it", () => {
  assert.equal(waterLevelOf([sheet(300, 0.55)], 40), 0.55);
  assert.equal(waterLevelOf([sheet(300, 9)], 4), 9); // one arrives under the level of a dammed lake: it is the level still
  assert.equal(waterLevelOf([sheet(8, 33), sheet(300, 2), sheet(120, 5)], 4), 2); // the first that is more than a pool
  assert.equal(waterLevelOf([sheet(300, 2), sheet(OPEN_SEA, 0.5)], 4), 0.5);
});

test('a pool is the level only of a place with nothing larger, and never from above the arrival', () => {
  assert.equal(waterLevelOf([sheet(10, 33.5)], 14), undefined);
  assert.equal(waterLevelOf([sheet(7, 7.9), sheet(13, 16.9)], 8), 7.9); // the spring over it is no level
  assert.equal(waterLevelOf([sheet(4, 1), sheet(20, 2)], 8), 2);
  assert.equal(waterLevelOf([], 8), undefined);
});

test('the mean colour of a ground is that of its vertices', () => {
  const mean = meanGroundColor(country.ground(new THREE.Group(), square)),
    told = new THREE.Color().setRGB(110 / 255, 120 / 255, 70 / 255, THREE.SRGBColorSpace);
  assert.ok(Math.abs(mean.g - told.g) < 0.03 && mean.g > mean.r && mean.r > mean.b);
  assert.equal(meanGroundColor(new THREE.Mesh(new THREE.PlaneGeometry())), null);
});

test("a country's ground lies under the clouds' shadows and shows rock where it is steep", () => {
  const uCloudSh = { value: new THREE.Vector4() },
    ground = createCountryGroundMaterial({
      grain: new THREE.Texture(),
      clouds: { uniforms: { uCloudSh }, shadeGLSL: 'float cloudShade(vec2 xz) { return 1.0; }' },
    }),
    { vertexShader, fragmentShader } = THREE.ShaderLib.standard,
    shader = { uniforms: {}, vertexShader, fragmentShader };
  ground.onBeforeCompile(shader);
  assert.equal(shader.uniforms.uCloudSh, uCloudSh);
  for (const step of ['cloudShade(vWP.xz)', 'terrainRock(map', 'groundGrit(map', 'gRockLean, 0.0'])
    assert.ok(shader.fragmentShader.includes(step), step);
});
