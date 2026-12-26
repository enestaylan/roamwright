import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineAt, pointOfRow, ringPoints, sideBySide } from '../math/plane/ways.js';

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

test('a line can stay level beyond its ends', () => {
  const shore = [
    [-10, -4],
    [0, 0],
    [20, 10],
  ];
  assert.deepEqual(
    [-50, -10, -5, 0, 5, 20, 90].map(x => lineAt(shore, x, { level: true }) + 0),
    [-4, -4, -2, 0, 2.5, 10, 10],
  );
});

test('the points of a ring go round its middle once, from its +z side towards +x', () => {
  const ring = ringPoints([4, 2], { x: 10, z: 1, count: 4 }).map(point => point.map(value => Math.round(value * 1e6) / 1e6));
  assert.deepEqual(ring, [[10, 3], [14, 1], [10, -1], [6, 1]]); // prettier-ignore
  assert.equal(ringPoints(3).length, 48);
});

test('a line is found at an x, and past its ends goes on as it ran', () => {
  assert.deepEqual([0, 5, 11, 12, 13, -10].map(x => lineAt(crest, x)), [0, 2, 17, 30, 43, -4]); // prettier-ignore
});
