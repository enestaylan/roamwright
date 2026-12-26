import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { BONE, LEGS } from '../motion/animals/quadruped-rig.js';
import {
  HORSE_SCRATCH_SECONDS,
  HORSE_SHAKE_SECONDS,
  advanceHorsePath,
  poseHorseAction,
  standingAct,
} from '../motion/animals/horse-action.js';
import { createMountActions } from '../motion/people/mount-actions.js';
import { horseUnderRider, standHorse } from '../motion/people/figure-mount.js';
import { horsePose } from '../motion/animals/animal-bearing.js';
import { HorseFall } from '../motion/animals/horse-fall.js';
import { rigHorseAtOnce } from '../rendering/animals/animal-horse-figure.js';

const FRAME = 1 / 60;
const joints = [[0, 1.2, 0]];
for (const [leg, z] of [
  [LEGS[0], 0.55],
  [LEGS[1], 0.55],
  [LEGS[2], -0.6],
  [LEGS[3], -0.6],
])
  joints[leg] = [0, 1, z];
const gait = {
  leg: 1,
  seed: 30,
  yawRate: 0,
  o: {},
  joints,
  legs: [0.5, 0.5, -0.7, -0.7].map((fz, k) => ({ fz, bone: LEGS[k], hind: k > 1, len: [0.25, 0.35, 0.3, 0.15] })),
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
  const horse = rigHorseAtOnce(null, { hex: 0x6a4a32, tack: true, build: 'horse', marked: true, detail: [0, 0] });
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

const fallenFor = (seconds, how) => {
  const fall = new HorseFall();
  fall.begin({ leg: 1, ...how });
  for (let t = 0; t < seconds - 1e-9; t += FRAME) fall.step(FRAME);
  return fall;
};

test('the forelegs buckle ahead of the hindquarters and a stamp lifts one hoof', () => {
  const knees = manner();
  poseHorseAction(knees, gait, { kind: 'founder', time: 0.5, fall: fallenFor(0.5) }, 0, 1);
  assert.ok(knees.legs[0].w + knees.legs[1].w > knees.legs[2].w + knees.legs[3].w + 0.5, 'its forelegs are ahead');
  assert.ok(knees.pitch > 0, 'its breast is lower than its quarters');
  const side = manner();
  poseHorseAction(side, gait, { kind: 'founder', time: 3, fall: fallenFor(3) }, 0, 1);
  assert.equal(side.legs[2].w + side.legs[3].w, 2);
  assert.ok(Math.abs(side.pitch) < 1e-9 && Math.abs(side.dy) < Math.abs(knees.dy), 'it goes over level, its body off its folded legs');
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
  horse.H = rigHorseAtOnce(null, { hex: 0x6a4a32, tack: true, build: 'horse', marked: true, detail: [0, 0] });
  actor.group.add(horse.H.mesh);
  horse.H.rig.seed = 30;
  actions.cue(actor, 'founder', { side: 1 });
  for (let i = 0; i < 150; i++) {
    actions.travel(actor, FRAME);
    horsePose(horse.H, FRAME, i * FRAME, 0, null, null, actions.actionOf(actor, horse));
  }
  const rig = horse.H.rig,
    toe = new THREE.Vector3(),
    barrelX = rig.bones[BONE.root].getWorldPosition(toe).x;
  assert.ok(barrelX > 0.3 * rig.leg, 'over to the side it was sent');
  for (const leg of rig.legs) {
    const index = leg.bone + 3,
      joint = rig.joints[index];
    rig.bones[index].localToWorld(toe.set(leg.fx - joint[0], -joint[1], leg.fz - joint[2]));
    assert.ok(barrelX - toe.x > rig.leg * 0.5);
    assert.ok(toe.y >= 0 && toe.y < 0.5);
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

test('the arm that leads a horse goes up to the bridle by degrees, and lets go of it at once', () => {
  const weights = [],
    seen = [],
    opened = [],
    actions = createMountActions({
      ground: () => 0,
      standHorse,
      hands: { closeHand() {}, inHand() {}, openHand: who => opened.push(who) },
      reachArm(arm, ...given) {
        weights.push(given.at(-1));
        arm.rotation.x = 1.2 * given.at(-1);
      },
    }),
    actor = rider(),
    horse = actor.mount,
    leader = {
      x: 0,
      z: 1.45,
      yaw: 0,
      active: true,
      built: true,
      armL: new THREE.Object3D(),
      foreL: new THREE.Object3D(),
      handL: new THREE.Object3D(),
    };
  horse.H.rig.bones = Array.from({ length: 64 }, () => new THREE.Object3D());
  horse.H.mesh.visible = true;
  actor.beside = horse;
  actor.mount = null;
  const step = frames => {
    for (let i = 0; i < frames; i++) {
      actions.travel(actor, FRAME);
      leader.armL.rotation.set(0, 0, 0); // the body's own pose
      actions.poseLeads(FRAME);
      seen.push(leader.armL.rotation.x);
    }
  };
  actions.cue(actor, 'lead', { leader });
  step(60);
  assert.ok(weights[0] < 0.05);
  assert.equal(weights.at(-1), 1);
  actions.cue(actor, 'lead', { leader });
  step(1);
  assert.equal(weights.at(-1), 1, 'a leader sent another way keeps the bridle');
  opened.length = 0;
  const [x, z] = [horse.x, horse.z];
  actions.cue(actor, 'hold');
  assert.deepEqual(opened, [leader], 'the hand is open at once');
  assert.ok(seen.every((turn, i) => !i || Math.abs(turn - seen[i - 1]) < 0.13));
  step(1);
  assert.equal(seen.at(-1), 0, 'and the arm is its own again (limb-ease.js eases it there)');
  assert.deepEqual([horse.x, horse.z], [x, z]);
  assert.equal(opened.length, 1);
});

test('the hands of a body the horse carries fall from the reins by degrees', () => {
  const actions = createMountActions({ ground: () => 0, standHorse }),
    actor = Object.assign(rider(), { pose: 'dead' });
  for (const limb of ['chest', 'armL', 'armR', 'foreL', 'foreR']) actor[limb] = new THREE.Object3D();
  actions.cue(actor, 'body', { x: 0, z: 8, speed: 2 });
  const held = [];
  for (let i = 0; i < 30; i++) {
    actor.armL.rotation.x = -0.9; // as the seat poses it each frame
    actions.travel(actor, FRAME);
    actions.placeRider(actor);
    held.push(actor.armL.rotation.x);
  }
  assert.ok(held[0] < -0.85);
  assert.equal(held.at(-1), 0.12);
  actor.armL.rotation.x = -0.9;
  actions.cue(actor, 'body', { x: 4, z: 8, speed: 2 });
  actions.travel(actor, FRAME);
  actions.placeRider(actor);
  assert.equal(actor.armL.rotation.x, 0.12, 'and hang on when the horse is sent another way');
});

test('a mounted death sends the horse on and the rider off with its pace, to a side', () => {
  const thrown = [],
    actions = createMountActions({ ground: () => 0, standHorse, fall: (a, how) => thrown.push(how) }),
    actor = rider(),
    horse = actor.mount;
  assert.equal(actions.cue(actor, 'throw', { z: 30 }), true);
  actions.travel(actor, FRAME);
  assert.equal(actor.mount, horse);
  actor.pose = 'dead';
  actions.travel(actor, FRAME);
  assert.equal(actor.mount, null);
  assert.equal(actor.beside, horse);
  const [{ speed, outcome }] = thrown;
  assert.ok(speed[0] < -1.5 && speed[1] > 0 && speed[2] > 3.5, speed.join(' '));
  assert.equal(outcome, 'dead');
  for (let i = 0; i < 122; i++) actions.travel(actor, FRAME);
  assert.ok(horse.z > 6);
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

test('a horse left standing shakes or rubs its face now and then, for as long as that takes, and stands the rest of the time', () => {
  for (const seed of [3, 61]) {
    const seen = { idle: 0, shake: 0, scratch: 0 };
    for (let t = 0; t < 1800; t += 0.1) {
      const act = standingAct(seed, t);
      seen[act.kind]++;
      assert.ok(act.time <= (act.kind === 'scratch' ? HORSE_SCRATCH_SECONDS : HORSE_SHAKE_SECONDS));
    }
    assert.ok(seen.shake > 0 && seen.scratch > 0, `both, in half an hour: ${JSON.stringify(seen)}`);
    assert.ok(seen.idle > 0.85 * 18000);
  }
});
