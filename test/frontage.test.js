// Street fronts cut into bays.
import assert from 'node:assert/strict';
import test from 'node:test';
import { frontageBays } from '../math/plane/frontage.js';

test('each front is filled by bays of one breadth, and none stands in the lanes between', () => {
  const bays = frontageBays([-40, -15, -11, 9], 8.5);
  assert.equal(bays.length, 5);
  for (const { at, wide, from, to } of bays)
    assert.ok(at - wide / 2 >= from - 1e-9 && at + wide / 2 <= to + 1e-9 && Math.abs(wide - 8.5) < 2);
  assert.deepEqual(bays.map(({ isLast }) => isLast), [false, false, true, false, true]); // prettier-ignore
  assert.equal(frontageBays([0, 2], 8.5).length, 1, 'a front too short for one has one all the same');
});
