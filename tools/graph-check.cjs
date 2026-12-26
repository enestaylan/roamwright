// Checks the page of the graph (runtime/graph/graph-page.js) in a browser, at a desk's or a phone's size. Over the title, before the page opens,
// nothing of the graph is fetched or laid out. Opening it lays the graph out a slice a frame, and the frames shown meanwhile are counted. A search
// chooses a node, whose card must say where its ties are told; a neighbour on the card is chosen in turn; the view is dragged and zoomed while
// frames are counted; the page is opened again by its address, then closed: the address leaves it. A person's page lists their ties with where each
// is told, and the wiki's list of ties does.
//
//   const { runGraphCheck } = require('roamwright/tools/graph-check.cjs');
//   await runGraphCheck(driver, { find: 'Mara Thorn', cite: 'The Mill, line 12', article: 'person/mara-thorn' });
//
// What a world does not name is not judged: without `find` no card, without `article` no page of a person.
'use strict';
const { comes, findNode, framesFromStart, openCheck, startFrames, stopFrames, textsOf } = require('./page-checks.cjs');

const FLIGHT_MS = 700; // the view flies to a node that was chosen

const cardOf = async page => ({
  title: (await textsOf(page, '.rwg-card h3'))[0] ?? '',
  ties: await textsOf(page, '.rwg-card .rwg-sentences li'),
  neighbours: await textsOf(page, '.rwg-card .rwg-chips button[data-node]'),
});

/** The scripts the page has fetched, and the parts of the graph it holds. */
const heldOf = (page, root) =>
  page.evaluate(
    holder => ({
      scripts: performance
        .getEntriesByType('resource')
        .map(entry => new URL(entry.name).pathname)
        .filter(name => name.endsWith('.js')),
      parts: document.querySelector(holder)?.childElementCount ?? -1,
    }),
    root,
  );

/**
 * @param {object} driver The page driver.
 * @param {object} [options]
 * @param {boolean} [options.phone] A phone's size.
 * @param {string} [options.prefix] What the stills' names begin with.
 * @param {string} [options.find] The node to choose, by its name.
 * @param {string} [options.kind='Person'] What sort of node it is, as its button says.
 * @param {string} [options.cite] What its card must say of where a tie is told.
 * @param {string} [options.next] The neighbour chosen after it, by a part of its name; otherwise the first.
 * @param {RegExp} [options.cited] How a tie says where it is told, on every other card and page.
 * @param {string} [options.article] The address of a person's page that lists their ties.
 * @param {string} [options.address='graph'] The graph's own.
 * @param {string} [options.panel='#p-graph'] Its panel.
 * @param {string} [options.root='#kg-root'] What it is drawn in.
 * @param {string} [options.wiki='wiki'] The wiki's address.
 * @param {string} [options.wikiRoot='#wk-root'] What the wiki is drawn in.
 * @param {string} [options.title='#t-route:not([hidden]) nav a'] What stands again when the graph is closed.
 * @returns {Promise<boolean>} Whether all passed.
 */
