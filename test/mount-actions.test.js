import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HORSE_BUCK_SECONDS,
  HORSE_REAR_SECONDS,
  HORSE_SHY_SECONDS,
  HORSE_STAMP_SECONDS,
  HORSE_TOSS_SECONDS,
  SCENE_HORSE_IDLE,
} from '../motion/animals/horse-action.js';
import { createMountActions } from '../motion/people/mount-actions.js';
import { BONE } from '../motion/animals/quadruped-rig.js';

const horse = () => {
  const bones = [];
  bones[BONE.crest] = { position: { clone: () => ({}), copy() {} }, quaternion: { clone: () => ({}), copy() {} }, scale: { clone: () => ({}), copy() {} }, userData: {} }; // prettier-ignore
  return { H: { rig: { bones, leg: 1 }, mesh: {} }, x: 0, z: 0, yaw: 0 };
};
const rider = () => {
  const mount = horse();
  return { inScene: true, mount, x: 0, z: 0, yaw: 0, fwd: 2, turn: NaN, spin: 0, move: { x1: 0, z1: 9 } };
};

test('a buck, a toss and a stamp pass over the way a horse is going, and end by themselves', () => {
  const actions = createMountActions({ ground: () => 0 });
  for (const [kind, seconds] of [
    ['buck', HORSE_BUCK_SECONDS],
    ['toss', HORSE_TOSS_SECONDS],
    ['stamp', HORSE_STAMP_SECONDS],
    ['shy', HORSE_SHY_SECONDS],
    ['rear', HORSE_REAR_SECONDS],
  ]) {
    const actor = rider(),
      { mount, move } = actor;
    assert.equal(actions.cue(actor, kind), true);
    assert.equal(actor.move, kind === 'rear' ? null : move, `${kind} and the ride under way`);
    actions.travel(actor, seconds * 0.5);
    assert.equal(actions.actionOf(actor, mount).kind, kind);
    actions.travel(actor, seconds * 0.6);
    assert.equal(actions.actionOf(actor, mount), SCENE_HORSE_IDLE);
  }
});

test('a horse is not told what it cannot do', () => {
  const actions = createMountActions({ ground: () => 0 });
  assert.equal(actions.cue(rider(), 'toString'), false);
  assert.equal(actions.cue(rider(), 'dance'), false);
  assert.equal(actions.cue({ inScene: true }, 'buck'), false);
});
