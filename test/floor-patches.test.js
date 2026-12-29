import assert from 'node:assert/strict';
import test from 'node:test';

import { patchedFloor } from '../geometry/premises/floor-patches.js';
import { insidePolygon } from '../math/plane/polygon.js';

const SQUARE = (x, z, side) => [[x, z], [x, z + side], [x + side, z + side], [x + side, z]]; // prettier-ignore
const areaOf = parts =>
  parts.reduce((sum, part) => sum + Math.abs(part.reduce((twice, [x, z], i) => twice + x * part[(i + 1) % part.length][1] - part[(i + 1) % part.length][0] * z, 0)) / 2, 0); // prettier-ignore
const covers = (parts, x, z) => parts.filter(part => insidePolygon(part, x, z)).length;

test('a patch takes its place out of the floor, and the two together cover it once', () => {
  const carpet = { outline: [[2, 2], [2, 6], [4, 6], [4, 4], [6, 4], [6, 2]] }, // prettier-ignore
    { own, laid } = patchedFloor([SQUARE(0, 0, 8)], [carpet]);
  assert.equal(laid[0].patch, carpet);
  assert.ok(Math.abs(areaOf(laid[0].parts) - 12) < 1e-6);
  assert.ok(Math.abs(areaOf(own) - 52) < 1e-6);
  assert.deepEqual([covers(own, 5, 5), covers(laid[0].parts, 5, 5)], [1, 0], 'in the corner of its L the floor shows');
  assert.deepEqual([covers(own, 3, 5), covers(laid[0].parts, 3, 5)], [0, 1]);
});

test('of two patches that meet the later lies on top, and what reaches out of the room is cut off', () => {
  const [under, over] = [{ outline: SQUARE(1, 1, 4) }, { outline: SQUARE(3, 3, 9) }],
    { own, laid } = patchedFloor([SQUARE(0, 0, 8)], [under, over]),
    partsOf = patch => laid.find(row => row.patch === patch).parts;
  assert.ok(Math.abs(areaOf(partsOf(over)) - 25) < 1e-6);
  assert.ok(Math.abs(areaOf(partsOf(under)) - 12) < 1e-6);
  assert.ok(Math.abs(areaOf(own) - 27) < 1e-6);
});
