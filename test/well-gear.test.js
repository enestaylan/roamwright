/** The moving gear of a well: its bucket goes down to the water and up to the curb, its rope always reaches from the one to the other, and what is far off rests. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Group, MeshStandardMaterial } from 'three';
import { WELL_GEAR, createWellGear } from '../rendering/props/well-gear.js';

const CYCLE = 14.5, // seconds the windlass takes to wind up and let down
  boxOf = mesh => {
    mesh.updateMatrixWorld(true);
    return new Box3().setFromObject(mesh, true);
  };

test('the bucket hangs on its rope from the windlass at every moment, down to the water and up over the curb', () => {
  const place = new Group(),
    wells = createWellGear({ parent: place, material: new MeshStandardMaterial() });
  wells.add({ x: 3, y: 2, z: -4 });
  const [crank, rope, bucket] = place.children,
    feet = [];
  for (let t = 0; t < CYCLE; t += 0.5) {
    wells.tick(t, { x: 0, z: 0 });
    const cord = boxOf(rope),
      pail = boxOf(bucket);
    feet.push(pail.min.y - 2);
    assert.ok(Math.abs(cord.min.y - pail.max.y) < 0.03, `the rope is tied to the bail at ${t}s`);
    assert.ok(Math.abs(cord.max.y - (2 + WELL_GEAR.crank)) < 0.12, `and comes off the coil at ${t}s`);
    const grip = boxOf(crank);
    assert.ok(grip.max.y - grip.min.y > 0.04 && grip.max.y <= 2 + WELL_GEAR.crank + WELL_GEAR.arm + 0.05);
  }
  assert.ok(Math.min(...feet) < -WELL_GEAR.deep + 0.6 && Math.max(...feet) > WELL_GEAR.up - 0.1);
});

test('wells share their shapes, and one far off is neither drawn nor moved', () => {
  const place = new Group(),
    wells = createWellGear({ parent: place, material: new MeshStandardMaterial(), look: { shown: 50 } });
  wells.add({ x: 0 });
  wells.add({ x: 200, phase: 4 });
  wells.tick(3, { x: 0, z: 0 });
  const [, , near, , , far] = place.children;
  assert.equal(near.geometry, far.geometry);
  assert.ok(near.visible && !far.visible);
  assert.equal(far.position.x, 0);
  wells.dispose();
  assert.equal(place.children.length, 0);
});
