// Checks the search of a built world (runtime/search/world-search-page.js) as a visitor uses it. Nothing of it stands in the page before it is opened;
// its key opens it beside the buttons with the world still seen; it finds what is typed half wrong, moves by the arrow keys, says when nothing is
// found and offers the nearest names, and Escape closes it. Then it goes to names one after another: each arrival is told in a line at the foot of
// the page, `another` leads to another place, and Escape puts the line away. A phone's page is held to the same, by touch.
//
//   const { runSearchCheck } = require('roamwright/tools/search-check.cjs');
//   await runSearchCheck(driver, { address: 'location/harbour', finds: ['mara thron', 'Mara Thorn'], goes: [{ seek: 'mill' }] });
//
// Writes search-desk.jpg, search-phone.jpg, search-arrivals.jpg and search-check.json.
'use strict';
const files = require('fs');
const path = require('path');
const { writeContactSheet } = require('./contact-sheet.cjs');

const ARRIVES_MS = 90000;
const BOX = '.ws-box:not([hidden]) .ws-input';

/** In the page: whether the visitor stands in the world and sees it; with `told`, that a line of an arrival other than `before` is up too. */
function standsInPage({ contract, told, before }) {
  const shown = id => {
      const el = document.getElementById(id);
      return !!el && !el.hidden && !el.classList.contains('gone');
    },
    fade = document.getElementById('fade'),
    line = document.querySelector('.ws-banner:not([hidden]) .ws-banner-text')?.textContent.trim() ?? '';
  return (
    window[contract]?.state?.mode === 'play' &&
    !shown('title') &&
    !shown('load') &&
    (!fade || Number(getComputedStyle(fade).opacity) < 0.05) &&
    (!told || (line.length > 0 && line !== before))
  );
}

/** Waits for an arrival, on this page or, where the way leads to another land, on the next. */
async function arrives(page, contract, before) {
  const until = Date.now() + ARRIVES_MS;
  await page.waitForTimeout(450);
  for (;;) {
    const left = until - Date.now();
    if (left <= 0) throw new Error(`the search arrived nowhere in ${ARRIVES_MS / 1000} s (the line before: "${before}")`);
    try {
      await page.waitForFunction(standsInPage, { contract, told: true, before }, { timeout: left });
      await page.waitForTimeout(950);
      return;
    } catch (error) {
      if (!/Execution context was destroyed|Cannot find context|Frame was detached|navigation/i.test(String(error?.message))) throw error;
      await page.waitForLoadState('domcontentloaded', { timeout: Math.max(1000, until - Date.now()) }).catch(() => {});
      await page.waitForTimeout(350);
    }
  }
}

/** In the page: the button of the search among the others, and whether anything of the search stands already. */
function readButton({ button, buttons }) {
  const box = el => {
      const { width, height, top, bottom } = el.getBoundingClientRect();
      return { id: el.id, width, height, top, bottom };
    },
    column = document.querySelector(buttons),
    own = document.querySelector(button);
  return {
    title: own?.getAttribute('title') ?? '',
    label: own?.getAttribute('aria-label') ?? '',
    drawn: !!own?.querySelector('svg'),
    column: [...column.querySelectorAll('button')].filter(el => !el.hidden && getComputedStyle(el).display !== 'none').map(box),
    foot: column.getBoundingClientRect().bottom,
    high: innerHeight,
    box: !!document.querySelector('.ws-box'),
  };
}

/**
 * What is wrong with the button.
 *
 * @param {object} seen As {@link readButton} gives it.
 * @param {string} id Its own.
 * @returns {string[]}
 */
function buttonIssues({ title, label, drawn, column, foot, high }, id) {
  const issues = [],
    at = column.findIndex(button => button.id === id),
    beside = column[at ? at - 1 : 1];
  if (at < 0) return [`no button ${id} among ${column.map(button => button.id).join(', ')}`];
  if (!title || !label || !drawn) issues.push(`the button lacks its title, label or picture: ${JSON.stringify({ title, label, drawn })}`);
  if (beside && (Math.abs(beside.width - column[at].width) >= 1 || Math.abs(beside.height - column[at].height) >= 1))
    issues.push(`the button is of another size than ${beside.id}`);
  if (column.some((button, i) => i && button.top < column[i - 1].bottom - 1)) issues.push('buttons lie over one another');
  if (foot > high + 1) issues.push(`the buttons reach ${Math.round(foot - high)} px under the page`);
  return issues;
}

