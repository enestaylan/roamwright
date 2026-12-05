import assert from 'node:assert/strict';
import test from 'node:test';
import {
  naturalEyelidClosure,
  restingPostureDrift,
  solveGarmentDrape,
  solveListenerPosture,
  solvePostureTransition,
  solveRecumbentSlope,
} from '../motion/biped-posture.js';

test('solvePostureTransition pitches trunk forward when rising from a seat or kneel', () => {
  const idle = solvePostureTransition(0, 0, 0, 0, 0.4, {});
  assert.equal(idle.weight, 0);
  assert.equal(idle.trunkLean, 0);

  const midRise = solvePostureTransition(-0.25, 0, 0, 0, 0.7, {});
  assert.ok(midRise.weight > 0.3);
  assert.ok(midRise.trunkLean > 0.12);
  assert.ok(midRise.hipShift > 0.02);
  assert.ok(midRise.armRightPitch < -0.1);

  const groundRise = solvePostureTransition(0, 0, 0.45, 0, 0.2, {});
  assert.ok(groundRise.weight > 0.5);
  assert.ok(groundRise.trunkLean > 0.2);
  assert.ok(groundRise.trunkTwist < 0);
});

test('restingPostureDrift stays subtle and varies across individuals', () => {
  const first = restingPostureDrift(5.2, 0.15, 'seated', {});
  const second = restingPostureDrift(5.2, 0.82, 'seated', {});
  assert.notEqual(first.trunkTwist, second.trunkTwist);
  assert.ok(Math.abs(first.trunkLean) < 0.06);
  assert.ok(Math.abs(first.handLeftForward) < 0.03);
});

test('naturalEyelidClosure keeps a relaxed resting drape, widens on alarm, and closes when unconscious', () => {
  const calm = naturalEyelidClosure({});
  const startled = naturalEyelidClosure({ raised: 1 });
  const smiling = naturalEyelidClosure({ smile: 1 });
  const asleep = naturalEyelidClosure({ unconscious: 1 });

  assert.ok(calm > 0.2 && calm < 0.4);
  assert.ok(startled < calm);
  assert.ok(smiling > calm);
  assert.equal(asleep, 1);
});

test('solveRecumbentSlope follows curved terrain without floating over dips', () => {
  const sloped = solveRecumbentSlope((x, z) => -0.25 * z, 0, 0, 0, 1, 1.7, 0.35, {});
  assert.ok(sloped.pitch > 0.15);
  assert.equal(sloped.roll, 0);
});

test('biped posture drift, listener shares and garment drape accept caller scales and drape config', () => {
  const calm = restingPostureDrift(5.2, 0.5, 'custom', {}, { custom: { body: 0.5, hand: 0 } });
  const lively = restingPostureDrift(5.2, 0.5, 'custom', {}, { custom: { body: 1, hand: 1 } });
  assert.ok(Math.abs(lively.trunkTwist / calm.trunkTwist - 2) < 1e-9);
  assert.equal(Math.abs(calm.handLeftForward), 0);

  const attentive = solveListenerPosture(0.5, 0.5, 'guard', -1, -1, 0, {}, { guard: [0.5, 0.5] });
  assert.ok(Math.abs(attentive.trunkTwist - 0.25) < 1e-9);

  const heavy = solveGarmentDrape(1, 0, 0, 1, 0, false, {}, { cloakSeated: 0.3, capeSpreadSeated: 0.25 });
  assert.ok(Math.abs(heavy.cloakPitch - 0.3) < 1e-9);
  assert.ok(Math.abs(heavy.capeSpread - 0.25) < 1e-9);
});
