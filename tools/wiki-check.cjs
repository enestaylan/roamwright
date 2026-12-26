// Checks the articles and the search of a world's built wiki (runtime/wiki/) at a desk's or a phone's width: each article has its title, its words
// and nothing wider than the page, reading one raises no land, and the search finds.
// A place's article must hold its own address, offer the way to its place first, and list what it names in chips of one height.
// `travel` takes that way, sees the visitor arrive, then reads again from the place's card, from the map's card and from two links of the article:
// each read must change the address bar in the same frame as the article (address-watch.cjs), not later. `graph` opens a place's node in the graph over
// the title and the article from its card: no land is raised.
//
//   const { runWikiCheck } = require('roamwright/tools/wiki-check.cjs');
//   await runWikiCheck(driver, { pages: ['wiki/people/mara-thorn'], search: ['mill'], travel: 'wiki/location/harbour' });
'use strict';
const { articleDrawn, watchAddress } = require('./address-watch.cjs');
const { comes, findNode, openCheck } = require('./page-checks.cjs');
const { INFO_CARD_PARTS } = require('../runtime/pages/info-card.js');

const slugOf = text =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Reads, in the page, what the wiki shows now. */
function readArticle({ root, contract, readingStep, namedRow }) {
  const body = document.querySelector(`${root} .rw-body`),
    article = body.querySelector('.rw-article'),
    all = selector => [...(article?.querySelectorAll(selector) ?? [])],
    textOf = (el, selector) => el?.querySelector(selector)?.textContent.trim() ?? '',
    high = el => Math.round(el.getBoundingClientRect().height * 2) / 2,
    rows = all('.rw-row').map(row => ({ label: textOf(row, 'h4'), chips: [...row.querySelectorAll('.rw-chip')].map(high) })),
    world = window[contract];
  return {
    title: textOf(article, 'h2'),
    kicker: textOf(article, '.rw-head small'),
    headings: all('section:not(.rw-row) > h3').map(el => el.textContent.trim()),
    links: all('.rw-link').length,
    portraits: all('[data-portrait]').length,
    landSteps: (world?.loadTimes ?? []).filter(([step]) => step !== readingStep).length,
    mode: world?.state?.mode ?? '',
    overflow: body.scrollWidth - body.clientWidth,
    way: (article?.querySelector('[data-action="0"]')?.dataset.of ?? '').replace(/^wiki\//, ''), // the first button of a place's article goes there
    named: rows.find(row => row.label === namedRow)?.chips.length ?? 0,
    rows,
    shown: decodeURIComponent(location.pathname),
  };
}

/** A row's chips must be of one height: a name with a portrait and one without stand alike. */
function unevenChips(rows, label) {
  const { chips = [] } = rows.find(row => row.label === label) ?? {};
  return chips.length > 1 && Math.max(...chips) - Math.min(...chips) > 0.5
    ? `"${label}" chips differ in height: ${chips.join(', ')} px`
    : '';
}

/**
 * What is wrong with an article as it was read.
 *
 * @param {object} info As {@link readArticle} gives it.
 * @param {object} asked
 * @param {string} [asked.place] The address the article of a place was opened by; empty for any other.
 * @param {string} [asked.heading] A heading it must have.
 * @param {string} [asked.label] What stands over its title.
 * @param {string} [asked.namedRow] The title of the row that lists what it names.
 * @param {boolean} [asked.inWorld] It is read from a land, which stands: its steps and its play are as they should be.
 * @returns {string[]}
 */
function articleIssues(info, { place = '', heading = '', label = '', namedRow = '', inWorld = false } = {}) {
  const issues = [];
  if (!inWorld && info.landSteps > 0) issues.push(`a land was raised, in ${info.landSteps} steps`);
  if (!inWorld && info.mode && info.mode !== 'choosing') issues.push(`mode=${info.mode}`);
  if (!info.title) issues.push('no title');
  if (info.overflow > 2) issues.push(`${info.overflow} px wider than the page`);
  if (heading && !info.headings.includes(heading)) issues.push(`no heading "${heading}"`);
  if (label && !info.kicker.includes(label)) issues.push(`no "${label}" in "${info.kicker}"`);
  if (!place) return issues;
  if (info.way !== place.slice(place.indexOf('/') + 1)) issues.push(`its way leads to "${info.way}", not its place`);
  if (!info.shown.endsWith(`/${place}`)) issues.push(`the address bar shows ${info.shown}`);
  if (!info.kicker) issues.push('nothing over its title');
  if (info.links && !info.rows.some(row => row.label === namedRow)) issues.push(`it links, and has no "${namedRow}"`);
  const chips = unevenChips(info.rows, namedRow);
  if (chips) issues.push(chips);
  return issues;
}

/**
 * @param {object} driver The page driver.
 * @param {object} [options]
 * @param {boolean} [options.phone] A phone's size.
 * @param {number} [options.width] A desk's page, this wide.
 * @param {string} [options.prefix] What the stills' names begin with.
 * @param {boolean} [options.stills] Takes stills.
 * @param {string[]} [options.pages] Addresses of articles.
 * @param {string} [options.label] What must stand over the title of those that are no places.
 * @param {string[]} [options.returning] Addresses of articles that must have `heading`.
 * @param {string} [options.heading]
 * @param {string[]} [options.search] What is sought.
 * @param {string[]} [options.searchStills] Of which there are stills.
 * @param {string[]} [options.places] Words for `placePages`: opens every article it gives, the first by its address and the rest as the browser's
 *   back button does.
 * @param {number} [options.placeStills=3] Stills of the first of them.
 * @param {string} [options.travel] The article of a place, whose way is taken.
 * @param {string} [options.graph] A place, by its name, opened from the graph.
 * @param {(page: object, words: string[]) => Promise<string[]>} [options.placePages] The world's: the addresses of its places' articles.
 * @param {string} [options.address='wiki'] The wiki's own.
 * @param {string} [options.graphAddress='graph'] The graph's.
 * @param {string} [options.placeFolder='wiki/location/'] What the addresses of places' articles begin with.
 * @param {string} [options.panel='#p-wiki'] The wiki's panel.
 * @param {string} [options.root='#wk-root'] What it is drawn in.
 * @param {string} [options.graphPanel='#p-graph']
 * @param {string} [options.namedRow='Named here'] The title of the row that lists what an article names.
 * @param {string} [options.placeKind='Place'] What the graph calls a place.
 * @param {string} [options.placesTab='Places'] The tab of the map that lists the places.
 * @param {string} [options.readingStep='Reading the page'] The step of the loading that raises no land.
 * @returns {Promise<boolean>} Whether all passed.
 */
async function runWikiCheck(driver, options = {}) {
  const { phone, width, prefix } = options,
    check = await openCheck(driver, { name: 'wiki-check', phone, width, prefix }),
    wiki = readerOf(driver, check, options),
    { pages = [], returning = [], search = [], places = [], travel, graph } = options;
  for (const [i, address] of pages.entries()) await wiki.readListed(address, { at: i + 1, label: options.label });
  for (const [i, address] of returning.entries()) await wiki.readListed(address, { at: pages.length + i + 1, heading: options.heading });
  if (places.length) await readPlaces(driver, check, wiki, options);
  if (travel) await travelFrom(driver, check, wiki, travel);
  if (graph) await openFromGraph(driver, check, wiki, graph);
  if (search.length) await searchFor(driver, check, wiki, options);
  return check.end();
}

/** What reads articles on the page of a check. */
function readerOf(
  driver,
  { page, report, fail, still },
  {
    stills = false,
    address: own = 'wiki',
    graphAddress = 'graph',
    placeFolder = 'wiki/location/',
    panel = '#p-wiki',
    root = '#wk-root',
    graphPanel = '#p-graph',
    namedRow = 'Named here',
    placeKind = 'Place',
    placesTab = 'Places',
    readingStep = 'Reading the page',
  },
) {
  const words = { own, graphAddress, placeFolder, panel, root, graphPanel, namedRow, placeKind, placesTab },
    base = new URL(driver.BASE).pathname,
    { contract } = driver,
    read = () => page.evaluate(readArticle, { root, contract, readingStep, namedRow }),
    keep = async (name, of) => (stills && name ? still(name, of) : undefined),
    isPlace = address => address.startsWith(placeFolder);

  /** What `run` gives, and the errors the page threw meanwhile. */
  async function listening(run) {
    const errors = [],
      note = error => errors.push(`page error: ${error.message.slice(0, 160)}`);
    page.on('pageerror', note);
    try {
      return [await run(), errors];
    } finally {
      page.off('pageerror', note);
    }
  }

  // The heading asked for is brought into the picture; a place's article is taken again at its foot, and the row of what it names alone.
  async function keepArticle(name, place) {
    if (!stills || !name) return;
    await keep(name);
    const row = place && (await page.$(`${root} .rw-row:last-of-type`));
    if (!row) return;
    await row.scrollIntoViewIfNeeded();
    await page.waitForTimeout(80);
    await keep(`${name}-foot`);
    if ((await row.$eval('h4', el => el.textContent.trim())) === namedRow) await keep(`${name}-named`, row);
  }

  /**
   * Reads the article of an address: opened by it, `by: 'back'` as the back button reaches a page of the wiki, or `by: 'click'`, which has
   * just been made after {@link watchAddress}.
   */
  async function readAt(address, { heading, label, name = '', by = 'address', inWorld } = {}) {
    const place = isPlace(address) ? address : '',
      [{ info, seen }, errors] = await listening(async () => {
        if (by === 'address') await page.goto(driver.BASE + address);
        if (by === 'back')
          await page.evaluate(to => {
            history.pushState({ wiki: true }, '', to);
            dispatchEvent(new PopStateEvent('popstate', { state: { wiki: true } }));
          }, base + address);
        const seen = by === 'click' ? await articleDrawn(page) : null;
        if (!(await comes(page, `${panel}:not([hidden]) .rw-article h2`, 60000))) return { info: null, seen };
        if (place) {
          // the article drawn is this place's, and the address bar holds it (the router's next look would take a wrong one)
          await page
            .waitForFunction(([of, want]) => document.querySelector(`${of} [data-action="0"]`)?.dataset.of === want, [root, address], {
              timeout: 10000,
            })
            .catch(() => {});
          await page.waitForTimeout(300);
        }
        if (heading) {
          await page.evaluate(
            ([of, want]) =>
              [...document.querySelectorAll(`${of} .rw-article h3`)].find(el => el.textContent.trim() === want)?.scrollIntoView(),
            [root, heading],
          );
          await page.waitForTimeout(80);
        }
        const told = await read();
        await keepArticle(name, place);
        return { info: told, seen };
      });
    if (!info) return { address, title: '', kicker: '', headings: [], read: seen, issues: [...errors, 'no article comes'] };
    return {
      address,
      ...info,
      read: seen,
      issues: [...errors, ...articleIssues(info, { place, heading, label, namedRow, inWorld }), ...(seen?.late ? [seen.late] : [])],
    };
  }

  /** Reads the article a click on the first element that answers `selector` draws. */
  async function readByClick(selector) {
    const [drawn, errors] = await listening(async () => {
        await watchAddress(page, root);
        await page.click(selector);
        return articleDrawn(page).catch(error => ({ late: error.message, same: false, lag: null }));
      }),
      info = await read(),
      issues = [...errors];
    if (!info.title) issues.push('no title');
    if (info.way && !info.shown.endsWith(`/${own}/${info.way}`)) issues.push(`the address bar shows ${info.shown}`);
    if (drawn.late) issues.push(drawn.late);
    return { ...info, read: drawn, issues };
  }

  /** One of the articles a run was asked for: read, reported and told in a line. */
  async function readListed(address, { at, heading = '', label = '' }) {
    const name = `${String(at).padStart(2, '0')}${heading ? '-return' : ''}-${slugOf(address.split('/').pop())}`,
      told = await readAt(address, { heading, label: isPlace(address) ? '' : label, name });
    (report.pages ??= []).push(told);
    if (told.issues.length) fail(`${address}: ${told.issues.join(', ')}`);
    else console.log(`OK   ${address.padEnd(36)} "${told.title}" [${told.kicker}] ${told.headings.length} headings`);
  }

  return { ...words, keep, read, readAt, readByClick, readListed };
}

/** Every article of the places a world names, one after another in one page. */
async function readPlaces(driver, { page, report, fail }, wiki, { places, placePages, placeStills = 3 }) {
  if (!placePages) return fail('this world names no placePages: give the articles as pages');
  await page.goto(driver.BASE + wiki.own);
  const addresses = await placePages(page, places),
    read = (report.places = []);
  if (!addresses.length) fail(`places ${places}: no articles`);
  for (const [i, address] of addresses.entries()) {
    const told = await wiki.readAt(address, {
      by: i ? 'back' : 'address',
      name: i < placeStills ? `place-${slugOf(address.split('/').pop())}` : '',
    });
    read.push(told);
    if (told.issues.length) fail(`${address}: ${told.issues.join(', ')}`);
  }
  const passed = read.filter(told => !told.issues.length).length;
  console.log(
    `places ${places}: ${read.length} articles opened, ${passed} passed, ${read.filter(told => told.named).length} list what they name`,
  );
}

/** Takes the way of a place's article, and reads again from every card and link that offers it. Each read is told of, whatever the one before did. */
async function travelFrom(driver, { page, report, fail }, wiki, address) {
  const reads = (report.travel = []),
    own = address.slice(address.indexOf('/') + 1),
    failed = why => fail(`travel ${address}: ${why}`),
    atPlace = () =>
      page
        .waitForFunction(want => decodeURIComponent(location.pathname).endsWith(`/${want}`) && !location.pathname.includes('/wiki/'), own, {
          timeout: 10000,
        })
        .catch(() => {}),
    note = (what, told) => {
      reads.push({ what, title: told.title, shown: told.shown, read: told.read });
      if (told.issues.length) failed(`${what}: ${told.issues.join(', ')}`);
      else console.log(`OK   travel ${address}: ${what} opens "${told.title}" at ${told.shown} (${told.read.lag} ms after the draw)`);
    };
  const opened = await wiki.readAt(address);
  if (opened.issues.length) return failed(opened.issues.join(', '));
  await page.click(`${wiki.root} [data-action="0"]`);
  const arrived = await page
    .waitForFunction(
      ([contract, want]) =>
        window[contract]?.state?.mode === 'play' &&
        !window[contract].state.panel &&
        decodeURIComponent(location.pathname).endsWith(`/${want}`),
      [driver.contract, own],
      { timeout: 240000 },
    )
    .then(
      () => true,
      () => false,
    );
  if (!arrived) return failed(`no arrival (address ${await page.evaluate(() => location.pathname)})`);
  const card = await comes(page, INFO_CARD_PARTS.act('read'), 30000);
  await wiki.keep('travel-card');
  if (!card) return failed("the place's card offers no article");
  // the bar settles on the place's own address, for the travel's holds it a while after the arrival
  await atPlace();
  await watchAddress(page, wiki.root);
  await page.click(INFO_CARD_PARTS.act('read'));
  note("the place's card", await wiki.readAt(address, { by: 'click', inWorld: true, name: 'travel-card-read' }));

  const isShut = timeout =>
    page.waitForSelector(wiki.panel, { state: 'hidden', timeout }).then(
      () => true,
      () => false,
    );
  await page.click(`${wiki.panel} .rw-close`);
  if (!(await isShut(3000))) {
    failed('its × does not shut the wiki');
    await page.keyboard.press('Escape');
    await page.waitForSelector(wiki.panel, { state: 'hidden', timeout: 10000 });
  }
  await page.click('#b-map');
  await page.waitForSelector('.wm-tabs button', { timeout: 30000 });
  await page.locator('.wm-tabs button', { hasText: wiki.placesTab }).first().click();
  await page.waitForSelector('.wm-list [data-act="show"]', { timeout: 30000 });
  await page.click('.wm-list [data-act="show"]');
  const mapCard = await comes(page, '.wm-card:not([hidden]) .wm-quiet:not([hidden])', 10000);
  await wiki.keep('travel-map-card');
  if (!mapCard) return failed("the map's card offers no article");
  note("the map's card", await wiki.readByClick('.wm-card .wm-quiet'));
  await wiki.keep('travel-map-read');

  // the first chip of what the article names (never one that plays a film), then the first word linked in the text of the one that opened
  for (const [what, selector] of [
    [`a chip of "${wiki.namedRow}"`, `${wiki.root} .rw-row .rw-chip:not(.k-scene)`],
    ['a word linked in the text', `${wiki.root} .rw-article section .rw-link:not(.k-scene)`],
  ])
    if (await page.$(selector)) note(what, await wiki.readByClick(selector));
    else reads.push({ what, skipped: 'no such link in this article' });
}

/** Opens a place's article from its node in the graph, over the title. */
async function openFromGraph(driver, { page, report, fail }, wiki, name) {
  const failed = why => fail(`graph ${name}: ${why}`);
  await page.goto(driver.BASE + wiki.graphAddress);
  await page.waitForSelector(`${wiki.graphPanel}:not([hidden]) .rwg-find input`, { timeout: 60000 });
  await page.waitForFunction(() => document.querySelector('.rwg-status')?.hidden, null, { timeout: 60000 });
  const node = await findNode(page, name, wiki.placeKind);
  if (!node) return failed(`no ${wiki.placeKind} of this name`);
  await node.click();
  const link = await page.waitForSelector('.rwg-card:not([hidden]) a.rwg-open', { timeout: 10000 }).catch(() => null);
  if (!link) return failed("its node's card offers no article");
  const place = (await link.getAttribute('data-open')).replace(/^\/?(wiki\/)?/, '');
  await page.waitForTimeout(700); // the view flies to the node
  await wiki.keep('graph-card');
  const told = (report.graph = await wiki.readByClick('.rwg-card:not([hidden]) a.rwg-open'));
  await wiki.keep('graph-read');
  const issues = [...told.issues, ...articleIssues(told)];
  if (told.title !== name) issues.push(`the article is "${told.title}"`);
  if (told.way !== place) issues.push(`its way leads to "${told.way}", not to "${place}"`);
  if (issues.length) return failed([...new Set(issues)].join(', '));
  console.log(`OK   graph ${name}: opens "${told.title}" at ${told.shown} over the title (${told.read.lag} ms after the draw)`);
}

/** Types what is sought into the wiki's own search, and tells what comes. */
async function searchFor(driver, { page, report, fail }, wiki, { search, searchStills = [] }) {
  report.searches = [];
  await page.goto(driver.BASE + wiki.own);
  await page.waitForSelector(`${wiki.panel}:not([hidden]) .rw-find input`, { timeout: 60000 });
  await page.waitForFunction(of => !document.querySelector(`${of} .rw-note`)?.textContent.includes('Opening'), wiki.root, {
    timeout: 60000,
  });
  for (const query of search) {
    await page.fill(`${wiki.root} .rw-find input`, query);
    await page.waitForTimeout(40);
    const { landSteps } = await wiki.read(),
      told = await page.evaluate(of => {
        const texts = selector => [...document.querySelectorAll(`${of} .rw-body ${selector}`)].map(el => el.textContent.trim());
        return { groups: texts('.rw-group > h3'), count: texts('.rw-card').length, top: texts('.rw-card h4').slice(0, 4) };
      }, wiki.root);
    if (searchStills.includes(query)) await wiki.keep(`search-${slugOf(query)}`);
    report.searches.push({ query, ...told, landSteps });
    if (!told.count || landSteps) fail(`search "${query}": ${told.count} found, a land raised in ${landSteps} steps`);
    else console.log(`OK   search ${query.padEnd(28)} ${told.count} found [${told.groups.join(', ')}]: ${told.top.join('; ')}`);
  }
}

module.exports = { articleIssues, runWikiCheck, unevenChips };
