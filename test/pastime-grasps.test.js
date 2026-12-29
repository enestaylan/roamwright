import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HAND_L, HAND_R, SHOULDERS } from '../geometry/bodies/figure-bones.js';
import { todaysBodies } from '../geometry/people/crowd-today.js';
import { crowdJoint } from '../geometry/people/crowd-weld.js';
import { cradlePose, sidesOf } from '../motion/people/hand-grasp.js';
import { handOf } from '../motion/people/figure-fingers.js';
import { GRASPS, fingersAbout, handAt } from '../motion/people/pastime-grasps.js';
import { AT_REST, PASTIMES } from '../motion/people/pastimes.js';
import { personToday } from './posed-people.js';

const person = personToday(todaysBodies(), 'tee'),
  hand = handOf(),
  endOf = (pose, chain) => {
    const thumb = chain === hand.fingers,
      first = thumb ? hand.thumb : chain * hand.each;
    let at = hand.root[chain];
    for (let i = 0; i < 3; i++) at = at.map((v, x) => v + pose.way[(first + i) * 3 + x] * hand.length[first + i]);
    return at;
  };

test('whatever is held has a place, however its owner rests, at a table and away from one', () => {
  for (const focus of AT_REST)
    for (const at of PASTIMES)
      for (const table of [0, 0.74]) {
        person.pose({ focus, at, table, ph: 0.02, t: 3 });
        const lays = person.held();
        if (lays?.kind) assert.ok(lays.m.every(Number.isFinite), `${focus} ${at}: ${lays.kind}`);
        if (lays?.also) assert.ok(lays.n.every(Number.isFinite), `${focus} ${at}: ${lays.also}`);
      }
});

test('a flat thing has the fingers under it and the thumb on it, and neither in it', () => {
  for (const [name, { lies }] of Object.entries(GRASPS)) {
    if (!lies) continue;
    const pose = cradlePose(hand, lies),
      [through] = sidesOf(lies),
      above = at => at.reduce((sum, v, k) => sum + (v - lies.at[k]) * through[k], 0) - lies.size[0] / 2,
      thumb = above(endOf(pose, hand.fingers));
    assert.ok(thumb > 0.004 && thumb < 0.02, `${name}: the thumb's end is ${(thumb * 1000).toFixed()} mm over it`);
    if (name !== 'phone') for (let f = 0; f < hand.fingers; f++) assert.ok(-above(endOf(pose, f)) > lies.size[0], `${name}: finger ${f}`);
  }
});

test('both hands are at the edges of the book that is read', () => {
  for (const focus of ['sit', 'ground', 'cross', 'lie', 'lean']) {
    person.pose({ focus, at: 'read', ph: 0.02, t: 3 });
    const { m } = person.held();
    for (const [bone, side] of [
      [HAND_L, 1],
      [HAND_R, -1], // (people are drawn mirrored)
    ]) {
      // where that half of the book is in the hand that holds it
      const { lies } = GRASPS.page,
        half = person.placed(crowdJoint(bone), [side * (person.armsAt - lies.at[0]), SHOULDERS + lies.at[1], lies.at[2]]),
        [x, y, z] = [0, 1, 2].map(k => half[k] - m[9 + k]),
        across = Math.abs(x * m[0] + y * m[1] + z * m[2]);
      assert.ok(
        Math.abs(across - 0.07) < 0.01 && Math.hypot(x, y, z) < 0.085,
        `${focus}: ${[across, Math.hypot(x, y, z)].map(v => v.toFixed(3))}`,
      );
    }
  }
});

test('a hand goes to where the thing is, and each grasp has fingers of its own', () => {
  const upright = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] },
    [low, high] = [1, 1.2].map(y => handAt(GRASPS.phone, { at: [0, y, 0.3], ...upright }).at[1]);
  assert.ok(Math.abs(high - low - 0.2) < 1e-9);
  const poses = Object.values(GRASPS).map(grasp => fingersAbout(hand, grasp, 0.3).way.join());
  assert.ok(new Set(poses).size >= poses.length - 1); // (the keys and a table lie nearly alike)
});
