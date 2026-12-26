/**
 * The wiki of a world, on the small world's own articles (examples/small-world-wiki.js): what it knows, how it is drawn, how its page is used,
 * and its plain pages. A second wiki of other kinds, in another language, holds it to knowing none of them.
 */
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { wiki as saltmouth } from '../examples/small-world-wiki.js';
import { PAGE_THEME, applyPageTheme } from '../runtime/pages/page-theme.js';
import { createWikiAddress } from '../runtime/wiki/wiki-address.js';
import { createWikiCatalog } from '../runtime/wiki/wiki-catalog.js';
import { createWikiParts } from '../runtime/wiki/wiki-markup.js';
import { wikiPages } from '../runtime/wiki/wiki-pages.js';
import { createWiki } from '../runtime/wiki/wiki.js';
import { writeWikiPages } from '../scripts/wiki-pages.mjs';

const names = articles => articles.map(({ name }) => name);

// Ships of a later age, in German: kinds, words and letters the engine has never heard of.
const flotte = {
  kinds: [
    { id: 'schiff', name: 'Schiff', plural: 'Schiffe', faces: true },
    { id: 'werft', name: 'Werft', plural: 'Werften' },
  ],
  articles: [
    { name: 'Öland Überfahrt', kind: 'schiff', lede: 'Lief 61.4 aus der [[Werft Nord]].', keywords: 'Frachter' },
    { name: 'Werft Nord', kind: 'werft', lede: 'Im Ring.' },
    { name: 'Заря', kind: 'schiff', lede: 'Schwester der [[Öland Überfahrt|Öland]].' },
  ],
  words: { search: 'Nachschlagen…', back: list => `Zurück zu ${list}`, backlinks: 'Genannt bei' },
  language: 'de',
};

test('the catalog gives every article an address, and finds it by that alone', () => {
  const catalog = createWikiCatalog(saltmouth);
  assert.equal(catalog.articles.length, 10);
  assert.equal(catalog.find('wiki/person/orla-venn').line, 'Harbour master');
  assert.equal(catalog.find('wiki/place/the-harbour'), null, 'another name is no second address');
  assert.equal(catalog.find('wiki/person'), null);
  const strange = createWikiCatalog(flotte);
  assert.deepEqual(
    strange.articles.map(({ path }) => path),
    ['wiki/schiff/oland-uberfahrt', 'wiki/werft/werft-nord', 'wiki/schiff/заря'],
  );
});

test('a link finds its article by name, by another name, by id and with or without the word before it', () => {
  const catalog = createWikiCatalog({
    kinds: [{ id: 'inn', name: 'Inn' }],
    articles: [
      { name: 'Crown', kind: 'inn', id: 'c1', also: 'Bell, Old House' },
      { name: 'Bell', kind: 'inn', id: 'b1' },
    ],
    targets: [{ name: 'The Flood', path: 'film/flood', kind: 'film', also: ['Crown'] }],
  });
  assert.equal(catalog.resolve('Bell').id, 'b1', 'who bears a name goes before who is also called so');
  assert.equal(catalog.resolve('old house').id, 'c1');
  assert.equal(catalog.resolve('The Crown').id, 'c1');
  assert.equal(catalog.resolve('Flood').path, 'film/flood');
  assert.equal(catalog.resolve('b1').name, 'Bell');
  assert.equal(catalog.resolve('Anchor'), null);
  assert.equal(catalog.of('Flood'), null, 'a target is no article');
});

test('links are known both ways, each once, from the lede, the text and the facts', () => {
  const catalog = createWikiCatalog(saltmouth);
  assert.deepEqual(names(catalog.links(catalog.of('Orla Venn'))), ['Maud Venn', 'The Quay', 'Grey Heron']);
  assert.deepEqual(names(catalog.backlinks(catalog.of('Grey Heron'))), ['Orla Venn', 'Tam Venn']);
  assert.deepEqual(names(catalog.backlinks(catalog.of('The Quay'))), ['Orla Venn', 'Maud Venn', 'Grey Heron']);
});

