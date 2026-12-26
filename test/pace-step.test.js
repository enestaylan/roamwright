import assert from 'node:assert/strict';
import test from 'node:test';
import { layPace, paceStep, standsStill, stepPace } from '../motion/herds/pace-step.js';
import { MIX_SLOTS, PoseMix, mixOf } from '../motion/bodies/pose-mix.js';

const FRAME = 1 / 60,
  // pose 0 stands; a walk of 1.6 m a stride, a gallop of 4.8 m; a buck
  KIND = {
    paces: [
      { first: 1, count: 8, stride: 1.6 },
      { first: 9, count: 12, stride: 4.8 },
    ],
    upTo: [4, Infinity],
    still: 0.15,
    acts: [{ first: 21, count: 4 }],
  },
  POSES = 25;

// The share each pose has under a mix.
function sharesOf(mix) {
  const slots = new Float32Array(MIX_SLOTS),
    shares = new Float64Array(POSES);
  mix.write(slots, 0, true);
  for (const [pose, share] of mixOf(slots)) shares[pose] += share;
  return shares;
}

test('a beast goes from pace to pace, into an act and to a halt without a jump, and shows a new pose in every frame', () => {
  const step = paceStep(),
    mix = new PoseMix(),
    gait = { speed: 0, travel: 0, size: 1, act: -1, along: 0 };
  let last = null,
    most = 0,
    held = 0;
  for (let i = 0; i < 12 / FRAME; i++) {
    const t = i * FRAME;
    gait.speed = t < 1 ? 0 : t < 8 ? Math.min(11, 4 * (t - 1)) : Math.max(0, 11 - 6 * (t - 8));
    gait.travel += gait.speed * FRAME;
    gait.act = t > 5 && t < 5.9 ? 0 : -1;
    gait.along = (t - 5) / 0.9;
    stepPace(step, t, gait, KIND);
    layPace(step, KIND, 0, mix);
    const shares = sharesOf(mix),
      whole = shares.reduce((sum, share) => sum + share, 0);
    assert.ok(Math.abs(whole - 1) < 0.02, `the shares come to ${whole} at ${t.toFixed(2)} s`);
    if (last) {
      const moved = shares.reduce((sum, share, k) => sum + Math.abs(share - last[k]), 0) / 2;
      most = Math.max(most, moved);
      if (moved === 0 && gait.speed > 0.2) held++;
    }
    last = shares;
  }
  // at 11 m a second it goes through 12 poses 2.3 times a second: 0.46 of the way to the next pose in a frame
  assert.ok(most < 0.7, `of its mix ${most.toFixed(2)} changes in one frame`);
  assert.equal(held, 0);
  assert.ok(standsStill(step));
});

test('a beast put somewhere else, or seen again after a while, is simply as it is there', () => {
  const step = paceStep(),
    gait = { speed: 9, travel: 120, size: 1.2, act: -1, along: 0 };
  stepPace(step, 30, gait, KIND);
  assert.equal(step.pace, 1);
  assert.equal(step.going, 1);
  assert.ok(Math.abs(step.phase - 120 / (4.8 * 1.2)) < 1e-9);
  gait.speed = gait.travel = 0;
  stepPace(step, 2, gait, KIND);
  assert.ok(standsStill(step), 'played back, it stands at once');
});

test('a beast told to go but held where it is comes to stand on its feet, and goes on when it is let go', () => {
  const step = paceStep(),
    mix = new PoseMix(),
    gait = { speed: 1.5, travel: 0, size: 1, act: -1, along: 0 };
  for (let i = 0; i < 180; i++) {
    if (i < 60 || i >= 120) gait.travel += gait.speed * FRAME;
    stepPace(step, i * FRAME, gait, KIND);
    layPace(step, KIND, 0, mix);
    if (i === 119) assert.ok(sharesOf(mix)[0] > 0.999, 'held a second, it stands');
  }
  assert.ok(Math.abs(sharesOf(mix)[0]) < 1e-3, 'let go, it walks');
});
