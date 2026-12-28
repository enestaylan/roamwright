/**
 * Stills of one thing alone, on a page of its own that a world keeps beside its tools: a person, a horse, a ship, a tree in the world's own
 * light, from the source modules with no build. Such a page sets `window.done` once it is drawn. It is told what to show in one of two ways:
 *
 * - by its address: each query (`view=bow&hour=0.3`) opens it afresh; what it leaves in `window.result` is printed;
 * - by shots: a page with `window.look(shot)` is opened once and draws each; `window.stand(shot)`, if it has one, first sets up what the
 *   shot asks for and gives lines to print.
 *
 *   const { runLabStills } = require('roamwright/tools/lab-stills.cjs');
 *   await runLabStills(driver, { page: 'ship', name: 'trader', folder: 'tools/', asks: ['view=bow', 'view=stern'] });
 *
 * With `cost=1` in a query it also prints what one drawing of the picture costs.
 * @module
 */
'use strict';
const files = require('fs');
const path = require('path');
const { openDone } = require('./page-done.cjs');

const INSTALLED = /(?:\/|(?:\.\.\/)*)node_modules\/roamwright\//g, // where a page's import map finds the engine
  LOADS_MS = 240000, // the page loads every module by itself, which a busy machine takes minutes over
  COSTS = /(?:^|&)cost=1/;

/** Has every page begin its chance at the same number, so that a thing stands on the same foot in each still. */
function seedChance(seed) {
  let state = seed;
  Math.random = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
}

/** Notes when each drawing is done: a pixel read back from the sheet's canvas waits for the card to have finished it. */
function noteDrawings() {
  if (!/[?&]cost=1/.test(location.search)) return;
  const own = CanvasRenderingContext2D.prototype.drawImage;
  window.drawnAt = [];
  CanvasRenderingContext2D.prototype.drawImage = function (...of) {
    own.apply(this, of);
    if (this.canvas.width !== innerWidth) return;
    this.getImageData(0, 0, 1, 1);
    window.drawnAt.push(performance.now());
  };
}

/** What a drawing took, by the moments each was done, the first twenty left out; nothing where there were no more. */
function drawingCost(drawnAt) {
  const took = drawnAt
    .slice(1)
    .map((at, i) => at - drawnAt[i])
    .slice(20)
    .sort((a, b) => a - b);
  if (!took.length) return '';
  return `median ${took[took.length >> 1].toFixed(2)} ms, lowest eighth ${took[took.length >> 3].toFixed(2)} ms`;
}

/**
 * The words of a command line as options: `<page> <name> [width height] <query> ... | <json shots> | @<file.json>`, `--engine=<path>`.
 *
 * @param {string[]} words
 * @returns {{ page: string, name: string, width?: number, height?: number, engine?: string, asks?: string[], shots?: object[] }}
 */
function parseLabWords(words) {
  const [page, name, ...rest] = words.filter(word => !word.startsWith('--engine=')),
    engine = words.find(word => word.startsWith('--engine='))?.slice(9),
    size = /^\d+$/.test(rest[0]) && /^\d+$/.test(rest[1]) ? rest.splice(0, 2).map(Number) : [];
  if (!page || !name) throw new Error('name the page and the still: lab <page> <name> ...');
  const told = { page, name, width: size[0], height: size[1], engine },
    [first] = rest;
  if (!first || !/^[[@]/.test(first)) return { ...told, asks: rest.length ? rest : undefined };
  return { ...told, shots: JSON.parse(first[0] === '@' ? files.readFileSync(first.slice(1), 'utf8') : first) };
}

/**
 * Takes the stills, each saved as `<OUT>/<page>-<name>-<number, or the shot's n>.jpg`.
 *
 * @param {object} driver Page driver from `createPageDriver`.
 * @param {object} options
 * @param {string} options.page The page's name, without `.html`, or its path from `folder`; a still is called by the last part of it.
 * @param {string} options.name What the stills are called.
 * @param {string} [options.folder=''] Where the pages lie, from the address the driver opens.
 * @param {string[]} [options.asks=['']] The queries, a still each.
 * @param {object[]} [options.shots] What `window.look` is told, a still each, in place of `asks`: `{ n, ... }`, the rest as the page says.
 * @param {number} [options.width] Of the picture, else the page's own in `pages`.
 * @param {number} [options.height]
 * @param {string} [options.engine] Another engine for the page to draw with than the one installed: its path from the page.
 * @param {Record<string, { width?: number, height?: number, seed?: number }>} [options.pages={}] By page: the size it is laid out for (1280 x 900),
 *   and the number its chance begins at.
 * @returns {Promise<string[]>} The files.
 */
async function runLabStills(driver, { page: of, name, folder = '', asks = [''], shots, width, height, engine, pages = {} }) {
  const laid = pages[of] ?? {},
    costs = !shots && asks.some(ask => COSTS.test(ask)),
    saved = [],
    address = new URL(`${folder}${of}.html`, driver.BASE).href;
  if (costs && process.env.RUNNER_KIND === 'look') throw new Error('cost=1 times the card: run it as a measurement');
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU }),
    page = await browser.newPage({ viewport: { width: width ?? laid.width ?? 1280, height: height ?? laid.height ?? 900 } });
  page.on('pageerror', error => console.log('PAGE ERROR', (error.stack || error.message).slice(0, 1400)));
  page.on('response', answer => answer.status() >= 400 && console.log('HTTP', answer.status(), answer.url()));
  page.on('console', m => (m.type() === 'error' || m.type() === 'warning') && console.log('CONSOLE', m.text().slice(0, 900)));
  if (laid.seed !== undefined) await page.addInitScript(seedChance, laid.seed);
  if (costs) await page.addInitScript(noteDrawings);
  if (engine)
    await page.route(`**/${of}.html*`, async route => {
      const answer = await route.fetch(),
        html = await answer.text();
      await route.fulfill({ response: answer, body: html.replace(INSTALLED, engine) });
    });
  const save = async (mark, told) => {
    const still = `${path.basename(of)}-${name}-${mark}`;
    await page.screenshot({ path: `${driver.OUT}/${still}.jpg`, type: 'jpeg', quality: 88 });
    console.log('saved', still, told);
    saved.push(still);
  };
  files.mkdirSync(driver.OUT, { recursive: true });
  try {
    if (shots) {
      await openDone(page, address, LOADS_MS);
      for (const [at, shot] of shots.entries()) {
        for (const told of await page.evaluate(async shot => (await window.stand?.(shot)) ?? [], shot)) console.log(JSON.stringify(told));
        await save(shot.n ?? at, JSON.stringify(await page.evaluate(shot => window.look(shot), shot)));
      }
    } else
      for (const [at, ask] of asks.entries()) {
        await openDone(page, `${address}?${ask}&v=${Date.now()}`, LOADS_MS);
        const cost = costs && drawingCost(await page.evaluate(() => window.drawnAt ?? [])),
          result = await page.evaluate(() => window.result);
        if (cost) console.log('cost', `${name}-${at}`, cost);
        if (result !== undefined) console.log(JSON.stringify(result));
        await save(at, ask);
      }
  } finally {
    await driver.closeBrowser(browser);
  }
  return saved;
}

module.exports = { drawingCost, parseLabWords, runLabStills };
