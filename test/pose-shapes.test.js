import assert from 'node:assert/strict';
import test from 'node:test';
import { Quaternion, Vector3 } from 'three';
import { people, pipeline, play, world } from './figure-stage.js';
import { FIGURE_POSES } from '../motion/bodies/figure-pose-table.js';
import { setFigurePose } from '../motion/bodies/figure-support.js';
import { handHoldOf, poseShapeAt } from '../motion/people/pose-shapes.js';
import { postureOf, postureUnderWay } from '../motion/people/posture-change.js';

test('a body told from its pose has its head, hips and shoulders where the posed figure has them', () => {
  const person = people();
  const seats = { sit: [null, 0.3, 0.8] };
  for (const pose of Object.keys(FIGURE_POSES)) {
    for (const seat of seats[pose] ?? [null]) {
      const { clock, motion } = pipeline(),
        a = person(undefined, { x: 0, z: 0, yaw: 0 });
      setFigurePose(a, pose);
      if (seat !== null) a.seat = { y: seat, table: 0, foot: 0, sp: a.space };
      play(motion, [a], 4.4, clock);
      const shape = poseShapeAt(a, pose, 1, 0.2, seat);
      for (const [part, bone] of [
        ['head', a.head],
        ['chest', a.chest],
        ['hips', a.pelvis],
        ['left', a.armL],
        ['right', a.armR],
      ]) {
        const at = world(bone),
          off = Math.hypot(at.x - shape[part][0], at.y - shape[part][1], at.z - shape[part][2]);
        // a blow swings the trunk well away from where it rests
        assert.ok(off < (pose === 'strike' ? 0.7 : 0.16), `${pose} ${seat ?? ''} ${part}: ${off.toFixed(2)} m off`);
      }
    }
  }
});

test('a body told from its change of posture is where the figure is as it gets up, sits down and kneels', () => {
  const person = people();
  for (const [from, to] of [
    ['sit', 'idle'],
    ['kneel', 'idle'],
    ['rest', 'idle'],
    ['idle', 'kneel'],
    ['idle', 'sit'],
  ]) {
    const { clock, motion } = pipeline(),
      a = person(undefined, { x: 0, z: 0, yaw: 0 }),
      seated = from === 'sit' || to === 'sit';
    if (seated) a.seat = { y: 0.45, table: 0, foot: 0, sp: a.space };
    setFigurePose(a, from);
    play(motion, [a], 4, clock);
    setFigurePose(a, to, 'rise');
    for (let t = 0.2; t < 4; t += 0.2) {
      play(motion, [a], 0.2, clock);
      const { share, lean, ahead } = postureUnderWay(postureOf(from), postureOf(to), t),
        [was, will] = [from, to].map(pose => poseShapeAt(a, pose, 1, 0.2, seated ? 0.45 : null)),
        [hips, head] = ['hips', 'head'].map(part => was[part].map((v, k) => v + (will[part][k] - v) * share)),
        up = head[1] - hips[1],
        on = head[2] - hips[2],
        told = [hips[1] + up * Math.cos(lean) - on * Math.sin(lean), hips[2] + ahead + on * Math.cos(lean) + up * Math.sin(lean)],
        is = world(a.head),
        off = Math.hypot(is.y - told[0], is.z - told[1]);
      assert.ok(off < 0.14, `${from} to ${to}, the head after ${t.toFixed(1)} s: ${off.toFixed(2)} m off`);
    }
  }
});

test('the hands of a body told from its pose hold a thing where and as the posed figure holds it', () => {
  const person = people();
  for (const pose of Object.keys(FIGURE_POSES)) {
    if (pose === 'strike') continue; // a blow swings them
    const { clock, motion } = pipeline(),
      a = person(undefined, { x: 0, z: 0, yaw: 0.4 }),
      gestures = pose.endsWith('talk');
    setFigurePose(a, pose);
    a.carryingProp = true;
    play(motion, [a], 4.4, clock);
    const shape = poseShapeAt(a, pose);
    for (const [part, left] of [
      ['rightHand', false],
      ['leftHand', true],
    ]) {
      const off = motionOff(motion, a, left, shape[part]);
      assert.ok(off < (gestures ? 0.5 : 0.2), `${pose} ${part}: ${off.toFixed(2)} m off`);
    }
    const told = new Quaternion()
        .setFromAxisAngle(new Vector3(0, 1, 0), a.yaw)
        .multiply(new Quaternion(...handHoldOf(pose).turn).normalize()),
      turned = told.angleTo(a.handR.getWorldQuaternion(new Quaternion()));
    assert.ok(turned < (gestures ? 1.6 : 0.5), `${pose}: the wrist turned ${turned.toFixed(2)} from it`);
  }
});

function motionOff(motion, a, left, [x, y, z]) {
  a.group.updateWorldMatrix(true, true);
  return motion.inHand(a, 0.014, new Vector3(), left).distanceTo(new Vector3(x, y, z));
}
