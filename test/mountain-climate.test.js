import { cascadeArrays } from '../geometry/curtain-sheets.js';
import { gradeTrailCells, gradedTrailHeight } from '../geometry/trail-grade.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createTableland, mountainGround, mountainRockExposure, placeWoodlandSample } from '../geometry/mountain-climate.js';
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

test('an arid range with no bogs needs no peat colour', () => {
  const profile = { snowStart: 400, snowFull: 500, snow: [215, 225, 229] },
    sand = [190, 138, 96],
    rgb = [...sand];
  assert.equal(mountainGround(rgb, profile, 200, 0, 0.5), 0);
  assert.deepEqual(rgb, sand);
  assert.equal(mountainGround(rgb, profile, 700, 0, 0.5), 1);
  assert.deepEqual(rgb, profile.snow);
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

test('a glacier tongue covers lower turf and takes the colour of exposed ice', () => {
  const rgb = [83, 102, 68],
    profile = { snowStart: 800, snowFull: 900, snow: [220, 230, 232], peat: [65, 55, 46], ice: [173, 202, 210] };
  assert.equal(mountainGround(rgb, profile, 620, 0, 0.5, 1), 1);
  assert.ok(rgb[2] > 200 && rgb[0] < 180);
});

test('a tilted bench rises from its apron to a continuous plateau', () => {
  const bench = {
    outline: [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ],
    height: 50,
    tilt: 0.1,
    atX: 50,
    apron: 20,
    lip: 5,
  };
  const height = createTableland([bench], { x: -40, z: -40, spacing: 2, points: 101 }, () => 0);
  assert.equal(height(50, -24), 0);
  assert.ok(height(50, -9) > 0 && height(50, -9) < 10);
  assert.equal(height(50, 25), 50);
  assert.equal(height(80, 25), 53);
});

test('a step on several outlines merges their aprons and reports its talus', () => {
  const square = (x0, z0) => [
    [x0, z0],
    [x0 + 30, z0],
    [x0 + 30, z0 + 30],
    [x0, z0 + 30],
  ];
  const field = createTableland(
    [{ outlines: [square(0, 0), square(40, 0)], height: 60, apron: 12, lip: 3, scree: 0.8 }],
    { x: -40, z: -40, spacing: 1, points: 161 },
    () => 0,
  );
  assert.equal(field(15, 15), 60); // on the first top
  assert.equal(field.talus, 0);
  assert.equal(field(55, 15), 60); // on the second
  const between = field(35, 15); // the gap between them: one apron, not two added
  assert.ok(between > 0 && between < 60 * 0.18 + 1e-9);
  assert.ok(field.talus > 0.5 && field.talus <= 0.8);
  field(-30, 15);
  assert.equal(field.talus, 0); // past the apron
  const plain = createTableland(
    [{ outline: square(0, 0), height: 60, apron: 12, lip: 3 }],
    { x: -40, z: -40, spacing: 1, points: 161 },
    () => 0,
  );
  plain(-5, 15);
  assert.equal(plain.talus, 0); // a bench without scree has none
});

test('a graded tread cuts a spur and meets the uncut shoulder', () => {
  const points = Array.from({ length: 31 }, (_, x) => [x, 10]);
  const cells = gradeTrailCells([{ fine: points, grade: 0.35, w: 2 }], { x0: 0, z0: 0, spacing: 1, stride: 31 }, x =>
    Math.max(0, 10 - Math.abs(x - 15) * 2),
  );
  for (let x = 1; x < 31; x++) assert.ok(Math.abs(cells.get(310 + x).y - cells.get(309 + x).y) < 0.351);
  assert.equal(cells.get(325).mix, 1);
  assert.ok(!cells.has(15));
});

test('a falling ribbon joins both ledges and clears the intervening rock', () => {
  const { position, index } = cascadeArrays([{ lip: [0, 20, 0], toe: [10, 0, 0], width: 1 }], x => (x > 4 && x < 7 ? 18 : -1));
  for (let i = 0; i < position.length; i += 3) if (position[i] > 4 && position[i] < 7) assert.ok(position[i + 1] >= 18);
  assert.equal(position[1], 20);
  assert.equal(position.at(-2), 0);
  assert.equal(index.length, 30);
  // a river's falls slide level over its water to the edge, then curve over it
  const slid = cascadeArrays([{ lip: [0, 20, 0], toe: [20, 0, 0], width: 1, brink: 0.4 }]).position;
  for (let i = 0; i < slid.length; i += 3) if (slid[i] <= 8) assert.equal(slid[i + 1], 20);
  assert.ok(slid[7 * 6 + 1] < 20 && slid.at(-2) === 0);
  // coming on faint and narrower, whole and at its width by the edge
  const across = row => Math.abs(slid[row * 6 + 2] - slid[row * 6 + 5]),
    { fade } = cascadeArrays([{ lip: [0, 20, 0], toe: [20, 0, 0], width: 1, brink: 0.4 }]);
  assert.ok(across(0) < 0.6 && Math.abs(across(4) - 1) < 1e-9);
  assert.ok(fade[0] === 0 && fade[8] === 1 && fade.at(-1) === 1);
});

test('a graded crossing keeps its shallow channel below water', () => {
  const tread = { y: 14, mix: 1 };
  assert.equal(gradedTrailHeight(11.5, tread, 12), 11.5);
  assert.equal(gradedTrailHeight(12.5, tread, 12), 14);
  assert.equal(gradedTrailHeight(11.5, { y: 10.5, mix: 0.5 }, 12), 11);
});

test('a surveyed ford eases both dry approaches down to the bed', () => {
  const points = Array.from({ length: 31 }, (_, x) => [x, 0]);
  const ground = x => (x === 15 ? 0 : 2);
  const cells = gradeTrailCells(
    [{ fine: points, grade: 0.25, w: 2 }],
    { x0: 0, z0: 0, spacing: 1, stride: 31 },
    ground,
    (_x, _z, y) => y < 1,
  );
  assert.equal(cells.get(15).y, 0);
  for (let i = 1; i < 31; i++) assert.ok(Math.abs(cells.get(i).y - cells.get(i - 1).y) <= 0.25);
});