test('the search forgives a slip, reads the ledes, and puts names first', () => {
  const catalog = createWikiCatalog(saltmouth);
  assert.equal(catalog.search('hreon')[0].name, 'Grey Heron');
  assert.equal(catalog.search('baker')[0].name, 'Isa Reed');
  assert.deepEqual(names(catalog.search('gulls')), ['Wren Venn']);
  assert.deepEqual(names(catalog.search('orla goat')), []);
  assert.equal(catalog.search('venn', { limit: 2 }).length, 2);
  assert.equal(createWikiCatalog(flotte).search('uberfart')[0].name, 'Öland Überfahrt');
});

test('the small world’s wiki is made in less than 60 lines beside its texts, with a tree, a timeline, a chart and a map', () => {
  const code = readFileSync(new URL('../examples/small-world-wiki.js', import.meta.url), 'utf8');
  assert.ok(code.trimEnd().split('\n').length < 60);
  for (const figure of ['treeFigure', 'timelineFigure', 'chartFigure', 'placeMapFigure']) assert.ok(code.includes(`...${figure}(`), figure);
  assert.equal(saltmouth.articles.length, 10);
});

test('the check names a dead link, a repeated address, an unknown kind and an empty article', () => {
  assert.deepEqual(createWikiCatalog(saltmouth).check(), []);
  assert.deepEqual(createWikiCatalog(flotte).check(), []);
  const problems = createWikiCatalog({
    kinds: [{ id: 'inn', name: 'Inn' }],
    articles: [
      { name: 'Crown', kind: 'inn', lede: 'By the [[Bridge]].', people: ['Nobody'] },
      { name: 'Crown', kind: 'inn', lede: 'Again.' },
      { name: 'Bell', kind: 'pub' },
    ],
  }).check();
  assert.deepEqual(
    problems.map(({ article, problem }) => `${article}: ${problem}`),
    [
      'Crown: a second article at wiki/inn/crown',
      "Crown: a dead link to 'Bridge'",
      "Crown: nobody is called 'Nobody'",
      "Bell: no kind 'pub'",
      'Bell: nothing is written in it',
    ],
  );
});

test('texts come when they are asked for, once, and again only after they failed', async () => {
  let asked = 0;
  const catalog = createWikiCatalog({
    kinds: [{ id: 'inn', name: 'Inn' }],
    articles: [{ name: 'Crown', kind: 'inn', lede: 'Old.' }],
    load: async () => {
      if (!asked++) throw new Error('offline');
      return { crown: '## Beds\nTwo, and a [[Crown|good one]].' };
    },
  });
  const crown = catalog.of('Crown');
  assert.equal(catalog.loaded, false);
  assert.throws(() => catalog.sections(crown), /before it is loaded/);
  await assert.rejects(catalog.load(), /offline/);
  await Promise.all([catalog.load(), catalog.load()]);
  assert.equal(asked, 2);
  assert.deepEqual(catalog.plain(crown), [
    { title: null, paras: ['Old.'] },
    { title: 'Beds', paras: ['Two, and a good one.'] },
  ]);
});

test('an article is drawn with its facts, its links as real ones, and what links to it', () => {
  const catalog = createWikiCatalog(saltmouth),
    part = createWikiParts({ catalog, actions: [{ name: 'Visit', when: article => !!article.place, run() {} }] });
  const orla = part.article(catalog.of('Orla Venn'));
  assert.match(orla, /<h2 tabindex="-1">Orla Venn<\/h2><p>Harbour master<\/p>/);
  assert.match(orla, /<a class="rw-link k-person" href="#wiki\/person\/maud-venn" data-open="wiki\/person\/maud-venn">Maud Venn<\/a>/);
  assert.match(orla, /<dt>Keeps<\/dt><dd><a class="rw-link k-place"/);
  assert.match(orla, /Linked from.*Wren Venn/s);
  assert.match(orla, /<span class="rw-face"[^>]*aria-hidden="true">O<\/span>/);
  assert.ok(!orla.includes('Visit'));
  assert.match(part.article(catalog.of('Market Square')), /data-action="0" data-of="wiki\/place\/market-square">Visit</);
});

test('what a world writes is never read as HTML, and a name with a sign in it still links', () => {
  const catalog = createWikiCatalog({
    kinds: [{ id: 'shop', name: 'Shop' }],
    articles: [
      { name: 'Salt & Sons', kind: 'shop', lede: '<b>Open</b> [[Salt & Sons|"we"]] [[Gone|gone & lost]]', facts: { '<i>': '<u>' } },
    ],
  });
  const html = createWikiParts({ catalog }).article(catalog.of('Salt & Sons'));
  assert.ok(!/<b>|<i>|<u>/.test(html));
  assert.match(html, /data-open="wiki\/shop\/salt-sons">&quot;we&quot;<\/a> gone &amp; lost/);
});

