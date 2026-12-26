// Saved stills read back as pixels, in a page of the headless browser: what a tool measures of a picture that lies in a file.
'use strict';
const files = require('node:fs');

/**
 * Decodes stills and has them measured where they were decoded.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {string[]} stills The files, JPEG or PNG.
 * @param {(images: { width: number, height: number, pixels: Uint8ClampedArray }[], told: object) => object} measure Runs in the page, so it
 *   reads nothing of its module but what `told` brings; what it gives is sent back as JSON.
 * @param {object} [told={}] Handed to `measure`; a function in it is brought over as its text.
 * @returns {Promise<object>} What `measure` gave.
 */
async function measureStills(driver, stills, measure, told = {}) {
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  try {
    const page = await browser.newPage();
    return await page.evaluate(
      async ([pictures, measureText, values, functions]) => {
        const read = text => (0, eval)('(' + text + ')'),
          images = [];
        for (const picture of pictures) {
          const bitmap = await createImageBitmap(await (await fetch(picture)).blob()),
            context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d');
          context.drawImage(bitmap, 0, 0);
          const { width, height } = bitmap;
          images.push({ width, height, pixels: context.getImageData(0, 0, width, height).data });
        }
        for (const name in functions) values[name] = read(functions[name]);
        return read(measureText)(images, values);
      },
      [
        stills.map(file => `data:image/${/\.png$/i.test(file) ? 'png' : 'jpeg'};base64,${files.readFileSync(file).toString('base64')}`),
        measure.toString(),
        Object.fromEntries(Object.entries(told).filter(([, value]) => typeof value !== 'function')),
        Object.fromEntries(
          Object.entries(told)
            .filter(([, value]) => typeof value === 'function')
            .map(([name, value]) => [name, value.toString()]),
        ),
      ],
    );
  } finally {
    await browser.close();
  }
}

module.exports = { measureStills };
