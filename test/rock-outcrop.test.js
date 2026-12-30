import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildRockOutcrop } from '../geometry/towns/rock-outcrop.js';

test('both views of a seam straddle the same hillside and the large stones bar the way', () => {
  const heightAt = (x, z) => 11 + 0.4 * x - 0.29 * z,
    seam = {
      line: [
        [1, 2],
        [4, 7],
      ],
      size: [1.6, 1.9],
      count: 5,
    },
    {
      walls: [{ near, far }],
      solids,
    } = buildRockOutcrop({ seams: [seam], heightAt });
  assert.equal(solids.length, 5);
  assert.ok(near.faces > far.faces);
  for (const { points, y0, y1 } of solids) {
    const x = (points[0][0] + points[4][0]) / 2,
      z = points[0][1],
      ground = heightAt(x, z);
    assert.ok(y0 < ground && ground + 0.25 < y1);
    for (const { position } of [near, far]) {
      let above = false,
        below = false;
      for (let i = 0; i < position.length; i += 3) {
        const [u, y, v] = position.subarray(i, i + 3);
        if (Math.hypot(u - x, v - z) > 1.2) continue;
        if (y < heightAt(u, v)) below = true;
        if (y > heightAt(u, v)) above = true;
      }
      assert.ok(above && below);
    }
  }
});
test('gravel does not block a foot and its seed stays with the seam', () => {
  const chips = {
      line: [
        [0, 0],
        [0, 4],
      ],
      kind: 'slab',
      size: [0.08, 0.19],
      count: 6,
      seed: 51,
    },
    { walls, solids } = buildRockOutcrop({ seams: [chips] });
  assert.deepEqual(solids, []);
  assert.deepEqual(walls[0], buildRockOutcrop({ seams: [{ ...chips, seed: 1 }, chips] }).walls[1]);
});
