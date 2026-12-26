// Bodies carried limp, bodies on the ground, blades kept through a fall and held seated, and a left hand that takes hold.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFigureAssembler, createFigureBuilder, createFigurePose, figureActor, geometryOf } from '../index.js';
import { TOOLS } from '../geometry/props/tool-kinds.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';
import { bindBody } from '../geometry/bodies/skeleton.js';
import { fallenPose } from '../motion/walking/body-poses.js';
import { DT, LOOK, buildBody, material, people, pipeline as onStage, play, stage, world } from './figure-stage.js';

// Bones and stages are compared with `===` inside `assert.ok`: `assert.equal` would print both whole figures when it fails, for minutes.
const SWORD = { ...LOOK, item: 'sword', cloak: 0x443322 };
const person = people();
function pipeline(ground) {
  const { clock, motion } = onStage({ ground, hash: undefined });
  return { motion, play: (cast, seconds) => play(motion, cast, seconds, clock) };
}
// How far a bone lies in front of the host, along the way it faces (metres; less than 0 is behind it).
const ahead = (host, o) => {
  const p = world(o);
  return (p.x - host.group.position.x) * Math.sin(host.yaw) + (p.z - host.group.position.z) * Math.cos(host.yaw);
};

test('a body over the shoulder hangs limp: trunk and arms down the back, head low, legs down the front', () => {
  const { motion, play } = pipeline();
  const host = person(LOOK, { x: 0, z: 0, yaw: 0.6 }),
    body = person(SWORD, { x: 0.6, z: 0.2 });
  body.pose = 'dead';
  play([host, body], 2);
  motion.linkActors(body, host, 'shoulderCarry', 0);
  play([host, body], 1);
  const pelvis = world(body.pelvis);
  assert.ok(world(body.head).y < pelvis.y - 0.4, 'the head hangs well below the hips');
  assert.ok(ahead(host, body.head) < -0.2, 'the head is behind the bearer');
  assert.ok(ahead(host, body.chest) < -0.12, 'the trunk lies against the back, not in it');
  for (const [arm, hand] of [
    [body.armL, body.handL],
    [body.armR, body.handR],
  ]) {
    assert.ok(world(hand).y < world(arm).y - 0.45, 'each arm hangs straight down from its shoulder');
    assert.ok(ahead(host, hand) < -0.15, 'down the bearer’s back');
  }
  for (const knee of [body.shinL, body.shinR]) assert.ok(ahead(host, knee) > 0.08, 'the legs hang down the front');
  // a world's own reach (a set's frame step) cannot take a limp arm away from the link
  const before = body.armL.quaternion.clone();
  motion.reachArm(body.armL, body.foreL, body.handL, new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 5, 0), -1, 1);
  assert.ok(body.armL.quaternion.angleTo(before) < 1e-6, 'the linked arm is left to the link');
  const free = person(LOOK, { x: 3, z: 3 });
  play([free], 0.2);
  const rest = free.armR.quaternion.clone();
  motion.reachArm(free.armR, free.foreR, free.handR, new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(3, 3, 3.5), 1, 1);
  assert.ok(free.armR.quaternion.angleTo(rest) > 0.1, 'an arm in no link still reaches');
  motion.clearActorLinks();
});

test('a body cradled in the arms or dragged by the shoulders lets its arms hang', () => {
  const { motion, play } = pipeline();
  for (const kind of ['carry', 'drag']) {
    const host = person(LOOK, { x: 5, z: 0 }),
      body = person(LOOK, { x: 5.5, z: 0 });
    body.pose = 'dead';
    play([host, body], 2);
    motion.linkActors(body, host, kind, 0);
    play([host, body], 1);
    for (const [arm, hand] of [
      [body.armL, body.handL],
      [body.armR, body.handR],
    ])
      assert.ok(world(hand).y < world(arm).y - 0.4, `${kind}: the hand hangs below its shoulder`);
    motion.clearActorLinks();
  }
});