test('a world shows what it wants, folds what is long, and gives a part of its own for one of ours', () => {
  const catalog = createWikiCatalog(saltmouth),
    orla = catalog.of('Orla Venn');
  const part = createWikiParts({
    catalog,
    show: { facts: false, backlinks: article => article.kind === 'boat' },
    rowLength: 1,
    words: { links: 'See too', more: count => `and ${count} others` },
    rows: article => [
      {
        name: 'Kin',
        sentences: [
          { from: 'Maud Venn', says: 'taught', to: article.name, source: 'Tide book' },
          { from: 'Nobody', says: 'knew', to: 'Orla Venn' },
        ],
      },
    ],
    parts: { face: ({ name }, { small }) => `<svg data-of="${name}" data-small="${!!small}"/>` },
  });
  const html = part.article(orla);
  assert.ok(!html.includes('rw-facts') && !html.includes('Linked from'));
  assert.match(
    html,
    /See too<\/h4><div class="rw-chips"><a [^>]*><svg data-of="Maud Venn" data-small="true"\/>Maud Venn<\/a><\/div><details><summary>and 2 others/,
  );
  assert.match(html, /Kin<\/h4><ul class="rw-ties"><li>[^]*taught[^]*Tide book<\/small><\/li><\/ul>/);
  assert.ok(!html.includes('Nobody'));
  assert.match(part.card(orla), /^<article class="rw-card faced"[^>]*><svg data-of="Orla Venn"/);
});

// ── the page, in a document of stand-ins ──
function stubDocument() {
  const elements = new Map(),
    styles = [];
  const make = () => {
    const listeners = new Map(),
      parts = new Map();
    const element = {
      hidden: false,
      value: '',
      innerHTML: '',
      textContent: '',
      scrollTop: 0,
      childElementCount: 1,
      style: { setProperty: (name, value) => (element.style[name] = value) },
      classList: { add() {}, remove() {} },
      attributes: {},
      setAttribute: (name, value) => (element.attributes[name] = value),
      addEventListener: (type, listener) => listeners.set(type, listener),
      insertAdjacentHTML: (_at, html) => (element.innerHTML = html + element.innerHTML),
      querySelector: name => (element === body ? null : (parts.get(name) ?? parts.set(name, make()).get(name))),
      contains: () => false,
      focus() {},
      append: child => elements.set('sheet', child),
      prepend: child => styles.push(child),
      remove: () => (element.isGone = true),
      send: (type, event = {}) => listeners.get(type)?.({ preventDefault() {}, stopPropagation() {}, ...event }),
      press(dataset) {
        element.send('click', { target: { closest: () => ({ dataset }) } });
      },
    };
    return element;
  };
  const body = make();
  return {
    body,
    head: make(),
    styles,
    activeElement: null,
    createElement: make,
    getElementById: id => styles.find(style => style.id === id) ?? null,
  };
}
function stubHost(hash = '') {
  const listeners = {},
    steps = [{ state: null, hash }];
  let at = 0;
  const go = (state, to) => ({ state, hash: to.startsWith('#') ? to : '' });
  const host = {
    document: stubDocument(),
    location: {
      pathname: '/town/',
      search: '',
      get hash() {
        return steps[at].hash;
      },
    },
    history: {
      get state() {
        return steps[at].state;
      },
      pushState: (state, _title, to) => steps.splice(++at, Infinity, go(state, to)),
      replaceState: (state, _title, to) => (steps[at] = go(state, to)),
      back() {
        at--;
        listeners.popstate?.();
      },
    },
    addEventListener: (type, listener) => (listeners[type] = listener),
    removeEventListener: type => delete listeners[type],
  };
  return host;
}

