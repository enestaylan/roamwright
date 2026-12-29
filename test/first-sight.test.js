/** Whoever is near in the first view is told of until they stand there as themselves; whoever is behind the camera or far off is not. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createCrowdSystem } from '../rendering/people/crowd-system.js';

// Four who stand at a distance before a camera, or behind it, while nobody's body is made (`holdLooks`).
function standing(ahead) {
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 500),
    way = new THREE.Vector3(0, 1, 0);
  let time = 0;
  camera.position.set(0, 1.6, 0);
  camera.updateMatrixWorld(true);
  const system = createCrowdSystem({
    scene: new THREE.Group(),
    camera,
    // the first of the looks is what all are drawn as from afar, and is always made
    looks: ['plain', 'worn'].map(name => [name, { person: {}, garb: 'tunic', hairStyle: 'long' }]),
    byRole: { other: ['worn'], walk: ['worn'] },
    getTime: () => time,
    getFrame: () => Math.round(time * 30),
    getLightDir: () => way,
  });
  const people = [-3, -1, 1, 3].map((x, i) => ({ ph: i * 0.7, s: 1, ax: x, az: -ahead, yaw: 0, role: 'wait' }));
  system.addCrowd(people, { tones: [0x8c4b3a], x: 0, z: 0, range: 300, kind: 'plain' });
  system.build();
  system.batches.holdLooks(true);
  const frame = () => {
    time += 1 / 30;
    system.updateCrowds();
    return system.inSight();
  };
  return { system, camera, frame };
}

test('who is near before the camera is missed until their own body is made', async () => {
  const { system, frame } = standing(9);
  assert.equal(frame(), 0);
  assert.equal(frame(), 0, 'for as long as it takes');
  await system.batches.raiseWantedLooks();
  assert.equal(frame(), 1);
});

test('nobody is missed behind the camera, nor so far off that all are drawn alike', () => {
  for (const ahead of [-9, 220]) {
    const { frame } = standing(ahead);
    frame();
    assert.equal(frame(), 1, `${ahead} m ahead`);
  }
});

test('a street that empties is no longer waited for', () => {
  const { camera, frame } = standing(9);
  assert.equal(frame(), 0);
  camera.rotation.y = Math.PI;
  camera.updateMatrixWorld(true);
  assert.equal(frame(), 1);
});
