import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineAt, pointOfRow, sideBySide } from '../math/plane/ways.js';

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

test('places come by turns on either side of a line, and go on by turns past its corner', () => {
  const line = [
      [0, 0],
      [20, 0],
      [20, 10],
    ],
    places = sideBySide(line, { first: 5, step: 10 });
  assert.deepEqual(
    places.map(({ x, z }) => [x, z]),
    [
      [5, 0],
      [15, 0],
      [20, 5],
    ],
  );
  const out = places.map(({ outX, outZ }) => [outX + 0, outZ + 0]);
  assert.deepEqual(out, [
    [0, 1],
    [0, -1],
    [-1, 0],
  ]);
  assert.equal(sideBySide(line, { first: 5, step: 10, side: -1 })[0].outZ, -1);
});

test('a line read as a graph is straight between its points and level beyond its ends', () => {
  const shore = [
    [-10, -4],
    [0, 0],
    [20, 10],
  ];
  assert.deepEqual(
    [-50, -10, -5, 0, 5, 20, 90].map(x => lineAt(shore, x) + 0),
    [-4, -4, -2, 0, 2.5, 10, 10],
  );
});
