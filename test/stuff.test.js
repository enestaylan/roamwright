// The colour a part is told (geometry/builder/stuff.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { paint } from '../geometry/builder/stuff.js';

test('a part takes hex, a linear colour or a stuff, and refuses a list of colours', () => {
  const into = { tags: new Map() },
    glow = [4, 2.5, 1];
  assert.equal(paint(into, 0x756a59).length, 3);
  assert.equal(paint(into, glow), glow, 'a light may be stronger than white');
  assert.ok(into.tags.has(paint(into, { color: 0x69493d, of: 'leather', worn: 0.4 })));
  assert.throws(() => paint(into, [0x756a59, 0x665d50]), /a list of 2/);
  assert.throws(() => paint(into, [0x5c5448]), /a list of 1/);
});
