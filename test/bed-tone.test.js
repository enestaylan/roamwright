import assert from 'node:assert/strict';
import test from 'node:test';
import { bedTone } from 'roamwright/math/land/bed-tone.js';

const STEP = 0.05,
  tones = Array.from({ length: 8000 }, (_, i) => bedTone(i * STEP - 200, 5));

test('the tones of the beds lie from -1 to 1 about nought, and go over into each other without a jump', () => {
  assert.ok(tones.every(tone => tone >= -1 && tone <= 1));
  assert.ok(Math.abs(tones.reduce((a, b) => a + b) / tones.length) < 0.08);
  for (let i = 1; i < tones.length; i++) assert.ok(Math.abs(tones[i] - tones[i - 1]) < 0.75, `at ${i * STEP - 200}`);
});

test('no height moves the pile onto itself, as it does a wave', () => {
  const own = tones.reduce((sum, tone) => sum + tone * tone, 0) / tones.length;
  for (let lag = 30; lag < 1200; lag += 3) {
    let sum = 0;
    for (let i = lag; i < tones.length; i++) sum += tones[i] * tones[i - lag];
    assert.ok(sum / (tones.length - lag) / own < 0.4, `it repeats after ${lag * STEP} beds`);
  }
});

test('the same place gives the same tone, another seed another pile', () => {
  assert.equal(bedTone(3.7, 2), bedTone(3.7, 2));
  assert.notEqual(bedTone(3.7, 2), bedTone(3.7, 3));
});
