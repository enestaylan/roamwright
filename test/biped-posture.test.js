import assert from 'node:assert/strict';
import test from 'node:test';
import {
  naturalEyelidClosure,
  restingPostureDrift,
  solveGarmentDrape,
  solveListenerPosture,
  solvePostureTransition,
} from '../motion/people/biped-posture.js';
import { solveRecumbentSlope, stepAhead } from '../motion/people/biped-lie-ground.js';

const LYING = { x: 0, z: 0, yaw: 0, fall: 1 },
  UPRIGHT = { seated: 0, kneeling: 0, lie: 0, fall: 1, go: 0, robe: false },
  CALM = { threatAge: -1, threatYaw: 0, threat: 0 };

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
  const sloped = solveRecumbentSlope((x, z) => -0.25 * z, LYING, 1.7, 0.35, {});
  assert.ok(sloped.pitch > 0.15);
  assert.equal(sloped.roll, 0);
});

test('a body on a plain slope lies along it: neither end lifted off it, the legs straight, up the slope or down it', () => {
  for (const slope of [0.3, -0.3, 0.6])
    for (const fall of [1, -1]) {
      const ground = (x, z) => -slope * z * fall,
        lie = solveRecumbentSlope(ground, { ...LYING, fall }, 1.7, 0.35, {});
      assert.ok(Math.abs(lie.baseY) < 1e-9, `slope ${slope} fall ${fall}: feet raised ${lie.baseY}`);
      assert.ok(Math.abs(lie.legDrop) < 1e-9, `slope ${slope} fall ${fall}: legs bent ${lie.legDrop}`);
      assert.ok(Math.abs(lie.pitch - Math.atan(slope)) < 1e-9, `slope ${slope} fall ${fall}: pitched ${lie.pitch}`);
    }
  // over the brow of a mound the body still rests on its hips and chest, the legs bent down to the ground
  const mound = (x, z) => -Math.abs(z + 0.8) * 0.4,
    brow = solveRecumbentSlope(mound, LYING, 1.7, 0.35, {}),
    lift = brow.baseY - mound(0, 0);
  assert.ok(lift > 0.05 && brow.legDrop > 0.05, `over a brow: raised ${lift}, legs ${brow.legDrop}`);
});

test('biped posture drift, listener shares and garment drape accept caller scales and drape config', () => {
  const calm = restingPostureDrift(5.2, 0.5, 'custom', {}, { custom: { body: 0.5, hand: 0 } });
  const lively = restingPostureDrift(5.2, 0.5, 'custom', {}, { custom: { body: 1, hand: 1 } });
  assert.ok(Math.abs(lively.trunkTwist / calm.trunkTwist - 2) < 1e-9);
  assert.equal(Math.abs(calm.handLeftForward), 0);

  const attentive = solveListenerPosture({ headYaw: 0.5, seed: 0.5 }, 'guard', CALM, {}, { guard: [0.5, 0.5] });
  assert.ok(Math.abs(attentive.trunkTwist - 0.25) < 1e-9);

  const heavy = solveGarmentDrape({ ...UPRIGHT, seated: 1 }, {}, { cloakSeated: 0.3, capeSpreadSeated: 0.25 });
  assert.ok(Math.abs(heavy.cloakPitch - 0.3) < 1e-9);
  assert.ok(Math.abs(heavy.capeSpread - 0.25) < 1e-9);
});

test('a wall or a ledge under a lying body is a step, not a slope: the body keeps to ground it could rest on', () => {
  // flat ground, and the top of a wall standing three metres up a metre behind the origin
  const wall = (x, z) => (z <= -1 ? 3 : 0);
  const towards = solveRecumbentSlope(wall, LYING, 1.7, 0.35, {});
  assert.ok(Math.abs(towards.pitch) < 1e-9, `lying towards the wall: pitched ${towards.pitch}`);
  assert.ok(Math.abs(towards.baseY) < 0.05, `lying towards the wall: raised ${towards.baseY}`);
  assert.equal(solveRecumbentSlope(wall, { ...LYING, fall: -1 }, 1.7, 0.35, {}).pitch, 0, 'lying away from it: flat');
  // the edge of a floor behind the origin: the body keeps to the floor and does not hang down over the drop
  const edge = solveRecumbentSlope((x, z) => (z <= -1 ? -40 : 0), LYING, 1.7, 0.35, {});
  assert.ok(Math.abs(edge.pitch) < 1e-9 && Math.abs(edge.baseY) < 0.05, `over an edge: pitched ${edge.pitch}, moved ${edge.baseY}`);
  // a wall the body lies along, on one side of it
  const beside = (x, z) => (x >= 0.5 ? 3 : 0);
  assert.equal(solveRecumbentSlope(beside, LYING, 1.7, 0.35, {}).roll, 0, 'not rolled up the wall at its side');
  // ground a body could rest on is followed as it always was: slopes to forty-five degrees, and a stair
  for (const slope of [0.25, 0.577, 1]) {
    const onSlope = solveRecumbentSlope((x, z) => -slope * z, LYING, 1.7, 0.35, {});
    assert.ok(Math.abs(onSlope.pitch - Math.atan(slope)) < 0.02, `slope ${slope}: pitched ${onSlope.pitch}`);
  }
  const stair = solveRecumbentSlope((x, z) => 0.18 * Math.ceil(-z / 0.3), LYING, 1.7, 0.35, {});
  assert.ok(stair.pitch > 0.4, `a stair is climbed: pitched ${stair.pitch}`);
  // and where a step lies is told apart from where it does not
  assert.equal(stepAhead(wall, LYING, 1.7), true, "a wall within a body's length behind");
  assert.equal(stepAhead(wall, { ...LYING, fall: -1 }, 1.7), false, 'nothing ahead');
  assert.equal(stepAhead(beside, LYING, 1.7), false, 'a wall at the side is not under the body');
  assert.equal(
    stepAhead((x, z) => -z, LYING, 1.7),
    false,
    'a slope is not a step',
  );
});
