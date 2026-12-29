import assert from 'node:assert/strict';
import test from 'node:test';
import { gapOf, lappedOpening, shutAt } from '../geometry/people/front-opening.js';
import { linesOf, PART } from '../geometry/people/sewn-lines.js';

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

test('a sleeve is sewn on where its cut says, the seam of the trunk and of the sleeve at one place', () => {
  const at = (armhole, x) => linesOf({ keep: () => 0.1, armhole }, 0, false)(x, 1.42, 0),
    seam = armhole => {
      let x = 0.1;
      while (at(armhole, x).part === PART.trunk) x += 0.0005;
      return x;
    },
    [common, out] = [seam(undefined), seam(0.8)];
  assert.ok(out > common + 0.01 && out < common + 0.05, `${out} against ${common}`);
  for (const x of [out - 0.0005, out]) assert.ok(Math.abs(at(0.8, x).lines[1]) <= 2, 'the line itself runs there');
});
