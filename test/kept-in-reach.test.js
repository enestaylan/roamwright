import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4 } from 'three';
import { isInReach } from '../math/numbers/kept-in-reach.js';
import { createMooringLines } from '../rendering/ships/mooring-lines.js';

test('what is there stays a little beyond its reach, and comes only within it', () => {
  assert.equal(isInReach(false, 59.9, 60), true);
  assert.equal(isInReach(false, 60.1, 60), false);
  assert.equal(isInReach(true, 62.9, 60), true);
  assert.equal(isInReach(true, 63.1, 60), false);
  assert.equal(isInReach(true, 60.1, 60, 0), false, 'without a band it goes at the reach itself');
});

test('an eye that sways at the very edge does not make a ship’s hawsers come and go', () => {
  const lines = createMooringLines(new Group(), { leads: [{ from: [0, 2, 0], to: [2, 3, -9] }], seen: 100 }),
    where = new Matrix4();
  let changes = 0,
    was = null;
  for (let i = 0; i < 40; i++) {
    lines.update(where, { x: 100 + Math.sin(i) * 0.5, z: 0 });
    const [{ visible }] = lines.ropes;
    if (was !== null && visible !== was) changes++;
    was = visible;
  }
  assert.ok(changes <= 1, `they came or went ${changes} times`);
  lines.update(where, { x: 110, z: 0 });
  assert.equal(lines.ropes[0].visible, false, 'from farther off they are not drawn');
});
