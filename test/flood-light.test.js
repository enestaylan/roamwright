import assert from 'node:assert/strict';
import { test } from 'node:test';
import { floodShader, floodsRound } from '../rendering/light/flood-light.js';

test('great things far off are lit as large as they are, from the ground round each', () => {
  const things = [{ x: 900, z: 400, size: 50, height: 40 }, { x: 0, z: 0, width: 12, height: 80 }], // prettier-ignore
    floods = floodsRound(things, { heightAt: x => x / 100, count: 3, colour: 0xffffff });
  assert.equal(floods.length, 6);
  const [great] = floods,
    slim = floods[3];
  assert.ok(Math.hypot(great.at[0] - 900, great.at[2] - 400) > 50 && Math.hypot(slim.at[0], slim.at[2]) < 13);
  assert.ok(Math.abs(great.at[1] - great.at[0] / 100 - 0.3) < 1e-9);
  assert.ok(slim.reach > great.reach && slim.to[1] > great.to[1]);
  assert.match(floodShader(floods).declarations, /uFloodAt\[6\]/);
});
