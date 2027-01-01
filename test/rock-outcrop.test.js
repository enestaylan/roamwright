import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CityFaces } from '../geometry/builder/city-surface.js';
import { buildRockOutcrop, layStone } from '../geometry/towns/rock-outcrop.js';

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

test('a single stone has a repeatable footing, turn and step threshold', () => {
  const heightAt = (x, z) => 4 + 0.15 * x - 0.08 * z,
    stone = { x: 3, z: -6, wide: 1.6, kind: 'field', seed: 7, heightAt },
    foot = heightAt(stone.x, stone.z),
    near = new CityFaces(),
    far = new CityFaces(),
    solid = layStone(near, { ...stone, far }),
    turned = new CityFaces();
  assert.ok(near.faces > far.faces && far.faces > 0);
  assert.ok(solid.y0 < foot && solid.y1 >= foot + 0.25);
  assert.deepEqual(layStone(turned, { ...stone, turn: Math.PI / 2 }), solid);
  const { position } = near.parts();
  for (let i = 0; i < position.length; i += 3) {
    assert.ok(Math.abs(turned.position[i] - stone.x + position[i + 2] - stone.z) < 1e-6);
    assert.equal(turned.position[i + 1], position[i + 1]);
    assert.ok(Math.abs(turned.position[i + 2] - stone.z - position[i] + stone.x) < 1e-6);
  }
  const again = new CityFaces();
  assert.equal(layStone(again, { ...stone, step: solid.y1 - foot + 0.001 }), null);
  assert.deepEqual(again.parts().position, position);
  assert.equal(layStone(new CityFaces(), { ...stone, wide: 0.2 }), null);
});
