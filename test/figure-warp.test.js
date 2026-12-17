import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { warpFigure } from '../motion/figure-warp.js';

const actor = () => {
  const bone = () => new THREE.Bone();
  return {
    warp: 0,
    warpTo: 0,
    seed: 0.3,
    chest: bone(),
    head: bone(),
    pelvis: bone(),
    armL: bone(),
    armR: bone(),
    foreL: bone(),
    foreR: bone(),
  };
};
// a frame as the pose leaves it: the chest, head and hips placed afresh before the warp
const frame = (a, t) => {
  a.chest.rotation.set(0, 0, 0);
  a.chest.scale.set(1, 1, 1);
  a.head.scale.set(1, 1, 1);
  a.pelvis.rotation.set(0, 0, 0);
  warpFigure(a, 1 / 30, t);
};

test('an actor never warped is left as posed', () => {
  const a = actor();
  frame(a, 1);
  assert.deepEqual(a.armR.scale.toArray(), [1, 1, 1]);
  assert.equal(a.chest.rotation.x, 0);
});

test('a warp swells the arms, the right more, hunches and writhes the trunk, and passes off again', () => {
  const a = actor();
  a.warpTo = 1;
  let t = 0;
  for (; t < 8; t += 1 / 30) frame(a, t);
  assert.ok(a.warp > 0.95);
  assert.ok(a.armR.scale.x > a.armL.scale.x && a.armL.scale.x > 1.1 && a.armR.scale.y > 1.15);
  assert.ok(a.chest.rotation.x > 0.2, 'hunched');
  const rolls = [];
  for (let k = 0; k < 60; k++, t += 1 / 30) {
    frame(a, t);
    rolls.push(a.chest.rotation.z);
  }
  assert.ok(Math.max(...rolls) > 0.08 && Math.min(...rolls) < -0.08, 'writhes both ways');
  assert.ok(Math.abs(a.head.scale.x * a.chest.scale.x - 1) < 1e-9, 'the head keeps its size');
  a.warpTo = 0;
  for (let k = 0; k < 600; k++, t += 1 / 30) frame(a, t);
  assert.equal(a.warp, 0);
  assert.deepEqual(a.foreR.scale.toArray(), [1, 1, 1]);
});
