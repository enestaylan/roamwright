import assert from 'node:assert/strict';
import test from 'node:test';
import { Bone, Vector3 } from 'three';
import { bindHockFoot, bindPlantedLimb, createPlantedGait, stepPlantedLimb } from '../motion/animals/planted-limb.js';

test('palms stay level and on their world mark throughout stance for either elbow direction', () => {
  for (const bend of [-0.38, 0.38]) {
    const root = new Bone(),
      elbow = new Bone(),
      palm = new Bone();
    root.add(elbow);
    elbow.add(palm);
    root.position.y = 1;
    elbow.position.set(0, -0.5, bend);
    palm.position.set(0, -0.5, -bend);
    const place = bindPlantedLimb([0, 1, 0], [0, 0.5, bend], [0, 0, 0], [root, elbow, palm]);
    for (const cycle of [0, 0.17, 0.59, 0.8, 1]) {
      root.position.z = cycle * 0.7;
      stepPlantedLimb(place, cycle, 0.6, { stride: 0.7, height: 0.2 });
      const at = palm.getWorldPosition(new Vector3());
      if (cycle < 0.6) {
        assert.ok(Math.abs(at.z - 0.21) < 1e-6);
        assert.ok(Math.abs(at.y) < 1e-6);
      } else if (cycle < 1) assert.ok(at.y > 0.19);
      assert.ok(Math.abs(root.rotation.x + elbow.rotation.x + palm.rotation.x) < 1e-8);
    }
  }
});

const close = (actual, wanted) => assert.ok(Math.abs(actual - wanted) < 1e-8, actual + ' vs ' + wanted);
test('path distance sets cadence and direction, including a reverse, a turn through north and rest', () => {
  const gait = createPlantedGait({ radius: 0.25 });
  const a = { x: 5, z: 3, yaw: 0 };
  gait.advance(a, 0.1, 2);
  close(gait.walk, 0);
  a.z += 0.2;
  gait.advance(a, 0.1, 2);
  close(gait.forward, 1);
  close(gait.phase, 0.1);
  a.z -= 0.1;
  gait.advance(a, 0.1, 2);
  close(gait.forward, -0.5);
  close(gait.phase, 0.2);
  a.yaw = 0.4 - 2 * Math.PI;
  gait.advance(a, 0.1, 2);
  close(gait.phase, 0.3);
  close(gait.pivot, 1);
  close(gait.forward, 0);
  gait.advance(a, 0.1, 2);
  close(gait.walk, 0);
  close(gait.pivot, 0);
  close(gait.phase, 0.3);
});

test('a rocking hock keeps the pad level on a slope beneath a lowering pelvis', () => {
  const gait = createPlantedGait(),
    pelvis = new Bone(),
    points = [
      [0, 1.2, 0],
      [0, 0.7, 0.3],
      [0, 0.25, -0.1],
      [0, 0, 0],
    ],
    bones = points.map(() => new Bone());
  pelvis.position.y = 1.2;
  pelvis.add(bones[0]);
  for (let i = 1; i < 4; i++) {
    bones[i - 1].add(bones[i]);
    bones[i].position.fromArray(points[i]).sub(new Vector3().fromArray(points[i - 1]));
  }
  const place = bindHockFoot(gait, pelvis, points, bones),
    ground = (x, z) => (x - 2) * 0.08 + z * 0.1;
  pelvis.position.y -= 0.06;
  gait.advance({ x: 2, z: 0, yaw: Math.PI / 2 }, 0.1, 2, ground);
  gait.advance({ x: 2.2, z: 0, y: 0.016, yaw: Math.PI / 2 }, 0.1, 2, ground);
  gait.step(place, -1, 0.12);
  const pad = bones[3].getWorldPosition(new Vector3());
  close(pad.z, 0.2);
  close(pad.y, 0.016);
  close(bones[3].matrixWorld.elements[5], 1);
});

test('sidesteps follow the pad across the slope without crossing, and a jump starts at rest', () => {
  const gait = createPlantedGait({ radius: 0.2, stride: 1.6 }),
    ground = (x, z) => 0.12 * x - 0.04 * z,
    a = { x: 0, z: 0, y: 0 },
    pelvis = new Bone(),
    points = [
      [-0.15, 1.2, 0],
      [-0.2, 0.7, 0.3],
      [-0.2, 0.25, -0.1],
      [-0.2, 0, 0],
    ],
    bones = points.map(() => new Bone());
  pelvis.position.y = 1.2;
  bones[0].position.x = -0.15;
  pelvis.add(bones[0]);
  for (let i = 1; i < 4; i++) {
    bones[i - 1].add(bones[i]);
    bones[i].position.fromArray(points[i]).sub(new Vector3().fromArray(points[i - 1]));
  }
  const place = bindHockFoot(gait, pelvis, points, bones);
  gait.advance(a, 0.1, 1, ground);
  for (let i = 1; i <= 5; i++) {
    a.x = 0.05 * i;
    a.y = ground(a.x, 0);
    gait.advance(a, 0.1, 1, ground);
    gait.step(place, -1, 0.05);
    const foot = bones[3].getWorldPosition(new Vector3());
    close(foot.x + a.x, -0.05);
    close(foot.z, 0);
    close(foot.y + a.y, ground(-0.05, 0));
    close(bones[3].matrixWorld.elements[5], 1);
  }
  a.x += 20;
  gait.advance(a, 0.016);
  close(gait.walk, 0);
  close(gait.phase, 0);
  close(gait.lateral, 0);
  a.x -= 0.02;
  gait.advance(a, 0.016);
  assert.ok(gait.lateral < 0 && gait.phase > 0);
  gait.advance(a, 0);
  assert.ok(gait.lateral < 0);
  a.z++;
  gait.advance(a, 0);
  close(gait.phase, 0);
  close(gait.walk, 0);
});

test('a pad follows the grade along the heading even at rest, with a bounded angle at ledges', () => {
  const gait = createPlantedGait({ slopeLimit: 0.4 }),
    ground = (x, z) => 0.25 * x - z,
    bones = Array.from({ length: 4 }, () => new Bone()),
    points = [
      [0, 1.2, 0],
      [0, 0.7, 0.3],
      [0, 0.25, -0.1],
      [0, 0, 0],
    ],
    place = bindHockFoot(gait, new Bone(), points, bones);
  gait.advance({ x: 0, z: 0, yaw: Math.PI / 2 }, 0.1, 2, ground);
  gait.step(place, -1, 0.1);
  close(bones[3].rotation.x, -Math.atan(0.25));
  gait.advance({ x: 0, z: 0, yaw: 0 }, 0.1, 2, ground);
  close(gait.incline, -0.4);
  gait.sample(0.1, true);
  close(gait.incline, 0);
});
