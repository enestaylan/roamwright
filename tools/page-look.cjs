// How the page round a world looks, screen by screen: a still of each at each size, the style and the place of everything on it, and what
// is wrong by itself (a text over another, a part out of the page). Two looks are then compared without a browser, so that styles can be
// moved, renamed or rewritten and the page be shown to be the same.
//
//   const { lookAtPage, compareLooks } = require('roamwright/tools/page-look.cjs');
//   await lookAtPage(driver, { name: 'before', screens: [{ name: 'title' }, { name: 'map', address: 'map' }] });
//   compareLooks(before, after); // the two files read; a line for each thing that differs
'use strict';
const files = require('fs');
const path = require('path');
const { phoneContextOptions } = require('./stills.cjs');

/** A desk's window, and a phone held upright. */
const PAGE_SIZES = {
  desk: { viewport: { width: 1728, height: 1000 }, deviceScaleFactor: 1 },
  phone: phoneContextOptions({ upright: true }),
};

// What is written down of each part's style: all that shows, and nothing that only follows from the size (its box says that).
const PROPERTIES =
  'display position top right bottom left z-index opacity visibility transform overflow-x overflow-y pointer-events cursor color background-color background-image border-top-width border-top-color border-top-style border-left-width border-left-color border-bottom-width border-bottom-color border-top-left-radius box-shadow text-shadow font-family font-size font-weight font-style line-height letter-spacing text-align text-transform text-overflow white-space padding-top padding-right padding-bottom padding-left margin-top margin-right margin-bottom margin-left flex-direction justify-content align-items row-gap column-gap grid-template-columns order animation-name animation-duration animation-delay transition-property transition-duration stroke fill stroke-width user-select touch-action will-change container-type'.split(
    ' ',
  );

/** Runs in the page: every part that is in it, by a name that outlives its classes, with its style, its box and its faults. */
function readPage(properties) {
  const parts = {},
    texts = [],
    faults = [],
    round = value => Math.round(value * 2) / 2,
    wide = document.documentElement.clientWidth,
    high = document.documentElement.clientHeight;
  const styleOf = (element, pseudo) => {
    const style = getComputedStyle(element, pseudo);
    if (pseudo && (style.content === 'none' || style.content === 'normal')) return null;
    const said = Object.fromEntries(properties.map(name => [name, style.getPropertyValue(name)]));
    if (pseudo) said.content = style.content;
    return said;
  };
  const isCut = element => {
    for (let at = element.parentElement; at && at !== document.body; at = at.parentElement)
      if (getComputedStyle(at).overflowX !== 'visible' || getComputedStyle(at).overflowY !== 'visible') return true;
    return false;
  };
  function read(element, name) {
    if (element.checkVisibility && !element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
      parts[name] = { hidden: true };
      return;
    }
    const { left, top, width, height } = element.getBoundingClientRect();
    parts[name] = { box: [left, top, width, height].map(round), style: styleOf(element) };
    for (const pseudo of ['::before', '::after']) {
      const said = styleOf(element, pseudo);
      if (said) parts[name + pseudo] = { style: said };
    }
    const own = [...element.childNodes].filter(node => node.nodeType === 3 && node.textContent.trim());
    if (own.length && width && !isCut(element)) {
      const range = document.createRange();
      for (const node of own) {
        range.selectNodeContents(node);
        for (const line of range.getClientRects())
          texts.push({
            name,
            element,
            text: node.textContent.trim().slice(0, 40),
            l: line.left,
            t: line.top,
            r: line.right,
            b: line.bottom,
          });
        const box = range.getBoundingClientRect();
        if (box.left < -1 || box.top < -1 || box.right > wide + 1 || box.bottom > high + 1)
          faults.push(`out of the page: ${name} "${node.textContent.trim().slice(0, 40)}"`);
      }
    }
    const seen = {};
    for (const child of element.children) {
      if (['SCRIPT', 'STYLE'].includes(child.tagName)) continue;
      const tag = child.tagName.toLowerCase(),
        nth = (seen[tag] = (seen[tag] ?? 0) + 1);
      read(child, child.id ? `#${child.id}` : `${name}>${tag}${nth}`);
    }
  }
  read(document.body, 'body');
  const layerOf = element => element.closest('.pf-panel, .ws-box, details > :not(summary), #title, #sc-root') ?? document.body;
  for (let i = 0; i < texts.length; i++)
    for (let j = i + 1; j < texts.length; j++) {
      const [a, b] = [texts[i], texts[j]],
        across = Math.min(a.r, b.r) - Math.max(a.l, b.l),
        down = Math.min(a.b, b.b) - Math.max(a.t, b.t);
      if (across > 2 && down > 4 && !a.element.contains(b.element) && layerOf(a.element) === layerOf(b.element))
        faults.push(`a text over another: ${a.name} "${a.text}" and ${b.name} "${b.text}"`);
    }
  return { parts, faults };
}

