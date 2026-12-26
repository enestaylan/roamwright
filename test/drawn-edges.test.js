/** Lines and outlines drawn from a few points, the ground between two outlines, and keys followed in time. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { groundSpan, steppedLengths } from '../geometry/ground/stepped-lengths.js';
import { easedKeys } from '../math/numbers/eased-keys.js';
import { cellRuns } from '../math/plane/cell-runs.js';
import { fannedSpots, steppedLine, wanderedLine, wanderedRing } from '../math/plane/drawn-edges.js';
import { sidedWay } from '../math/plane/sided-way.js';

test('a point beside a street lies to its right, at the height of the ground there', () => {
  const street = sidedWay([[0, 0], [60, 0], [60, 30]], [2, 5, 3]); // prettier-ignore
  assert.deepEqual(street.at(20, 2.5), [20, -2.5, 3]);
  assert.deepEqual(street.at(75), [60, 15, 4]);
});

test('a wandered line keeps to its way within its reach and ends where it did', () => {
  const line = wanderedLine([[0, 0], [100, 0]], { step: 1, reach: 3, seed: 5 }); // prettier-ignore
  assert.equal(line.length, 101);
  assert.deepEqual(line.at(-1), [100, 0]);
  assert.ok(line.every(([, y]) => Math.abs(y) <= 3) && line.some(([, y]) => Math.abs(y) > 0.5));
  assert.notDeepEqual(wanderedLine([[0, 0], [100, 0]], { step: 1, reach: 3, seed: 6 }), line); // prettier-ignore
});

test('a wandered ring lies between its least and its most', () => {
  for (const [x, y] of wanderedRing({ x: 10, y: -4, rx: 8, ry: 8, turn: 0.7, seed: 3 })) {
    const far = Math.hypot(x - 10, y + 4) / 8;
    assert.ok(far >= 0.82 - 1e-9 && far <= 1.12 + 1e-9);
  }
});

test('a fan widens from its head to its foot and stays within its length', () => {
  const spots = fannedSpots({ x: 0, y: 0, turn: 0, long: 20, head: 2, foot: 10, seed: 7, count: 200 });
  assert.equal(spots.length, 200);
  for (const { x, y } of spots) assert.ok(x >= 0 && x <= 20 && Math.abs(y) <= (2 + (8 * x) / 20) / 2 + 1e-9);
});

test('a stepped line keeps its corners and leaves out its end', () => {
  assert.deepEqual(steppedLine([[0, 0], [10, 0], [10, 4]], 5), [[0, 0], [5, 0], [10, 0]]); // prettier-ignore
});

test('the cells one outline has gained on another', () => {
  const now = [[0, 0], [12, 0], [12, 8], [0, 8]], // prettier-ignore
    before = [[0, 0], [9, 0], [9, 8], [0, 8]], // prettier-ignore
    runs = cellRuns({ within: now, without: before, area: [0, 0, 12, 8] });
  assert.equal(runs.length, 8);
  assert.deepEqual(runs[0], { x: 10.5, y: 0.5, wide: 3 });
  assert.equal(cellRuns({ within: now, area: [0, 0, 12, 8] })[0].wide, 12);
});

test('keys are met at their times, eased between, and held at both ends', () => {
  const keys = [[0, 0, -20], [4, 0, 2], [9, 30, 2]], // prettier-ignore
    at = [0, 0];
  assert.equal(easedKeys(keys, 2, at), at);
  assert.deepEqual(at, [0, -9]);
  assert.deepEqual(easedKeys(keys, 4), [0, 2]);
  assert.deepEqual(easedKeys(keys, -5), [0, -20]);
  assert.deepEqual(easedKeys(keys, 50), [30, 2]);
});

test('a run is cut into even lengths end to end, and the ground under a foot is measured as it is turned', () => {
  const lengths = steppedLengths([0, 0], [0, 10], 4);
  assert.deepEqual(lengths.map(({ z }) => +z.toFixed(3)), [1.667, 5, 8.333]); // prettier-ignore
  assert.ok(lengths.every(({ long, turn }) => Math.abs(long - 10 / 3) < 1e-9 && Math.abs(turn + Math.PI / 2) < 1e-9));
  const [low, high] = groundSpan(x => x, { x: 5, z: 0, wide: 4, deep: 1, turn: Math.PI / 2 });
  assert.ok(Math.abs(high - low - 1) < 1e-9);
});
