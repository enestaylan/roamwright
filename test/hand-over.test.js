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

test('heldBytes includes both vertex attributes and the index buffer', () => {
  const { heldBytes } = createHandOver({ painted: async () => {}, frameShare: () => 1000 });
  const geometry = {
    attributes: { position: { array: new Float32Array(30) }, normal: { array: new Int8Array(30) } },
    index: { array: new Uint16Array(18) },
  };
  assert.equal(heldBytes(geometry), 120 + 30 + 36);
});
