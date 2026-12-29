// The way from a title with several lands into one of them, and the bar that counts its steps.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPageProgress } from '../runtime/loading/page-progress.js';
import { createTitleLands } from '../runtime/loading/title-lands.js';
import { loadingBarHtml } from '../runtime/loading/loading-page.js';
import { titleHtml } from '../runtime/loading/title-markup.js';
import { fakePage } from '../tools/fake-page.mjs';

const WAYS = [
  { name: 'The North', value: 'north', land: 'north' },
  { name: 'The South', value: 'south', land: 'south' },
];
/** A title of two lands whose every step is written down; `more` over what it is made with. */
function titleOf(t, more = {}) {
  const { document: doc } = fakePage(),
    told = [],
    page = { mode: 'title' },
    tell =
      (what, gives) =>
      (...given) => (told.push([what, ...given.filter(one => one === null || typeof one !== 'object')].join(' ')), gives);
  doc.body.innerHTML = titleHtml({ name: 'Haven', ways: WAYS }) + loadingBarHtml() + '<div id="hud" hidden></div>';
  t.mock.method(globalThis, 'requestAnimationFrame', frame => setImmediate(() => frame(performance.now())));
  const progress = createPageProgress({ element: () => doc.getElementById('load'), stepsTo: (_, before, last) => before + 3 + last }),
    lands = createTitleLands({
      ...{ element: doc.body.querySelector('.tt-page'), hud: doc.getElementById('hud'), page, progress, ways: WAYS, fadeMs: 5 },
      pick: ({ land }) => ({ land, arrival: { kind: 'opening' } }),
      nameOf: land => `the ${land}`,
      begin: tell('begin', () => null),
      raise: async () => (told.push(`raise, ${doc.getElementById('load-text').textContent}`), true),
      enter: () => (tell('enter')(), (page.mode = 'play')),
      ...{ arrive: ({ land }) => tell('arrive')(land), hold: tell('hold'), wake: tell('wake'), follow: tell('follow') },
      ...more,
    });
  return { doc, told, page, lands, progress };
}
const linkPage = () => ({ location: new URL('https://haven.test/haven/'), history: { pushState() {} } });
const settled = async ({ page }) => {
  for (let i = 0; i < 100 && page.mode !== 'play'; i++) await new Promise(resolve => setTimeout(resolve, 5));
  await new Promise(resolve => setTimeout(resolve, 5));
};
globalThis.requestAnimationFrame ??= () => 0;
globalThis.cancelAnimationFrame ??= () => {};

test('a land is raised once it is chosen, settles under the title, and then the visitor stands there', async t => {
  const at = titleOf(t);
  at.lands.offer(Promise.resolve());
  assert.equal(at.page.mode, 'choosing');
  assert.deepEqual(at.told, [], 'nothing is built before');
  at.doc.body.querySelectorAll('.tt-way')[1].click();
  assert.equal(at.page.mode, 'title');
  await settled(at);
  assert.deepEqual(at.told, ['wake', 'hold south', 'begin south ', 'raise, 1 of 6 · Preparing the south', 'enter', 'arrive south']);
  assert.equal(at.doc.getElementById('hud').hidden, false);
  assert.equal(at.doc.getElementById('load').hidden, true, 'nobody took the bar over');
});

test('the address of a place goes straight to it, and keeps the view it opens with', async t => {
  const address = { land: 'south', path: 'location/mill', way: WAYS[1] },
    at = titleOf(t, { address, opensAt: () => true, stepsAfter: path => (path ? 0 : 2) });
  at.lands.offer(Promise.resolve(), true);
  await settled(at);
  assert.deepEqual(
    at.told,
    ['wake', 'begin south location/mill', 'raise, 1 of 4 · Preparing the south', 'enter'],
    'no journey ends it, and nothing is kept',
  );
});

