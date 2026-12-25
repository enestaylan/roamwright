import assert from 'node:assert/strict';
import test from 'node:test';
import { approachPoint, pickTurn, sampleGround } from 'roamwright/math/land/ground-samples.js';

// A round island of radius 1500 in a 4000 m window, with a town at its middle and a road through it east to west.
const island = {
  dry: (x, z) => Math.hypot(x, z) < 1500,
  cx: 0,
  cz: 0,
  half: 2000,
  settlements: [{ x: 0, z: 0, radius: 150 }],
  ways: [
    {
      pts: [
        [-1400, 0],
        [1400, 0],
      ],
      width: 8,
    },
  ],
  step: 50,
  clearance: 150,
};

test('every point is on dry ground and of its kind', () => {
  const { open, coast, road } = sampleGround(island);
  assert.ok(open.length > 4 && coast.length > 4 && road.length > 1, 'each kind is found');
  for (const p of [...open, ...coast, ...road]) assert.ok(island.dry(p.x, p.z), `${p.x},${p.z} is dry`);
  for (const p of coast) assert.ok(Math.hypot(p.x, p.z) > 1500 - 50 * Math.SQRT2 - 1, 'coast is at the shore');
  for (const p of open) {
    assert.ok(Math.hypot(p.x, p.z) <= 1500 - 150 + 50, 'open country is clear of water, to within a lattice step');
    assert.ok(Math.hypot(p.x, p.z) >= 300, 'open country is clear of the town');
    assert.ok(Math.abs(p.z) >= 154, 'open country is clear of the road');
  }
  for (const p of road) {
    assert.equal(p.z, 0, 'road points are on the road');
    assert.ok(Math.abs(p.x) >= 300, 'road points are clear of the town');
  }
});

test('the points spread over the window, one per block, and repeat for the same seed', () => {
  const first = sampleGround(island);
  const blocks = first.coast.map(p => `${Math.floor((p.x + 2000) / (2000 / 3))},${Math.floor((p.z + 2000) / (2000 / 3))}`);
  assert.equal(new Set(blocks).size, blocks.length, 'one coast point per block');
  assert.ok(Math.min(...first.coast.map(p => p.x)) < -1000 && Math.max(...first.coast.map(p => p.x)) > 1000, 'west and east');
  assert.deepEqual(sampleGround(island), first);
  assert.notDeepEqual(sampleGround({ ...island, seed: 7 }).coast, first.coast);
});

test('the window rim is kept clear', () => {
  const allDry = sampleGround({ ...island, dry: () => true, settlements: [], ways: [], rim: 500 });
  assert.equal(allDry.coast.length, 0, 'no water, no coast');
  for (const p of allDry.open) assert.ok(Math.abs(p.x) <= 1500 && Math.abs(p.z) <= 1500);
});

test('pickTurn goes round the list for any integer turn', () => {
  const list = ['a', 'b', 'c'];
  assert.deepEqual(
    [0, 1, 2, 3, -1, 20500].map(turn => pickTurn(list, turn)),
    ['a', 'b', 'c', 'a', 'c', 'b'],
  );
  assert.equal(pickTurn([], 4), undefined);
  assert.throws(() => sampleGround({ ...island, step: 0 }), RangeError);
});

test('a town is approached on dry ground along its road, or else from the nearest dry ring', () => {
  // A harbour town: the sea covers the ground west of x = 100, and its road runs north from the quay.
  const dry = (x, z) => x > 100;
  const settlement = { x: 120, z: 0, radius: 80 };
  const onRoad = approachPoint({
    dry,
    settlement,
    ways: [
      {
        pts: [
          [120, 0],
          [120, 900],
        ],
      },
    ],
  });
  assert.ok(onRoad && onRoad.x === 120 && Math.abs(onRoad.z - 140) <= 16, 'stands on the road just outside the town');
  const off = approachPoint({ dry, settlement });
  assert.ok(off && dry(off.x, off.z) && Math.hypot(off.x - 120, off.z) >= 140, 'with no road, the nearest dry ring point');
  assert.equal(approachPoint({ dry: () => false, settlement }), null, 'no dry ground within reach');
});
