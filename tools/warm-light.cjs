// How much warm light there is in night stills: lanterns, braziers, fires and lit windows, told by numbers, so that two towns or two
// builds of one compare. Blue-white gaslight and moonlit stone are counted apart.
//
//   runWarmLight(driver, { argv })      <still.jpg> ...
//
// Compare only stills of the same size, height and hour. The page's own overlay is left out of the count.
'use strict';
const { measureStills } = require('./saved-stills.cjs');

/** What counts as warm light, on a scale of 0 to 255, and the page's overlay. */
const WARM_LIGHT = Object.freeze({
  bright: 120, // a pixel's brightest channel at least this: lit, not a lit wall in shadow
  warm: 45, // its red over its blue by at least this: the light of a flame, not stone or gas
  cool: 10, // its blue over its red by at least this: gaslight and moonlight
  // shares of the width and height, [left, top, right, bottom]: the sidebar, the compass and place name along the top, the map at the top right
  overlay: [
    [0, 0, 0.03, 1],
    [0, 0, 1, 0.075],
    [0.875, 0, 1, 0.42],
  ],
});

/**
 * Counts the warm light in a picture. Passed to a page as text; must remain self-contained.
 *
 * @param {{ width: number, height: number, pixels: ArrayLike<number> }} image RGBA, row by row.
 * @param {typeof WARM_LIGHT} limits
 * @returns {{ warm: number, perMegapixel: number, cool: number }} Pixels of warm light, those per million of the picture's, and pixels of
 *   blue-white light.
 */
function countWarmLight({ width, height, pixels }, { bright, warm, cool, overlay }) {
  const boxes = overlay.map(([left, top, right, bottom]) => [left * width, top * height, right * width, bottom * height].map(Math.trunc));
  let warmPixels = 0,
    coolPixels = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4,
        red = pixels[at],
        blue = pixels[at + 2];
      if (Math.max(red, pixels[at + 1], blue) < bright) continue;
      if (boxes.some(([left, top, right, bottom]) => x >= left && x < right && y >= top && y < bottom)) continue;
      if (red - blue >= warm) warmPixels++;
      if (blue - red >= cool) coolPixels++;
    }
  return { warm: warmPixels, perMegapixel: warmPixels / ((width * height) / 1e6), cool: coolPixels };
}

/**
 * Prints the warm light of each still.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string[]} options.argv The stills.
 * @param {Partial<typeof WARM_LIGHT>} [options.limits] Another overlay, or other limits.
 * @returns {Promise<object[]>} What {@link countWarmLight} gave for each.
 */
async function runWarmLight(driver, { argv, limits = {} }) {
  if (!argv.length) throw new Error('name the stills to count');
  const counts = await measureStills(driver, argv, (images, { count, held }) => images.map(image => count(image, held)), {
    count: countWarmLight,
    held: { ...WARM_LIGHT, ...limits },
  });
  counts.forEach(({ warm, perMegapixel, cool }, i) =>
    console.log(`${argv[i]}: warm ${warm} (${perMegapixel.toFixed(0)} per megapixel), blue-white ${cool}`),
  );
  return counts;
}

module.exports = { WARM_LIGHT, countWarmLight, runWarmLight };
