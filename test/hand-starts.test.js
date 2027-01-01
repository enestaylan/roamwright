// A hand that hangs still gathers its speed: no pose, gesture or act sets it off at once, at 60 frames a second or at 30.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { gatherSpeed } from '../motion/bodies/action-dynamics.js';
import { startAct } from '../motion/people/figure-acts.js';
import { createLimbEase } from '../index.js';
import { LOOK, people, pipeline, world } from './figure-stage.js';

const STILL = 0.15, // metres a second: a hand slower than this is at rest,
  ABRUPT = 1.6; // and one that goes faster than this in the next frame set off at once
const person = people();

/** The fastest a hand goes in the frame after it was still, as `change` comes over someone in a pose. */
function quickestStart(fps, pose, change) {
  const { motion, clock } = pipeline(),
    limbs = createLimbEase(),
    dt = 1 / fps,
    a = person(LOOK, { seed: 0.37 }),
    hands = ['handL', 'handR'].map(joint => ({ joint, last: new Vector3(), now: new Vector3(), pace: 0 }));
  Object.assign(a, { id: 'someone', active: true, pose });
  let most = 0;
  for (let s = 0; s < 4.5 * fps; s++) {
    clock.t += dt;
    limbs.begin(dt);
    if (s === 2.5 * fps) change(a);
    motion.travel(a, dt);
    motion.poseActor(a, 0, dt, clock.t);
    motion.applyActorLinks(dt);
    limbs.posed(a);
    limbs.ease(a, dt);
    for (const hand of hands) {
      const pace = world(a[hand.joint], hand.now).distanceTo(hand.last) / dt;
      if (s > 2.3 * fps && hand.pace < STILL) most = Math.max(most, pace);
      hand.pace = pace;
      hand.last.copy(hand.now);
    }
  }
  a.group.removeFromParent();
  return most;
}

// what set a hand off the quickest: a gesture dropped with its lean as a body sits, arms let go, a knee left, a sudden fright
const POSES = ['warm>sit', 'carry>sittalk', 'fold>rest', 'kneel>warm', 'kneel>reach', 'idle>cower', 'listen>search', 'cower>sit', 'talk>carry', 'guard>fold', 'sit>idle', 'rest>point']; // prettier-ignore
const ACTS = ['fold+letFall', 'talk+cheer', 'idle+seize'];

for (const fps of [60, 30])
  test(`no change of pose and no act sets a still hand off at once, at ${fps} frames a second`, () => {
    for (const change of POSES) {
      const [from, to] = change.split('>'),
        most = quickestStart(fps, from, a => (a.pose = to));
      assert.ok(most < ABRUPT, `${change}: from rest to ${most.toFixed(2)} m/s in a frame`);
    }
    for (const change of ACTS) {
      const [pose, act] = change.split('+'),
        most = quickestStart(fps, pose, a => startAct(a, act));
      assert.ok(most < ABRUPT, `${change}: from rest to ${most.toFixed(2)} m/s in a frame`);
    }
  });

test('the hands of someone who has searched low down come away easily, the trunk that carries them too', () => {
  const most = quickestStart(60, 'search', a => (a.pose = 'idle'));
  assert.ok(most < 0.4, `from rest to ${most.toFixed(2)} m/s in a frame`);
});

for (const fps of [60, 30])
  test(`a discharge gathers speed through the caster's arms at ${fps} frames a second`, () => {
    const { motion, clock } = pipeline(),
      dt = 1 / fps,
      casters = [person(LOOK, { seed: 0.37 }), person(LOOK, { seed: 0.37 })];
    for (const a of casters) Object.assign(a, { active: true, pose: 'cast' });
    // The casting gesture is already moving. Compare it with the same figure and pose without the kick.
    for (let frame = 0; frame <= fps; frame++) {
      clock.t += dt;
      if (frame === fps) casters[1].recoil = 1;
      for (const a of casters) {
        motion.travel(a, dt);
        motion.poseActor(a, 0, dt, clock.t);
      }
    }
    const gains = ['handL', 'handR'].map(hand => {
      const [without, withRecoil] = casters.map(a => world(a[hand], new Vector3()));
      return [hand, without.distanceTo(withRecoil) / dt];
    });
    for (const a of casters) a.group.removeFromParent();
    for (const [hand, added] of gains) assert.ok(added < ABRUPT, `${hand} gains ${added.toFixed(2)} m/s from the kick in one frame`);
  });

test('a limb gathers speed with the speed it has, brakes freely, and turns back only from standstill', () => {
  const dt = 1 / 60;
  assert.ok(gatherSpeed(400, 0, dt) < 15);
  assert.ok(gatherSpeed(400, 4, dt) > 5 * gatherSpeed(400, 0, dt));
  assert.equal(gatherSpeed(3, 0, dt), 3);
  assert.equal(gatherSpeed(-100, 4, dt), -100);
  const back = 0.5 + gatherSpeed(-900, 0.5, dt) * dt;
  assert.ok(back < 0 && back > -0.3, `it turns back at ${back} rad/s`);
});
