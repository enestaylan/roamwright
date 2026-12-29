import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { insidePolygon } from '../math/plane/polygon.js';
import { bedPlant, climbing, gardenTree, hangDown, hedgeAlong, ivyUp, mulberry32, onLeaves, plantOut, vinesOver } from '../index.js';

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

test('a tall hedge is laid in courses, each as tall as its leaves bear', () => {
  const stood = planted(plant => hedgeAlong(plant, [0, 0], [10, 0], { ground: () => 1, wide: 0.75, tall: 1.8 })),
    heights = [...new Set(stood.map(([, , y]) => Math.round(y * 100)))];
  assert.deepEqual(heights, [96, 186]);
});

test('the green about a house comes from rows, and stands in the way of who walks there', () => {
  let solids;
  const rows = [
      { hedge: [[0, 0], [8, 0], [8, 5]], wide: 0.8, tall: 0.9, leaf: 0x38492a }, // prettier-ignore
      { shrub: 'thuja', leaf: 0x5a6a35, places: [[-2, 1, 1.1, 2.6]] },
    ],
    stood = planted(plant => (solids = plantOut(plant, rows, { ground: () => 3 })));
  assert.deepEqual([...new Set(stood.map(([name]) => name))], ['clipped', 'thuja']);
  assert.equal(solids.length, 3);
  assert.ok(solids.every(({ points, y0, y1 }) => points.length >= 4 && y0 < 3 && y1 > 3.8));
  assert.ok(insidePolygon(solids[1].points, 8.3, 2) && !insidePolygon(solids[1].points, 8.6, 2));
  assert.throws(() => plantOut(() => {}, [{ shrub: 'none', places: [[0, 0, 1, 1]] }]), /none/);
});

test('ivy climbs a wall as high as it is told, and a creeper hangs as far', () => {
  const ivy = planted(plant => ivyUp(plant, [0, 1, 0], 0, 5));
  assert.equal(ivy.length, [...climbing([0, 1, 0], 0, 5)].length);
  assert.ok(ivy.length === 3 && ivy[0][2] < 1 && ivy.at(-1)[2] < 6);
  const hung = planted(plant => hangDown(plant, [0, 4, 0], 0, 3));
  assert.ok(hung.length >= 3 && hung[0][2] === 4 && hung.at(-1)[2] > 1);
});

test('creepers lattice both faces of a wall, off it by half its thickness, from its foot and from its top', () => {
  const stood = planted(plant => vinesOver(plant, [0, 0], [0, 12], { ground: () => 2, high: 3, thick: 0.8, seed: 5 }));
  assert.ok(stood.length > 60 && new Set(stood.map(([name]) => name)).size === 2);
  for (const side of [-1, 1])
    assert.ok(
      stood.some(([, x]) => x * side > 0.35),
      'on both faces',
    );
  for (const [name, x, y, z] of stood) {
    assert.ok(Math.abs(x) > 0.2 && Math.abs(x) < 0.85 && z > -1 && z < 13, `${name} ${x} ${z}`);
    assert.ok(y > 1.9 && y < 5.1);
  }
  assert.deepEqual(
    planted(plant => vinesOver(plant, [0, 0], [6, 0], { ground: () => 0, high: 3, climb: 0, hang: 0 })),
    [],
  );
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
