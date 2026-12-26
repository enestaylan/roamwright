// Who lies on the ground, or has fallen on it: their arms lie on what is there, and in none of it.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { furnitureTop, offTop } from '../geometry/props/furniture-tops.js';
import { DT, people, pipeline, play, world } from './figure-stage.js';

const person = people(),
  tips = hand => (hand.updateWorldMatrix(true, false), new THREE.Vector3(0, -0.15, 0).applyMatrix4(hand.matrixWorld)),
  SIDES = ['L', 'R'],
  armOf = (a, side) => [world(a[`fore${side}`]), world(a[`hand${side}`]), tips(a[`hand${side}`])];

/** Plays somebody for some seconds; `each` sees every frame, the fastest hand of the last ones is told. */
function lies(a, { motion, clock }, seconds, each) {
  const last = {};
  let fastest = 0;
  for (let i = 0; i < seconds / DT; i++) {
    play(motion, [a], DT, clock);
    for (const side of SIDES) {
      const places = armOf(a, side);
      each(places, i * DT);
      if (i > 60) fastest = Math.max(fastest, last[side].distanceTo(places[1]) / DT);
      last[side] = places[1];
    }
  }
  return fastest;
}

test('an arm of who lies on a slope is on the ground and not in it', () => {
  for (const steep of [0, 0.3, 0.6])
    for (const pose of ['lie', 'prone', 'dead'])
      for (const yaw of [0, 1.6, 3.1]) {
        const ground = (x, z) => steep * z + (steep && 0.1 * Math.sin(3 * x)),
          stage = pipeline({ ground }),
          a = person(undefined, { x: 0, z: 0, yaw, seed: 0.4 });
        a.y = ground(0, 0);
        a.pose = pose;
        let deepest = 0;
        const fastest = lies(a, stage, 4, (arm, t) => {
          if (t > 2) for (const p of arm) deepest = Math.max(deepest, ground(p.x, p.z) - p.y);
        });
        assert.ok(deepest < 0.015, `${pose} on ${steep}, turned ${yaw}: ${deepest.toFixed(3)} m in the ground`);
        assert.ok(fastest < 2, `${pose} on ${steep}: a hand at ${fastest.toFixed(1)} m/s`);
      }
});

test('beside a stone it lies over a low one and stays before a high one', () => {
  for (const top of [0.35, 1.2])
    for (const pose of ['lie', 'prone', 'dead'])
      for (const side of [-1, 1]) {
        const ahead = pose === 'prone' ? 1 : -1,
          stone = furnitureTop({ x: side * 0.6, z: ahead * (pose === 'prone' ? 1.9 : 1), hx: 0.25, hz: 0.5, top }),
          stage = pipeline({ ground: () => 0, tops: () => [stone] }),
          a = person(undefined, { x: 0, z: 0, yaw: 0, seed: 0.4 });
        a.pose = pose;
        let deepest = 0;
        lies(a, stage, 4, (arm, t) => {
          if (t < 2) return;
          for (const p of arm) deepest = Math.max(deepest, Math.min(top - p.y, -offTop(stone, p.x, p.z, {}).far));
        });
        assert.ok(deepest < 0.02, `${pose} beside a stone ${top} high at ${side}: ${deepest.toFixed(3)} m in it`);
      }
});

test('one who lies on a deck lays their arms on that, whatever the ground is under it', () => {
  const stage = pipeline({ ground: () => -3 }),
    a = person(undefined, { x: 0, z: 0, seed: 0.4 });
  a.y = a.fixY = 0;
  a.pose = 'dead';
  let deepest = 0;
  lies(a, stage, 4, (arm, t) => t > 2 && arm.forEach(p => (deepest = Math.max(deepest, -p.y))));
  assert.ok(deepest < 0.015, `${deepest.toFixed(3)} m in the deck`);
});

test('a beast that lies among stones has no arms to keep clear, and is let be', () => {
  const stone = furnitureTop({ x: 0.4, z: 0, hx: 0.25, hz: 0.5, top: 0.6 }),
    { motion } = pipeline({ ground: () => 0, tops: () => [stone] }),
    beast = { armL: null, armR: null, x: 0, y: 0, z: 0, yaw: 0, dist: 3, pose: 'dead', group: new THREE.Group() };
  beast.cur = Float32Array.from({ length: 64 }, () => 1);
  assert.doesNotThrow(() => motion.keepClear(beast, DT));
});
