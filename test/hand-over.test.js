import assert from 'node:assert/strict';
import test from 'node:test';
import { createHandOver } from 'roamwright/runtime/hand-over.js';

test('shareLeft is what the frame share still has room for, and is full again after a frame', () => {
  const { countHanded, frameDrawn, frameFull, shareLeft } = createHandOver({ painted: async () => {}, frameShare: () => 1000 });
  assert.equal(shareLeft(), 1000);
  countHanded(600);
  assert.equal(shareLeft(), 400);
  assert.equal(frameFull(), false);
  countHanded(700);
  assert.equal(shareLeft(), 0);
  assert.equal(frameFull(), true);
  frameDrawn();
  assert.equal(shareLeft(), 1000);
});
