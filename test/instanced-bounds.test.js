import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { computeInstancedBox, computeInstancedSphere } from '../rendering/batches/instanced-bounds.js';

// A seeded scatter of turned, scaled and lifted copies, as a far batch of trees holds.
function scatter(count, geometry = new THREE.ConeGeometry(1.5, 6, 7).translate(0.3, 3, -0.2)) {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial(), count),
    m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    e = new THREE.Euler();
  for (let i = 0; i < count; i++) {
    q.setFromEuler(e.set(random() * 0.3, random() * 6.3, random() * 0.3));
    const s = 0.6 + random();
    m.compose(
      new THREE.Vector3(random() * 4000 - 2000, random() * 40, random() * 4000 - 2000),
      q,
      new THREE.Vector3(s, s * (0.8 + random() * 0.4), s),
    );
    mesh.setMatrixAt(i, m);
  }
  return mesh;
}

test('computeInstancedBox and computeInstancedSphere give the bounds Three.js gives, to the bit', () => {
  for (const count of [0, 1, 2, 5000]) {
    const ours = scatter(count),
      theirs = scatter(count);
    computeInstancedBox(ours);
    computeInstancedSphere(ours);
    theirs.computeBoundingBox();
    theirs.computeBoundingSphere();
    assert.deepEqual(ours.boundingBox.min.toArray(), theirs.boundingBox.min.toArray(), `box min of ${count}`);
    assert.deepEqual(ours.boundingBox.max.toArray(), theirs.boundingBox.max.toArray(), `box max of ${count}`);
    assert.deepEqual(ours.boundingSphere.center.toArray(), theirs.boundingSphere.center.toArray(), `sphere centre of ${count}`);
    assert.equal(ours.boundingSphere.radius, theirs.boundingSphere.radius, `sphere radius of ${count}`);
  }
});

test('computeInstancedBox and computeInstancedSphere carry a projective matrix and repeated centres as Three.js does', () => {
  const make = () => {
    const mesh = scatter(4);
    const m = new THREE.Matrix4().set(1, 0, 0, 2, 0, 1, 0, 0, 0, 0, 1, 0, 0.01, 0, 0, 1);
    mesh.setMatrixAt(1, m);
    mesh.setMatrixAt(3, new THREE.Matrix4().makeScale(0.5, 2, 1)); // the same centre as the next, smaller
    mesh.setMatrixAt(2, new THREE.Matrix4().makeScale(0.5, 0.5, 0.5));
    return mesh;
  };
  const ours = make(),
    theirs = make();
  computeInstancedBox(ours);
  computeInstancedSphere(ours);
  theirs.computeBoundingBox();
  theirs.computeBoundingSphere();
  assert.deepEqual(ours.boundingBox.min.toArray(), theirs.boundingBox.min.toArray());
  assert.deepEqual(ours.boundingBox.max.toArray(), theirs.boundingBox.max.toArray());
  assert.deepEqual(ours.boundingSphere.center.toArray(), theirs.boundingSphere.center.toArray());
  assert.equal(ours.boundingSphere.radius, theirs.boundingSphere.radius);
});

test('computeInstancedBox reads the matrices faster than Three.js copies them', () => {
  const ours = scatter(40000),
    theirs = scatter(40000);
  // The thread's own time (process.threadCpuUsage), never the wall clock or the process's time: a Mac busy with other work
  // only lengthens a round's wall-clock time, and a collection on another thread is not this work.
  const spent = (from, to) => (to.user - from.user + to.system - from.system) / 1000;
  const timed = work => {
    const from = process.threadCpuUsage();
    work();
    return spent(from, process.threadCpuUsage());
  };
  const fast = () => (computeInstancedBox(ours), computeInstancedSphere(ours)),
    slow = () => (theirs.computeBoundingBox(), theirs.computeBoundingSphere());
  // Both run once untimed (first-run compilation is not the reading), then in the same round, the side timed first
  // alternating: a core that changes speed between the two then favours neither. The best of five rounds is kept for each.
  fast();
  slow();
  let oursBest = Infinity,
    theirsBest = Infinity;
  for (let round = 0; round < 5; round++) {
    if (round % 2) {
      theirsBest = Math.min(theirsBest, timed(slow));
      oursBest = Math.min(oursBest, timed(fast));
    } else {
      oursBest = Math.min(oursBest, timed(fast));
      theirsBest = Math.min(theirsBest, timed(slow));
    }
  }
  assert.ok(oursBest < theirsBest, `ours ${oursBest.toFixed(2)} ms, Three's ${theirsBest.toFixed(2)} ms of the thread's own time`);
});
