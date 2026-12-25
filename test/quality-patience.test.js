import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createQualityPatience } from '../runtime/device/quality-patience.js';

const HELD = { hasHeld: true },
  seconds = (patience, to) => patience.waits(to) / 1000;

test('nothing missed, no wait; a first miss is soon forgotten, sooner where there is room', () => {
  const patience = createQualityPatience();
  assert.equal(seconds(patience, HELD), 0);
  patience.missed(4);
  assert.ok(patience.isFirst());
  assert.equal(seconds(patience, { ...HELD, hasRoom: true }), 5);
  assert.equal(seconds(patience, HELD), 15);
});

test('several misses wait half a minute, and tries in vain ever longer, but not once the load has gone', () => {
  const patience = createQualityPatience();
  for (let i = 0; i < 9; i++) patience.missed(4);
  assert.equal(seconds(patience, HELD), 30);
  for (let i = 0; i < 9; i++) patience.missed(4, { inVain: true });
  assert.equal(seconds(patience, HELD), 180, 'never longer for what has held here');
  assert.equal(seconds(patience, {}), 600);
  assert.equal(seconds(patience, { ...HELD, hasEased: true }), 30);
});

test('a level that has stood forgets its own misses and those below it, not those above', () => {
  const patience = createQualityPatience();
  patience.missed(4);
  patience.missed(4);
  patience.stood(3);
  assert.equal(seconds(patience, HELD), 30);
  patience.stood(4);
  assert.equal(seconds(patience, HELD), 0);
});
