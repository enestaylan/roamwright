import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bone, Vector3 } from 'three';
import { FOREARM, SHOULDERS, UPPER_ARM } from '../geometry/bodies/figure-bones.js';
import { PERSON_SKELETON, bindBody } from '../geometry/bodies/skeleton.js';
import { carriedToday } from '../geometry/people/carried-today.js';
import { CROWD_BONE_OF, CROWD_CHEST } from '../geometry/people/crowd-weld.js';
import { todaysCrowd } from '../geometry/people/crowd-today.js';
import { SNAP_MANNERS, snapPose } from '../motion/crowds/crowd-today-poses.js';
import { CRADLED, sidesOf } from '../motion/people/hand-grasp.js';

const boundsOf = things => {
  const { position } = carriedToday(things, 0.2, 0, [0.03, 1.66, 0.09]),
    box = { least: [9, 9, 9], most: [-9, -9, -9] };
  position.forEach((value, i) => {
    box.least[i % 3] = Math.min(box.least[i % 3], value);
    box.most[i % 3] = Math.max(box.most[i % 3], value);
  });
  return box;
};

test('a costume head covers the face and stands as high as its ears', () => {
  const [round, long, none] = ['round', 'long', 'none'].map(ears => boundsOf([['plush head', 0x3366aa, { ears }]]));
  for (const { least, most } of [round, long, none]) assert.ok(least[1] < 1.56 && most[2] > 0.15 && most[0] > 0.18);
  assert.ok(long.most[1] > round.most[1] + 0.1 && round.most[1] > none.most[1] + 0.005, 'the ears stand on it');
  const large = boundsOf([['plush head', 0x3366aa, { ears: 'none', large: 1.3 }]]);
  assert.ok(large.most[0] > none.most[0] * 1.25);
  assert.throws(() => carriedToday([['plush head', 0, { ears: 'wings' }]], 0.2), /Unknown ears/);
});

test('a character is worn only by who plays it, and keeps the skin it is told', () => {
  const statue = { name: 'statue', does: ['stand'], skin: 0x99a0a8, wears: [], has: [] },
    { byRole, looks, pickSkinHair } = todaysCrowd({ characters: [statue], city: 'american' });
  assert.deepEqual([...new Set(byRole.stand)], ['statue']);
  assert.ok(!byRole.walk.includes('statue') && !byRole.other.includes('statue'));
  assert.ok(byRole.snap.length > 0, 'who has a telephone may take a picture');
  const pick = (i, salt, list) => list[(i * salt) % list.length];
  assert.equal(
    pickSkinHair(
      null,
      null,
      3,
      pick,
      looks.findIndex(([name]) => name === 'statue'),
    )[0],
    0x99a0a8,
  );
});

test('who takes a picture has the telephone before the eyes, upright and facing them', () => {
  const bones = Array.from({ length: Math.max(17, CROWD_CHEST + 1) }, () => new Bone()),
    [arm, forearm, hand] = [bones[4], bones[5], bones[14]],
    [through, , along] = sidesOf(CRADLED),
    turned = ([u, v, z]) => new Vector3(-u, v, z).transformDirection(hand.matrixWorld);
  arm.position.set(0.2, SHOULDERS, 0);
  forearm.position.y = -UPPER_ARM;
  hand.position.y = -FOREARM;
  arm.add(forearm);
  forearm.add(hand);
  let aimed = 0;
  for (let t = 0; t < 40; t += 0.25) {
    snapPose(
      bindBody(PERSON_SKELETON, name => bones[CROWD_BONE_OF[name]]),
      t,
      2,
      0,
      'eyes',
    );
    arm.updateMatrixWorld(true);
    const { at } = CRADLED,
      held = hand.localToWorld(new Vector3(-at[0], at[1] + UPPER_ARM + FOREARM, at[2])),
      toEyes = new Vector3(0, 1.62, 0.1).sub(held);
    if (held.y < 1.5) continue;
    aimed++;
    assert.ok(toEyes.length() < 0.5 && toEyes.normalize().dot(turned(through)) > 0.9 && turned(along).y > 0.9);
  }
  assert.ok(aimed > 80, `${aimed} of 160`);
});

test('no two who take a picture hold still in one pose, and one may do it from a knee', () => {
  const poseOf = (own, manner) => {
    const bones = Array.from({ length: Math.max(17, CROWD_CHEST + 1) }, () => new Bone()),
      body = bindBody(PERSON_SKELETON, name => bones[CROWD_BONE_OF[name]]);
    snapPose(body, 9, own, 0.4, manner);
    return bones.map(({ rotation }) => [rotation.x, rotation.y, rotation.z].map(n => n.toFixed(2)).join()).join(';');
  };
  assert.equal(new Set([1, 2, 3, 4, 5, 6].map(own => poseOf(own))).size, 6);
  assert.equal(new Set(SNAP_MANNERS.filter(manner => manner !== 'knee').map(manner => poseOf(2, manner))).size, SNAP_MANNERS.length - 1);
});
