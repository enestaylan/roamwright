import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { mulberry32 } from '../math/numbers/random.js';
import { createStandingFlocks } from '../rendering/animals/standing-flocks.js';

const FLOCK = { x: 10, z: 4, count: 12, reach: 3 };

// Where its birds are, metres.
function birdsOf(group) {
  const at = [];
  group.updateMatrixWorld(true);
  group.traverse(mesh => {
    if (!mesh.isInstancedMesh) return;
    mesh.geometry.attributes.aPose.onUploadCallback(); // as the renderer does before it draws
    for (let i = 0; i < mesh.count; i++) {
      const own = new THREE.Matrix4().fromArray(mesh.instanceMatrix.array, i * 16);
      at.push(new THREE.Vector3().setFromMatrixPosition(own.premultiply(mesh.matrixWorld)));
    }
  });
  return at;
}

test('a flock stands about its place, goes up when somebody walks into it, and few are about by night', () => {
  const lens = new THREE.PerspectiveCamera(),
    { group, update } = createStandingFlocks([FLOCK], { heightAt: () => 0.5, lens, random: mulberry32(3) });
  const show = (seconds, day = 1) => {
    lens.updateMatrixWorld();
    for (let t = 0; t < seconds; t += 0.05) update(0.05, day);
    return birdsOf(group);
  };
  lens.position.set(40, 2, 4);
  const calm = show(1);
  assert.ok(calm.length >= 6, `${calm.length} birds`);
  for (const { x, y, z } of calm) assert.ok(Math.hypot(x - FLOCK.x, z - FLOCK.z) < FLOCK.reach + 1 && y < 1.2, `${x} ${y} ${z}`);
  lens.position.set(10, 2, 4);
  assert.ok(Math.max(...show(4).map(({ y }) => y)) > 3, 'they are in the air');
  lens.position.set(40, 2, 4);
  assert.ok(show(60, 0).length <= 3);
});

test('some of a flock stand on what is there, as high as it is told', () => {
  const lens = new THREE.PerspectiveCamera(),
    { group, update } = createStandingFlocks([{ ...FLOCK, count: 4, on: [[12, 8, 3.4]] }], { heightAt: () => 0.5, lens, random: mulberry32(3) }); // prettier-ignore
  lens.position.set(40, 2, 4);
  lens.updateMatrixWorld();
  update(0.05, 1);
  const birds = birdsOf(group),
    up = birds.filter(({ y }) => y > 3);
  assert.equal(birds.length, 5);
  assert.equal(up.length, 1);
  assert.ok(Math.hypot(up[0].x - 12, up[0].z - 8) < 0.2 && up[0].y > 3.85 && up[0].y < 4.3, `${up[0].y}`);
});
