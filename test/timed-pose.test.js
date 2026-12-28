// What moves as its scene's seconds go by (motion/machines/timed-pose.js), a thing held between two places (motion/machines/held-between.js)
// and people who talk round a fire (motion/people/fireside-talk.js).
import assert from 'node:assert/strict';
import test from 'node:test';
import { Object3D, Vector3 } from 'three';
import { settleToTalk, talkInTurn } from '../motion/people/fireside-talk.js';
import { layBetween } from '../motion/machines/held-between.js';
import { createTimedPose, timedNumber } from '../motion/machines/timed-pose.js';

const near = (a, b, off = 1e-9) => assert.ok(Math.abs(a - b) <= off, `${a} is not ${b}`);

test('a number is told by rows, a pace, a beginning anew, a sway and other numbers', () => {
  const rows = [
    [2, 10],
    [4, 20],
    [6, 0, 'gathers'],
    [8, 4, 'even'],
  ];
  assert.deepEqual(
    [0, 2, 3, 4, 5, 7, 9].map(t => timedNumber(rows, t)),
    [10, 10, 15, 20, 15, 2, 4],
  );
  near(timedNumber({ at: 19, pace: -4, every: 2, ahead: 0.5 }, 3), 19 - 4 * 1.5);
  near(timedNumber({ at: 1, sways: [0.2, 3, 0.4] }, 2), 1 + 0.2 * Math.sin(6.4));
  near(timedNumber({ at: 2, times: rows, plus: { pace: 1 } }, 3), 2 * 15 + 3);
  assert.throws(
    () =>
      timedNumber(
        [
          [0, 1],
          [1, 2, 'slowly'],
        ],
        0.5,
      ),
    /not "slowly"/,
  );
});

test('what is flung comes down where it is told, by its weight', () => {
  const hop = [
    [0, 0],
    [1, 0, 'flung'],
  ];
  near(timedNumber(hop, 0.5), 9.81 / 8, 0.01);
  near(timedNumber(hop, 1), 0);
});

test('a thing goes where it is told, over the ground, and is left alone while it is not seen', () => {
  const stone = new Object3D(),
    pose = createTimedPose(stone, { y: 1, x: { pace: 2 }, size: 3, shown: [1, 5] }, { x: 100, y: 0, z: 7 }, x => x / 10);
  assert.equal(pose(0), false);
  assert.deepEqual(stone.position.toArray(), [0, 0, 0]);
  assert.equal(pose(2), true);
  near(stone.position.x, 104);
  near(stone.position.y, 11.4);
  assert.equal(stone.position.z, 0, 'what is not told stays');
  assert.deepEqual(stone.scale.toArray(), [3, 3, 3]);
  assert.throws(() => createTimedPose(stone, { spin: 1 }), /not "spin"/);
});

test('tongs lie from the thing they hold to the hand, as long as it is told', () => {
  const tongs = new Object3D();
  assert.equal(layBetween(tongs, new Vector3(1, 0, 0), new Vector3(1, 0, 2), { long: 0.5 }), 2);
  const far = new Vector3(0, 1, 0).applyQuaternion(tongs.quaternion).multiply(new Vector3(1, 1, 1));
  near(far.z, 1);
  near(tongs.scale.y, 4);
  layBetween(tongs, new Vector3(), new Vector3(0, 0, 2), { long: 0.5, most: 1 });
  near(tongs.scale.y, 2);
});

test('those who sit in a round raise a hand one after another, and look about', () => {
  const part = () => new Object3D(),
    sitter = () => ({ group: part(), head: part(), chest: part(), armL: part(), armR: part(), foreL: part(), foreR: part() }),
    [one, other] = [sitter(), sitter()];
  settleToTalk(one, { yaw: 1 });
  assert.equal(one.group.rotation.y, 1);
  talkInTurn(one, 0);
  talkInTurn(other, 0, { phase: Math.PI });
  assert.ok(one.foreR.rotation.x < -0.9, 'the one whose turn it is');
  near(other.foreR.rotation.x, -0.16);
  talkInTurn(one, 2);
  assert.ok(one.head.rotation.y > 0.3);
});
