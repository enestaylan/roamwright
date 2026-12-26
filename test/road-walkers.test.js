/** People along a small place's roads: they keep their distance, and only a few stand and talk. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { mulberry32 } from '../math/numbers/random.js';
import { planRoadWalkers } from '../motion/towns/road-walkers.js';

const roads = [{ line: [[-60, 0], [60, 0]] }]; // prettier-ignore

test('those who talk stand a step apart, and one pair away from the next', () => {
  for (let seed = 1; seed < 12; seed++) {
    const talkers = planRoadWalkers({ count: 40, roads, random: mulberry32(seed) }).filter(({ role }) => role === 'talk');
    assert.ok(talkers.length <= 6, `${talkers.length} of 40 stand and talk`);
    for (let i = 0; i < talkers.length; i++)
      for (let j = 0; j < i; j++) {
        const apart = Math.hypot(talkers[i].ax - talkers[j].ax, talkers[i].az - talkers[j].az);
        assert.ok(apart > 1.1 && (apart < 1.2 || apart > 10), `${apart} m`);
      }
  }
});

test('most who walk go alone', () => {
  let alone = 0,
    all = 0;
  for (let seed = 1; seed < 12; seed++)
    for (const { role, group } of planRoadWalkers({ count: 30, roads, random: mulberry32(seed) })) {
      if (role === 'talk') continue;
      all++;
      if (!group) alone++;
    }
  assert.ok(alone > all / 2, `${alone} of ${all}`);
});
