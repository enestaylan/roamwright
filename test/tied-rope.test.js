import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { FIGURE_HEIGHT } from '../geometry/bodies/figure-bones.js';
import { TIED_ROPE_DEFAULTS, createTiedRope } from '../rendering/people/tied-rope.js';

// a figure standing at (x, z) facing `yaw`, with no hips of its own
const figure = (x, z, yaw = 0, height = FIGURE_HEIGHT) => {
  const group = new THREE.Group();
  group.position.y = 2;
  return { x, z, yaw, height, group };
};
const { spanSegments, radialSegments, most, waist, knot } = TIED_ROPE_DEFAULTS;

test('a rope is drawn only between the people it ties, and no more than it holds', () => {
  const rope = createTiedRope();
  const geometry = rope.children[0].geometry;
  assert.equal(geometry.attributes.position.count, ((most - 1) * spanSegments + 1) * radialSegments, 'room for its most');
  rope.userData.tie([figure(0, 0), null, figure(2, 0), figure(4, 0)]);
  assert.equal(geometry.index.count, 2 * spanSegments * radialSegments * 6, 'two spans between three people');
  rope.userData.tie(Array.from({ length: most + 3 }, (_, i) => figure(i, 0)));
  assert.equal(geometry.index.count, (most - 1) * spanSegments * radialSegments * 6);
  rope.userData.tie([figure(0, 0)]);
  assert.equal(geometry.index.count, 0, 'one alone ties nothing');
});

test('its ends are knotted at the waist, before the hips, and it sags between', () => {
  const rope = createTiedRope();
  rope.userData.tie([figure(0, 0, 0), figure(3, 0, Math.PI / 2)]);
  rope.userData.tick();
  const positions = rope.children[0].geometry.attributes.position;
  // the first ring circles the first knot: waist high, `knot` metres before the figure (facing +z)
  let x = 0,
    y = 0,
    z = 0;
  for (let k = 0; k < radialSegments; k++) {
    x += positions.getX(k) / radialSegments;
    y += positions.getY(k) / radialSegments;
    z += positions.getZ(k) / radialSegments;
  }
  assert.ok(Math.abs(x) < 1e-3 && Math.abs(y - (2 + waist)) < 1e-3 && Math.abs(z - knot) < 1e-3);
  // the middle ring hangs lower than its ends
  const middle = (spanSegments / 2) * radialSegments;
  let low = 0;
  for (let k = 0; k < radialSegments; k++) low += positions.getY(middle + k) / radialSegments;
  assert.ok(low < 2 + waist - 0.05, 'slack rope sags');
});

test("a figure's hips are used where it has them, and the material and drawing follow the options", () => {
  const rope = createTiedRope({ roughness: 0.5, colour: [1, 0, 0], strandShade: 0.5 });
  const withHips = figure(0, 0);
  withHips.pelvis = new THREE.Object3D();
  withHips.pelvis.position.set(0, 7, 0);
  withHips.group.add(withHips.pelvis);
  withHips.group.updateMatrixWorld(true);
  rope.userData.tie([withHips, figure(3, 0)]);
  rope.userData.tick();
  const mesh = rope.children[0];
  assert.ok(Math.abs(mesh.geometry.attributes.position.getY(0) - 9) < 0.05, 'from the hips, not the waist height');
  assert.equal(mesh.material.roughness, 0.5);
  assert.deepEqual([...mesh.geometry.attributes.color.array.slice(0, 6)], [1, 0, 0, 0.5, 0, 0], 'two strands by turns');
  assert.equal(mesh.frustumCulled, false);
  assert.equal(mesh.castShadow, true);
});

test('a line held in the hand runs from the hand to a point it is made fast to', () => {
  const rope = createTiedRope({ hold: 'hand', slack: 1.01 });
  const holder = figure(0, 0);
  holder.pelvis = new THREE.Object3D();
  holder.pelvis.position.set(0, 1, 0);
  holder.handR = new THREE.Object3D();
  holder.handR.position.set(0.3, 2.5, 0.1);
  holder.group.add(holder.pelvis, holder.handR);
  holder.group.updateMatrixWorld(true);
  const rail = new THREE.Vector3(4, 6, -1);
  rope.userData.tie([rail, holder]);
  rope.userData.tick();
  const positions = rope.children[0].geometry.attributes.position,
    ring = r => {
      const c = new THREE.Vector3();
      for (let k = 0; k < radialSegments; k++)
        c.add(new THREE.Vector3().fromBufferAttribute(positions, r * radialSegments + k).divideScalar(radialSegments));
      return c;
    };
  assert.ok(ring(0).distanceTo(rail) < 1e-3, 'from the fixed point, as it is');
  assert.ok(ring(spanSegments).distanceTo(new THREE.Vector3(0.3, 4.5, 0.1)) < 1e-3, 'to the hand, not the hips');
});