test('arms a link held come back to the body’s own pose without a snap', () => {
  const { motion, play } = pipeline(),
    host = person(LOOK, { x: 5, z: 0 }),
    body = person(LOOK, { x: 5.5, z: 0 });
  body.pose = 'lie';
  play([host, body], 2);
  motion.linkActors(body, host, 'drag', 0);
  play([host, body], 1);
  motion.unlinkActor(body);
  const last = [body.armL, body.foreL, body.armR, body.foreR].map(arm => arm.quaternion.clone());
  let most = 0,
    whole = 0;
  const held = last.map(q => q.clone());
  for (let i = 0; i < 60; i++) {
    play([host, body], 1 / 60);
    [body.armL, body.foreL, body.armR, body.foreR].forEach((arm, k) => {
      most = Math.max(most, arm.quaternion.angleTo(last[k]));
      whole = Math.max(whole, arm.quaternion.angleTo(held[k]));
      last[k].copy(arm.quaternion);
    });
  }
  assert.ok(whole > 0.4, `the arms have ${whole} rad to come`);
  assert.ok(most < 0.25, `an arm turned ${most} rad in one frame`);
  motion.clearActorLinks();
});

test('a blade out in a fight stays in the fist through a fall and death, and is in it again on rising', () => {
  const { play } = pipeline();
  const a = person(SWORD, { x: 9, z: 0 });
  play([a], 0.5);
  assert.ok(a.itemR.scale.x < 0.01, 'sheathed at first');
  a.pose = 'guard';
  play([a], 1);
  for (const pose of ['kneel', 'lie']) {
    a.pose = pose;
    play([a], 1);
    assert.ok(a.armed && a.itemR.scale.x > 0.5 && a.sheath.scale.x < 0.01, `${pose}: the blade still in the fist`);
  }
  a.pose = 'dead';
  play([a], 1);
  assert.ok(a.itemR.parent === stage, 'dead, the hand lets it fall');
  const height = world(a.itemR).y;
  assert.ok(height > 0 && height < 0.15, `dead on the way down to lie, it falls onto the ground, not into it: ${height.toFixed(2)}`);
  const lying = new THREE.Vector3(0, 0, 1).applyQuaternion(a.itemR.getWorldQuaternion(new THREE.Quaternion()));
  assert.ok(Math.abs(lying.y) < 0.1, 'and it lies flat beside the body, not stood on its point');
  a.pose = 'kneel';
  play([a], 1);
  assert.ok(a.itemR.parent !== stage, 'risen, it is taken up again');
  assert.ok(a.itemR.scale.x > 0.5 && a.openR.scale.x < 0.01, 'in the closed fist');
  a.pose = 'idle';
  play([a], 1);
  assert.ok(a.itemR.scale.x < 0.01 && a.sheath.scale.x === 1, 'put away on the feet');
  a.pose = 'dead';
  play([a], 1);
  assert.ok(a.itemR.parent !== stage, 'a blade still in its sheath stays there on a dead body');
});

test('a seat with a blade holds it drawn in the right fist, point down to the floor beside the knee', () => {
  const { play } = pipeline();
  const a = person(SWORD, { x: 12, z: 0 });
  a.pose = 'sit';
  a.seat = { y: 0.59, blade: true };
  play([a], 3);
  assert.ok(a.armed && a.itemR.scale.x > 0.5, 'drawn');
  const q = a.itemR.getWorldQuaternion(new THREE.Quaternion()),
    blade = new THREE.Vector3(0, 0, 1).applyQuaternion(q), // a held blade runs out of the fist along its bone's z
    tip = world(a.itemR).addScaledVector(blade, 0.9);
  assert.ok(blade.y < -0.5 && blade.z > 0, `point down and before the fist: ${blade.toArray()}`);
  assert.ok(Math.abs(blade.x) < 0.2, 'plumb across the body');
  assert.ok(Math.abs(tip.y) < 0.2, `the point near the floor: ${tip.y}`);
  assert.ok(world(a.shinR).x - world(a.handR).x > 0.06, 'the fist beside the knee, not over it');
  a.seat = { y: 0.59 };
  play([a], 2);
  assert.ok(a.itemR.scale.x < 0.01 && a.itemR.rotation.x === 0, 'a plain seat puts it away, square in the hand');
  // the scabbard at the hip, the blade in it or out, lies back from the hip at the seat's height: never stood on the floor
  // beside the knee like a second blade
  for (const seat of [{ y: 0.59 }, { y: 0.59, blade: true }]) {
    a.seat = seat;
    play([a], 2);
    const scabbard = spanOf(a, a.worn);
    assert.ok(scabbard.low > 0.3, `seated, the scabbard off the floor: ${scabbard.low.toFixed(2)}`);
    assert.ok(scabbard.ahead < ahead(a, a.shinL) - 0.2, `and not run down beside the knee: ${scabbard.ahead.toFixed(2)}`);
  }
});

