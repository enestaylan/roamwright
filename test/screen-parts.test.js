import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { screenFace } from '../geometry/props/screen-parts.js';

test('the menu selection follows the seed and stays inside a landscape or portrait screen', () => {
  for (const [w, h] of [
    [1.2, 0.675],
    [0.09, 0.16],
  ]) {
    const face = (seed, detail) => {
      const into = new GeometryBuilder();
      screenFace(into, { shows: 'menu', seed, detail }, w, h);
      const mesh = into.build();
      mesh.computeBoundingBox();
      const { min, max } = mesh.boundingBox;
      for (const v of [min, max]) {
        assert.ok(Math.abs(Math.abs(v.x) - w / 2) < 1e-6);
        assert.ok(Math.abs(Math.abs(v.y) - h / 2) < 1e-6);
      }
      return mesh.attributes.position.array;
    };
    const near = face(1, 0),
      far = face(1, 2);
    assert.ok(near.length > far.length);
    assert.deepEqual(near, face(1, 1));
    assert.notDeepEqual(near, face(7, 0));
    assert.deepEqual(far, face(7, 2));
  }
});
