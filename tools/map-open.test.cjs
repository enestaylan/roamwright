/** The map's opening, judged by its middle round, and the script the same reading is taken with on a phone. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { runArrivalHeld } = require('./arrival-held.cjs');
const { runMapOpen } = require('./map-open.cjs');

/** A driver of a page whose map holds its first opening for `held` ms, a round each. */
function driverOf(held, t) {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'map-open-'));
  t.after(() => fs.rmSync(out, { recursive: true, force: true }));
  const phase = maxMs => ({ maxMs, over: [], loafs: [], canvasSize: [10, 10] });
  let round = 0;
  const page = {
    on() {},
    goto: async () => {},
    waitForFunction: async () => {},
    evaluate: async () => ({ pre: phase(17), open1: phase(held[round++]), open2: phase(17) }),
  };
  const context = { newPage: async () => page, close: async () => {} };
  return {
    BASE: 'http://localhost:1/',
    OUT: out,
    GPU: {},
    contract: 'WORLD',
    chromium: { launch: async () => ({ newContext: async () => context }) },
    applyStorage: async () => {},
    routeUrl: address => address,
    closeBrowser: async () => {},
  };
}

test('the middle round of the first opening is held to the limit', async t => {
  assert.equal(await runMapOpen(driverOf([20, 90, 25], t), { argv: ['place/harbour'] }), true);
  const slow = driverOf([40, 90, 25], t);
  assert.equal(await runMapOpen(slow, { argv: ['place/harbour'] }), false);
  const [told] = JSON.parse(fs.readFileSync(path.join(slow.OUT, 'map-open.json'), 'utf8')).summary;
  assert.deepEqual([told.address, told.open1Med, told.open1Max, told.ok], ['place/harbour', 40, 90, false]);
  assert.equal(await runMapOpen(driverOf([90], t), { argv: ['place/harbour', '--rounds=1', '--no-fail'] }), true);
});

test('a phone is given the same reading as a script, which sends its answer home', async t => {
  const driver = driverOf([], t),
    file = path.join(driver.OUT, 'phone.js');
  assert.equal(await runMapOpen(driver, { argv: [`--phone-script=${file}`, '--wait=2'] }), true);
  const script = fs.readFileSync(file, 'utf8');
  assert.doesNotThrow(() => new Function(script));
  assert.match(script, /"debugName":"WORLD","waitMs":2000,"trigger":"button"/);
});

test('both want an address', async () => {
  await assert.rejects(runMapOpen({}, {}), /name an address/);
  await assert.rejects(runArrivalHeld({}, {}), /name the address/);
});
