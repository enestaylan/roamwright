import assert from 'node:assert/strict';
import test from 'node:test';
import { layGround } from '../geometry/ground/laid-ground.js';
import { ringWalk } from '../geometry/ground/ring-walk.js';

test('a ring of slabs runs all the way round a lawn, with its bands across it from edge to edge', () => {
  const ground = layGround({
      heightAt: () => 0,
      rect: { x0: -20, z0: -20, x1: 20, z1: 20 },
      areas: ringWalk({ x: 2, z: 1, outer: 12, inner: 10, bands: 14 }),
    }),
    round = r => Array.from({ length: 720 }, (_, i) => ground.surfaceAt(2 + Math.cos(i / 114.59) * r, 1 + Math.sin(i / 114.59) * r));
  assert.ok(round(9.8).every(surface => surface === 'grass'));
  for (const r of [10.1, 11, 11.9]) {
    const met = round(r),
      starts = met.filter((surface, i) => surface === 'granite' && met.at(i - 1) !== 'granite').length;
    assert.ok(met.every(surface => surface === 'flags' || surface === 'granite'));
    assert.equal(starts, 14, `${r} m from the middle`);
  }
});