test('a journey from a page over the title raises the land and goes on to its address, out of the dark', async t => {
  const curtain = { isDown: false, isDark: () => curtain.isDown, cut: () => (curtain.isDown = true), keep() {} },
    at = titleOf(t, { curtain, isDark: path => path.startsWith('scene/') });
  at.lands.offer(Promise.resolve());
  assert.equal(await at.lands.travel('north', 'scene/3'), true);
  assert.equal(at.told.at(-1), 'follow scene/3');
  assert.equal(curtain.isDown, true);
  assert.equal(at.doc.getElementById('load').hidden, false, 'the scene takes the bar over');
  assert.equal(at.lands.travel('north', 'scene/4'), false, 'the land stands: that is no way of the title any more');
});

test('the first words are for who came to no address, a browser without the card is told later, and links open over the title', async t => {
  const said = [],
    followed = [],
    late = [],
    wait = globalThis.setTimeout;
  t.mock.method(globalThis, 'setTimeout', (does, ms, ...rest) => (ms > 5000 ? late.push(does) : wait(does, ms, ...rest)));
  const at = titleOf(t, {
    note: (text, seconds) => said.push(`${seconds} s: ${text}`),
    welcome: path => (path ? '' : 'Press F to walk.'),
    drawnInSoftware: () => true,
    follow: path => followed.push(path),
    links: { element: () => at.doc.getElementById('hud'), base: '/haven/', isPage: path => path === 'events', page: linkPage() },
  });
  at.lands.offer(Promise.resolve());
  const link = { target: { closest: () => ({ href: '/haven/events' }) }, preventDefault() {} };
  at.doc.getElementById('hud').onclick(link);
  assert.deepEqual(followed, ['events']);
  at.doc.body.querySelector('.tt-way').click();
  await settled(at);
  assert.deepEqual(said, ['8 s: Press F to walk.']);
  late.forEach(does => does());
  assert.match(said[1], /^12 s: .*hardware acceleration/);
  at.doc.getElementById('hud').onclick(link);
  assert.equal(followed.length, 1, 'once a land is chosen, a link is the browser’s');
});

test('a crossing from another land needs no title', async t => {
  const at = titleOf(t);
  assert.equal(await at.lands.cross({ land: 'north', arrival: { kind: 'opening' } }, async () => at.told.push('prepare')), true);
  assert.deepEqual(at.told, ['begin north', 'prepare', 'raise, 1 of 2 · Preparing the land', 'wake', 'enter', 'arrive north']);
});

test('a land that cannot be built is said by name, and the title offers its ways again', async t => {
  t.mock.method(console, 'error', () => {});
  let isBroken = true;
  const at = titleOf(t, {
    async raise() {
      if (isBroken) at.lands.failed(new TypeError('Failed to fetch'), false);
      return !isBroken;
    },
  });
  at.lands.offer(Promise.resolve());
  const [north] = at.doc.body.querySelectorAll('.tt-way');
  north.click();
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.equal(at.doc.getElementById('load-text').textContent, 'the north could not be loaded: the network did not answer.');
  assert.equal(at.page.mode, 'choosing');
  isBroken = false;
  north.click();
  await settled(at);
  assert.equal(at.page.mode, 'play');
  at.lands.failed(new Error('no stone'), true);
  assert.equal(north.textContent, 'Try again', 'one that stands half built cannot be raised twice');
});

test('a wait over a panel goes with it, and the bar of a page without one is nobody’s concern', () => {
  const { document: doc } = fakePage();
  assert.doesNotThrow(() => createPageProgress({ element: () => null }).show(1, 2, 'The land'));
  doc.body.innerHTML = loadingBarHtml();
  const bar = doc.getElementById('load'),
    progress = createPageProgress({ element: () => bar }),
    wait = progress.waitOver('Loading the map');
  wait(true);
  assert.ok(bar.classList.contains('ld-over'));
  progress.hideOver();
  assert.equal(bar.hidden, true);
  progress.showLast(1, 2, 'Going there');
  wait(false);
  assert.equal(bar.hidden, true);
});
