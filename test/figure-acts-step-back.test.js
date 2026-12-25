import assert from 'node:assert/strict';
import test from 'node:test';
import { LA, FL } from '../motion/people/gesture-parts.js';
import { ANSWER, STEP_BACK, actOf, startAct, stepBackOf } from '../motion/people/figure-acts.js';

test('a standing figure is driven back by a recoil, while one who sits, rides, kneels or lies flinches in place', () => {
  const standing = { pose: 'idle' };
  assert.equal(stepBackOf(standing, 'recoil'), STEP_BACK.recoil);
  assert.equal(stepBackOf({ pose: 'guard' }, 'flinch'), STEP_BACK.flinch);
  assert.equal(stepBackOf(standing, 'nod'), 0); // an act that drives nobody back
  for (const pose of [
    'sit',
    'sittalk',
    'rest',
    'crouch',
    'kneel',
    'crawl',
    'climb',
    'lie',
    'dead',
    'prone',
    'bound',
    'crucified',
    'suspended',
  ])
    for (const name of Object.keys(STEP_BACK)) assert.equal(stepBackOf({ pose }, name), 0, `${pose} ${name}`);
  assert.equal(stepBackOf({ pose: 'idle', mount: { y: 1.2 } }, 'recoil'), 0);
});

test('the defender reacts when the left arm extends, after the wind-up', () => {
  for (const name of ['shieldDrive', 'leftPalm']) {
    const a = { kind: 'human' };
    assert.ok(startAct(a, name));
    const [reply, delay] = ANSWER[name];
    assert.ok(stepBackOf({ pose: 'guard' }, reply) > 0);
    const windup = actOf(a, delay / 2);
    const shoulder = windup[LA],
      elbow = windup[FL];
    const contact = actOf(a, delay / 2);
    assert.ok(contact[LA] < shoulder - 0.3 && contact[FL] > elbow + 0.45, name);
    assert.equal(actOf(a, 1), null);
  }
});

test('an act that is not there is told once, with the one that was probably meant', t => {
  const said = t.mock.method(console, 'warn', () => {}).mock,
    a = { kind: 'human' };
  assert.equal(startAct(a, 'recoyl'), false);
  assert.equal(startAct(a, 'recoyl'), false);
  assert.equal(startAct({ kind: 'horse' }, 'none of a horse'), false);
  assert.equal(said.callCount(), 1);
  assert.match(said.calls[0].arguments[0], /^startAct: there is no act "recoyl" \(did you mean "recoil"\?\), only: /);
});
