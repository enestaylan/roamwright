import assert from 'node:assert/strict';
import test from 'node:test';
import { kerbOpenings } from '../geometry/ground/beside-roads.js';
import { parkingStrip } from '../geometry/ground/car-park.js';
import { kerbPlaces, kerbBays } from '../geometry/ground/kerb-rows.js';
import { gardenBorders } from '../geometry/plants/garden-borders.js';
import { terraceTrees } from '../geometry/plants/wood-stands.js';
import { clearGround } from '../geometry/towns/clear-ground.js';
import { buildMappedQuarter } from '../geometry/towns/mapped-quarter.js';
import { roadsideFences } from '../geometry/towns/roadside-fences.js';
import { gateOnWay, hedgeRows, staggeredFittings } from '../geometry/towns/way-rows.js';

test('ground keeps room for lone stems across cell edges independently of the house clearance', () => {
  const clear = clearGround({ points: [{ x: -0.5, z: 50 }], pointRoom: 2, apart: 0 });
  assert.equal(clear(0.5, 49), false);
  assert.equal(clear(1.5, 50), true);
  assert.equal(clear(1, 51.5), true);
  assert.equal(clearGround({ points: [{ x: 4, z: 1 }] })(4, 1), false);
});

const road = {
    way: 1,
    line: [
      [0, 0],
      [0, 0],
      [80, 0],
    ],
    width: 6,
    park: 'lr',
    taken: 0.4,
  },
  cross = {
    way: 2,
    line: [
      [40, -30],
      [40, 30],
    ],
    width: 8,
  },
  outline = [
    [0, 0],
    [25, 0],
    [25, 25],
    [0, 25],
  ];

test('border planting stays outside both windings and skips paved areas', () => {
  const heads = [[1, 0, 0]];
  for (const points of [outline, outline.toReversed()]) {
    const { bushes, blooms } = gardenBorders([{ outline: points }], {
      border: () => ({ blooms: 1, share: 1 }),
      heads,
      isOpen: x => x < 24,
    });
    assert.equal(bushes.length, 0);
    assert.ok(blooms.length > 10);
    for (const [x, z, , , ...colour] of blooms) {
      assert.ok(x < 24 && (x < 0 || z < 0 || z > 25));
      assert.deepEqual(colour, heads[0]);
    }
  }
  assert.throws(() => gardenBorders([{ outline }], { border: () => ({ every: 0 }) }), RangeError);
});

test('contours keep one stem per cell and leave blocked and flat ground alone', () => {
  const trees = [
    { x: 0.5, z: 0 },
    { x: 0.7, z: 0 },
    { x: 4.5, z: 0 },
  ];
  assert.deepEqual(terraceTrees(trees, { heightAt: x => x / 4, isClear: x => x < 3 }), [{ x: 0, z: 0 }, trees[2]]);
  assert.deepEqual(terraceTrees(trees, { heightAt: () => 2 }), trees);
  assert.deepEqual(terraceTrees(trees, { heightAt: x => x, rise: () => 0 }), trees);
});

test('one index serves narrow and wide objects beside a lot', () => {
  const allowed = clearGround({ houses: [{ footprint: outline }], apart: 2 });
  assert.equal(allowed(-1, 3), false);
  assert.equal(allowed(-1, 3, 0.5), true);
  assert.equal(allowed(1, 3, 0), false);
  assert.throws(() => allowed(1, 3, 3), RangeError);
});

test('kerb samples carry spacing round bends and cars clear intersections', () => {
  const places = [
    ...kerbPlaces(
      {
        width: 4,
        line: [
          [0, 0],
          [7, 0],
          [7, 7],
        ],
      },
      { every: 5, from: 1, sides: 'r', back: 1 },
    ),
  ];
  assert.deepEqual(
    places.map(({ x, z }) => [x, z]),
    [
      [1, 3],
      [6, 3],
      [4, 4],
    ],
  );
  assert.throws(() => [...kerbPlaces(road, { every: 0 })], RangeError);
  const bays = kerbBays([road, cross], { reverse: 1 });
  assert.ok(bays.length > 10);
  assert.ok(bays.every(({ x, taken }) => Math.abs(x - 40) >= 9 && taken === 0.4));
  assert.equal(bays[0].yaw - bays[1].yaw, Math.PI);
  assert.deepEqual(parkingStrip([2, 3], [2, 21], 5), [
    [2, 3],
    [2, 21],
    [7, 21],
    [7, 3],
  ]);
  assert.throws(() => parkingStrip([1, 1], [1, 1]), RangeError);
});

