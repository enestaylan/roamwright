import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { createMovingGangway, mooredMatrix, createTiedRope } from '../index.js';

test('the hinge stays fixed and both corners land on the rolling deck, including after a seek', () => {
  const shore = new Matrix4().makeRotationY(Math.PI).setPosition(4, 2, 9);
  const shoe = new Matrix4().makeRotationY(Math.PI / 2).setPosition(-2, 1, 0);
  const berth = { x: 4, y: 0, z: 3, ry: Math.PI / 2, k: 1, ph: 0.1 };
  const span = createMovingGangway({ shore, shoe, length: 4 });
  const p = new Vector3(),
    hull = new Matrix4();
  const positions = span.mesh.geometry.attributes.position;
  let previous;
  for (const t of [0, 1, 3, 24, 1]) {
    mooredMatrix(hull, berth, t);
    span.update(hull);
    for (const x of [-1, 1]) {
      const a = new Vector3(x, 0, 0).applyMatrix4(shore);
      const b = new Vector3(x, 0, 0).applyMatrix4(shoe).applyMatrix4(hull);
      assert.ok(span.sample(p, 0, x).distanceTo(a) < 1e-10);
      assert.ok(span.sample(p, 4, x).distanceTo(b) < 1e-10);
      assert.ok(span.sample(p, 2, x).distanceTo(a.lerp(b, 0.5)) < 1e-10);
      assert.ok(span.sample(p, 5, x).distanceTo(new Vector3(x, 0, 1).applyMatrix4(shoe).applyMatrix4(hull)) < 1e-10);
    }
    if (t === 1) {
      if (previous) assert.deepEqual(positions.array, previous);
      previous = positions.array.slice();
    }
  }
  assert.equal(span.mesh.geometry.index, null);
  const before = new Matrix4();
  for (let i = 0; i < 1200; i++) {
    mooredMatrix(hull, berth, i / 60);
    if (i) assert.ok(before.elements.every((n, j) => Math.abs(n - hull.elements[j]) < 0.001 || j >= 12));
    before.copy(hull);
  }
});

test('a made-fast line takes up slack and draws straight without losing the ends', () => {
  const rope = createTiedRope({ most: 2, restLength: 4, spanSegments: 8, radialSegments: 4 });
  const end = new Vector3(3.9, 0, 0);
  rope.userData.tie([new Vector3(), end]);
  const p = rope.children[0].geometry.attributes.position;
  for (const x of [3.9, 4, 4.02, 3.9]) {
    end.x = x;
    rope.userData.tick();
    assert.equal(p.getX(0), 0);
    assert.ok(Math.abs(p.getX(32) - x) < 1e-6);
    const sag = (p.getY(16) + p.getY(18)) / 2;
    assert.ok(x < 4 ? sag < -0.3 : Math.abs(sag) < 1e-6);
  }
});
