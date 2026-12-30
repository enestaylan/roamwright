// A house's round end and its stepped front as corners of a plan, and the rows of a front in a frame of bays.
import assert from 'node:assert/strict';
import test from 'node:test';
import { framedBays } from '../geometry/premises/framed-bays.js';
import { roundEnd, steppedLine } from '../geometry/premises/plan-lines.js';

test('the corners of a round end lie on its arc, and broad bays end where fine ones do', () => {
  const end = roundEnd({ x: 3, z: -2, radius: 12, first: 90, bay: 6, bays: 15 });
  for (const [x, z] of end.corners()) assert.ok(Math.abs(Math.hypot(x - 3, z + 2) - 12) < 0.002);
  assert.deepEqual(end.corner(0), [15, -2]);
  assert.deepEqual(end.corner(15), [3, -14]);
  assert.deepEqual(end.every(2), [0, 1, 3, 5, 7, 9, 11, 13, 15]);
  assert.equal(end.corners(end.every(2), 3, 9).length, 4);
  assert.deepEqual(end.middle(4), end.middle(4, 5));
});

test('a stepped front goes round its piers, and an end within a pier lies on its face', () => {
  const front = { face: -5, out: -6, piers: [[-2, -4], [-8, -10]] }; // prettier-ignore
  assert.deepEqual(steppedLine({ ...front, from: 0, to: -6 }), [[0, -5], [-2, -5], [-2, -6], [-4, -6], [-4, -5], [-6, -5]]); // prettier-ignore
  assert.deepEqual(steppedLine({ ...front, from: -3, to: -9 }), [[-3, -6], [-4, -6], [-4, -5], [-8, -5], [-8, -6], [-9, -6]]); // prettier-ignore
});

test('a front in a frame has windows only where it stands free', () => {
  const [whole, top] = framedBays([0, 0], { long: 20, bays: 5, top: 3, cellars: 1, free: [0, 10] });
  assert.deepEqual(whole.windows.at, [2, 6]);
  assert.equal(whole.piers.to, 2);
  assert.deepEqual(top.storeys, [3]);
  assert.ok(top.windows.at.every(at => at < 10));
});
