import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createBladeTrailPool } from '../rendering/effects/blade-trails.js';

test('blade trails are in the scene before the first swing, for the warm-up to compile and pipeline', () => {
  const scene = new THREE.Scene();
  const pool = createBladeTrailPool({ scene, capacity: 3 });
  assert.equal(pool.trails.length, 3);
  const meshes = scene.children.filter(child => child.isMesh);
  assert.equal(meshes.length, 3, 'every trail is made with the pool');
  for (const mesh of meshes) {
    assert.equal(mesh.visible, false, 'hidden until a blade swings');
    assert.equal(mesh.userData.warmWhenEmpty, true, 'a pipeline warm-up draws it while hidden');
    assert.equal(mesh.material, meshes[0].material, 'one material, so one program');
    assert.equal(mesh.geometry.index, meshes[0].geometry.index, 'one index buffer for the same ribbon');
  }
  pool.dispose();
  assert.equal(scene.children.length, 0);
});

test('a busy pool lends no trail, and a faded one is lent again', () => {
  const pool = createBladeTrailPool({ capacity: 2 });
  const first = pool.acquire();
  first.life = 0.2;
  const second = pool.acquire();
  assert.notEqual(second, first);
  second.life = 0.2;
  assert.equal(pool.acquire(), null);
  pool.update(0.25);
  assert.equal(pool.acquire(), first);
  assert.equal(first.mesh.visible, false);
  pool.dispose();
});