// The lowest point of the skin bone carries most of, and how far its farthest point lies in front of the figure (metres).
function spanOf(a, bone) {
  a.group.updateMatrixWorld(true);
  const v = new THREE.Vector3(),
    span = { low: Infinity, ahead: -Infinity };
  a.group.traverse(o => {
    if (!o.isSkinnedMesh) return;
    o.skeleton.update();
    const { position, skinIndex, skinWeight } = o.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      let most = 0,
        on = null;
      for (let j = 0; j < 4; j++)
        if (skinWeight.getComponent(i, j) > most) {
          most = skinWeight.getComponent(i, j);
          on = o.skeleton.bones[skinIndex.getComponent(i, j)];
        }
      if (on !== bone) continue;
      o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld);
      span.low = Math.min(span.low, v.y);
      span.ahead = Math.max(span.ahead, (v.x - a.group.position.x) * Math.sin(a.yaw) + (v.z - a.group.position.z) * Math.cos(a.yaw));
    }
  });
  return span;
}

// The highest point of the skin each bone carries most of (metres), across the figure's meshes.
function topOf(a, bones) {
  a.group.updateMatrixWorld(true);
  const v = new THREE.Vector3(),
    top = bones.map(() => -Infinity);
  a.group.traverse(o => {
    if (!o.isSkinnedMesh) return;
    o.skeleton.update();
    const { position, skinIndex, skinWeight } = o.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      let most = 0,
        bone = null;
      for (let j = 0; j < 4; j++)
        if (skinWeight.getComponent(i, j) > most) {
          most = skinWeight.getComponent(i, j);
          bone = o.skeleton.bones[skinIndex.getComponent(i, j)];
        }
      const k = bones.indexOf(bone);
      if (k < 0) continue;
      o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld);
      top[k] = Math.max(top[k], v.y);
    }
  });
  return top;
}