test('a side street cuts the kerb only where the road meets its entire width', () => {
  const holes = kerbOpenings(road, x => x < 3 || x > 77, { across: 4 });
  assert.deepEqual(
    holes.map(row => row.length),
    [8, 8],
  );
  assert.deepEqual(
    kerbOpenings(road, (x, z) => x < 3 && z > 0),
    [],
  );
  assert.deepEqual(
    kerbOpenings({ line: [], width: 4 }, () => true),
    [],
  );
  assert.throws(() => kerbOpenings(road, () => true, { across: 1 }), RangeError);
});

test('paired bins follow the seats and hedges leave gaps at other roads', () => {
  const items = staggeredFittings(road, [{ every: 20, back: 1, what: { kind: 'bench' }, beside: { kind: 'bin' } }]);
  assert.deepEqual(
    items.slice(0, 4).map(({ x, z }) => [x, z]),
    [
      [5, 4],
      [15, -4],
      [25, 4],
      [35, -4],
    ],
  );
  assert.equal(items[8].x, 6.7);
  assert.equal(items.filter(row => row.kind === 'bin').length, 4);
  const clipped = hedgeRows([road, cross], { planted: way => way === road, bare: 0, open: 0, clear: 1 });
  assert.ok(clipped.length > 50 && clipped.every(({ x }) => Math.abs(x - 40) >= 5));
});

test('a gate measured from the other end swaps sides and lifts the opposite barrier', () => {
  const [hut, first, second, wall] = gateOnWay(road, { at: -10, booms: true, hut: -1, wall: { side: 1, text: 'Park' } });
  assert.equal(hut.x, 67.4);
  assert.ok(hut.z > 0 && wall.z < 0);
  assert.equal(first.open, 0);
  assert.ok(second.open > 0);
  assert.equal(wall.text, 'Park');
  assert.throws(
    () =>
      gateOnWay({
        line: [
          [1, 2],
          [1, 2],
        ],
        width: 6,
      }),
    RangeError,
  );
});

test('each run of garden wall stops at the junction and its gate remains open on a slope', () => {
  const plan = {
    streets: [road, cross],
    rows: [{ way: 1, side: 'r', form: 'yard' }],
    forms: { yard: { gate: 22 } },
    heightAt: x => x / 10,
  };
  const { walls, solids } = roadsideFences(plan);
  assert.equal(walls.length, 2);
  assert.ok(walls.every(({ near, far }) => near && far));
  assert.ok(solids.length >= 4);
  for (const { points } of solids) assert.ok(points.every(([x]) => Math.abs(x - 40) > 5));
  const spans = solids.map(({ points }) => points.map(([x]) => x));
  assert.ok(spans.every(xs => Math.max(...xs) < 16 || Math.min(...xs) > 16));
  assert.throws(() => roadsideFences({ ...plan, step: 0 }), RangeError);
});

test('a worker can return a complete quarter with shared walls and shops on its other fronts', () => {
  const reply = buildMappedQuarter(
    { houses: [{ outline }, { outline: outline.map(([x, z]) => [x + 25, z]) }] },
    { allFronts: true, shops: () => [] },
  );
  assert.equal(reply.plain.length, 2);
  for (const house of reply.houses) {
    assert.equal(house.sides.filter(side => side === 'party').length, 1);
    assert.ok(house.sides.every(side => side === 'party' || side === 'street'));
    assert.deepEqual(house.trades, []);
  }
  assert.doesNotThrow(() => structuredClone(reply));
});

test('a short tail after the last full piece keeps its wall and has only one shared post', () => {
  const { walls, solids } = roadsideFences({
    streets: [road],
    rows: [{ way: 1, side: 'r', form: 'yard' }],
    forms: { yard: { post: 2, heads: 'none' } },
    step: 2,
    piece: 19,
  });
  assert.equal(walls.length, 2);
  assert.equal(solids.length, 40);
  assert.equal(solids.at(-1).points[1][0], 80);
  const pointsAtJoint = walls.map(({ near }) =>
    near.position.some((x, i) => i % 3 === 0 && Math.abs(x - 38) < 0.1 && near.position[i + 1] > 0.8),
  );
  assert.deepEqual(pointsAtJoint, [false, true]);
});