test('one call makes a wiki that opens, links, goes back and closes, with an address for each page', () => {
  const host = stubHost(),
    went = [];
  const wiki = createWiki({ ...saltmouth, host, travel: article => went.push(article.place) });
  const at = name => wiki.element.querySelector('.rw-' + name);
  assert.equal(wiki.element.hidden, true, 'shut until it is opened');
  wiki.open();
  assert.equal(wiki.element.hidden, false);
  assert.match(at('body').innerHTML, /Orla Venn[^]*Wren Venn/);
  assert.match(at('tabs').innerHTML, /href="#wiki" data-tab="person" aria-current="page">People<\/a><a href="#wiki\/place"/);
  assert.equal(host.location.hash, '#wiki');

  wiki.element.press({ open: 'wiki/person/tam-venn' });
  assert.equal(wiki.article.name, 'Tam Venn');
  wiki.element.press({ open: 'wiki/boat/grey-heron' });
  assert.equal(host.location.hash, '#wiki/boat/grey-heron');
  wiki.element.press({ back: '' });
  assert.equal(wiki.article.name, 'Tam Venn', 'the browser’s own way back');

  wiki.open('wiki/boat/grey-heron');
  wiki.element.press({ action: '0', of: 'wiki/boat/grey-heron' });
  assert.deepEqual(went, [{ x: 30, z: 60, away: 40 }]);
  assert.equal(wiki.element.hidden, true, 'the wiki makes way for the world');
  assert.equal(host.location.hash, '');
  const ids = host.document.styles.map(({ id }) => id);
  assert.deepEqual(ids, [...new Set(ids)]);
  createWiki({ ...flotte, host, address: false });
  assert.equal(host.document.styles.length, ids.length, 'one stylesheet for all');
  wiki.dispose();
  assert.equal(wiki.element.isGone, true);
});

test('whoever opens an article by keyboard stands at its title, also when its text had to be fetched', async () => {
  let bring;
  const host = stubHost(),
    { document } = host;
  const wiki = createWiki({
    kinds: [{ id: 'inn', name: 'Inn' }],
    articles: [{ name: 'Crown', kind: 'inn' }],
    load: () => new Promise(done => (bring = () => done({ crown: 'Two beds.' }))),
    host,
  });
  wiki.open();
  const body = wiki.element.querySelector('.rw-body'),
    link = {},
    title = body.querySelector('h2');
  let page = body.innerHTML;
  Object.defineProperty(body, 'innerHTML', {
    get: () => page,
    set(html) {
      if (document.activeElement === link) document.activeElement = document.body; // as a browser does when the focused link goes
      page = html;
    },
  });
  body.contains = element => element === link;
  title.focus = () => (document.activeElement = title);
  document.activeElement = link;
  wiki.open('wiki/inn/crown');
  assert.equal(document.activeElement, document.body, 'the article is on its way');
  await Promise.resolve();
  bring();
  await wiki.catalog.load();
  await Promise.resolve();
  assert.match(page, /Two beds/);
  assert.equal(document.activeElement, title);
});

test('the page printed in docs/make-a-wiki.md works as it says', () => {
  const guide = readFileSync(new URL('../docs/make-a-wiki.md', import.meta.url), 'utf8');
  const script = guide.match(/<script type="module">\n([^]*?)<\/script>/)[1].replace(/^ *import .*$/gm, '');
  const host = stubHost(),
    on = new Map(),
    world = {};
  const document = {
    querySelector: name => (name === '#world' ? world : { addEventListener: (_type, listener) => on.set(name, listener) }),
  };
  let wiki;
  new Function('createWiki', 'document', script)(options => (wiki = createWiki({ ...options, host })), document);
  assert.deepEqual(wiki.catalog.check(), []);
  on.get('#open')();
  assert.equal(wiki.element.hidden, false);
  wiki.element.press({ open: 'wiki/shop/corner-bakery' });
  assert.equal(host.location.hash, '#wiki/shop/corner-bakery');
  assert.match(wiki.element.querySelector('.rw-body').innerHTML, /Go there[^]*Opened[^]*1961[^]*Linked from[^]*Line 4/);
  wiki.element.press({ action: '0', of: 'wiki/shop/corner-bakery' });
  assert.equal(world.textContent, 'You stand before Corner Bakery.');
});

