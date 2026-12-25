// A body goes from place to place by steps, falls or leaps, and is never somewhere else from one frame to the next.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createLimbEase } from '../index.js';
import { beastAttackSeconds, stepBeastLeap } from '../motion/fights/melee-exchange-creatures.js';
import { DT, LOOK, people, pipeline, play } from './figure-stage.js';

/** Plays a cast and gives, for one of it, the most `read(actor)` changed in a frame. */
function most(motion, cast, seconds, clock, read) {
  let last = null,
    far = 0;
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    play(motion, cast, DT, clock);
    const now = read(cast[0]);
    if (last) far = Math.max(far, now.distanceTo(last));
    last = now;
  }
  return far;
}
const placed = a => a.group.position.clone();

test('someone who walks over an edge falls to the ground below in some frames, and one set down there is there at once', () => {
  const { motion, clock } = pipeline({ ground: (x, z) => (z > 2 ? -2 : 0) }),
    a = people()(LOOK);
  play(motion, [a], 0.5, clock);
  a.move = motion.newMove(a, 0, 6, 4);
  assert.ok(most(motion, [a], 5, clock, placed) < 0.2);
  assert.ok(Math.abs(a.y + 2) < 0.01, `at ${a.y}`);
  a.x = a.px = 0;
  a.z = a.pz = 0;
  a.settled = false;
  a.feet = null;
  a.hip = NaN;
  play(motion, [a], DT, clock);
  assert.ok(Math.abs(a.y) < 1e-9);
});

test('someone who holds another back walks up to them', () => {
  const { motion, clock } = pipeline(),
    person = people(),
    host = person(LOOK),
    held = person(LOOK, { x: 0.4, z: 2.6 });
  play(motion, [host, held], 0.5, clock);
  motion.linkActors(held, host, 'holdBack');
  assert.ok(most(motion, [host, held], 1.5, clock, placed) < 0.08);
  const off = Math.hypot(host.x - held.x, host.z - held.z);
  assert.ok(off > 0.5 && off < 0.9, `${off} m apart`);
});

test('hands on both wrists stay on them, whoever is the taller', () => {
  for (const h of [0.95, 1.34]) {
    const { motion, clock } = pipeline(),
      person = people(),
      host = person({ ...LOOK, h }),
      held = person(LOOK, { x: 0.1, z: 1.1, yaw: Math.PI });
    host.pose = 'restrain';
    motion.linkActors(held, host, 'holdWrists');
    play(motion, [host, held], 2, clock);
    host.group.updateMatrixWorld(true);
    held.group.updateMatrixWorld(true);
    const at = bone => bone.getWorldPosition(new THREE.Vector3());
    for (const [hand, wrist] of [
      [host.handL, held.handR],
      [host.handR, held.handL],
    ])
      assert.ok(at(hand).distanceTo(at(wrist)) < 0.2, `h ${h}: ${at(hand).distanceTo(at(wrist))} m`);
  }
});

test('a walk given on the way out of the saddle begins where the rider comes to the ground', () => {
  const { motion, clock } = pipeline(),
    a = people()(LOOK);
  play(motion, [a], 0.5, clock);
  a.mounting = { u: 1, up: false, side: 0, ahead: 0, turn: 0, side0: 0, ahead0: 0, turn0: 0 };
  a.beside = { mesh: new THREE.Group(), H: { mesh: new THREE.Group() }, x: 0, z: 0, yaw: 0, group: new THREE.Group() };
  a.move = motion.newMove(a, 0, 5, 3);
  motion.travel(a, DT);
  assert.deepEqual([a.x, a.z], [0, 0], 'it waits');
  a.mounting = null;
  a.beside = null;
  a.x = a.px = -0.6;
  assert.ok(most(motion, [a], 4, clock, placed) < 0.08);
  assert.ok(Math.hypot(a.x, a.z - 5) < 1e-6);
});

test('someone who sat is up before they walk', () => {
  const { motion, clock } = pipeline(),
    a = people()(LOOK);
  a.pose = 'sit';
  play(motion, [a], 2, clock);
  a.move = motion.newMove(a, 0, 5, 4);
  play(motion, [a], 0.1, clock);
  assert.ok(a.z < 0.01);
  play(motion, [a], 3.9, clock);
  assert.ok(a.z > 4.9, `at ${a.z}`);
});

test('hips put elsewhere over the body come there by degrees, and a fall is no slower for it', () => {
  const limbs = createLimbEase(),
    actor = { group: new THREE.Group(), root: new THREE.Object3D(), link: null };
  let far = 0;
  for (let i = 0; i < 60; i++) {
    const last = actor.root.position.clone();
    limbs.begin(DT);
    actor.root.position.y = i < 5 ? 0.8 : -0.1;
    limbs.posed(actor);
    limbs.ease(actor, DT);
    if (i) far = Math.max(far, actor.root.position.distanceTo(last));
  }
  assert.ok(far > 0 && far < 0.06, `${far} m in a frame`);
  assert.equal(actor.root.position.y, -0.1);
});

test('a beast gathers speed as it leaps, and takes longer over a longer way', () => {
  for (const away of [4, 9, 14]) {
    const a = { x: 0, z: 0, group: { scale: { y: 1 } }, radius: 0.4 },
      d = { x: 0, z: away, group: { scale: { y: 1 } } },
      dur = beastAttackSeconds(1.15, away),
      frame = 1 / 30;
    let went = 0,
      surge = 0;
    for (let t = frame; t < dur; t += frame) {
      const z = a.z;
      stepBeastLeap({ a, d, dur, t }, {}, t / dur, frame, { dist: d.z - a.z, nx: 0, nz: 1 }, () => 0);
      surge = Math.max(surge, a.z - z - went);
      went = a.z - z;
    }
    assert.ok(a.z > away - 2, `it comes to ${a.z} of ${away} m`);
    assert.ok(surge < 0.35, `${surge} m more in one frame than in the one before, over ${away} m`);
  }
});
