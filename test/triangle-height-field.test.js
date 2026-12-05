import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFigureUnitShapes, createTriangleHeightField } from '../index.js';

// A 10 by 10 floor at height 2 (two faces wound to face up), and a 4 m wall standing across x = 5 facing -x.
function room() {
  const field = createTriangleHeightField({ firstFaces: 1 });
  field.add([0, 2, 0, 0, 2, 10, 10, 2, 0, 10, 2, 0, 0, 2, 10, 10, 2, 10]);
  field.add([5, 0, 0, 5, 0, 10, 5, 4, 0, 5, 4, 0, 5, 0, 10, 5, 4, 10]);
  field.seal();
  return field;
}

test('a height field finds the floor under a point and below a limit', () => {
  const field = room();
  assert.equal(field.at(3, 3, Infinity), 2);
  assert.equal(field.at(3, 3, 1), -Infinity);
  assert.equal(field.at(30, 3, Infinity), -Infinity);
});

test('a height field stops a step into a wall from its front and lets one away from it go', () => {
  const field = room();
  assert.equal(field.blocked(4, 2, 5, 4.9, 5), true);
  assert.equal(field.blocked(4.9, 2, 5, 4, 5), false);
  assert.equal(field.blocked(1, 2, 5, 1.5, 5), false);
  assert.equal(field.blocked(4, 10, 5, 4.9, 5), false, 'over the wall');
});

test('a height field grows past its first room and keeps faces sorted by slope', () => {
  const field = createTriangleHeightField({ firstFaces: 1 });
  for (let i = 0; i < 40; i++) field.add([i, 0, 0, i, 0, 1, i + 1, 0, 0]);
  field.add([0, 0, 0, 1, 0, 1, 0.5, 0, 0.5]); // a face with no area is left out
  field.seal();
  assert.equal(field.at(20.2, 0.2, Infinity), 0);
});

test('the figure unit shapes are fresh geometries of a torso, skirt, head and open cloak', () => {
  const a = createFigureUnitShapes(),
    b = createFigureUnitShapes();
  assert.deepEqual(Object.keys(a), ['torso', 'skirt', 'head', 'cloak']);
  assert.notEqual(a.torso, b.torso);
  a.cloak.computeBoundingBox();
  assert.ok(a.cloak.boundingBox.max.z <= 1e-6, 'the cloak hangs behind');
  assert.ok(a.cloak.boundingBox.max.y <= 1e-6, 'from its top edge');
});
