/** The stills of one thing alone: what the words of the command ask for, what is opened and drawn for it, and what a drawing cost. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { drawingCost, parseLabWords, runLabStills } = require('./lab-stills.cjs');

/** A driver whose browser keeps what it was asked; `window` stands in for the page's. */
function driverOf(window, t) {
  const told = { opened: [], shot: [], scripts: [], viewport: null },
    out = fs.mkdtempSync(path.join(os.tmpdir(), 'lab-stills-'));
  t.after(() => fs.rmSync(out, { recursive: true, force: true }));
  const page = {
    on() {},
    off() {},
    addInitScript: async (script, arg) => void told.scripts.push([script.name, arg]),
    goto: async url => void told.opened.push(url.replace(/&v=\d+$/, '')),
    waitForFunction: async () => {},
    evaluate: async (work, arg) => {
      globalThis.window = window;
      return work(arg);
    },
    screenshot: async ({ path: file }) => void told.shot.push(path.basename(file)),
  };
  const browser = { newPage: async ({ viewport }) => ((told.viewport = viewport), page) };
  t.after(() => delete globalThis.window);
  return {
    told,
    driver: { BASE: 'http://localhost:1/', OUT: out, GPU: {}, chromium: { launch: async () => browser }, closeBrowser: async () => {} },
  };
}

test('the words name a page, a still, a size, and queries or shots', () => {
  const ship = parseLabWords(['ship', 'trader', '1800', '1200', 'view=bow', 'view=stern', '--engine=../engine/']);
  assert.deepEqual(ship, {
    page: 'ship',
    name: 'trader',
    width: 1800,
    height: 1200,
    engine: '../engine/',
    asks: ['view=bow', 'view=stern'],
  });
  assert.deepEqual(parseLabWords(['tree', 'oak', '[{"n":"near"}]']).shots, [{ n: 'near' }]);
  assert.equal(parseLabWords(['horse', 'grey']).asks, undefined);
  assert.throws(() => parseLabWords(['ship']), /name the page and the still/);
});

test('each query opens the page afresh, in the size and with the chance it is laid out for', async t => {
  const { driver, told } = driverOf({ result: { triangles: 9 } }, t);
  const pages = { horse: { width: 900, height: 640, seed: 47 } };
  assert.deepEqual(
    await runLabStills(driver, { page: 'horse', name: 'grey', folder: 'tools/', asks: ['view=side', 'view=three'], pages }),
    ['horse-grey-0', 'horse-grey-1'],
  );
  assert.deepEqual(told.opened, ['http://localhost:1/tools/horse.html?view=side', 'http://localhost:1/tools/horse.html?view=three']);
  assert.deepEqual(told.viewport, { width: 900, height: 640 });
  assert.deepEqual(told.scripts, [['seedChance', 47]]);
  assert.deepEqual(told.shot, ['horse-grey-0.jpg', 'horse-grey-1.jpg']);
});

test('shots are drawn on one opening of the page, which first sets up what each asks for', async t => {
  const asked = [],
    { driver, told } = driverOf(
      { stand: shot => (asked.push(['stand', shot.n]), []), look: shot => (asked.push(['look', shot.n]), {}) },
      t,
    );
  await runLabStills(driver, { page: 'tree', name: 'oak', shots: [{ n: 'near' }, { n: 'far' }] });
  assert.equal(told.opened.length, 1);
  assert.deepEqual(asked, [['stand', 'near'], ['look', 'near'], ['stand', 'far'], ['look', 'far']]); // prettier-ignore
  assert.deepEqual(told.shot, ['tree-oak-near.jpg', 'tree-oak-far.jpg']);
});

test('what a drawing cost leaves out the first twenty, and a look may not time the card', async t => {
  assert.equal(drawingCost(Array.from({ length: 15 }, (_, i) => i)), '');
  const slowAtFirst = [0, ...Array.from({ length: 40 }, (_, i) => (i < 20 ? (i + 1) * 50 : 1000 + (i - 19) * 4))];
  assert.equal(drawingCost(slowAtFirst), 'median 4.00 ms, lowest eighth 4.00 ms');
  process.env.RUNNER_KIND = 'look';
  t.after(() => delete process.env.RUNNER_KIND);
  await assert.rejects(runLabStills(driverOf({}, t).driver, { page: 'figure', name: 'a', asks: ['cost=1'] }), /run it as a measurement/);
});
