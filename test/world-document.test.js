// The whole page of a world as text: its parts, its look, and the script that runs before the world's own.
import assert from 'node:assert/strict';
import test from 'node:test';
import { bootPage, bootScripts, BOOT_WORDS, startFirstWorker } from '../runtime/loading/page-boot.js';
import { pageButtonHtml, PAGE_ICONS } from '../runtime/pages/page-buttons.js';
import { worldDocument } from '../runtime/visitor/world-document.js';
import { fakePage } from '../tools/fake-page.mjs';

const havenPage = given =>
  worldDocument({
    name: 'Haven & Holm',
    theme: { accent: '#ffb25a' },
    title: {
      sub: 'Two towns by the water',
      parts: ['The quay', 'The hill'],
      updated: 'Made',
      ways: [{ id: 'enter', name: 'Enter' }],
      credits: { line: 'After a tale', open: 'Credits', paragraphs: [['After ', { work: 'The <Tide>' }, ' of 1902.']] },
      hints: [['WASD', 'walk']],
    },
    hud: { buttons: [{ id: 'b-map', name: 'Map', key: 'M', icon: PAGE_ICONS.map }], words: { leave: 'Go out' } },
    boot: { keep: 'haven', ready: 'haven', panels: ['map'], worker: './app/worker.js' },
    ...given,
  });

// The page's markup on a least of a page, with what its first script asks of a window.
function opened(address, { kept = {}, html = havenPage().html } = {}) {
  const host = fakePage(),
    waits = [],
    moved = [];
  host.document.body.innerHTML = html.match(/<body>([^]*?)<script>/)[1];
  Object.assign(host, {
    waits,
    moved,
    location: { ...new URL(address, 'https://haven.test'), replace: to => moved.push(to) },
    sessionStorage: {
      getItem: key => kept[key] ?? null,
      setItem: (key, value) => (kept[key] = value),
      removeItem: key => delete kept[key],
    },
    performance: { getEntriesByType: () => [{ type: 'reload' }] },
    setTimeout: (work, after) => waits.push([after, work]),
  });
  const url = new URL(address, 'https://haven.test');
  Object.assign(host.location, { pathname: url.pathname, search: url.search });
  return host;
}
const boot = (host, given = {}) =>
  bootPage(host, {
    keep: 'haven',
    ready: 'haven',
    panels: ['map', 'wiki'],
    keepsPanel: ['wiki'],
    base: '/haven/',
    words: BOOT_WORDS,
    steps: { place: 9, panel: 2 },
    times: { show: 200, wait: 6000, giveUp: 20000 },
    ...given,
  });
const said = host => {
  const bar = host.document.getElementById('load');
  return [bar.hidden ? '' : host.document.getElementById('load-text').textContent, host.document.body.classList.contains('crossing')];
};

