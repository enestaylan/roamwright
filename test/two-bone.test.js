// The planar two-bone solve (math/people/two-bone.js) shared by the leg, the seated arm and the crowd's crank.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { solveTwoBone } from '../math/people/two-bone.js';

// Where the end of the limb lands for a solved [swing, bend], measured as the solve measures (forward, up from the root).
function endOf(first, second, swing, bend, bendsForward) {
  const lower = bendsForward ? swing - bend : swing + bend;
  return [first * Math.sin(swing) + second * Math.sin(lower), -first * Math.cos(swing) - second * Math.cos(lower)];
}

test('a target in reach is met exactly, by an elbow and by a knee', () => {
  const out = [0, 0];
  for (const bendsForward of [false, true]) {
    for (const [forward, up] of [
      [0.2, -0.4],
      [0.45, 0.05],
      [-0.1, -0.5],
    ]) {
      solveTwoBone(out, 0.33, 0.37, forward, up, 0.1, 0.69, bendsForward);
      const [x, y] = endOf(0.33, 0.37, out[0], out[1], bendsForward);
      assert.ok(Math.abs(x - forward) < 1e-12 && Math.abs(y - up) < 1e-12, `${forward},${up}: ${x},${y}`);
      assert.ok(out[1] > 0, 'the joint bends');
    }
  }
});

test('an elbow leaves the upper arm ahead of the target, a knee leaves the thigh behind it', () => {
  const elbow = solveTwoBone([0, 0], 0.33, 0.37, 0.3, -0.3, 0.1, 0.69, false);
  const knee = solveTwoBone([0, 0], 0.46, 0.47, 0.3, -0.6, 0.1, 0.93, true);
  assert.ok(elbow[0] < Math.atan2(0.3, 0.3));
  assert.ok(knee[0] > Math.atan2(0.3, 0.6));
});

test('out of reach the limb points straight at the target; too near it bends no tighter than allowed', () => {
  const out = solveTwoBone([0, 0], 0.33, 0.37, 2, 0, 0.1, 0.7, false);
  assert.ok(Math.abs(out[0] - Math.PI / 2) < 1e-6 && out[1] < 1e-6);
  const near = solveTwoBone([0, 0], 0.33, 0.37, 0, -0.01, 0.2, 0.7, false);
  const [x, y] = endOf(0.33, 0.37, near[0], near[1], false);
  assert.ok(Math.abs(Math.hypot(x, y) - 0.2) < 1e-12);
});
