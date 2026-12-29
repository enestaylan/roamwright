import assert from 'node:assert/strict';
import test from 'node:test';
import { gapOf, lappedOpening, shutAt } from '../geometry/people/front-opening.js';

const OPEN = [
  [1.47, 0.04],
  [1.3, 0],
];

test('an opening narrows from the neck to where it is shut', () => {
  const gap = gapOf(OPEN);
  assert.equal(gap(1.6), 0.04);
  assert.ok(Math.abs(gap(1.385) - 0.02) < 1e-9);
  assert.equal(shutAt(OPEN), 1.3);
});

test('a lapped one is as wide, and its foot lies under the strip, to the right of the middle', () => {
  const { outside, strip } = lappedOpening(OPEN, 0.016);
  assert.ok(outside(0, 1.46) < 0 && outside(0.045, 1.46) > 0 && outside(-0.045, 1.46) > 0);
  // where it is as good as closed the gap is at the strip's edge
  assert.ok(Math.abs(strip(0.0155, 1.301)) < 1e-3 && outside(0, 1.301) > 0.014);
  // below its foot nothing is cut out; the strip's side is measured from its edge, and the side beneath is less than 0 close to it
  assert.equal(outside(0.016, 1.2), Infinity);
  assert.ok(Math.abs(strip(0, 1.2) - 0.016) < 1e-9 && strip(0.02, 1.2) < 0 && strip(0.2, 1.2) > 1);
});
