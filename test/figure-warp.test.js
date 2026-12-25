import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { growWarpKnobs, warpFigure } from '../motion/people/figure-warp.js';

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

test("a look's knobs push out along the warped arms and go when the warp passes", () => {
  const plain = actor(),
    knobbed = { ...actor(), def: { look: { knobs: { count: 6, colour: 0x39363c } } } };
  knobbed.foreR.position.y = knobbed.foreL.position.y = -0.3;
  for (const a of [plain, knobbed]) a.warpTo = 1;
  const meshes = bone => bone.children.filter(c => c.isMesh);
  frame(plain, 0);
  frame(knobbed, 0);
  assert.equal(meshes(plain.armR).length, 0, 'none on a look without them');
  assert.equal(meshes(knobbed.armR).length, 1, 'grown on the upper arm');
  assert.equal(meshes(knobbed.foreR).length, 1, 'and on the forearm');
  const knob = meshes(knobbed.armR)[0],
    early = knob.scale.x;
  for (let t = 0; t < 6; t += 1 / 30) frame(knobbed, t);
  assert.ok(knob.visible, 'drawn once the warp is under way');
  assert.ok(knob.scale.x > early + 0.2, `pushed further out as it warps (${early} -> ${knob.scale.x})`);
  knob.geometry.computeBoundingBox();
  const { min, max } = knob.geometry.boundingBox;
  assert.ok(max.y <= 0 && min.y > -0.31, 'along the bone, within its length');
  knobbed.warpTo = 0;
  for (let t = 6; t < 20; t += 1 / 30) frame(knobbed, t);
  assert.equal(knobbed.warp, 0);
  assert.ok(!knob.visible, 'gone again');
  assert.equal(meshes(knobbed.armR).length, 1, 'grown once');
});

test("a look's knobs can be grown ahead of the warp, hidden, once", () => {
  const plain = actor(),
    knobbed = { ...actor(), def: { look: { knobs: { count: 6, colour: 0x39363c } } } };
  knobbed.foreR.position.y = knobbed.foreL.position.y = -0.3;
  const meshes = bone => bone.children.filter(c => c.isMesh);
  assert.equal(growWarpKnobs(plain), false, 'a look without knobs grows none');
  assert.equal(growWarpKnobs(knobbed), true);
  assert.equal(growWarpKnobs(knobbed), false, 'once');
  assert.equal(meshes(knobbed.armR).length, 1, 'on the upper arm before any warp');
  assert.ok(!meshes(knobbed.armR)[0].visible, 'and hidden');
  knobbed.warpTo = 1;
  frame(knobbed, 0);
  assert.equal(meshes(knobbed.armR).length, 1, 'the warp grows no more');
});
