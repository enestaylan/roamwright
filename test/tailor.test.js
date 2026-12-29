/** The clothes of a people under their own names. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { tailor } from '../geometry/people/tailor.js';

test('a garment by its name here has its usual numbers, its colour, and what one look says otherwise', () => {
  const { gown } = tailor({ gown: { cut: 'robe', hem: 0.16, flare: 1.4 } });
  assert.deepEqual(gown(0x713229), { cut: 'robe', hem: 0.16, flare: 1.4, colour: 0x713229 });
  assert.deepEqual(gown(1, { hem: 0.3 }), { cut: 'robe', hem: 0.3, flare: 1.4, colour: 1 });
  assert.equal(gown(2).hem, 0.16, 'and the next is as ever');
});
