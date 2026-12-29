// Coordinates kept as differences of whole steps.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { packLines, readPackedLines } from '../math/plane/packed-lines.js';

test('packed lines start afresh and keep signed changes of height and direction', () => {
  const lines = [[[1430.28, -5, 12], [-789.11, 0, 12], [-789.11, 0, 12]], [[0.001, -0.001, 0]]]; // prettier-ignore
  assert.deepEqual(readPackedLines(packLines(lines), 3), lines);
  assert.deepEqual(readPackedLines(packLines([])), []);
  assert.throws(() => packLines([[]]), /point/);
});

test('steps need not divide a metre', () => {
  const got = readPackedLines(
    packLines(
      [
        [
          [12.1, -9.1],
          [6, 0],
        ],
      ],
      3,
    ),
    2,
    3,
  );
  assert.deepEqual(got, [
    [
      [12, -9],
      [6, 0],
    ],
  ]);
});
