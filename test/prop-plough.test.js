import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3 } from 'three';
import { GeometryBuilder, buildPlough } from '../index.js';

test('ploughs share the same beam and blade with or without a yoke', () => {
  const bare = new GeometryBuilder(),
    yoked = new GeometryBuilder();
  buildPlough(bare);
  buildPlough(yoked, { yoke: { ahead: 3.2, height: 1.25, halfWidth: 1.3 } });

  const a = bare.parts(false),
    b = yoked.parts(false);
  assert.ok(a.position.length > 900);
  assert.deepEqual(b.position.subarray(0, a.position.length), a.position);
  assert.deepEqual(b.normal.subarray(0, a.normal.length), a.normal);
  assert.deepEqual(b.color.subarray(0, a.color.length), a.color);

  const bareBounds = new Box3().setFromBufferAttribute(bare.build().getAttribute('position'));
  const teamBounds = new Box3().setFromBufferAttribute(yoked.build().getAttribute('position'));
  assert.ok(bareBounds.min.y < 0 && bareBounds.max.y > 1);
  assert.ok(bareBounds.min.z < -1.4 && bareBounds.max.z < 1);
  assert.ok(teamBounds.max.z > 3.2 && teamBounds.max.y > 1.25);
  assert.ok(teamBounds.max.x > 1.29 && teamBounds.min.x < -1.29);
});
