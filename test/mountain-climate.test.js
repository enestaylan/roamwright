import assert from 'node:assert/strict';
import test from 'node:test';
import { mountainGround, mountainRockExposure, placeWoodlandSample } from '../geometry/mountain-climate.js';
import { montaneTree } from '../geometry/montane-woods.js';
import { createPlantTints } from '../geometry/plant-tints.js';
import { createNoise } from '../math/noise.js';
import { createHash } from '../math/random.js';

test('peat blends at the bog edge; snow above the snowline covers peat and turf alike', () => {
  const profile = { snowStart: 800, snowFull: 900, snow: [220, 230, 232], peat: [65, 55, 46] };
  const turf = [110, 130, 70],
    rgb = [...turf];
  assert.equal(mountainGround(rgb, profile, 600, 0, 0.6), 0);
  assert.deepEqual(rgb, turf);
  mountainGround(rgb, profile, 600, 1, 0.6);
  assert.ok(rgb.every((v, c) => v < turf[c] && v > profile.peat[c]));
  assert.equal(mountainGround(rgb, profile, 1000, 1, 0.2), 1);
  assert.deepEqual(rgb, profile.snow);
  assert.equal(mountainRockExposure(profile, 950, 0.5), 0);
  assert.equal(mountainRockExposure(profile, 950, 2), 1);
  assert.equal(mountainRockExposure(profile, 600, 0.5), 1);
});

test('a woodland sample respects mixture, clearing fraction and scale', () => {
  const mix = [
    [0.5, 'birch', 1, 2],
    [0.88, 'cedar', 2, 4],
  ];
  const log = [];
  for (const pick of [0, 0.5, 0.9])
    placeWoodlandSample(
      mix,
      pick,
      () => 0.5,
      (...row) => log.push(row),
      3,
      5,
    );
  assert.deepEqual(log, [
    ['birch', 3, 5, 1.5],
    ['cedar', 3, 5, 3],
  ]);
});

test('both tree levels keep the rooted foot, crown height and seeded specimen', () => {
  const seed = 51,
    tints = { ...createPlantTints({ ...createNoise(seed), hash: createHash(seed) }), seed };
  for (const species of ['birch', 'redwood']) {
    const tree = montaneTree(species, 0, tints);
    assert.deepEqual(tree, montaneTree(species, 0, tints));
    assert.notDeepEqual(tree.far.p, montaneTree(species, 1, tints).far.p);
    const height = parts => parts.p.filter((_, i) => i % 3 === 1);
    const near = height(tree.near),
      far = height(tree.far);
    assert.ok(Math.min(...near) < 0.05 && Math.min(...far) < 0.05);
    assert.ok(Math.max(...near) > (species === 'birch' ? 9 : 38));
    assert.ok(Math.abs(Math.max(...near) - Math.max(...far)) < 1);
    assert.ok(far.length < near.length / 2);
  }
});
