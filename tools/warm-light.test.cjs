'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { WARM_LIGHT, countWarmLight, runWarmLight } = require('./warm-light.cjs');

// A picture of 40 by 20 in one colour, but for the points given.
function picture(colour, points = {}) {
  const width = 40,
    height = 20,
    pixels = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) pixels.set([...(points[`${i % width},${Math.floor(i / width)}`] ?? colour), 255], i * 4);
  return { width, height, pixels };
}
const FLAME = [220, 150, 60],
  GAS = [190, 200, 230],
  DIM_FLAME = [110, 70, 20],
  WHITE = [200, 200, 195];

test('a flame counts as warm, gaslight apart, and neither a dim wall nor what the overlay covers', () => {
  const night = picture([8, 9, 14], {
    '10,10': FLAME,
    '11,10': FLAME,
    '12,10': GAS,
    '13,10': DIM_FLAME,
    '14,10': WHITE,
    '0,10': FLAME,
    '20,0': FLAME,
    '39,2': FLAME,
  });
  assert.deepEqual(countWarmLight(night, WARM_LIGHT), { warm: 2, perMegapixel: 2500, cool: 1 });
  assert.equal(countWarmLight(night, { ...WARM_LIGHT, overlay: [] }).warm, 5);
});

test('the stills are named with their counts', async t => {
  const said = [];
  t.mock.method(console, 'log', line => said.push(line));
  const fs = require('node:fs');
  t.mock.method(fs, 'readFileSync', () => Buffer.from(''));
  const page = { evaluate: async (_, [stills]) => stills.map(() => ({ warm: 2, perMegapixel: 2500.4, cool: 1 })) },
    driver = { chromium: { launch: async () => ({ newPage: async () => page, close: async () => {} }) } };
  await runWarmLight(driver, { argv: ['a.jpg'] });
  assert.deepEqual(said, ['a.jpg: warm 2 (2500 per megapixel), blue-white 1']);
  await assert.rejects(runWarmLight(driver, { argv: [] }), /name the stills/);
});