test('the search answers as one types, and says how much it found', () => {
  const wiki = createWiki({ ...saltmouth, host: stubHost(), address: false });
  const at = name => wiki.element.querySelector('.rw-' + name);
  wiki.open();
  const input = at('find input');
  input.value = 'venn';
  input.send('input');
  assert.match(at('body').innerHTML, /<h3>People<\/h3>/);
  assert.equal(at('said').textContent, '4 articles');
  wiki.search('zzzz');
  assert.match(at('body').innerHTML, /Nothing here answers/);
  let isWorlds = true;
  input.send('keydown', { key: 'w', stopPropagation: () => (isWorlds = false) });
  assert.equal(isWorlds, false, 'a letter does not move the visitor');
});

test('an address that is none says so over a list; a tab may hold lists of the world’s own', () => {
  const host = stubHost();
  const lists = [
    {
      id: 'kin',
      name: 'Kin',
      groups: [{ name: 'By the sea', as: 'stories', items: [{ article: 'Maud Venn', text: 'Mended [[The Quay|the quay]].' }, 'Nobody'] }],
    },
    { id: 'tree', name: 'Tree', draw: part => `<figure>${part.chip({ name: 'A tree', path: 'x' })}</figure>` },
  ];
  const wiki = createWiki({ ...saltmouth, host, kinds: saltmouth.kinds.map(kind => (kind.id === 'person' ? { ...kind, lists } : kind)) });
  const at = name => wiki.element.querySelector('.rw-' + name);
  assert.equal(wiki.open('wiki/person/nobody'), false);
  assert.match(at('body').innerHTML, /There is no such page[^]*By the sea[^]*rw-story[^]*the quay<\/a>/);
  assert.match(at('views').innerHTML, /data-list="kin" aria-pressed="true"/);
  wiki.element.press({ list: 'tree' });
  assert.match(at('body').innerHTML, /^<figure>/);
  wiki.open('wiki/place');
  assert.match(at('body').innerHTML, /Market Square/);
});

test('an article waits for its text and says so; a reader who turned away is not taken back', async () => {
  let bring;
  const waits = [];
  const wiki = createWiki({
    kinds: [{ id: 'inn', name: 'Inn' }],
    articles: [{ name: 'Crown', kind: 'inn', lede: 'Old.' }],
    load: () => new Promise(done => (bring = () => done({ crown: 'Two beds.' }))),
    onWait: waiting => waits.push(waiting),
    host: stubHost(),
  });
  const body = wiki.element.querySelector('.rw-body');
  wiki.open('wiki/inn/crown');
  assert.match(body.innerHTML, /Opening…/);
  await Promise.resolve();
  wiki.open('wiki');
  bring();
  await wiki.catalog.load();
  await Promise.resolve();
  assert.equal(wiki.article, null);
  wiki.open('wiki/inn/crown');
  assert.match(body.innerHTML, /Two beds\./);
  assert.deepEqual(waits, [true, false, false]);
});

test('in a panel of the world’s the × shuts that panel, and there is none when nothing would', () => {
  const host = stubHost();
  let shut = 0;
  const inPanel = more => createWiki({ ...saltmouth, host, address: false, root: host.document.createElement('div'), ...more });
  const wiki = inPanel({ closePanel: () => shut++ });
  assert.match(wiki.element.innerHTML, /data-close[^>]*>×</);
  wiki.element.press({ close: '' });
  assert.equal(shut, 1);
  assert.doesNotMatch(inPanel().element.innerHTML, /data-close/);
});

test('a page opened at an article’s address is the wiki’s to open, a page of its own words and look', () => {
  const host = stubHost('#wiki/schiff/%D0%B7%D0%B0%D1%80%D1%8F');
  const catalog = createWikiCatalog(flotte);
  const address = createWikiAddress({ host, owns: path => !!catalog.find(path), onMove() {} });
  assert.equal(address.current(), 'wiki/schiff/заря');
  const wiki = createWiki({ ...flotte, host, theme: { accent: 'tomato' } });
  assert.equal(wiki.article.name, 'Заря', 'open at once');
  assert.equal(wiki.element.hidden, false);
  wiki.open('wiki/werft/werft-nord');
  assert.equal(wiki.element.style['--rw-accent'], 'tomato');
  assert.equal(wiki.element.lang, 'de');
  assert.match(wiki.element.querySelector('.rw-body').innerHTML, /Zurück zu Werften[^]*Genannt bei[^]*Öland Überfahrt/);
  assert.throws(() => applyPageTheme(wiki.element, { colour: 'red' }), /has no 'colour'/);
  assert.ok(Object.keys(PAGE_THEME).length > 10);
});

