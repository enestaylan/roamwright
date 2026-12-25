import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mulberry32 } from '../math/numbers/random.js';
import { planDrystoneWall } from '../geometry/towns/drystone-wall.js';
import { createWallCells } from '../geometry/towns/wall-cells.js';

test('walls are gathered into the cells their middles lie in, as the drystone plan lays them', () => {
  const ground = (x, z) => 0.01 * x + 0.02 * z,
    feet = [],
    { cells, batch, wall } = createWallCells({ ground, random: mulberry32(5), cell: 100, collide: foot => feet.push(foot) });
  const foot = wall([10, 10], [40, 10], 1);
  wall([150, 20], [150, 60], 0.9);
  wall([60, 30], [90, 30], 1.1);
  assert.deepEqual([...cells.keys()], ['0:0', '1:0']);
  assert.equal(feet.length, 3);
  assert.equal(feet[0], foot);
  assert.equal(batch(5, 5), cells.get('0:0'), 'a place is batched into the cell made for it');
  const plain = planDrystoneWall([10, 10], [40, 10], 1, mulberry32(5), { ground });
  assert.deepEqual(cells.get('0:0').stones.slice(0, plain.stones.length), plain.stones, 'the same stones from the same stream');
  assert.equal(cells.get('0:0').tints.length * 16, cells.get('0:0').stones.length * 3);
  assert.ok(cells.get('1:0').far.p.length > 0, 'each cell keeps the boxes its walls are from afar');
});
