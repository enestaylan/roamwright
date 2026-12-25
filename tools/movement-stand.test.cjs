'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { createStandJudge } = require('./movement-stand.cjs');

const DT = 1 / 30;

/** Someone who stands: `aside` metres of the hips from between the feet, the head at `sway`, the right hand at `hand`. */
function stander({ id = 'one', x = 0, aside = 0.015, sway = 0, hand = 0, ...over } = {}) {
  const joints = {
    root: [x, 0, 0],
    chest: [x + aside, 1.35, 0],
    head: [x + sway, 1.62, 0],
    armL: [x - 0.18, 1.4, 0],
    armR: [x + 0.18, 1.4, 0],
    handL: [x - 0.25, 0.85, 0.03],
    handR: [x + 0.25, 0.85 + hand, 0],
    legL: [x - 0.1 + aside, 0.9, 0],
    legR: [x + 0.1 + aside, 0.9, 0],
    footL: [x - 0.12, 0.08, 0],
    footR: [x + 0.12, 0.08, 0],
  };
  return { id, tall: 300, joints, loose: true, upright: true, living: true, ...over };
}
function judged(bodies, seconds, cut = () => false) {
  const judge = createStandJudge();
  for (let i = 0; i <= seconds / DT; i++) judge.frame({ t: i * DT, dt: DT, cut: cut(i), bodies: [bodies(i * DT)].flat() });
  return judge.faults().map(({ kind, body }) => `${kind} ${body}`);
}
// A sway with no beat: slow waves that never come round together.
const uneven = (t, late = 0) => 0.008 * (Math.sin((t + late) * 1.3) + Math.sin((t + late) * 2.17 + 1) + Math.sin((t + late) * 0.71 + 2));

test('a stander on one leg who sways unevenly has no faults', () => {
  assert.deepEqual(
    judged(t => stander({ sway: uneven(t) }), 60),
    [],
  );
});

test('SQUARE: the weight on both legs alike for long, but not for a while, nor of one who does not stand', () => {
  assert.deepEqual(
    judged(() => stander({ aside: 0 }), 25),
    ['SQUARE one'],
  );
  assert.deepEqual(
    judged(() => stander({ aside: 0 }), 15),
    [],
  );
  assert.deepEqual(
    judged(t => stander({ aside: t % 20 < 10 ? 0 : 0.02 }), 60),
    [],
  );
  assert.deepEqual(
    judged(() => stander({ aside: 0, upright: false }), 25),
    [],
  );
});

test('PENDULUM: a sway that comes round by the clock', () => {
  assert.deepEqual(
    judged(t => stander({ sway: 0.01 * Math.sin(t * 2) }), 30),
    ['PENDULUM one'],
  );
});

test('UNISON: two who move alike, but not at different times, nor far apart', () => {
  const pair =
    (late, x = 1.2) =>
    t => [stander({ sway: 4 * uneven(t) }), stander({ id: 'two', x, sway: 4 * uneven(t, late) })];
  assert.deepEqual(judged(pair(0), 20), ['UNISON one and two']);
  assert.deepEqual(judged(pair(3.4), 60), []);
  assert.deepEqual(judged(pair(0, 12), 20), []);
});

test('ABRUPT: a hand at full speed in one frame, but not one that gathers it, nor one set down at a cut', () => {
  const lifts = over => t => stander({ sway: uneven(t), hand: 0.4 * Math.min(1, Math.max(0, t - 2) / over) });
  assert.deepEqual(judged(lifts(0.15), 4), ['ABRUPT one']);
  const eased = t => {
    const x = Math.min(1, Math.max(0, t - 2) / 0.35);
    return stander({ hand: 0.4 * x ** 3 * (10 + x * (6 * x - 15)) });
  };
  assert.deepEqual(judged(eased, 4), []);
  assert.deepEqual(
    judged(lifts(0.15), 4, i => i === 60),
    [],
  );
});

test('a blow is no fault: it goes off at once', () => {
  const strikes = t => ({ ...stander({ hand: 0.4 * Math.min(1, Math.max(0, t - 2) / 0.15) }), fights: true });
  assert.deepEqual(judged(strikes, 4), []);
});
