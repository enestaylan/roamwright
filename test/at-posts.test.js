import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPosts } from '../motion/towns/at-posts.js';

const RAKING = { look: 'gardener', spots: [[0, 0, 0], [2, 0, 1], [1, 2, 3]], at: { rake: 1 }, minutes: [0.1, 0.2] }; // prettier-ignore

test('whoever keeps a post works at each of its places by turns and slides nowhere', () => {
  const staff = createPosts({ posts: [RAKING, { look: 'cook', spots: [[9, 0, 1]], y: 3, at: { serve: 1 } }], heightAt: () => 0 }),
    [gardener, cook] = staff.figures,
    worked = new Set();
  for (let i = 0; i < 30 * 120; i++) {
    const { ax, az, travel } = gardener;
    staff.update(1 / 30);
    assert.ok(Math.abs(Math.hypot(gardener.ax - ax, gardener.az - az) - (gardener.travel - travel)) < 0.031); // every metre is walked
    if (gardener.role === 'wait' && gardener.at === 'rake' && gardener.doing === 1) worked.add(`${gardener.ax},${gardener.az}`);
    if (gardener.role === 'walk') assert.ok(gardener.doing < 0.1);
  }
  assert.equal(worked.size, 3);
  assert.deepEqual([cook.ax, cook.ground, cook.at], [9, 3, 'serve']);
});

test('they go home when their hours are over, and a post without a place is refused', () => {
  const staff = createPosts({ posts: [{ ...RAKING, hours: [[8, 0], [8.1, 1], [17, 1], [17.1, 0]] }], heightAt: () => 0, hour: 12 }); // prettier-ignore
  staff.update(1, 12);
  assert.equal(staff.figures[0].home, 1);
  staff.update(1, 22);
  assert.equal(staff.figures[0].home, -1);
  assert.throws(() => createPosts({ posts: [], heightAt: () => 0 }), /posts/);
});
