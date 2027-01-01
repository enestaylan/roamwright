import assert from 'node:assert/strict';
import test from 'node:test';
import { defineAct } from '../motion/people/define-act.js';
import { ACT_PARTS, HAS_LEFT, HAS_RIGHT, momentParts } from '../motion/people/figure-act-moments.js';
import { FIGURE_ACTS, actOf, startAct } from '../motion/people/figure-acts.js';
import { FL, FR, NOD, RA, TWIST } from '../motion/people/gesture-parts.js';

const ACTS = {
  hold: defineAct(4, 'right', [
    [0.1, { ra: -2.8, fr: -0.2, nod: 0.4 }],
    [0.9, { ra: -2.8, fr: -0.2, nod: 0.4 }],
  ]),
  low: defineAct(2, 'right', [
    [0.3, { ra: -0.4, fr: -1.6 }],
    [0.8, { ra: -0.4, fr: -1.6 }],
  ]),
};
const FRAME = 1 / 30;
const play = (actor, frames) => {
  let parts = null;
  for (let i = 0; i < frames && actor.act; i++) parts = actOf(actor, FRAME);
  return parts;
};

test('an act that breaks off another takes the body over from where it stands, and then has it alone', () => {
  for (const delay of [0, 0.2]) {
    const actor = { kind: 'human' };
    startAct(actor, 'hold', 0, ACTS);
    const before = play(actor, 40).slice();
    startAct(actor, 'low', delay, ACTS);
    let last = before;
    for (let i = 0; i < 9; i++) {
      const now = actOf(actor, FRAME)?.slice() ?? new Float32Array(before.length);
      if (!i)
        for (const part of [RA, FR, NOD, HAS_RIGHT]) assert.ok(Math.abs(now[part] - before[part]) < 0.12, `part ${part} after one frame`);
      assert.ok(Math.abs(now[NOD] - last[NOD]) < 0.1, 'the head goes over by degrees');
      last = now;
    }
    const alone = { kind: 'human' };
    startAct(alone, 'low', delay, ACTS);
    play(alone, 9);
    assert.deepEqual(play(actor, 10), play(alone, 10));
  }
});

test('an act on its own is as it was: nothing is carried over from one that has ended or not begun', () => {
  const actor = { kind: 'human' };
  startAct(actor, 'hold', 0, ACTS);
  play(actor, 200);
  assert.equal(actor.act, null);
  startAct(actor, 'low', 1, ACTS);
  startAct(actor, 'low', 0, ACTS);
  assert.equal(actor.act.was, null);
});

test('drawing over the shoulder and driving a shield gather the arm and torso turn over successive frames', () => {
  const parts = new Float32Array(ACT_PARTS);
  for (const hz of [30, 60]) {
    const dt = 1 / hz;
    for (const [name, angle, limit, from, to] of [
      ['drawBack', frame => frame[FR] * frame[HAS_RIGHT], 66, 0, 0.78],
      ['shieldDrive', frame => frame[TWIST], 65, 0, 0.78],
      ['shieldDrive', frame => frame[FL] * frame[HAS_LEFT], 60, 0.72, 1],
    ]) {
      const act = FIGURE_ACTS[name];
      let previousAngle = 0,
        previousSpeed = 0,
        peakAcceleration = 0;
      for (let t = 0; t <= act.seconds * to; t += dt) {
        momentParts(parts, act, t / act.seconds);
        const currentAngle = angle(parts),
          speed = (currentAngle - previousAngle) / dt;
        if (t >= act.seconds * from) peakAcceleration = Math.max(peakAcceleration, Math.abs(speed - previousSpeed) / dt);
        previousAngle = currentAngle;
        previousSpeed = speed;
      }
      assert.ok(peakAcceleration < limit, `${name} at ${hz} Hz: ${peakAcceleration.toFixed(1)} rad/s²`);
    }
  }
});
