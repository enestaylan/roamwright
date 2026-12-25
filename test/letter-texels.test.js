import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LETTERS, LETTER_CELLS, letterTexels } from '../math/textures/letter-texels.js';

test('every letter and figure has a cell of its own with strokes and room round them', () => {
  const { data, width, height } = letterTexels(),
    { columns, width: wide, height: tall } = LETTER_CELLS,
    seen = new Set();
  assert.equal(data.length, width * height);
  [...LETTERS].forEach((sign, cell) => {
    const [left, foot] = [(cell % columns) * wide, Math.floor(cell / columns) * tall];
    let [ink, edge, print] = [0, 0, ''];
    for (let j = 0; j < tall; j++)
      for (let i = 0; i < wide; i++) {
        const on = data[(foot + j) * width + left + i] > 127;
        print += on ? '1' : '0';
        if (on) ink++;
        if (on && (i === 0 || j === 0 || i === wide - 1 || j === tall - 1)) edge++;
      }
    assert.ok(ink > 0.05 * wide * tall && ink < 0.6 * wide * tall, `${sign} has ${ink} texels of ink`);
    assert.equal(edge, 0, `${sign} runs out of its cell`);
    seen.add(print);
  });
  // the letter O and the nought are drawn alike
  assert.ok(seen.size >= LETTERS.length - 1, 'two signs look the same');
});
