/** Lines and outlines drawn from a few points, the ground between two outlines, a town's plots, a person's later self, and keys followed in time. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { groundSpan, steppedLengths } from '../geometry/ground/stepped-lengths.js';
import { easedKeys } from '../math/numbers/eased-keys.js';
import { cellRuns } from '../math/plane/cell-runs.js';
import { fannedSpots, slicedOval, steppedLine, wanderedLine, wanderedRing } from '../math/plane/drawn-edges.js';
import { groundGained, plotGround, plotOnStreet } from '../math/plane/plots.js';
import { sidedWay } from '../math/plane/sided-way.js';
import { laterSelf } from '../runtime/films/later-self.js';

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

test('an oval is cut into boxes that lie within it', () => {
  const slices = slicedOval({ x: 3, y: 4, rx: 10, ry: 5, slice: 4, ends: 2 });
  assert.deepEqual(slices.map(([x]) => x), [-5, -1, 3, 7, 11]); // prettier-ignore
  assert.deepEqual(slices[2], [3, 4, 2, 5]);
  assert.ok(Math.abs(slices[0][3] - 3) < 1e-9);
});

test('a building stands beside its street and faces it', () => {
  const street = [[0, 0], [0, 50]], // prettier-ignore
    left = plotOnStreet(street, { along: 20, side: 'left', back: 10 }),
    right = plotOnStreet(street, { along: 20, side: 'right', back: 10 });
  const facing = ({ rot }) => [Math.sin(rot), -Math.cos(rot)].map(Math.round);
  assert.deepEqual([Math.round(left.u), Math.round(left.v), ...facing(left)], [-10, 20, 1, -0]);
  assert.deepEqual([Math.round(right.u), Math.round(right.v), Math.abs(facing(right)[0]), Math.sign(facing(right)[0])], [10, 20, 1, -1]);
  const [plot, garden] = plotGround([{ id: 'hall', ...left, w: 12, d: 20, garden: [-30, 20, 14, 10] }]);
  assert.deepEqual([plot.id, Math.round(plot.w), Math.round(plot.d), plot.paved], ['plot-hall', 20, 12, true]);
  assert.deepEqual(garden, { id: 'garden-hall', u: -30, v: 20, w: 14, d: 10, garden: true });
});

test('a town keeps the ground its wall took in', () => {
  const outline = [[0, 0], [12, 0], [12, 8], [0, 8]], // prettier-ignore
    strips = groundGained({ outline, earlier: [[12, 0], [6, 4], [12, 8]], name: 'bend' }); // prettier-ignore
  assert.equal(strips.length, 8);
  assert.equal(strips[0].id, 'bend0');
  assert.ok(strips.every(({ u, w, d }) => u + w / 2 === 12 && d === 1));
  assert.throws(() => groundGained({ outline, earlier: [[12, 8], [9, 4], [12, 0]] })); // prettier-ignore
});

test('a person later in life has an entry of their own, and lives where it says', () => {
  const miller = { name: 'The miller', look: { garb: 'tunic', age: 0 }, home: { at: 'mill' } };
  assert.deepEqual(laterSelf(miller, { age: 1 }), { name: 'The miller', look: { garb: 'tunic', age: 1 } });
  assert.deepEqual(laterSelf(miller, {}, { at: 'inn' }).home, { at: 'inn' });
  assert.deepEqual(miller.home, { at: 'mill' });
});
