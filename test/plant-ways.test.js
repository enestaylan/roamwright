import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { bedPlant, climbing, gardenTree, hangDown, hedgeAlong, ivyUp, mulberry32, onLeaves } from '../index.js';

// What a way of planting puts in a list, as [name, x, y, z] of each plant.
const planted = plantWith => {
  const stood = [];
  plantWith((name, tone, matrix) => stood.push([name, ...new Vector3().setFromMatrixPosition(matrix)]));
  return stood;
};

test('a hedge fills its line from end to end, on the ground under it', () => {
  const stood = planted(plant => hedgeAlong(plant, [0, 0], [10, 0], { ground: x => x * 0.1 }));
  assert.ok(stood.length >= 8 && stood.every(([name]) => name === 'clipped'));
  const half = 5 / stood.length;
  assert.ok(Math.abs(stood[0][1] - half) < 1e-6 && Math.abs(stood.at(-1)[1] - (10 - half)) < 1e-6);
  for (const [, x, y] of stood) assert.ok(Math.abs(y - x * 0.1) < 0.05);
});

test('ivy climbs a wall as high as it is told, and a creeper hangs as far', () => {
  const ivy = planted(plant => ivyUp(plant, [0, 1, 0], 0, 5));
  assert.equal(ivy.length, [...climbing([0, 1, 0], 0, 5)].length);
  assert.ok(ivy.length === 3 && ivy[0][2] < 1 && ivy.at(-1)[2] < 6);
  const hung = planted(plant => hangDown(plant, [0, 4, 0], 0, 3));
  assert.ok(hung.length >= 3 && hung[0][2] === 4 && hung.at(-1)[2] > 1);
});

test('a bush of a bed has its flowers over it, where it has any', () => {
  const names = flower => planted(plant => bedPlant(plant, [0, 0, 0], { leaf: [1, 1, 1], flower, wide: 1, tall: 1 })).map(([name]) => name);
  assert.deepEqual(names([1, 0, 0]), ['bush', 'blossom']);
  assert.deepEqual(names(null), ['bush']);
});

test("a small tree tells where its heads of leaves are, and a fruit hangs on a head's outer side", () => {
  const at = [3, 1, -2];
  let heads;
  const stood = planted(plant => {
    heads = gardenTree(plant, () => {}, at, { trunk: 1, crown: 0.8, leaf: [1, 1, 1], rng: mulberry32(7) });
  });
  assert.ok(heads.length >= 4 && heads.length === stood.length);
  heads.forEach((head, i) => {
    head.foot.forEach((value, axis) => assert.ok(Math.abs(value - stood[i][axis + 1]) < 1e-6));
    const away = ([x, , z]) => Math.hypot(x - at[0], z - at[2]),
      low = onLeaves(head, 0, 0.3),
      high = onLeaves(head, 0, 0.9);
    // within the leaves' own width, further out than the head's middle, and drawn in towards its top
    assert.ok(away(low) > away(head.foot) && away(high) < away(low));
    assert.ok(Math.hypot(low[0] - head.foot[0], low[2] - head.foot[2]) < head.across / 2);
    assert.ok(low[1] > head.foot[1] && high[1] < head.foot[1] + head.tall);
  });
});
