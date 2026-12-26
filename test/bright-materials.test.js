/** What shines and what no light changes. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { DoubleSide } from 'three';
import { createMatteMaterial, createShinyMaterial, createUnlitMaterial } from '../rendering/materials/bright-materials.js';

test('a look is taken by its name, and a wrong one is told the nearest', () => {
  const coin = createShinyMaterial(),
    blood = createShinyMaterial('wet', { color: 0x11070a });
  assert.ok(coin.vertexColors && coin.metalness > 0.7);
  assert.ok(!blood.vertexColors && blood.roughness < coin.roughness);
  assert.equal(createShinyMaterial('polished', { glow: 0x07070e }).emissive.getHex(), 0x07070e);
  assert.throws(() => createShinyMaterial('polishd'), /polished/);
});

test('what no light changes hides what is behind it, unless it is told to let it through', () => {
  const coals = createUnlitMaterial(),
    shadow = createUnlitMaterial({ opacity: 0 });
  assert.ok(coals.depthWrite && !coals.transparent);
  assert.ok(!shadow.depthWrite && shadow.transparent && shadow.opacity === 0);
  const thread = createUnlitMaterial({ color: 0xffffff, both: true, fog: false });
  assert.equal(createUnlitMaterial({ gain: 3 }).color.r, 3);
  assert.ok(coals.fog && !thread.fog && thread.side !== coals.side);
});

test('a dull one reads the corners unless it is told a colour, and is seen through only if it is told so', () => {
  const plain = createMatteMaterial();
  assert.ok(plain.isMeshLambertMaterial && plain.vertexColors && !plain.transparent);
  const veil = createMatteMaterial({ color: 0x334455, opacity: 0.5, both: true });
  assert.ok(!veil.vertexColors && veil.transparent);
  assert.equal(veil.side, DoubleSide);
});
