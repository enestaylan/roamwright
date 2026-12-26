import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createInsectFlight } from '../motion/animals/insect-flight.js';

const swarm = options =>
  createInsectFlight({
    count: 40,
    manner: 'cloud',
    anchors: [0, 1.8, 0, 0.1, 1.2, 0.1],
    beat: { rate: 9 },
    size: 0.03,
    seed: 5,
    ...options,
  });

test('a swarm about somebody flies round them and never through, and smoothly', () => {
  const { fly } = swarm({ round: 0.36, spread: 0.6 });
  let least = Infinity,
    most = 0,
    swiftest = 0;
  for (let i = 0; i < 40; i++) {
    let before = null;
    for (let t = 0; t < 20; t += 1 / 60) {
      const { x, y, z } = fly(i, t),
        off = Math.hypot(x, z);
      least = Math.min(least, off);
      most = Math.max(most, off);
      if (before) swiftest = Math.max(swiftest, Math.hypot(x - before[0], y - before[1], z - before[2]) * 60);
      before = [x, y, z];
    }
  }
  assert.ok(least > 0.35, `one came to ${least} m of the middle`);
  assert.ok(most < 1.5, `one strayed ${most} m`);
  assert.ok(swiftest < 6, `one flew ${swiftest} m a second`);
});

test('without somebody in its middle a swarm fills it', () => {
  const { fly } = swarm({ spread: 0.6 });
  let least = Infinity;
  for (let i = 0; i < 40; i++) for (let t = 0; t < 20; t += 0.1) least = Math.min(least, Math.hypot(fly(i, t).x, fly(i, t).z));
  assert.ok(least < 0.1);
});
