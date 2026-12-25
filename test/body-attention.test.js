import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBodyAttention } from '../index.js';

const DT = 1 / 60;
function listener(yaw) {
  const a = { kind: 'human', inScene: true, pose: 'idle', x: 0, z: 0, yaw, turn: NaN, seed: 0.4, act: null, move: null },
    look = { bearing: NaN, sudden: false },
    follow = createBodyAttention({ gaze: { on: true, scene: 1 }, hash: () => 0.5 }),
    pass = seconds => {
      for (let t = 0; t < seconds; t += DT) {
        follow(a, 0, look, DT);
        if (!Number.isNaN(a.turn)) ((a.yaw = a.turn), (a.turn = NaN));
      }
    };
  return { a, look, pass };
}

test('whoever is set down in a chair faces as the chair does, not as they last stood', () => {
  for (const [far, chair] of [
    [4, Math.PI],
    [0.8, 0.1],
    [0, 2],
  ]) {
    const { a, pass } = listener(0);
    pass(1);
    a.x += far;
    a.yaw = chair;
    a.pose = 'sit';
    pass(2);
    assert.equal(a.yaw, chair, `${far} m away`);
  }
});

test('whoever turned to a voice and is then seated somewhere else keeps no turn of it', () => {
  const { a, look, pass } = listener(0);
  look.bearing = 1.2;
  pass(1);
  for (let n = 0; n < 400 && Math.abs(a.yaw) < 0.2; n++) pass(DT);
  assert.ok(Math.abs(a.yaw) >= 0.2, 'the body followed the head');
  a.z = 5;
  a.yaw = 3;
  pass(DT);
  assert.equal(a.yaw, 3);
  a.pose = 'sit';
  pass(2);
  assert.equal(a.yaw, 3);
});

test('whoever sits down where they turned to a voice faces as the script had them again', () => {
  const { a, look, pass } = listener(0);
  look.bearing = 1.2;
  pass(1);
  for (let n = 0; n < 400 && Math.abs(a.yaw) < 0.2; n++) pass(DT);
  a.pose = 'sit';
  pass(1);
  assert.equal(a.yaw, 0);
});
