// The stretches in which a lane's measurement holds the other runs (counting.cjs): while it asks a loaded page, and no more.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { LOADING, gateThere, stretches, watchPages } = require('./counting.cjs');

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/** A browser type whose pages note what is asked of them and whether the others are held meanwhile. */
function stage(options = {}) {
  const seen = [];
  const said = [];
  let held = false;
  const at = { seconds: 1, gate: false };
  const parts = stretches('/work', {
    hold: async () => ((held = true), () => ((held = false), { processes: 3, seconds: at.seconds })),
    gate: () => at.gate,
    say: line => said.push(line),
    settleMs: 0,
    breathMs: 0,
    ...options,
  });
  const note = name => async () => void seen.push(`${name}${held ? ' alone' : ''}`);
  const names = ['goto', 'reload', 'evaluate', 'waitForFunction', 'waitForTimeout', 'close'];
  const page = async () => Object.fromEntries(names.map(name => [name, note(name)]));
  const type = {
    launch: async () => ({ newPage: page, newContext: async () => ({ newPage: page, close: note('shut') }), close: note('end') }),
  };
  watchPages(type, parts);
  return { at, held: () => held, parts, said, seen, type };
}

test('the others are held from the first thing asked of a loaded page until it loads another or closes', async () => {
  const { held, parts, seen, type } = stage();
  const browser = await type.launch();
  const page = await (await browser.newContext()).newPage();
  await page.evaluate();
  await page.goto();
  await page.waitForFunction();
  assert.ok(!held());
  await page.evaluate();
  await page.waitForFunction();
  await page.waitForTimeout();
  await page.reload();
  await page.evaluate();
  await browser.newPage();
  assert.ok(!held());
  await page.evaluate();
  await page.close();
  await browser.close();
  assert.deepEqual(
    seen.join(', '),
    'evaluate, goto, waitForFunction, evaluate alone, waitForFunction alone, waitForTimeout alone, reload, evaluate alone, evaluate alone, close, end',
  );
  assert.match(parts.said(), /alone for 3\.0 s in 3 stretch/);
});

test('while the driver enters a place nothing is held, and the wait after it is still the load', async () => {
  const { seen, type } = stage();
  const page = await (await type.launch()).newPage();
  globalThis[LOADING] = true;
  await page.goto();
  await page.waitForFunction();
  await page.evaluate();
  globalThis[LOADING] = false;
  await page.waitForFunction();
  await page.evaluate();
  assert.deepEqual(seen, ['goto', 'waitForFunction', 'evaluate', 'waitForFunction', 'evaluate alone']);
});

test('a long stretch ends once what was asked last is read, and the others have their time before the next', async () => {
  const { held, seen, type } = stage({ longMs: 40, breathMs: 120 });
  const page = await (await type.launch()).newPage();
  await page.goto();
  await page.evaluate();
  await sleep(60);
  await page.waitForTimeout();
  assert.ok(held(), 'what records in the page goes on through a wait');
  await page.evaluate();
  assert.ok(!held());
  const from = Date.now();
  await page.evaluate();
  assert.ok(Date.now() - from >= 110 && held());
  assert.deepEqual(seen, ['goto', 'evaluate alone', 'waitForTimeout alone', 'evaluate alone', 'evaluate alone']);
});

test('no stretch begins beside a gate, one that meets a gate ends, and one longer than a hush lasts is told', async () => {
  const { at, held, parts, said, type } = stage();
  const page = await (await type.launch()).newPage();
  await page.goto();
  at.gate = true;
  await page.evaluate();
  assert.ok(!held());
  at.gate = false;
  await page.evaluate();
  assert.ok(held());
  at.gate = true;
  await sleep(700);
  assert.ok(!held());
  at.gate = false;
  at.seconds = 31;
  await page.evaluate();
  await page.goto();
  assert.equal(said.length, 2);
  assert.match(said[0], /a gate is on the Mac/);
  assert.match(said[1], /the others went on after 20 s of 31/);
  assert.match(parts.said(), /1 beside a gate/);
  assert.match(stage().parts.said(), /asked no page/);
});

test('a gate is there while a holder of it lives', t => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-counting-'));
  t.after(() => fs.rmSync(work, { recursive: true, force: true }));
  assert.ok(!gateThere(work));
  fs.mkdirSync(path.join(work, 'turn-gate'));
  fs.writeFileSync(path.join(work, 'turn-gate', 'old'), '99999999 far');
  assert.ok(!gateThere(work));
  fs.writeFileSync(path.join(work, 'turn-gate', 'one'), `${process.pid} far`);
  assert.ok(gateThere(work));
});
