import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group, ShaderLib } from 'three';
import { gradeBeside } from '../geometry/ground/ground-heights.js';
import { countryBelt } from '../geometry/land/country-patches.js';
import { climbingRows, plantBed, plantBeds } from '../geometry/plants/planted-bed.js';
import { plantGroves } from '../geometry/plants/planted-ways.js';
import { stripBeside } from '../math/plane/ways.js';
import { standGarden } from '../rendering/plants/plant-beds.js';

const plot = [
  [0, 0],
  [12, 0],
  [12, 12],
  [0, 12],
];

test('a grade follows a slanting wall in either order and only rises on the walk side', () => {
  const wall = [
      [0, 0],
      [4, 8],
    ],
    foot = [
      [0, 0],
      [4, 2],
      [8, 3],
    ];
  const y = gradeBeside({ wall, foot: foot.toReversed(), climb: 0.5 });
  assert.equal(y(3, 6), 2.5);
  assert.equal(y(5, 6), 2.5);
  assert.equal(y(1, 6), 3.5);
  assert.equal(y(5, 10), 3);
  assert.equal(y(0, -2), 0);
  const across = gradeBeside({
    wall: [
      [0, 0],
      [8, 4],
    ],
    foot,
    axis: 0,
    side: 1,
    climb: -0.5,
  });
  assert.equal(across(2, 3), 0);
  assert.equal(across(2, 0), 1);
  assert.throws(() => gradeBeside({ wall, foot: [...foot, foot[2]] }), RangeError);
});

test('country margins follow the four sides even with less than a full step to a side', () => {
  const land = { x0: 1, x1: 5, z0: 3, z1: 9 };
  const edge = countryBelt(land, 3, { sides: [1, 0, 1, 0] });
  assert.equal(edge.length, 4);
  assert.ok(edge[0][1] < 3 && edge[2][1] > 9);
  assert.deepEqual(edge[1], [5, 3]);
  assert.deepEqual(edge[3], [1, 9]);
});

test('a soft border offsets both edges along the chord round a bend', () => {
  const strip = stripBeside(
    [
      [0, 0],
      [3, 0],
      [3, 4],
    ],
    2,
    { from: 1, smooth: true },
  );
  assert.deepEqual(strip[0], [0, 1]);
  assert.deepEqual(strip[1], [3 - 4 / 5, 3 / 5]);
  assert.deepEqual(strip[4], [3 - 8 / 5, 6 / 5]);
  assert.deepEqual(strip.at(-1), [0, 2]);
});

test('a grove keeps its measured trees and gaps without shifting neighbours', () => {
  const lines = [{ kind: 'ash', points: [[18, 6]], min: 1, spread: 0, size: 0.9 }];
  const full = { points: plot, apart: 3, kinds: ['ash', 'lime'], chance: 1, loose: 0 };
  const trees = plantGroves({ lines, plots: [full] });
  assert.deepEqual(trees[0], { kind: 'ash', x: 18, z: 6, size: 0.9 });
  assert.equal(trees.length, 17);
  assert.deepEqual(
    plantGroves({ lines, plots: [{ ...full, rim: 1.5 }] }),
    trees.filter(({ x, z }) => x > 1 && z > 1),
  );
  assert.throws(() => plantGroves({ plots: [{ ...full, apart: 0 }] }), RangeError);
});

test('beds of like plants share their batch and keep their own seeds and clearances', () => {
  const layers = [{ names: ['daisy'], every: 1 }],
    bed = { points: plot, layers };
  const keepOff = [{ x: 6, z: 6, radius: 2 }];
  const beds = plantBeds([bed, bed], { seed: 2, step: 5, keepOff });
  assert.equal(beds.length, 1);
  assert.ok(beds[0].rows.length > 0);
  assert.deepEqual(
    beds[0].rows,
    [2, 7].flatMap(seed => plantBed(plot, { layers, seed, keepOff })[0].rows),
  );
});

test('climbers take root beside the wall and follow elapsed time once per frame', () => {
  const rows = climbingRows([[2, 3, 2]], { heightAt: (x, z) => x + z, sample: [0, 1], every: 0.5, spread: 0 });
  assert.deepEqual(
    rows.map(([x, y, z]) => [x, y, z]),
    [
      [2, 6, 3],
      [2, 6.5, 3],
      [2, 7, 3],
      [2, 7.5, 3],
    ],
  );
  const group = new Group(),
    sway = standGarden(group, [{ names: ['ivy'], rows }]);
  const shader = { ...ShaderLib.standard, uniforms: {} };
  group.children[0].material.onBeforeCompile(shader, null);
  sway(3);
  sway(4);
  assert.equal(shader.uniforms.uTime.value, 4);
});
