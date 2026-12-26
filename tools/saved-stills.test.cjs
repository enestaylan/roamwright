'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { measureStills } = require('./saved-stills.cjs');
const { runImageDiff } = require('./look-compare.cjs');

// A page that decodes a "still" of ours: a file of JSON with its width, its height and one grey for all its pixels.
function standIn(t, stills) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'saved-stills-'));
  t.after(() => fs.rmSync(folder, { recursive: true }));
  t.mock.method(globalThis, 'fetch', async url => ({ blob: async () => JSON.parse(Buffer.from(url.split('base64,')[1], 'base64')) }));
  const old = { createImageBitmap: globalThis.createImageBitmap, OffscreenCanvas: globalThis.OffscreenCanvas };
  t.after(() => Object.assign(globalThis, old));
  globalThis.createImageBitmap = async still => still;
  globalThis.OffscreenCanvas = class {
    getContext() {
      let drawn;
      return {
        drawImage: still => (drawn = still),
        getImageData: (x, y, width, height) => ({ data: new Uint8ClampedArray(width * height * 4).fill(drawn.grey) }),
      };
    }
  };
  let open = 0;
  const page = { evaluate: async (run, told) => run(structuredClone(told)) },
    launch = async () => (open++, { newPage: async () => page, close: async () => open-- });
  const files = stills.map((still, i) => {
    const file = path.join(folder, `${i}.jpg`);
    fs.writeFileSync(file, JSON.stringify(still));
    return file;
  });
  return { driver: { chromium: { launch } }, files, open: () => open };
}

test('stills are measured where they are decoded, with the values and functions the measure is told', async t => {
  const { driver, files, open } = standIn(t, [
      { width: 4, height: 2, grey: 10 },
      { width: 3, height: 1, grey: 20 },
    ]),
    measure = (images, { add, twice }) => images.map(({ width, height, pixels }) => [width, height, pixels.length, twice(pixels[0]) + add]);
  assert.deepEqual(await measureStills(driver, files, measure, { add: 1, twice: n => n * 2 }), [
    [4, 2, 32, 21],
    [3, 1, 12, 41],
  ]);
  const fails = () => {
    throw new Error('cannot be measured');
  };
  await assert.rejects(measureStills(driver, files, fails), /cannot be measured/);
  assert.equal(open(), 0, 'the browser is closed whatever happens');
});

test('two stills are compared by their pixels, and only when they are of one size', async t => {
  t.mock.method(console, 'log', () => {});
  const { driver, files } = standIn(t, [
      { width: 4, height: 2, grey: 10 },
      { width: 4, height: 2, grey: 10 },
      { width: 4, height: 2, grey: 90 },
      { width: 2, height: 4, grey: 10 },
    ]),
    [first, same, other, turned] = files;
  assert.equal((await runImageDiff(driver, { argv: [first, same] })).differ, 0);
  assert.ok((await runImageDiff(driver, { argv: [first, other] })).differ > 0);
  await assert.rejects(runImageDiff(driver, { argv: [first, turned] }), /same nonzero dimensions/);
  await assert.rejects(runImageDiff(driver, { argv: [first] }), /name the two stills/);
});