async function runGraphCheck(
  driver,
  {
    phone,
    prefix,
    find,
    kind = 'Person',
    cite,
    next = '',
    cited = /\S/,
    article,
    address = 'graph',
    panel = '#p-graph',
    root = '#kg-root',
    wiki = 'wiki',
    wikiRoot = '#wk-root',
    title = '#t-route:not([hidden]) nav a',
  } = {},
) {
  const check = await openCheck(driver, { name: 'graph-check', phone, prefix }),
    { page, report, fail } = check,
    still = name => check.still(`graph-${name}`),
    open = `${panel}:not([hidden])`,
    closed = path => !new RegExp(`/${address}/?$`).test(path),
    laid = () => page.waitForFunction(of => document.querySelector(`${of} .rwg-status`)?.hidden, open, { timeout: 90000 }),
    searchable = () => page.waitForSelector(`${open} .rwg-find input`, { timeout: 60000 });

  // closed: over the title, nothing of the graph
  await page.goto(driver.BASE);
  await page.waitForSelector(panel, { state: 'attached', timeout: 60000 });
  await page.waitForTimeout(4000);
  const closedPage = await heldOf(page, root);
  if (closedPage.parts > 0) fail(`the closed graph holds ${closedPage.parts} parts`);

  // open: laid out a slice a frame
  const opened = Date.now();
  await framesFromStart(page, '.rwg-status:not([hidden])');
  await page.goto(driver.BASE + address);
  await searchable();
  await laid();
  report.layout = { ms: Date.now() - opened, frames: await stopFrames(page) };
  report.fetched = (await heldOf(page, root)).scripts.filter(name => !closedPage.scripts.includes(name));
  if (!report.fetched.length) fail('opening the graph fetches nothing: the page had it before');
  console.log(`closed: ${closedPage.parts} parts; opening it fetches ${report.fetched.length} more scripts`);
  console.log(`laid out in ${report.layout.ms} ms; frames ${JSON.stringify(report.layout.frames)}`);
  await still('whole');

  if (find) await chooseAndGoOn();
  report.moving = await moveView(page);
  console.log(`moving: ${JSON.stringify(report.moving)}`);
  // a crowded cluster close up
  for (let i = 0; i < 4; i++) await page.click('.rwg-zoom [data-zoom="zoomIn"]');
  await page.waitForTimeout(FLIGHT_MS);
  await still('crowd');

  // again at its address
  const at = new URL(page.url()).pathname,
    reloaded = Date.now();
  await page.reload();
  await searchable();
  await laid();
  report.reload = { address: at, ms: Date.now() - reloaded };
  console.log(`opened again at ${at} in ${report.reload.ms} ms`);
  await still('reload');

  // closed: the title stands again and the address leaves the graph. An address the page was opened by is held for a few seconds
  // (runtime/pages/url-router.js), then follows what is shown.
  await page.click(`${panel} .pf-close`);
  await page.waitForFunction(own => !new RegExp(`/${own}/?$`).test(location.pathname), address, { timeout: 6000 }).catch(() => null);
  report.exit = await page.evaluate(
    ([of, stands]) => ({
      hidden: document.querySelector(of).hidden,
      title: !!document.querySelector(stands),
      address: location.pathname,
    }),
    [panel, title],
  );
  if (!report.exit.title || !report.exit.hidden || !closed(report.exit.address))
    fail(`the graph did not close: ${JSON.stringify(report.exit)}`);
  console.log(`closed again: ${JSON.stringify(report.exit)}`);
  await still('exit');

  if (article) await readTies();
  return check.end();

  // a node and where its ties are told, then a neighbour of its card
  async function chooseAndGoOn() {
    const node = await findNode(page, find, kind);
    if (!node) return fail(`no ${kind} named ${find} in the graph`);
    await node.click();
    await page.waitForSelector('.rwg-card:not([hidden])', { timeout: 10000 });
    await page.waitForTimeout(FLIGHT_MS);
    const card = (report.card = await cardOf(page));
    if (cite && !card.ties.some(tie => tie.includes(cite))) fail(`${find}'s card cites no "${cite}": ${card.ties.join(' | ')}`);
    console.log(`card ${card.title}: ${card.ties.length} ties, ${card.neighbours.length} neighbours; ${card.ties.slice(0, 4).join(' | ')}`);
    await still('card');
    const to = card.neighbours.findIndex(name => name.includes(next));
    if (to < 0) return fail(`${find}'s card has no ${next || 'neighbour'} to go to`);
    await page.locator('.rwg-card .rwg-chips button[data-node]').nth(to).click();
    await page.waitForTimeout(FLIGHT_MS + 100);
    const { title: name, ties } = (report.traverse = await cardOf(page));
    console.log(`went on to ${name}: ${ties.length} ties`);
    if (name === card.title) fail(`${card.neighbours[to]} was chosen, and the card still tells of ${name}`);
    if (!ties.some(tie => cited.test(tie))) fail(`${name}'s card does not say where a tie is told`);
    await still('traverse');
  }

  // a person's page lists their ties, and the wiki its list of all
  async function readTies() {
    await page.goto(driver.BASE + article);
    await comes(page, `${wikiRoot} .rw-ties li`, 60000);
    report.article = await textsOf(page, `${wikiRoot} .rw-ties li`);
    if (!report.article.some(tie => cited.test(tie))) fail(`${article} lists no ties with where they are told`);
    console.log(`${article}: ${report.article.join(' | ')}`);
    await page
      .locator(`${wikiRoot} .rw-ties`)
      .scrollIntoViewIfNeeded()
      .catch(() => {});
    await still('person');

    await page.goto(driver.BASE + wiki);
    await page.waitForSelector(`${wikiRoot} [data-list="links"]`, { timeout: 60000 });
    await page.click(`${wikiRoot} [data-list="links"]`);
    await comes(page, `${wikiRoot} .rw-more`, 20000);
    await page.waitForTimeout(1200); // the portraits come
    await still('ties');
    report.links = await page.evaluate(holder => {
      const list = document.querySelector(`${holder} .rw-more`);
      if (!list) return null;
      list.open = true;
      const { width, height } = list.getBoundingClientRect();
      return { visible: width > 0 && height > 0, cited: list.querySelectorAll('small').length };
    }, wikiRoot);
    if (!report.links?.visible || !report.links.cited)
      fail(`the wiki's list of ties says of none where it is told: ${JSON.stringify(report.links)}`);
    console.log(`the wiki's list of ties: ${JSON.stringify(report.links)}`);
    await page
      .locator(`${wikiRoot} .rw-more small`)
      .last()
      .scrollIntoViewIfNeeded()
      .catch(() => {});
    await still('links');
  }
}

// Drags the view round and zooms it in and out, and counts the frames meanwhile.
async function moveView(page) {
  const box = await page.locator('.rwg-stage canvas').boundingBox(),
    x = box.x + box.width * 0.4,
    y = box.y + box.height * 0.5;
  await startFrames(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 0; i <= 90; i++) {
    await page.mouse.move(x + Math.sin(i / 14) * box.width * 0.2, y + Math.cos(i / 11) * box.height * 0.2);
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
  await page.mouse.move(x, y);
  for (let i = 0; i < 24; i++) {
    await page.mouse.wheel(0, i < 12 ? -120 : 120);
    await page.waitForTimeout(40);
  }
  return stopFrames(page);
}

module.exports = { runGraphCheck };