test('bodies on the ground: prone arms along it, legs down a mound, fallen crowd arms on it', () => {
  // prone, the arms flung ahead lie along the ground, not in it
  const flat = pipeline();
  const p = person(LOOK, { x: 20, z: 0 });
  p.pose = 'prone';
  flat.play([p], 3);
  for (const hand of [p.handL, p.handR]) {
    const y = world(hand).y;
    assert.ok(y > -0.01 && y < 0.14, `a prone hand on the ground: ${y}`);
  }
  // face down (prone, or fallen dead on the face with the arms flung out), a cloak lies along the back it hangs over instead of
  // standing off it like a shell
  for (const [pose, x] of [
    ['prone', 24],
    ['dead', 27],
  ]) {
    const c = person(SWORD, { x, z: 0 });
    c.forward = pose === 'dead';
    c.pose = pose;
    flat.play([c], 3);
    assert.equal(c.fall, -1);
    const [back, hip, cloak, hem, left, right, belt] = topOf(c, [c.chest, c.pelvis, c.cloak, c.cloakLow, c.capeL, c.capeR, c.worn]),
      body = Math.max(back, hip),
      top = Math.max(cloak, hem, left, right);
    assert.ok(top < body + 0.09, `${pose}: the cloak on the back: ${top.toFixed(2)} over ${body.toFixed(2)}`);
    assert.ok(belt < body + 0.09, `${pose}: the scabbard at the hip lies down: ${belt.toFixed(2)} over ${body.toFixed(2)}`);
  }
  // on the back, dead or lying, a knee drawn up keeps its heel on the ground
  for (const [pose, seed, x] of [
    ['dead', 0.2, 60],
    ['dead', 0.8, 62],
    ['lie', 0.5, 64],
  ]) {
    const b = person(LOOK, { x, z: 0 });
    b.seed = seed;
    b.pose = pose;
    flat.play([b], 3);
    for (const foot of [b.footL, b.footR]) assert.ok(world(foot).y < 0.13, `${pose}: a heel on the ground: ${world(foot).y.toFixed(2)}`);
  }
  // lying on the back awake, one hand rests across the stomach and the other lies on the ground by the hip, neither raised
  for (const [seed, x] of [
    [0.1, 66],
    [0.9, 68],
  ]) {
    const l = person(LOOK, { x, z: 0 });
    l.seed = seed;
    l.pose = 'lie';
    l.awake = true;
    flat.play([l], 3);
    const chest = world(l.chest).y;
    assert.ok(world(l.handR).y < 0.15, `lying: the slack hand on the ground: ${world(l.handR).y.toFixed(2)}`);
    assert.ok(world(l.handL).y < chest + 0.22, `lying: the other across the body: ${world(l.handL).y.toFixed(2)}`);
  }
  // over the brow of a mound the legs bend down until the heels are on the ground again
  const crest = 0.71,
    mound = (x, z) => 0.5 - 0.6 * (z + crest) ** 2,
    hill = pipeline(mound);
  const d = person(LOOK, { x: 30, z: 0 }),
    level = person(LOOK, { x: 34, z: 0 });
  d.pose = level.pose = 'dead';
  hill.play([d], 3);
  flat.play([level], 3);
  for (const side of ['footL', 'footR']) {
    const at = world(d[side]),
      over = at.y - mound(at.x, at.z);
    assert.ok(over < world(level[side]).y + 0.03, `a heel as near the mound as on level ground: ${over}`);
  }
  // a fallen crowd figure's arms lie out on the ground, the elbows nearly straight
  const fallen = bindBody();
  for (const fall of [1, -1]) {
    fallenPose(fallen, { ph: 0.37, vary: 0.6, fall }, 1);
    for (const { upper, fore } of fallen.arms) {
      assert.ok(Math.abs(upper.rotation.x) < 0.15, 'the upper arm in the body’s plane');
      assert.ok(Math.abs(fore.rotation.x) < 0.4, 'the elbow barely bent');
    }
  }
});

test('an act of the left arm alone closes the left hand on what it takes hold of', () => {
  const kinds = createKindList();
  defineKind(
    'movement',
    'hold',
    { title: 'Hold', act: [2, 'left', [[0.3, { la: -1.4, fl: -0.3 }]], null, { grasp: [0.1, 0.9, 0.04] }] },
    { list: kinds },
  );
  const clock = { t: 0 },
    motion = createFigurePose({
      clock: () => clock.t,
      random: () => 0.5,
      kinds,
    });
  const a = person({ ...LOOK, grip: true, leftGrip: true }, { x: 40 });
  const step = seconds => {
    for (let s = 0; s < Math.round(seconds / DT); s++) {
      clock.t += DT;
      motion.poseActor(a, 0, DT, clock.t);
    }
  };
  step(0.2);
  assert.ok(motion.startAct(a, 'hold'));
  step(1);
  assert.ok(a.gripL.r > 0 && !(a.gripR.r > 0), 'the left hand is closed, the right not');
  step(1.5);
  assert.ok(!(a.gripL.r > 0), 'and opens when the act is over');
});

test('gear taken from a figure is gone from its hands, its sheath and the ground, and given back is as it was', () => {
  const { motion, play } = pipeline();
  const a = person(SWORD, { x: 50, z: 0 });
  play([a], 0.5);
  motion.takeGear(a);
  a.pose = 'guard';
  play([a], 1);
  assert.ok(a.itemR.scale.x < 0.01 && a.sheath.scale.x < 0.01, 'no blade drawn, none worn');
  motion.giveGear(a);
  play([a], 0.5);
  assert.ok(a.armed && a.itemR.scale.x > 0.5, 'given back, it is drawn for the fight');
  a.pose = 'idle';
  play([a], 0.5);
  assert.ok(a.sheath.scale.x === 1, 'and worn again after');
  a.pose = 'guard';
  play([a], 0.5);
  a.pose = 'dead';
  play([a], 0.5);
  motion.takeGear(a);
  play([a], 0.2);
  assert.ok(a.itemR.parent === stage && a.itemR.scale.x < 0.01, 'what a dead hand let fall is taken from the ground');
  motion.giveGear(a);
  a.pose = 'idle';
  play([a], 0.5);
  assert.ok(a.itemR.parent !== stage && a.sheath.scale.x === 1, 'risen, it is put away again');
});

