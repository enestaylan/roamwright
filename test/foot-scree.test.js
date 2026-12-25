import assert from 'node:assert/strict';
import test from 'node:test';
import { FOOT_SCREE, footScree } from '../geometry/land/foot-scree.js';
import { mulberry32 } from '../math/numbers/random.js';

// level land before a face that climbs from x = 60 at two metres for each metre, up to `high`
const faceOf = high => x => Math.min(high, Math.max(0, (x - 60) * 2));
const fallenOn = (ground, seed = 5, heaps = () => 1) => {
  const stones = [];
  footScree({ ground, square: [0, 150, 0, 150], random: mulberry32(seed), heaps, put: (x, z, size) => stones.push({ x, z, size }) });
  return stones;
};
const mean = list => list.reduce((sum, v) => sum + v, 0) / list.length;

test('the stones lie before the face, within its reach', () => {
  const stones = fallenOn(faceOf(40));
  assert.ok(stones.length > 60, `${stones.length} stones`);
  for (const { x } of stones) assert.ok(x <= 63 && x >= 60 - FOOT_SCREE.reach[1] * 1.2 - 3, `a stone at ${x}`);
});

test('they are sorted by falling: the large ones furthest out, the small ones close in and the most', () => {
  const stones = fallenOn(faceOf(40)),
    near = stones.filter(({ x }) => x > 57).map(s => s.size),
    far = stones.filter(({ x }) => x < 50).map(s => s.size);
  assert.ok(mean(far) > mean(near) * 1.25, `${mean(near)} close in, ${mean(far)} far out`);
  const sizes = stones.map(s => s.size).sort((a, b) => a - b);
  assert.ok(sizes[sizes.length >> 1] < mean(sizes), 'as many large as small');
  assert.ok(sizes[0] >= FOOT_SCREE.size[0] && sizes.at(-1) <= FOOT_SCREE.size[2]);
});

test('the same square has the same stones, and another stream others', () => {
  assert.deepEqual(fallenOn(faceOf(40)), fallenOn(faceOf(40)));
  assert.notDeepEqual(fallenOn(faceOf(40)), fallenOn(faceOf(40), 6));
});

test('none lies on level ground, on an even slope, or where nothing came down', () => {
  assert.equal(fallenOn(() => 3).length, 0);
  assert.equal(fallenOn(x => x * 0.7).length, 0);
  assert.equal(fallenOn(faceOf(40), 5, () => 0).length, 0);
});

test('a low face sheds fewer than a high one', () => {
  assert.ok(fallenOn(faceOf(12)).length < fallenOn(faceOf(40)).length);
});
