import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createFigureSway } from '../motion/people/figure-sway.js';

test('wind and acceleration swing both long hair and worn gear', () => {
  const { sway } = createFigureSway({
    motionOf: () => ({ momentum: { lateralAccel: 0 } }),
    wind: { x: 1, z: 0, speed: 2, gust: 1 },
    clock: () => 1,
  });
  const actor = {
    cur: new Array(9).fill(0),
    hairBone: new THREE.Object3D(),
    hairX: 0,
    hairXV: 0,
    hairZ: 0,
    hairZV: 0,
    gearSwings: true,
    blown: 1,
    gearX: 0,
    gearXV: 0,
    worn: new THREE.Object3D(),
    fwd: 1,
    fwdWas: 0,
    spin: 0,
    yaw: 0,
    seed: 0.5,
    hold: null,
  };
  const frame = { gait: null, onFeet: 0, lean: 0, armSwing: 0, seated: 0, run: 0 };
  sway(actor, frame, 1 / 60);
  assert.notEqual(actor.hairBone.rotation.x, 0);
  assert.notEqual(actor.worn.rotation.x, 0);
});
