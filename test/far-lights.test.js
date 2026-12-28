// The lights of a far town as points.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { farLights } from '../geometry/towns/far-lights.js';

const outline = [[0, 0], [300, 0], [300, 200], [0, 200]], // prettier-ignore
  heightAt = x => x / 10;

test('lights stand inside a town, over its ground, the same for the same seed', () => {
  const { positions, seeds } = farLights({ outline, every: 20, up: [4, 10], heightAt });
  assert.ok(seeds.length > 80 && seeds.length <= 150 && positions.length === seeds.length * 3);
  for (let i = 0; i < positions.length; i += 3) {
    const [x, y, z] = positions.subarray(i, i + 3);
    assert.ok(x >= 0 && x <= 300 && z >= 0 && z <= 200);
    assert.ok(y >= heightAt(x) + 3.99 && y <= heightAt(x) + 10.01);
  }
  assert.deepEqual(farLights({ outline, every: 20, up: [4, 10], heightAt }).positions, positions);
  assert.ok(farLights({ outline, every: 20, share: 0.3 }).seeds.length < seeds.length / 2);
});

test('along a road they stand in a row, evenly', () => {
  const { positions } = farLights({ line: [[0, 5], [100, 5]], every: 25, share: 1, up: [8, 8] }); // prettier-ignore
  assert.deepEqual([...positions], [12.5, 8, 5, 37.5, 8, 5, 62.5, 8, 5, 87.5, 8, 5]);
});
