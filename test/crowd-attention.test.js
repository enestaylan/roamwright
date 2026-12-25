import assert from 'node:assert/strict';
import test from 'node:test';
import { createCrowdAlarms } from '../motion/crowds/crowd-alarms.js';
import { sampleCrowdAttention } from '../motion/crowds/crowd-attention.js';

test('crowd alarms propagate panic outward as a finite-speed ripple wave', () => {
  const alarms = createCrowdAlarms({
    steer: (_x, _z, want) => want,
    waveSpeed: 10,
    reach: 20,
  });
  alarms.raise(0, 0, 1.0, 20);

  const nearAgent = { fx: 0, fz: 0, fy: 0, ft: 1.0, lean: 1, ph: 0 };
  const farAgent = { fx: 0, fz: 0, fy: 0, ft: 1.0, lean: 1, ph: 0 };
  const nearAt = { x: 2, z: 0, yaw: 0, speed: 0, travel: 0, focus: undefined };
  const farAt = { x: 15, z: 0, yaw: 0, speed: 0, travel: 0, focus: undefined };

  // At t = 1.45 s (+0.45 s), the 10 m/s wave has reached 2 m (0.2 s delay) but not 15 m (1.5 s delay).
  assert.equal(alarms.flee(nearAgent, nearAt, 1.45), true);
  assert.ok(nearAt.speed > 0);
  assert.equal(alarms.flee(farAgent, farAt, 1.45), false);
  assert.equal(alarms.agitationAt(2, 0, 1.45) > 0, true);
  assert.equal(alarms.agitationAt(15, 0, 1.45), 0);

  // At t = 2.9 s, the shockwave has reached 15 m as well.
  assert.equal(alarms.flee(farAgent, farAt, 2.9), true);
  assert.ok(farAt.speed > 0);
});

test('sampleCrowdAttention turns heads and shoulders toward passing subjects and raises unruly and cordon agitation', () => {
  const stage = { on: true, x: 4, z: 6 };
  const mob = sampleCrowdAttention({
    x: 0,
    z: 6,
    yaw: 0, // facing +z while subject is at +x (90 deg to the left/port in atan2(dx, dz))
    speed: 0,
    bearing: 'unruly',
    phase: 0.4,
    timeSeconds: 1.2,
    stage,
    alarmLevel: 0.3,
  });
  assert.ok(mob.headYaw > 0.25, 'onlooker turns head toward focal actor');
  assert.ok(mob.shoulderYaw > 0.08, 'onlooker turns shoulders partially toward focal actor');
  assert.ok(mob.jeer > 0.1, 'mob member exhibits localized agitation');

  const guard = sampleCrowdAttention({
    x: 0,
    z: 5,
    yaw: 0,
    speed: 0,
    bearing: 'cordon',
    phase: 1.1,
    timeSeconds: 1.2,
    stage,
    alarmLevel: 0.2,
  });
  assert.ok(guard.brace > 0.2, 'cordon guard braces stance near active stage');

  const calm = sampleCrowdAttention({ x: 0, z: 6, yaw: 0, speed: 0, phase: 0.4, timeSeconds: 1.2, stage, alarmLevel: 0.3 });
  assert.equal(calm.jeer, 0, 'a calm onlooker does not jeer');
  assert.equal(calm.brace, 0, 'nor brace');
  assert.ok(calm.trunkLean < 0, 'but flinches back from an alarm');

  const busy = sampleCrowdAttention({
    x: 0,
    z: 6,
    yaw: 0,
    speed: 0,
    bearing: 'unruly',
    busy: true,
    phase: 0.4,
    timeSeconds: 1.2,
    stage,
    alarmLevel: 0.3,
  });
  assert.deepEqual([busy.headYaw, busy.jeer, busy.trunkLean], [0, 0, 0], 'someone busy looks nowhere');
});
