// A hand and the ground: beside a body that crouches or kneels on a slope it lies on the ground, never in it.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { DT, people, pipeline, play, world } from './figure-stage.js';

const person = people(),
  tips = hand => (hand.updateWorldMatrix(true, false), new THREE.Vector3(0, -0.15, 0).applyMatrix4(hand.matrixWorld));

test('on rising ground no hand goes under it, nor jumps, whoever crouches, kneels or reaches down there', () => {
  for (const steep of [0.3, 0.6, 0.9])
    for (const pose of ['crouch', 'kneel', 'idle']) {
      const ground = (x, z) => steep * z + 0.1 * Math.sin(3 * x),
        { clock, motion } = pipeline({ ground }),
        a = person(undefined, { x: 0, z: 0, seed: 0.4 });
      a.y = ground(0, 0);
      a.pose = pose;
      let deepest = 0,
        fastest = 0;
      const last = {};
      for (let i = 0; i < 180; i++) {
        play(motion, [a], DT, clock);
        for (const side of ['L', 'R']) {
          const hand = world(a[`hand${side}`]),
            end = tips(a[`hand${side}`]);
          for (const p of [hand, end]) deepest = Math.max(deepest, ground(p.x, p.z) - p.y);
          if (i > 60) fastest = Math.max(fastest, last[side].distanceTo(hand) / DT);
          last[side] = hand;
        }
      }
      assert.ok(deepest < 0.015, `${pose} on ${steep}: ${deepest.toFixed(3)} m in the ground`);
      assert.ok(fastest < 2, `${pose} on ${steep}: a hand at ${fastest.toFixed(1)} m/s`);
    }
});

test('hands the ground bore are not at a load in one frame as both take it up', () => {
  const ground = (x, z) => 0.9 * z,
    { clock, motion } = pipeline({ ground }),
    a = person(undefined, { x: 0, z: 0, seed: 0.4 });
  a.pose = 'crouch';
  a.carryingProp = true;
  play(motion, [a], 2, clock);
  const arms = [
      [a.armL, a.foreL, a.handL],
      [a.armR, a.foreR, a.handR],
    ],
    forearms = () => arms.map(([, fore, hand]) => world(hand, new THREE.Vector3()).sub(world(fore, new THREE.Vector3())).normalize());
  let last = forearms(),
    most = 0;
  a.pose = 'carry';
  for (let i = 0; i < 60; i++) {
    play(motion, [a], DT, clock);
    const now = forearms();
    now.forEach((way, side) => (most = Math.max(most, way.angleTo(last[side]))));
    last = now;
  }
  assert.ok(most < 0.4, `a forearm turned ${most.toFixed(2)} radians in one frame`);
});
