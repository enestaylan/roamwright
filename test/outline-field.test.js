import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mulberry32 } from '../math/numbers/random.js';
import { createOutlineField } from '../math/plane/outline-field.js';
import { insidePolygon } from '../math/plane/polygon.js';

test('it finds the same outline as asking each in turn', () => {
  const random = mulberry32(3),
    outlines = Array.from({ length: 60 }, () => {
      const [x, z, r] = [random() * 300 - 150, random() * 300 - 150, 3 + random() * 40];
      return Array.from({ length: 5 }, (_, i) => [x + r * Math.cos(i * 1.2566), z + r * Math.sin(i * 1.2566)]);
    }),
    at = createOutlineField(outlines);
  let inside = 0;
  for (let i = 0; i < 4000; i++) {
    const [x, z] = [random() * 400 - 200, random() * 400 - 200],
      found = at(x, z);
    assert.equal(
      found,
      outlines.findIndex(outline => insidePolygon(outline, x, z)),
    );
    if (found >= 0) inside++;
  }
  assert.ok(inside > 500 && inside < 3900);
});

test('nothing lies in no outlines', () => assert.equal(createOutlineField([])(0, 0), -1));
