import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { standing } from '../geometry/props/craft.js';
import { lookoutBasket, sternSweep } from '../geometry/ships/ship-lookout.js';

const boundsOf = make => {
  const into = new GeometryBuilder(),
    joints = make(into),
    geometry = into.build();
  geometry.computeBoundingBox();
  return { joints, box: geometry.boundingBox, count: geometry.index?.count ?? geometry.attributes.position.count };
};

test("a lookout's basket is as wide and high as it is told, and stands about its mast", () => {
  const { joints, box } = boundsOf(into => lookoutBasket(into, { at: standing(3, 17, 0), wide: 2.6, high: 1.1, drop: 1.8, mast: 0.4 }));
  assert.ok(Math.abs(box.max.x - box.min.x - 2.7) < 0.12);
  assert.ok(box.max.y > 18.08 && box.max.y < 18.2 && Math.abs(box.min.y - 15.2) < 0.1);
  assert.deepEqual(new Vector3().setFromMatrixPosition(joints.floor.at).toArray(), [3, 17, 0]);
  const far = boundsOf(into => lookoutBasket(into, { detail: 2 })),
    near = boundsOf(into => lookoutBasket(into));
  assert.ok(far.count < near.count);
});

test('a sweep runs from the hands to under the water, its blade on edge, in its crutch', () => {
  const { joints, box } = boundsOf(into => sternSweep(into, { from: [0, 4, 0], to: [0, -1, 7], broad: 0.5, rests: 0.3, under: 0.6 }));
  assert.ok(box.max.y > 3.9 && box.min.y < -1 && box.max.z > 6.9);
  assert.ok(box.max.x - box.min.x < 0.3, 'its blade cuts the water');
  const crutch = new Vector3().setFromMatrixPosition(joints.crutch.at);
  assert.ok(Math.abs(crutch.y - 2.5) < 1e-6 && Math.abs(crutch.z - 2.1) < 1e-6);
});
