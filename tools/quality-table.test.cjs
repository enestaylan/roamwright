'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { installLoss, KINDS, WEIGHTS } = require('./quality-loss.cjs');
const { besideStart, formatTable, noiseOf, partCard, tableOf } = require('./quality-table.cjs');

test('what grows with the picture is work by the pixel', () => {
  // 8 ms by the pixel and 2 by the shape: at half the sides a quarter of the 8 is left
  assert.deepEqual(partCard(10, 4, 0.5), { pixels: 8, shapes: 2 });
});

test('a card that slows down meanwhile costs a setting nothing, and the starts tell the noise', () => {
  assert.deepEqual(besideStart([1, 2, 3], [2.5, 3.5]), [1, 1]);
  assert.deepEqual(besideStart([1, 2, 3], [2.5, 1.5, 3.5], 2), [1, 0, 1]);
  assert.equal(noiseOf([1, 2, 3, 4]), 0);
  assert.ok(noiseOf([1, 1.4, 1, 1, 1.2, 1]) > 0.1);
});

const steps = [
  { name: 'mirror', settings: [{ mirror: true }, { mirror: false }] },
  { name: 'relief', settings: [{ relief: true }, { relief: false }] },
];
const cost = (pixels, memory = 0) => ({ pixels, shapes: 0, script: 0, memory });
const view = (name, mirror, relief, lost) => ({
  view: name,
  steps,
  frame: { card: 4, script: 2, memory: 100 },
  noise: { card: 0.1, script: 0.1, loss: 0.05 },
  costs: { mirror: [cost(mirror, 20), cost(0)], relief: [cost(relief), cost(0)] },
  losses: { mirror: [{ loss: 0 }, { loss: lost }], relief: [{ loss: 0 }, { loss: 2 }] },
});

test('a step gains what its setting costs less, the mean of the views and the view where it is most', () => {
  const table = tableOf([view('bay', 2, 1, 1), view('plain', 0, 1, 0)]),
    mirror = table.rows.find(row => row.step === 'mirror');
  assert.deepEqual(mirror.card, { mean: 1, middle: 1, most: 2, where: 'bay' });
  assert.equal(mirror.share.mean, 0.25);
  assert.equal(mirror.memory.mean, 20);
  assert.deepEqual(mirror.loss, { mean: 0.5, middle: 0.5, most: 1, where: 'bay' });
  const lines = formatTable(table)
    .split('\n')
    .filter(line => /^\| (mirror|relief)/.test(line));
  assert.match(lines[0], /^\| mirror 0 to 1 \| mirror false \| 1.00 \(25 %\) \| 2.00, bay/, 'the same gain for less loss stands first');
});

test('costs and losses of one view may come from two files', () => {
  const { costs, frame, ...lost } = view('bay', 2, 1, 1),
    { losses, ...costly } = view('bay', 2, 1, 1),
    table = tableOf([lost, costly]);
  assert.deepEqual([table.views, table.costed], [['bay'], ['bay']]);
  assert.equal(table.rows[0].card.mean, 2);
  assert.equal(table.rows[0].loss.mean, 1);
  assert.ok(costs && frame && losses);
});

test('a step a view has no figures for is told by the others', () => {
  const bay = view('bay', 2, 1, 1),
    { mirror, ...others } = view('plain', 0, 3, 0).costs,
    table = tableOf([bay, { ...view('plain', 0, 3, 0), costs: others }]);
  assert.ok(mirror);
  assert.equal(table.rows[0].card.mean, 2);
  assert.equal(table.rows[1].card.mean, 2);
});

test('a picture loses nothing beside itself, and a change on a face counts more than one beside it', () => {
  const width = 64,
    height = 64,
    drawn = new Uint8ClampedArray(width * height * 4).fill(128);
  global.window = { app: { renderer: { domElement: { width, height } } } };
  global.OffscreenCanvas = class {
    getContext() {
      return { drawImage() {}, getImageData: () => ({ data: drawn }) };
    }
  };
  installLoss({ debug: 'app', seen: width, weights: WEIGHTS, kinds: KINDS });
  const { take, compare } = global.window.__loss,
    full = [take(), take()],
    even = new Float32Array(width * height).fill(1),
    faced = even.map((v, i) => (i % width < 16 ? WEIGHTS.face : v));
  assert.equal(compare(full, [take(), take()], even).loss, 0);
  for (let y = 0; y < height; y++) drawn[(y * width + 8) * 4] = 255;
  const less = [take(), take()];
  assert.ok(compare(full, less, faced).loss > compare(full, less, even).loss * 1.5);
  assert.equal(compare(full, less, even).flicker, 0, 'a change that stays does not flicker');
  delete global.window;
  delete global.OffscreenCanvas;
});
