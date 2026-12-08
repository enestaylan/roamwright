import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { BONE } from '../motion/quadruped.js';
import { advanceHorsePath, poseHorseAction } from '../motion/horse-action.js';
import { createMountActions } from '../motion/mount-actions.js';
import { horseUnderRider, standHorse } from '../motion/figure-mount.js';
import { horsePose } from '../motion/animal-bearing.js';
import { rigHorse } from '../rendering/animal-horse-figure.js';

const FRAME = 1 / 60;
const gait = {
  leg: 1,
  seed: 30,
  yawRate: 0,
  joints: [[0, 1.2, 0]],
  legs: [{ fz: 0.5 }, { fz: 0.5 }, { fz: -0.7 }, { fz: -0.7 }],
};
function manner() {
  return { dy: 0, dz: 0, pitch: 0, roll: 0, legs: Array.from({ length: 4 }, () => ({ w: 0 })) };
}

test('a rear lifts the forefeet over planted hinds and lowers again', () => {
  const atTop = manner();
  poseHorseAction(atTop, gait, { kind: 'rear', time: 1 }, 0, 1);
  assert.ok(atTop.pitch < -0.7);
  assert.ok(atTop.dz < 0);
  assert.ok(atTop.legs[0].y > 0.8 && atTop.legs[1].y > 0.7);
  assert.equal(atTop.legs[2].w + atTop.legs[3].w, 0);
  const atEnd = manner();
  poseHorseAction(atEnd, gait, { kind: 'rear', time: 2.1 }, 0, 1);
  assert.equal(Math.abs(atEnd.pitch), 0);
  assert.equal(atEnd.legs[0].w, 0);
});

test('the skinned hind hooves support the horse through a rear', () => {
  const horse = rigHorse(null, 0x6a4a32, undefined, true, 'riding', true, [0, 0]);
  horse.rig.seed = 30;
  for (let i = 0; i <= 60; i++) horsePose(horse, FRAME, i * FRAME, 0, null, null, { kind: 'rear', time: i * FRAME });
  horse.mesh.updateMatrixWorld(true);
  const heights = horse.rig.legs.map(leg => {
    const index = leg.bone + 3,
      joint = horse.rig.joints[index];
    return horse.rig.bones[index].localToWorld(new THREE.Vector3(leg.fx - joint[0], -joint[1], leg.fz - joint[2])).y;
  });
  assert.ok(heights[0] > 0.8 && heights[1] > 0.8);
  assert.ok(Math.abs(heights[2]) < 0.04 && Math.abs(heights[3]) < 0.04);
});

test('the forelegs buckle ahead of the hindquarters and a stamp lifts one hoof', () => {
  const knees = manner();
  poseHorseAction(knees, gait, { kind: 'founder', time: 0.65 }, 0, 1);
  assert.equal(knees.legs[0].w + knees.legs[1].w, 2);
  assert.equal(knees.legs[2].w + knees.legs[3].w, 0);
  assert.ok(knees.pitch > 0);
  const side = manner();
  poseHorseAction(side, gait, { kind: 'founder', time: 1.6 }, 0, 1);
  assert.equal(side.legs[2].w + side.legs[3].w, 2);
  assert.ok(side.dy < knees.dy);
  const stamp = manner();
  poseHorseAction(stamp, gait, { kind: 'stamp', time: 0.25 }, 0, 1);
  assert.ok(stamp.legs[0].y > 0.2);
  assert.equal(stamp.legs[0].w + stamp.legs[1].w + stamp.legs[2].w + stamp.legs[3].w, 1);
});

test('the resting founder leaves its hooves clear of the barrel and above the ground', () => {
  const actions = createMountActions({ ground: () => 0, standHorse }),
    actor = rider(),
    horse = actor.mount;
  actor.group.remove(horse.H.mesh);
  actor.group.position.y = actor.fwd = 0;
  horse.H = rigHorse(null, 0x6a4a32, undefined, true, 'riding', true, [0, 0]);
  actor.group.add(horse.H.mesh);
  horse.H.rig.seed = 30;
  actions.cue(actor, 'founder');
  for (let i = 0; i < 150; i++) {
    actions.travel(actor, FRAME);
    horsePose(horse.H, FRAME, i * FRAME, 0, null, null, actions.actionOf(actor, horse));
  }
  const rig = horse.H.rig,
    toe = new THREE.Vector3(),
    barrelX = rig.bones[BONE.root].getWorldPosition(toe).x;
  for (const leg of rig.legs) {
    const index = leg.bone + 3,
      joint = rig.joints[index];
    rig.bones[index].localToWorld(toe.set(leg.fx - joint[0], -joint[1], leg.fz - joint[2]));
    assert.ok(barrelX - toe.x > rig.leg * 0.5);
    assert.ok(toe.y >= 0 && toe.y < 0.4);
  }
});

test('a bolt gains speed over successive strides and brakes to its mark', () => {
  const path = { x: 0, z: 0, yaw: 0, speed: 0, toX: 1, toZ: 28, pace: 10 };
  for (let i = 0; i < 60; i++) advanceHorsePath(path, FRAME, 3, 2.5);
  assert.ok(path.speed > 2.9 && path.speed <= 3);
  assert.ok(path.z > 1.45 && path.z < 1.6);
  for (let i = 0; i < 540; i++) advanceHorsePath(path, FRAME, 3, 2.5);
  assert.equal(path.speed, 0);
  assert.ok(Math.hypot(path.x - 1, path.z - 28) < 0.04);
});