/** In the page: the open box, for one who sees it and for one who hears it. */
function readBox(buttons) {
  const box = document.querySelector('.ws-box'),
    input = document.querySelector('.ws-input'),
    edges = box.getBoundingClientRect();
  return {
    focused: document.activeElement === input,
    role: input.getAttribute('role'),
    list: document.querySelector('.ws-list')?.getAttribute('role'),
    live: document.querySelector('.ws-live')?.getAttribute('aria-live'),
    besideButtons: edges.left >= document.querySelector(buttons).getBoundingClientRect().right - 2,
    worldSeen: edges.width < innerWidth * 0.5 && edges.height < innerHeight * 0.7 && getComputedStyle(box).backdropFilter === 'none',
    inPage: edges.right <= innerWidth + 1 && edges.bottom <= innerHeight + 1,
  };
}

const readList = page =>
  page.evaluate(() => {
    const rows = [...document.querySelectorAll('.ws-list li')];
    return {
      names: rows.map(row => row.textContent.trim()),
      chosen: rows.filter(row => row.getAttribute('aria-selected') === 'true').length,
      nothing: document.querySelector('.ws-empty')?.textContent.trim() ?? '',
    };
  });

/**
 * @param {object} driver The page driver.
 * @param {object} [options]
 * @param {string} [options.address=''] Where the check begins.
 * @param {[string, string]} [options.finds] What is typed half wrong, and the name that must come first.
 * @param {string} [options.nothing='zzqxxv'] What nothing answers.
 * @param {Array<{ seek: string, says?: string, another?: number }>} [options.goes=[]] The names it goes to: what the line of the arrival must hold, and
 *   how many times `another` is asked for there, each of which must lead to another place.
 * @param {(page: object, at: { seek: string }) => Promise<string>} [options.standsThere] The world's: after each arrival of a name with `another`,
 *   what is amiss with who should stand there, or nothing.
 * @param {string} [options.button='#b-search'] The button that opens it.
 * @param {string} [options.buttons='#btns'] The column it stands in.
 * @param {string} [options.key='/'] The key that opens it.
 * @param {string} [options.anotherKey='r'] The key that leads to another place.
 * @returns {Promise<boolean>} Whether all passed.
 */
