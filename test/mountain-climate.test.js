import { gradeTrailCells, gradedTrailHeight } from '../geometry/land/trail-grade.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createTableland, mountainGround, mountainRockExposure, placeWoodlandSample } from '../geometry/land/mountain-climate.js';
import { montaneTree } from '../geometry/plants/montane-woods.js';
import { createPlantTints } from '../geometry/plants/plant-tints.js';
import { createNoise } from '../math/numbers/noise.js';
import { createHash } from '../math/numbers/random.js';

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

test('past its frame a step eases: its cliff leans back, its tilted top levels off, and its outline is asked as it was drawn', () => {
  const bench = {
      outline: [
        [-9000, 0],
        [9000, 0],
        [9000, 9000],
        [-9000, 9000],
      ],
      height: 100,
      apron: 20,
      lip: 5,
      tilt: 0.05,
    },
    frame = { x: -500, z: -500, spacing: 10, points: 101 },
    height = createTableland([bench], frame, () => 0),
    asked = createTableland([bench], frame, () => 0, { baked: false }),
    fall = x => height(x, 60) - height(x, -60); // across 120 m of its cliff
  assert.ok(fall(0) > 99, 'a cliff within the frame');
  assert.ok(fall(2500) < 40, 'a slope past it');
  assert.ok(Math.abs(height(6000, 5000) - height(4500, 5000)) < 20, 'where the tilt would have raised it by 75 m');
  for (const [x, z] of [[0, 200], [320, -10], [2500, 60], [-4000, 5]]) assert.ok(Math.abs(asked(x, z) - height(x, z)) < 1e-6); // prettier-ignore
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

test('a wide wall is worked where it is free, and stands as drawn where something is built on it', () => {
  const square = [
      [-400, -400],
      [400, -400],
      [400, 400],
      [-400, 400],
    ],
    step = { outline: square, height: 300, apron: 120, lip: 40 },
    frame = { x: -700, z: -700, spacing: 10, points: 141 },
    level = () => 0,
    { vnoise } = createNoise(8),
    drawn = createTableland([step], frame, level),
    worked = createTableland([step], frame, level, { vnoise }),
    held = createTableland([step], frame, level, { vnoise, free: x => (x > 0 ? 0 : 1) });
  let moved = 0;
  for (let along = -300; along <= 300; along += 20)
    for (let within = -100; within <= 100; within += 10) {
      const [east, west] = [400 - within, within - 400];
      assert.equal(held(east, along), drawn(east, along));
      assert.equal(held(west, along), worked(west, along));
      moved = Math.max(moved, Math.abs(worked(west, along) - drawn(west, along)));
    }
  assert.ok(moved > 60, `the free wall is moved by ${moved} m at the most`);
  assert.equal(worked(0, 0), 300);
  assert.equal(worked(560, 0), 0);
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