test('a blade carried bare has no scabbard: it is out in the hand standing, seated and in a fight, and falls only from a dead hand', () => {
  const kinds = createKindList();
  defineKind('tool', 'bareBlade', { ...TOOLS.sword, hold: { ...TOOLS.sword.hold, bare: true } }, { list: kinds });
  const bare = createFigureBuilder({ kinds });
  const look = { ...SWORD, item: 'bareBlade' },
    body = b => ({ ...b, geo: geometryOf(b.parts) }),
    built = createFigureAssembler({ material, kinds }).assembleFigure(
      look,
      'human',
      body(bare.buildBody(look, 7, 1)),
      body(bare.buildBody(look, 7, 0)),
    ),
    a = figureActor(built, { look, x: 70, z: 0 });
  a.group.position.set(a.x, 0, a.z);
  stage.add(a.group);
  assert.equal(a.sheaths, null, 'nothing worn to put it in');
  assert.ok(!a.gearSwings, 'and nothing hangs at the belt');
  const plain = person({ ...SWORD, item: null }, { x: 70, z: 0 });
  assert.equal(topOf(a, [a.worn])[0], topOf(plain, [plain.worn])[0], 'no scabbard is built: the belt is as an unarmed one’s');
  stage.remove(plain.group);
  const { play } = pipeline();
  play([a], 0.5);
  assert.ok(a.armed && a.itemR.scale.x > 0.5 && a.openR.scale.x < 0.01, 'out in the closed fist from the start');
  a.pose = 'sit';
  a.seat = { y: 0.59 };
  play([a], 2);
  assert.ok(a.armed && a.itemR.scale.x > 0.5, 'still out when seated');
  a.seat = null;
  a.pose = 'dead';
  play([a], 1);
  assert.ok(a.itemR.parent === stage, 'a dead hand lets it fall');
  a.pose = 'idle';
  play([a], 1);
  assert.ok(a.itemR.parent !== stage && a.itemR.scale.x > 0.5, 'risen, it is in the hand again, not put away');
});

test('who is let go over the ground falls to it from where they were held', () => {
  for (const [kind, up] of [
    ['carry', 0],
    ['carry', 3],
    ['shoulderCarry', 0],
  ]) {
    const { motion, play } = pipeline(),
      host = person(LOOK, { x: 5, z: 0 }),
      body = person(LOOK, { x: 5.5, z: 0 });
    body.pose = 'dead';
    if (up) host.fixY = up;
    play([host, body], 1);
    motion.linkActors(body, host, kind, 0);
    play([host, body], 1);
    motion.unlinkActor(body);
    let y = world(body.pelvis).y,
      most = 0;
    for (let i = 0; i < 90; i++) {
      play([host, body], DT);
      const now = world(body.pelvis).y;
      most = Math.max(most, Math.abs(now - y));
      y = now;
    }
    assert.ok(most < 0.2, `${kind}, ${up} m up: ${most.toFixed(2)} m in a frame`);
    assert.ok(y < 0.3, `${kind}: it comes to the ground (${y.toFixed(2)})`);
  }
});

test('who lies where a fall left them is taken up from there, not found in the hold a frame later', () => {
  for (const kind of ['carry', 'hoist', 'cradle'])
    for (const outcome of ['lie', 'prone', 'dead']) {
      const { motion, play } = pipeline(),
        host = person(LOOK, { x: 0, z: 0 }),
        body = person(LOOK, { x: 0, z: 0.8, yaw: 1 });
      play([host, body], 0.5);
      motion.fall(body, { start: 'thrown', to: [0, 0.8], outcome, awake: outcome !== 'dead' });
      play([host, body], 5);
      let was = world(body.pelvis),
        most = 0;
      motion.linkActors(body, host, kind, 0.8);
      for (let i = 0; i < 70; i++) {
        play([host, body], DT);
        const now = world(body.pelvis);
        most = Math.max(most, now.distanceTo(was));
        was = now;
      }
      assert.ok(most < 0.25, `${kind}, ${outcome}: ${most.toFixed(2)} m in a frame`);
    }
});