function rider() {
  const scene = new THREE.Group(),
    group = new THREE.Group(),
    mesh = new THREE.Group(),
    bones = [];
  scene.add(group);
  group.add(mesh);
  group.position.y = 0.7;
  bones[BONE.crest] = new THREE.Bone();
  return {
    group,
    mount: { H: { mesh, rig: { leg: 1, bones } } },
    inScene: true,
    x: 0,
    z: 0,
    yaw: 0,
    fwd: 4,
    pose: 'idle',
  };
}

test('a led horse settles behind the walk when its leader looks back', () => {
  const hands = { closeHand() {}, openHand() {} },
    actions = createMountActions({ ground: () => 0, standHorse, hands }),
    actor = rider(),
    horse = actor.mount,
    leader = { x: 0, z: 1.45, yaw: 0, move: { x1: 0, z1: 5 } };
  actor.beside = horse;
  actor.mount = null;
  horse.x = -0.62;
  horse.z = horse.yaw = 0;
  assert.equal(actions.cue(actor, 'lead', { leader }), true);
  for (let i = 0; i < 120; i++) {
    leader.z += FRAME;
    actions.travel(actor, FRAME);
  }
  leader.move = null;
  leader.yaw = Math.PI;
  for (let i = 0; i < 120; i++) actions.travel(actor, FRAME);
  assert.ok(Math.abs(horse.z - (leader.z - 1.45)) < 0.04);
  assert.ok(Math.abs(horse.x + 0.62) < 0.04);
  leader.move = { x1: 0, z1: -5 };
  leader.z = horse.z + 0.7;
  const pivotZ = horse.z;
  for (let i = 0; i < 100; i++) actions.travel(actor, FRAME);
  assert.ok(Math.abs(horse.z - pivotZ) < 0.01);
  assert.ok(Math.cos(horse.yaw) < -0.98);
  for (let i = 0; i < 240; i++) {
    leader.z -= FRAME;
    actions.travel(actor, FRAME);
  }
  assert.ok(horse.z < pivotZ - 1.6);
  actions.reset(actor);
});

test('a mounted death can send the rider and horse on distinct paths', () => {
  const actions = createMountActions({ ground: () => 0, standHorse }),
    actor = rider(),
    horse = actor.mount;
  assert.equal(actions.cue(actor, 'throw', { z: 30 }), true);
  actions.travel(actor, FRAME);
  assert.equal(actor.mount, horse);
  actor.pose = 'dead';
  for (let i = 0; i < 12; i++) actions.travel(actor, FRAME);
  actions.placeRider(actor);
  assert.equal(actor.mount, null);
  assert.equal(actor.beside, horse);
  assert.ok(actor.x < -0.5 && actor.z > 0.79);
  assert.ok(actor.group.position.y < 0.7 && actor.group.position.y > 0.55);
  for (let i = 0; i < 110; i++) actions.travel(actor, FRAME);
  assert.ok(horse.z > actor.z + 5);
  assert.equal(actor.pose, 'dead');
  actions.reset(actor);
  assert.equal(actions.actionOf(actor, horse).kind, 'idle');
});

test('a body stays mounted while the horse bolts', () => {
  const actions = createMountActions({ ground: () => 0, standHorse }),
    actor = rider(),
    horse = actor.mount;
  actions.cue(actor, 'body', { z: 30 });
  assert.equal(actions.isCarriedBody(actor), false);
  actor.pose = 'dead';
  for (let i = 0; i < 60; i++) actions.travel(actor, FRAME);
  assert.equal(actor.mount, horse);
  assert.equal(actions.isCarriedBody(actor), true);
  assert.ok(actor.z > 5);
  actions.reset(actor);
  assert.equal(actions.isCarriedBody(actor), false);
});

test('a cloned crest bone keeps its own rest position and does not inherit the original cache', () => {
  const actions = createMountActions({ ground: () => 0, standHorse });
  const boneA = new THREE.Bone();
  boneA.position.set(1, 2, 3);
  const horseA = { x: 0, z: 0, H: { rig: { bones: { [BONE.crest]: boneA } } } };
  const actorA = { beside: horseA, pose: 'walk', carryingProp: false };

  // Record boneA's rest position via horseUnderRider.
  horseUnderRider(actorA, { horseHands: true });

  // Clone boneA after its rest was cached, then move the clone to a different rest position.
  const boneB = boneA.clone();
  boneB.position.set(4, 5, 6);
  const horseB = { x: 0, z: 0, H: { rig: { bones: { [BONE.crest]: boneB } } } };
  const actorB = {
    x: 0,
    z: 0,
    yaw: 0,
    mount: horseB,
    beside: null,
    group: new THREE.Group(),
    pose: 'idle',
  };

  // Restoring via horseUnderRider and mount-actions must preserve boneB's own (4, 5, 6), not boneA's (1, 2, 3).
  horseUnderRider({ beside: horseB, pose: 'walk', carryingProp: false }, { horseHands: true });
  assert.deepEqual(boneB.position.toArray(), [4, 5, 6]);

  boneB.position.set(9, 9, 9);
  assert.equal(actions.cue(actorB, 'rear'), true);
  actions.reset(actorB);
  assert.deepEqual(boneB.position.toArray(), [4, 5, 6]);
});
