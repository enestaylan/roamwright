// Whoever stops beside a bed has the hedge beside them: a shrub bars as much ground as it covers, all along and at any turn.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SHRUBS } from '../geometry/plants/shrub-kinds.js';
import { doorGroups } from '../motion/towns/door-groups.js';
import { blocksOfPlants } from '../motion/towns/plant-blocks.js';

const bars = (blocks, x, z) => blocks.some(block => Math.hypot(block.x - x, block.z - z) < block.r);

test('a piece of hedge bars its whole length the way it is turned, and leaves the walk beside it open', () => {
  const [half, , deep] = SHRUBS.clipped.crown;
  for (const turn of [0, 0.7, Math.PI / 2]) {
    const blocks = blocksOfPlants([{ name: 'clipped', x: 10, z: -4, size: 1.2, turn }], { kinds: SHRUBS }),
      at = (u, v) => [10 + u * Math.cos(turn) + v * Math.sin(turn), -4 - u * Math.sin(turn) + v * Math.cos(turn)];
    for (const u of [-1, -0.5, 0, 0.5, 1]) assert.ok(bars(blocks, ...at(u * half * 1.05, 0)), `${turn}: ${u} of its length`);
    assert.ok(!bars(blocks, ...at(0, deep * 1.2 + 0.35)), `${turn}: one passes a step beside it`);
  }
});

test('a thicket bars its breadth, a mat of ivy and a herb hardly anything', () => {
  const [thicket] = blocksOfPlants([{ name: 'thicket', x: 0, z: 0, size: 2 }], { kinds: SHRUBS });
  assert.ok(thicket.r > 1.7 && thicket.r < 2.2, `${thicket.r}`);
  assert.deepEqual(blocksOfPlants([{ name: 'ivyMat', x: 0, z: 0 }], { kinds: SHRUBS }), []);
  assert.ok(blocksOfPlants([{ name: 'fern of another world', x: 0, z: 0 }], { kinds: SHRUBS })[0].r < 0.6);
});

test('a group before a door leaves the bed along the wall to its hedge', () => {
  const hedge = Array.from({ length: 6 }, (_, i) => ({ name: 'clipped', x: 3 + i * 2.05, z: 2.4, size: 1, turn: 0 })),
    door = { x: 0, z: 0, nx: 0, nz: 1, groups: 6 },
    inBed = blocks =>
      doorGroups({ doors: [door], heightAt: () => 0, blocks, seed: 4 })
        .flatMap(({ stays }) => stays.flatMap(({ spots }) => spots))
        .filter(({ x, z }) => x > 1.8 && Math.abs(z - 2.4) < 0.55).length;
  assert.ok(inBed([]) > 0, 'without it somebody stands there');
  assert.equal(inBed(blocksOfPlants(hedge, { kinds: SHRUBS })), 0);
});
