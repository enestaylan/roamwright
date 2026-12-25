import assert from 'node:assert/strict';
import test from 'node:test';
import { APART, apartFromSkin } from '../geometry/people/cloth-colour.js';

const parts = hex => [hex >> 16, (hex >> 8) & 255, hex & 255],
  between = (a, b) => Math.hypot(...parts(a).map((v, i) => v - parts(b)[i])),
  // which of its three parts are the stronger, and by what share
  hue = hex => parts(hex).map(v => v / Math.max(...parts(hex)));

test('no cloth has the colour of its wearer, on any skin', () => {
  for (const skin of [0x17171c, 0x4a3226, 0x8a6044, 0xaa7756, 0xc69977, 0xe8d8c0, 0xffffff, 0x000000])
    for (const off of [0, 3, -9, 14]) {
      const cloth = parts(skin).reduce((sum, v, i) => (sum << 8) | Math.min(255, Math.max(0, v + (i === 1 ? off : -off))), 0),
        worn = apartFromSkin(cloth, skin);
      if (cloth === 0) continue; // black has no lighter shade of its own
      assert.ok(between(worn, skin) >= APART, `${cloth.toString(16)} on ${skin.toString(16)} is ${worn.toString(16)}`);
    }
});

test('it stays the colour it is called by, and what is clear of the skin is left alone', () => {
  assert.equal(apartFromSkin(0x23405f, 0x8a6044), 0x23405f);
  const [before, after] = [0x8a6448, apartFromSkin(0x8a6448, 0x8a6044)].map(hue);
  assert.ok(before.every((v, i) => Math.abs(v - after[i]) < 0.02));
  assert.ok(Math.max(...parts(apartFromSkin(0x15151b, 0x17171c))) < 0x40, 'black stays black');
});
