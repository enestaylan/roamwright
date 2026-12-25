import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFormationCrossing, createWakes, formationSlot } from '../index.js';
import { hullPeriods } from '../motion/ships/hull-hydrostatics.js';
import { solveHullMotion } from '../motion/ships/vessel-motion.js';

const entry = { x: 8, z: -5, yaw: 0, width: 6 };
const exit = { x: -200, z: 60, yaw: Math.PI / 2, width: 4 };
const slot = { slotX: 0, slotZ: 0, width: 0.7, length: 0.9 };
const options = { speed: 1.25, at: 4 };

test('a party crosses rank by rank, preserving the spacing and orientation in both gate frames', () => {
  const party = Array.from({ length: 6 }, (_, i) => formationSlot(i, 6, 3, 1.3, 1.6, 0, () => 0.5, { ...slot }, { bow: 0 }));
  const crossing = createFormationCrossing(entry, exit, party, options);
  const members = crossing.sample(4.5);
  const first = structuredClone(members);
  assert.deepEqual(
    members.map(m => m.crossed),
    [true, true, true, false, false, false],
  );
  assert.equal(members[0].yaw, exit.yaw);
  assert.equal(members[3].yaw, entry.yaw);
  for (const gate of [entry, exit]) {
    crossing.sample(4.5, gate);
    for (let i = 1; i < members.length; i++) {
      const dx = members[i].x - members[0].x,
        dz = members[i].z - members[0].z;
      assert.ok(Math.abs(Math.hypot(dx, dz) - Math.hypot(party[i].slotX - party[0].slotX, party[i].slotZ - party[0].slotZ)) < 1e-10);
    }
  }
  crossing.sample(11);
  crossing.sample(0);
  assert.equal(crossing.sample(4.5), members);
  assert.deepEqual(members, first);
});
test('both openings must pass the full span, and staggered slots cannot overlap', () => {
  const plan = slots => createFormationCrossing(entry, exit, slots, options);
  assert.throws(() => plan([{ ...slot, width: 4.01 }]), /wide/);
  assert.throws(() => plan([slot, { ...slot, slotZ: -0.8, slotX: 0.5 }]), /Overlapping/);
  assert.throws(() => plan([{ ...slot, length: NaN }]), /Invalid/);
  assert.throws(() => plan([slot]).sample(1, {}), /Unknown/);
});
test('a hull carries its swell and full wake through a turn, rewind, pause and re-entry', () => {
  const crossing = createFormationCrossing(entry, exit, [{ ...slot, width: 4, length: 12 }], { speed: 3, at: 4 });
  const scene = new THREE.Scene(),
    ship = new THREE.Group();
  scene.add(ship);
  const wakes = createWakes({ slots: 1 });
  const [member] = crossing.sample(0);
  const release = wakes.followWake(ship, 12, 4, member);
  const hull = hullPeriods({ length: 12, beam: 4 });
  function seek(t) {
    crossing.sample(t);
    const motion = solveHullMotion(0, 0, t, 0, hull, { open: 1 }); // one place's sea on both sides of the gate;
    ship.position.set(member.x, motion.heave, member.z);
    ship.updateMatrixWorld();
    wakes.updateWakes(0, ship.position);
    return { motion, wake: wakes.wakeUniforms.uWake.value[0].toArray(), active: wakes.wakeUniforms.uWakeS.value[0].w };
  }
  const arrival = seek(4);
  assert.ok(Math.abs(arrival.wake[3]) < 1e-12);
  assert.deepEqual(arrival.wake.slice(0, 3), [-200, 60, 3]);
  assert.equal(arrival.active, 1);
  const before = seek(3.99999);
  assert.deepEqual(before.wake.slice(2), [0, 3]);
  for (const key of ['roll', 'pitch', 'heave']) assert.ok(Math.abs(arrival.motion[key] - before.motion[key]) < 1e-5);
  ship.visible = false;
  assert.equal(seek(16).active, 0);
  ship.visible = true;
  assert.deepEqual(seek(4), arrival);
  release();
  assert.equal(seek(4).active, 0);
});