test('the page has every part once, and its words are made safe', () => {
  const { html } = havenPage(),
    ids = [...html.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(ids, [...new Set(ids)]);
  for (const id of ['c', 'hud', 'compass-strip', 'minimap', 'b-map', 'sc-root', 'sc-player', 'fade', 'title', 'enter', 'load', 'toast'])
    assert.ok(ids.includes(id), id);
  assert.match(html, /<title>Haven &amp; Holm<\/title>/);
  assert.match(html, /<cite>The &lt;Tide&gt;<\/cite> of 1902\./);
  assert.match(html, /title="Map \(M\)" aria-label="Map"/);
  assert.match(html, />Go out<span class="pg-key"> \(Esc\)<\/span>/);
  assert.ok(!havenPage({ film: null }).html.includes('id="sc-root"'), 'a world without scenes has no screen for them');
  assert.throws(
    () => havenPage({ title: { credits: { line: 'a', open: 'b', paragraphs: [[{ book: 'The Tide' }]] } } }),
    /a credit is text/,
  );
});

test('its style takes the look it is given, and blurs or blends nothing over the picture', () => {
  const { css } = havenPage({ titleTheme: { text: '#111' }, look: { '--tt-ground': '#ddd' } });
  assert.match(css, /:root \{\n {2}--rw-accent: #ffb25a;\n {2}--tt-ground: #ddd;\n\}/);
  assert.match(css, /\.tt-page \{\n {2}--rw-text: #111;\n\}/);
  assert.doesNotMatch(css, /backdrop-filter|mix-blend-mode/); // either makes the browser draw the picture through a pass of its own each frame
  assert.doesNotMatch(css, /undefined|NaN|\[object/);
  assert.equal(css.split('{').length, css.split('}').length);
  assert.throws(() => havenPage({ theme: { colour: 'red' } }), /the page theme has no 'colour'/);
});

test('a button needs a sign, and tells its key', () => {
  assert.throws(() => pageButtonHtml({ name: 'Map' }), /"Map" has no sign/);
  assert.match(
    pageButtonHtml({ name: 'Wiki', letter: 'W', only: 'touch' }),
    /class="pb-button pb-touch".*<span class="pb-letter">W<\/span>/,
  );
  assert.match(
    pageButtonHtml({ name: 'Sound', icon: 'M0 0', second: 'M1 1', on: 'muted' }),
    /class="pb-button muted".*pb-first.*pb-second/,
  );
});

test('the bar says at once what an address opens, and on the title only while the script is late', () => {
  const place = opened('/haven/place/quay');
  boot(place);
  assert.deepEqual(said(place), [`1 of 9 · ${BOOT_WORDS.place}`, true]);
  const map = opened('/haven/?r=map');
  boot(map);
  assert.deepEqual(said(map), [`1 of 2 · ${BOOT_WORDS.panel}`, false]);
  const crossed = opened('/haven/map', { kept: { 'haven:crossing': '{}' } });
  boot(crossed);
  assert.deepEqual(said(crossed), [`1 of 9 · ${BOOT_WORDS.crossing}`, true]);
  const title = opened('/haven/');
  boot(title);
  assert.deepEqual(said(title), ['', false]);
  title.waits.find(([after]) => after === 200)[1]();
  assert.deepEqual(said(title), [`1 of 2 · ${BOOT_WORDS.loading}`, false]);
});

test('a panel reloaded over a place goes back to the place, but for one that stays', () => {
  const under = panel => ({ kept: { 'haven:under': JSON.stringify({ panel, over: 'place/quay' }) } }),
    map = opened('/haven/map', under('map')),
    wiki = opened('/haven/wiki', under('wiki'));
  boot(map);
  boot(wiki);
  assert.deepEqual([said(map)[0], said(wiki)[0]], [`1 of 9 · ${BOOT_WORDS.place}`, `1 of 2 · ${BOOT_WORDS.panel}`]);
});

test('a script that does not come has the page loaded afresh once, and then it says so', () => {
  const kept = {},
    first = opened('/haven/', { kept }),
    giveUp = host => host.waits.find(([after]) => after === 20000)[1]();
  boot(first);
  giveUp(first);
  assert.match(first.moved[0], /^\/haven\/\?again=\d+$/);
  const second = opened('/haven/', { kept });
  boot(second);
  giveUp(second);
  assert.deepEqual([second.moved, said(second)[0]], [[], BOOT_WORDS.failed]);
  assert.ok(second.document.getElementById('load').classList.contains('ld-failed'));
  assert.equal(second.document.getElementById('enter').textContent, BOOT_WORDS.failed);
  const stands = opened('/haven/');
  boot(stands);
  stands.haven = {};
  giveUp(stands);
  assert.deepEqual(stands.moved, [], 'the world is there');
});

test('the scripts stand by themselves in the page, and nothing in them ends them', () => {
  const { first, last } = bootScripts({ keep: 'haven', ready: 'haven', worker: './app/worker.js', words: { failed: '</script>' } });
  assert.equal(last.match(/<\/script>/g).length, 1);
  const made = [],
    host = {
      document: { baseURI: 'https://haven.test/' },
      Worker: class {
        constructor(address) {
          made.push(address);
        }
      },
    };
  new Function('window', first.replace(/<\/?script>/g, ''))(host); // as the page runs it: with nothing of this file round it
  assert.deepEqual([made, host.pool.length], [['https://haven.test/app/worker.js'], 1]);
  startFirstWorker(Object.assign(host, { Worker: null }), './app/worker.js');
  assert.deepEqual(host.pool, []);
  const page = opened('/haven/place/quay');
  new Function('window', `with (window) {${bootScripts({ keep: 'haven', ready: 'haven' }).last.replace(/<\/?script>/g, '')}}`)(page);
  assert.equal(said(page)[0], `1 of 2 · ${BOOT_WORDS.place}`);
});
