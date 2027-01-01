import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { farCrownBody, planFarWoods } from '../geometry/plants/far-woods.js';
import { buildFarHouses, farHouseBody } from '../geometry/towns/far-houses.js';
import { createFarCrowns } from '../rendering/plants/far-crowns.js';
import { createFarHouses } from '../rendering/towns/far-houses.js';

// How many of a closed body's faces look inward.
function inward({ positions, index }, middle) {
  const [a, b, c, side] = Array.from({ length: 4 }, () => new THREE.Vector3()),
    out = new THREE.Vector3();
  let count = 0;
  for (let i = 0; i < index.length; i += 3) {
    for (const [k, corner] of [a, b, c].entries()) corner.fromArray(positions, index[i + k] * 3);
    out.addVectors(a, b).add(c).divideScalar(3).sub(middle);
    if (side.subVectors(b, a).cross(c.clone().sub(a)).dot(out) < 0) count++;
  }
  return count;
}

test('the bodies of a far house and of a crown look outward on all sides', () => {
  assert.equal(inward(farHouseBody(), new THREE.Vector3(0, 0.6, 0)), 0);
  for (const [sides, rings] of [
    [6, 4],
    [11, 8],
  ])
    assert.ok(inward(farCrownBody(sides, rings), new THREE.Vector3(0, 0.4, 0)) < sides);
});

const flat = () => 0,
  L = [[1500, 0], [1560, 0], [1560, 40], [1530, 40], [1530, 20], [1500, 20]]; // prettier-ignore

test('a house by its outline has walls that look out and a roof that looks up, whichever way it was drawn', () => {
  for (const points of [L, [...L].reverse()])
    for (const storeys of [4, 12]) {
      const [{ positions, normals, looks }] = buildFarHouses({
        outlines: [{ points, storeys, look: 'flats' }],
        heightAt: flat,
      }).walls;
      let up = 0;
      for (let i = 0; i < positions.length / 3; i++) {
        if (looks[i * 4 + 3] === 255) {
          assert.ok(normals[i * 4 + 1] > 0);
          up++;
        } else if (positions[i * 3 + 2] === 0 && positions[i * 3] === 1530) assert.ok(normals[i * 4 + 2] <= 0);
      }
      assert.ok(up > 0);
    }
});

test('a square of low houses holds as many as were counted, none where another builds, no two alike', () => {
  const squares = [{ x: 6000, z: 0, side: 150, count: 14, size: 10, storeys: 3, turn: 0.3 }],
    [{ places, sizes }] = buildFarHouses({ squares, heightAt: flat }).copies;
  assert.equal(places.length / 4, 14);
  const kinds = new Set(Array.from({ length: 14 }, (_, i) => [...sizes.subarray(i * 4, i * 4 + 3)].map(Math.round).join()));
  assert.ok(kinds.size > 7, `${kinds.size} kinds of 14 houses`);
  assert.deepEqual(buildFarHouses({ squares, heightAt: flat, isFree: () => false }).copies, []);
});

test('woods stand only where the ground is one, thinner with the distance', () => {
  const plan = { kindAt: x => (x > 0 ? 'wood' : 'paved'), heightAt: flat, from: 400, to: 4000, growth: { wood: 1 }, planted: { share: 0, to: 0, every: 9, row: 16, on: [] } }, // prettier-ignore
    [{ places }] = planFarWoods(plan),
    counts = [0, 0];
  for (let i = 0; i < places.length; i += 4) {
    assert.ok(places[i] > 0);
    counts[Math.hypot(places[i], places[i + 2]) < 1000 ? 0 : 1]++;
  }
  const dense = [counts[0] / (1000 ** 2 - 400 ** 2), counts[1] / (4000 ** 2 - 1000 ** 2)];
  assert.ok(dense[0] > 3 * dense[1]);
});

test('far houses and crowns are drawn a file at a time, so that those behind the eye are left out', () => {
  const parent = new THREE.Group(),
    fileOf = x => (x > 0 ? '0/0' : '1/4'),
    boxes = [900, -900].map(x => ({ x, z: 0, long: 24, deep: 14, turn: 0.4, storeys: 8, look: 'flats' })),
    houses = createFarHouses({ parent, uniforms: { uNight: { value: 0 }, uAwake: { value: new THREE.Vector2() } } }),
    crowns = createFarCrowns({ parent });
  houses.add(buildFarHouses({ boxes, heightAt: flat, fileOf }));
  planFarWoods({ kindAt: () => 'wood', heightAt: flat, from: 400, to: 600, fileOf }).forEach(crowns.add);
  assert.deepEqual(houses.group.children.map(({ name }) => name), ['0/0', '1/4']); // prettier-ignore
  assert.equal(crowns.group.children.length, 2);
  assert.ok(houses.group.children[0].geometry.boundingSphere.center.x > 800);
  houses.dispose();
  crowns.dispose();
  assert.equal(parent.children.length, 0);
});

test('planted slopes far off stand in plantings of different ages, and gather in the folds of the ground', () => {
  const heightAt = (x, z) => 0.25 * Math.abs(x - 45) + 0.05 * z, // a fold running north and south
    [{ places, looks }] = planFarWoods({
      kindAt: () => 'scrub',
      heightAt,
      from: 0,
      to: 900,
      growth: {},
      planted: { share: 0.5, on: ['scrub'] },
    }),
    squares = new Map(),
    counts = [0, 0];
  for (let i = 0; i < places.length / 4; i++) {
    const [x, z] = [places[i * 4], places[i * 4 + 2]],
      key = `${Math.floor(x / 60)},${Math.floor(z / 60)}`;
    if (Math.abs(x - 45) < 45) counts[0]++;
    else if (Math.abs(x - 45) > 200 && Math.abs(x - 45) < 380) counts[1]++;
    squares.set(key, [...(squares.get(key) ?? []), (looks[i * 4] * 24) / 255]);
  }
  const means = [...squares.values()].filter(list => list.length > 20).map(list => list.reduce((sum, high) => sum + high, 0) / list.length);
  assert.ok(Math.max(...means) - Math.min(...means) > 2.5, `heights of plantings ${Math.min(...means)} to ${Math.max(...means)}`);
  assert.ok(counts[0] / 90 > 1.2 * (counts[1] / 360), `${counts} in the fold and on its sides`);
});