/**
 * Looks at each screen at each size: writes `<name>-<screen>-<size>.jpg` and one `<name>.json` with every part's style and box.
 *
 * @param {object} driver A page driver (`page-driver.cjs`).
 * @param {object} options
 * @param {string} options.name What the files are called by.
 * @param {ReadonlyArray<{ name: string, address?: string, enter?: boolean, open?: string, waitFor?: string, settleMs?: number }>} options.screens
 *   Each its address in the world; `enter` waits until the visitor is in it; `open` is a script run in the page; `waitFor` a selector that is
 *   then waited for.
 * @param {Record<string, object>} [options.sizes=PAGE_SIZES] Playwright context options by name.
 * @returns {Promise<object>} What the file holds: `{ '<screen> <size>': { parts, faults } }`.
 */
async function lookAtPage(driver, { name, screens, sizes = PAGE_SIZES }) {
  files.mkdirSync(driver.OUT, { recursive: true });
  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU }),
    looks = {};
  for (const [size, context] of Object.entries(sizes))
    for (const screen of screens) {
      const visit = await browser.newContext(context),
        page = await visit.newPage(),
        key = `${screen.name} ${size}`;
      page.on('pageerror', error => console.log('PAGE ERROR', key, error.message.slice(0, 300)));
      try {
        if (screen.enter) await driver.enter(page, driver.routeUrl(screen.address));
        else await page.goto(driver.routeUrl(screen.address), { waitUntil: 'load' });
        await page.waitForTimeout(screen.enter ? 4000 : 2500);
        if (screen.open) console.log(key, '->', JSON.stringify((await page.evaluate(screen.open)) ?? null));
        if (screen.waitFor) await page.waitForSelector(screen.waitFor, { timeout: 60000 });
        await page.waitForTimeout(screen.settleMs ?? 1500);
        looks[key] = await page.evaluate(readPage, PROPERTIES);
        await page.screenshot({ path: path.join(driver.OUT, `${name}-${screen.name}-${size}.jpg`), type: 'jpeg', quality: 85 });
        console.log(`${key}: ${Object.keys(looks[key].parts).length} parts, faults: ${looks[key].faults.join('; ') || 'none'}`);
      } catch (error) {
        looks[key] = { parts: {}, faults: [`not seen: ${error.message.slice(0, 200)}`] };
        console.log(`${key}: ${looks[key].faults[0]}`);
      }
      await visit.close();
      files.writeFileSync(path.join(driver.OUT, `${name}.json`), JSON.stringify(looks));
    }
  await browser.close();
  return looks;
}

/** A value of a style with its colours written one way: a mixed colour is told as `color(srgb 0.38 0.9 0.8 / 0.2)`, a plain one as `rgba(98, 230, 203, 0.2)`. */
function plainValue(value = '') {
  const byte = share => Math.round(Number(share) * 255),
    written = (r, g, b, a = '1') => `rgba(${r}, ${g}, ${b}, ${Number(Number(a).toFixed(2))})`;
  return value
    .replace(/color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.e-]+))?\)/g, (_, r, g, b, a) => written(byte(r), byte(g), byte(b), a))
    .replace(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/g, (_, r, g, b, a) => written(r, g, b, a));
}

/** Whether two values are the same to the eye: every number in them within two of its fellow where it is a colour's, and all else alike. */
function isAlike(a, b) {
  const colours = /rgba\(([^)]*)\)/g,
    [one, other] = [plainValue(a), plainValue(b)];
  if (one === other) return true;
  if (one.replace(colours, '') !== other.replace(colours, '')) return false;
  const numbers = text => [...text.matchAll(colours)].map(match => match[1].split(', ').map(Number)),
    [mine, theirs] = [numbers(one), numbers(other)];
  return mine.every((colour, i) => colour.every((value, j) => Math.abs(value - theirs[i][j]) <= (j === 3 ? 0.02 : 2)));
}

/**
 * What differs between two looks.
 *
 * @param {object} before What `lookAtPage` gave.
 * @param {object} after The same of the other build.
 * @param {number} [slack=1] Pixels a box may move by.
 * @returns {string[]} A line for each part that came, went, moved or is drawn otherwise.
 */
function compareLooks(before, after, slack = 1) {
  const said = [];
  for (const [key, { parts: was }] of Object.entries(before)) {
    const now = after[key]?.parts;
    if (!now) {
      said.push(`${key}: not looked at`);
      continue;
    }
    for (const name of new Set([...Object.keys(was), ...Object.keys(now)])) {
      const [a, b] = [was[name], now[name]];
      if (!a || !b || !!a.hidden !== !!b.hidden) {
        if (!(a ?? b).hidden) said.push(`${key} ${name}: ${!a ? 'is new' : !b ? 'is gone' : b.hidden ? 'is hidden' : 'shows'}`);
        continue;
      }
      if (a.hidden) continue;
      if (a.box && a.box.some((value, i) => Math.abs(value - b.box[i]) > slack)) said.push(`${key} ${name}: box ${a.box} -> ${b.box}`);
      for (const property of Object.keys(a.style))
        if (!isAlike(a.style[property], b.style[property]))
          said.push(`${key} ${name}: ${property} ${plainValue(a.style[property])} -> ${plainValue(b.style[property])}`);
    }
  }
  return said;
}

module.exports = { PAGE_SIZES, compareLooks, lookAtPage };
