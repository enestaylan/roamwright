// A blade bared in part and let back: the hand stays by the hilt at the hip the whole while, and never comes to the guard.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LOOK, people, pipeline, play } from './figure-stage.js';

test('a blade drawn in part stays in its scabbard’s line, and goes back in', () => {
  const { motion, clock } = pipeline(),
    a = people()({ ...LOOK, item: 'sword' }),
    at = new THREE.Vector3(),
    fist = () => a.group.worldToLocal(a.handR.getWorldPosition(at)).clone();
  play(motion, [a], 0.5, clock);
  assert.ok(motion.startAct(a, 'drawHalf'));
  play(motion, [a], 1.2, clock);
  assert.equal(a.armed, true);
  const bared = fist();
  play(motion, [a], 1.4, clock);
  assert.ok(fist().distanceTo(bared) < 0.04, 'the hand keeps its place');
  assert.ok(bared.z < 0.42, `the fist is ${bared.z} before the body`);
  play(motion, [a], 2.6, clock);
  assert.equal(a.armed, false);
  assert.equal(a.pose, 'idle');
  assert.equal(a.act, null);
});