test('the same articles as plain pages: one for each, whole documents that link to each other', async () => {
  const catalog = createWikiCatalog(saltmouth),
    pages = wikiPages({ ...saltmouth, catalog, base: '/town/', origin: 'https://example.org', foot: 'Told by us.' });
  assert.equal(pages.length, 13);
  const at = new Map(pages.map(page => [page.path, page]));
  const heron = at.get('wiki/boat/grey-heron');
  assert.equal(heron.title, 'Grey Heron · Saltmouth');
  assert.match(heron.html, /^<!doctype html>\n<html lang="en">/);
  assert.match(heron.html, /<link rel="canonical" href="https:\/\/example.org\/town\/wiki\/boat\/grey-heron\/">/);
  assert.match(heron.html, /Told by us\./);
  for (const { html } of pages)
    for (const [, path] of html.matchAll(/href="\/town\/([^"]+)\/"/g))
      assert.ok(at.has(path), `a page links to ${path}, which there is not`);

  for (const { path, html } of pages) assert.equal(html.match(/<h1[ >]/g).length, 1, `${path}: one heading that names the page`);
  assert.equal(heron.canonical, heron.path);

  const folder = mkdtempSync(join(tmpdir(), 'rw-wiki-'));
  try {
    assert.deepEqual(await writeWikiPages(saltmouth, folder), { problems: [], count: 13 });
    assert.match(readFileSync(join(folder, 'wiki/person/orla-venn/index.html'), 'utf8'), /The long winter/);
    const broken = { ...saltmouth, articles: [{ name: 'Lost', kind: 'boat', lede: 'Near [[Nowhere]].' }] };
    assert.equal((await writeWikiPages(broken, join(folder, 'broken'))).problems.length, 1);
    assert.equal(existsSync(join(folder, 'broken')), false, 'a wiki with a dead link is not written');
  } finally {
    rmSync(folder, { recursive: true });
  }
});

test('no two plain pages have one title, and those that tell the same name one address to be found', async () => {
  const wiki = {
    site: 'Millbrook',
    origin: 'https://example.org',
    kinds: [
      { id: 'person', name: 'Person', plural: 'People' },
      { id: 'street', name: 'Street', plural: 'Streets' },
    ],
    articles: [
      { name: 'Reed', kind: 'person', lede: 'Drives the bus along [[Reed Street]].' },
      { name: 'Reed', kind: 'street', lede: 'Named for the river.' },
      { name: 'Reed Street', kind: 'street', lede: 'Named for the river.' },
    ],
  };
  const pages = wikiPages({ ...wiki, catalog: createWikiCatalog(wiki) }),
    at = path => pages.find(page => page.path === path);
  assert.deepEqual(
    pages.map(({ title }) => title),
    ['People · Millbrook', 'Streets · Millbrook', 'Reed · Person · Millbrook', 'Reed · Street · Millbrook', 'Reed Street · Millbrook'],
  );
  assert.equal(at('wiki/person/reed').description, 'Drives the bus along Reed Street.');
  assert.equal(at('wiki/street/reed-street').canonical, 'wiki/street/reed');
  assert.match(at('wiki/street/reed-street').html, /<link rel="canonical" href="https:\/\/example.org\/wiki\/street\/reed\/">/);
  assert.match(at('wiki/street').html, /"BreadcrumbList"/);
  const own = wikiPages({
    ...wiki,
    catalog: createWikiCatalog(wiki),
    titleOf: ({ name, isList }) => (isList ? `All ${name}` : `${name}!`),
  });
  assert.equal(own[0].title, 'All People');

  const folder = mkdtempSync(join(tmpdir(), 'rw-wiki-'));
  try {
    assert.equal((await writeWikiPages(wiki, folder)).count, 5);
    const map = readFileSync(join(folder, 'sitemap.xml'), 'utf8');
    assert.equal(map.match(/<loc>/g).length, 4, 'the page that repeats another is not in it');
    await assert.rejects(writeWikiPages({ ...wiki, titleOf: () => 'Millbrook' }, folder), /the title of/);
  } finally {
    rmSync(folder, { recursive: true });
  }
});
