import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createNearWalkers } from '../rendering/people/near-walkers.js';
import { createCarriedWalkers } from '../rendering/picture/carried-walkers.js';
import { TAA_FS, createTemporalAA, taaFragment } from '../rendering/picture/taa.js';

test('the nearest who walk are told of, and no more than each pixel is asked about', () => {
  const near = createNearWalkers({ most: 3 }),
    who = [9, 4, 1, 16, 2].map(off => ({ off }));
  for (let frame = 0; frame < 3; frame++) {
    near.begin();
    for (const one of who) near.note(one, { x: one.off, y: 0, z: 0, scale: 1, distanceSquared: one.off });
    near.note({}, { x: 0, y: 0, z: 0, scale: 1, distanceSquared: 1e4 });
    assert.deepEqual(near.list.map(({ off }) => off).sort(), [1, 2, 4]); // prettier-ignore
  }
});

test('whoever walked since the last frame is followed, not who stood, came or was set down elsewhere', () => {
  const walkers = createCarriedWalkers(),
    [a, b, c, d] = [{}, {}, {}, {}],
    row = (key, x) => ({ key, x, y: 0, z: 5, high: 1.8 }),
    lens = new THREE.Matrix4();
  walkers.carry([{ list: [row(a, 1), row(b, 2), row(d, 30)] }]);
  assert.equal(walkers.follow(lens, lens), false);
  walkers.carry([{ list: [row(a, 1.02), row(b, 2), row(c, 3)] }, { list: [row(d, 40)] }]);
  assert.equal(walkers.follow(lens, lens), true);
  const { uWalkers, uWalkAt, uWalkBy } = walkers.uniforms;
  assert.equal(uWalkers.value, 1);
  assert.deepEqual(uWalkAt.value[0].toArray(), [1.02, 0, 5, 1.8]);
  assert.ok(Math.abs(uWalkBy.value[0].x - 0.02) < 1e-9);
});

test('a picture in which somebody walks near a still lens is not read as one that stands', () => {
  const camera = new THREE.PerspectiveCamera(60, 1.5, 0.2, 500),
    taa = createTemporalAA(camera, { now: () => 0 }),
    key = {},
    frame = x => {
      taa.carryWalkers([{ list: x === null ? [] : [{ key, x, y: 0, z: -4, high: 1.8 }] }]);
      camera.updateMatrixWorld();
      taa.jitterLens(300, 200);
      taa.steadyLens();
      return taa.taaUniforms.uStill.value;
    };
  frame(null);
  assert.deepEqual([frame(null), frame(0), frame(0.02), frame(0.04), frame(0.04), frame(null)], [1, 1, 0, 0, 1, 1]);
  assert.match(TAA_FS, /walkedClip\(p, stood\)/);
  assert.doesNotMatch(taaFragment({ fast: true }), /walked|alongEdge/, 'a weak device is spared it');
});

test('a step is taken once, however many frames are drawn after it', () => {
  const walkers = createCarriedWalkers(),
    key = {},
    at = x => [{ list: [{ key, x, y: 0, z: 0, high: 2 }] }],
    lens = new THREE.Matrix4();
  walkers.carry(at(0));
  walkers.follow(lens, lens);
  walkers.carry(at(0.02));
  assert.equal(walkers.follow(lens, lens), true, 'whoever went on is followed');
  assert.equal(walkers.follow(lens, lens), false, 'and stands in a frame of which nobody told anything');
  walkers.carry(at(0.04));
  assert.equal(walkers.follow(lens, lens), true);
});
