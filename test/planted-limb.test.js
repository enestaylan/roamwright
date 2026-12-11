import assert from 'node:assert/strict';
import test from 'node:test';
import { Bone, Vector3 } from 'three';
import { bindPlantedLimb, stepPlantedLimb } from '../motion/planted-limb.js';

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
      stepPlantedLimb(place, cycle, 0.7, 0.6, 0.2);
      const at = palm.getWorldPosition(new Vector3());
      if (cycle < 0.6) {
        assert.ok(Math.abs(at.z - 0.21) < 1e-6);
        assert.ok(Math.abs(at.y) < 1e-6);
      } else if (cycle < 1) assert.ok(at.y > 0.19);
      assert.ok(Math.abs(root.rotation.x + elbow.rotation.x + palm.rotation.x) < 1e-8);
    }
  }
});