async function runSearchCheck(
  driver,
  {
    address = '',
    finds,
    nothing = 'zzqxxv',
    goes = [],
    standsThere,
    button = '#b-search',
    buttons = '#btns',
    key = '/',
    anotherKey = 'r',
  } = {},
) {
  files.mkdirSync(driver.OUT, { recursive: true });
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU }),
    report = { arrivals: [], failures: [] },
    sheets = { desk: [], phone: [], arrivals: [] },
    { contract } = driver,
    fail = why => {
      report.failures.push(why);
      console.log(`FAIL ${why}`);
    },
    all = (whose, issues) => issues.forEach(issue => fail(`${whose}: ${issue}`)),
    keep = async (sheet, page, label) =>
      sheets[sheet].push({ label, image: (await page.screenshot({ type: 'jpeg', quality: 86 })).toString('base64') }),
    lineOf = page => page.evaluate(() => document.querySelector('.ws-banner-text')?.textContent.trim() ?? '');

  async function visit(whose, screen) {
    const context = await browser.newContext(screen),
      page = await context.newPage();
    page.on('pageerror', error => fail(`${whose}: page error: ${error.message}`));
    await driver.enter(page, driver.routeUrl(address));
    await page.waitForFunction(standsInPage, { contract }, { timeout: ARRIVES_MS });
    await page.waitForTimeout(700);
    const seen = (report[whose] = await page.evaluate(readButton, { button, buttons }));
    all(whose, buttonIssues(seen, button.slice(1)));
    return { context, page };
  }
  async function type(page, words) {
    await page.fill('.ws-input', words);
    await page.waitForTimeout(150);
    return readList(page);
  }
  // Goes where `act` leads, and tells of the arrival.
  async function go(page, label, act) {
    const before = await lineOf(page);
    await act();
    await arrives(page, contract, before);
    const line = await lineOf(page);
    report.arrivals.push({ label, line });
    console.log(`arrival ${label}: ${line}`);
    await keep('arrivals', page, `${label}: ${line}`);
    return line;
  }

  try {
    const desk = await visit('desk', { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    if (report.desk.box) fail('desk: the box stands in the page before it was ever opened');
    await onDesk(desk.page);
    await desk.context.close();
    const phone = await visit('phone', driver.PHONE_CONTEXT);
    await onPhone(phone.page);
    await phone.context.close();
    for (const [name, columns, cellWidth, cellHeight] of [
      ['desk', 2, 720, 405],
      ['phone', 2, 720, 332],
      ['arrivals', 4, 640, 360],
    ])
      await writeContactSheet(browser, sheets[name], path.join(driver.OUT, `search-${name}.jpg`), { columns, cellWidth, cellHeight });
  } finally {
    await driver.closeBrowser(browser);
    files.writeFileSync(path.join(driver.OUT, 'search-check.json'), JSON.stringify(report, null, 2));
  }
  console.log(`search-check: ${report.arrivals.length} arrivals, ${report.failures.length} failures`);
  return !report.failures.length;

  async function onDesk(page) {
    await page.keyboard.press(key);
    await page.waitForSelector(BOX, { timeout: 15000 });
    await page.waitForTimeout(250);
    const box = (report.desk.open = await page.evaluate(readBox, buttons));
    if (!box.focused || box.role !== 'combobox' || box.list !== 'listbox' || box.live !== 'polite')
      fail(`desk: the box is not told to one who hears it: ${JSON.stringify(box)}`);
    if (!box.besideButtons || !box.worldSeen) fail(`desk: the box hides the buttons or the world: ${JSON.stringify(box)}`);
    if (finds) {
      const [typed, name] = finds,
        { names } = await type(page, typed);
      if (!names[0]?.includes(name)) fail(`desk: "${typed}" finds "${names[0]}" first, not ${name}`);
      await page.keyboard.press('ArrowDown');
      await page.waitForTimeout(80);
      if ((await readList(page)).chosen !== 1) fail('desk: the arrow keys choose no name');
      await keep('desk', page, `"${typed}"`);
    }
    const missed = await type(page, nothing);
    if (!missed.nothing) fail(`desk: "${nothing}" is found, or nobody says that it is not`);
    await keep('desk', page, `"${nothing}": ${missed.nothing}`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
    if (await page.$(BOX)) fail('desk: Escape does not close the box');

    for (const at of goes) {
      const lines = [await go(page, at.seek, () => seek(page, at.seek))];
      if (at.says && !lines[0].includes(at.says)) fail(`desk: the arrival at "${at.seek}" says "${lines[0]}", without "${at.says}"`);
      if (at.another) await stand(page, at);
      for (let i = 1; i <= (at.another ?? 0); i++) {
        lines.push(await go(page, `${at.seek}, another`, () => page.keyboard.press(anotherKey)));
        await stand(page, at);
      }
      const places = lines.map(line => line.replace(/, \d+ of \d+$/, ''));
      if (new Set(places).size < places.length) fail(`desk: another stayed at a place: ${places.join(' -> ')}`);
    }
    if (!goes.length) return;
    const line = await page.evaluate(() => Math.round(innerHeight - document.querySelector('.ws-banner').getBoundingClientRect().bottom));
    if (line > 12) fail(`desk: the arrival's line ends ${line} px over the foot of the page`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
    if (await page.$('.ws-banner:not([hidden])')) fail("desk: Escape does not put the arrival's line away");
  }

  async function onPhone(page) {
    await page.tap(button);
    await page.waitForSelector(BOX, { timeout: 15000 });
    if (finds) await type(page, finds[0]);
    report.phone.open = await page.evaluate(readBox, buttons);
    if (!report.phone.open.inPage) fail('phone: the box is larger than the page');
    await keep('phone', page, finds ? `"${finds[0]}"` : 'open');
    if (!goes.length) return;
    const [{ seek: words, says = '' }] = goes;
    await type(page, words);
    await page.tap('.ws-list li');
    await arrives(page, contract, '');
    const line = (report.phone.line = await lineOf(page));
    if (!line.includes(says)) fail(`phone: the arrival at "${words}" says "${line}", without "${says}"`);
    await keep('phone', page, line);
  }

  async function seek(page, words) {
    await page.click(button);
    await page.waitForSelector(BOX, { timeout: 30000 });
    await type(page, words);
    await page.keyboard.press('Enter');
  }
  async function stand(page, at) {
    const amiss = await standsThere?.(page, at);
    if (amiss) fail(`desk: ${at.seek}: ${amiss}`);
  }
}

module.exports = { buttonIssues, runSearchCheck };
