import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineAt, pointOfRow } from '../math/plane/ways.js';

const crest = [
  [0, 0, 7],
  [10, 4, 8],
  [12, 30, 9],
];

test('a row gives its own points at even shares, whatever lies between them', () => {
  assert.deepEqual(pointOfRow(crest, 0), [0, 0]);
  assert.deepEqual(pointOfRow(crest, 0.5), [10, 4]);
  assert.deepEqual(pointOfRow(crest, 1), [12, 30]);
});

test('between two points it lies on the line that joins them', () => {
  assert.deepEqual(pointOfRow(crest, 0.25), [5, 2]);
  assert.deepEqual(pointOfRow(crest, 0.75), [11, 17]);
});

test('a line is found at an x, and past its ends goes on as it ran', () => {
  assert.deepEqual([0, 5, 11, 12, 13, -10].map(x => lineAt(crest, x)), [0, 2, 17, 30, 43, -4]); // prettier-ignore
});
