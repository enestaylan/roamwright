import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { breadcrumbs, clipDescription, describePage, pageHead } from '../runtime/pages/page-head.js';
import { createSitePages, pageCard } from '../runtime/wiki/site-pages.js';
import { pictureSize } from '../scripts/picture-size.mjs';
import { describeSite, landingCards, sizePictures } from '../scripts/public-pages.mjs';
import { demoteSiteHeading, describePages, isThin, isUnlisted } from '../scripts/site.mjs';
import { datePages, fetchPageDates, pageFaults, pageMark, sitemapText } from '../scripts/sitemap.mjs';

test('isUnlisted keeps the named top-level paths out of the index, never the landing page', () => {
  const unlisted = ['settings', 'controls'];
  assert.equal(isUnlisted('settings', unlisted), true);
  assert.equal(isUnlisted('controls', unlisted), true);
  assert.equal(isUnlisted('', unlisted), false);
  assert.equal(isUnlisted('person/settings-keeper', unlisted), false);
  assert.equal(isUnlisted('wiki/settings', unlisted), false);
  assert.equal(isUnlisted('settings', []), false);
});

test('demoteSiteHeading leaves one top-level heading: the site heading becomes a paragraph of the same class', () => {
  const page =
    '<div id="title"><h1 class="t-brand">Coastland<em>An atlas</em></h1></div>' + '<section id="t-route"><h1>Captain Alder</h1></section>';
  const out = demoteSiteHeading(page, 't-brand');
  assert.equal(
    out,
    '<div id="title"><p class="t-brand">Coastland<em>An atlas</em></p></div><section id="t-route"><h1>Captain Alder</h1></section>',
  );
  assert.equal((out.match(/<h1/g) || []).length, 1);
  assert.equal(demoteSiteHeading(page, ''), page);
  assert.equal(demoteSiteHeading(page, 'other'), page);
  assert.equal(demoteSiteHeading('<h1 id="x" class="big t-brand wide">A</h1>', 't-brand'), '<p id="x" class="big t-brand wide">A</p>');
});

const COVER = 'docs/modern-town.jpg';
const folderFor = t => {
  const folder = mkdtempSync(path.join(tmpdir(), 'site-pages-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  return folder;
};
const put = (folder, file, text) => {
  mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
  writeFileSync(path.join(folder, file), text);
};

test('a description ends with a whole sentence where one fills the room, and a short one goes on with the text', () => {
  assert.equal(clipDescription('Short text.', 50), 'Short text.');
  assert.equal(clipDescription('One two three four five six', 14), 'One two three…');
  assert.equal(clipDescription('The quay is old. The light behind it is older still.', 30), 'The quay is old.');
  assert.equal(clipDescription('No. The light behind the quay is older still.', 30), 'No. The light behind the quay…');
  assert.equal(
    describePage('A fish.', 'A fish. It swims in the bay. It is eaten smoked on long winter evenings.', 40),
    'A fish. It swims in the bay.',
  );
  assert.equal(describePage('A fish', 'It swims.', 40), 'A fish. It swims.');
  assert.equal(describePage('', 'It swims.', 40), 'It swims.');
  assert.equal(describePage('A fish.', 'It swims in the cold bay below the old light.', 40), 'A fish. It swims in the cold bay below…');
  assert.equal(
    describePage('A fish. It swims. It swims.', 'It swims. It is smoked.', 60),
    'A fish. It swims. It is smoked.',
    'nothing is said twice',
  );
});

test('no two pages to be found share a description', () => {
  const pages = [
    { name: 'Ash', desc: 'A hound.' },
    { name: 'Birch', desc: 'A hound.' },
    { name: 'Birch again', desc: 'A hound.', canonical: 'birch' },
    { name: 'Mill', desc: 'It grinds.' },
  ];
  assert.deepEqual(
    [...describePages(pages, ({ desc }) => describePage(desc)).values()],
    ['Ash: A hound.', 'Birch: A hound.', 'A hound.', 'It grinds.'],
  );
});

test('a page that says next to nothing is thin; a list, the landing page and a told page are not', () => {
  const told = [{ paras: ['She sails out before dawn', 'and comes home late.'] }];
  assert.equal(isThin({ kind: 'person', desc: 'A sailor met once.' }, 8), true);
  assert.equal(isThin({ kind: 'person', desc: 'A sailor.', text: told }, 8), false, 'its article counts');
  assert.equal(isThin({ kind: 'section', desc: 'All words.' }, 8), false);
  assert.equal(isThin({ desc: 'A shore.' }, 8), false);
  assert.equal(isThin({ kind: 'person', desc: 'A sailor.' }, 0), false, 'a site that asks for no words keeps them all');
});

test("a site's lists stand in the world's own groups, and an entry leads to those beside it", () => {
  const terms = Array.from({ length: 40 }, (_, i) => [`Word ${i + 1}`, `The ${i + 1}. word.`]);
  const texts = { 'person/old-tom': 'He rows.', 'wiki/words/old-tom': 'He rows.' };
  const site = createSitePages({
    site: 'Coastland',
    siteTitle: 'Coastland',
    siteDesc: 'A shore.',
    names: { wiki: 'Wiki' },
    headings: { wiki: 'Coastland Wiki' },
    explore: [{ path: 'wiki/words', name: 'Words' }],
    groupOf: { person: ({ crew }) => crew, place: ({ land }) => land },
    getEvents: () => [],
    getCharacters: () => ({
      ann: { name: 'Ann', desc: 'She sails.', crew: 'The Gull' },
      ann_young: { name: 'Ann', desc: 'She sails.', crew: 'The Tern' },
      tom: { name: 'Old Tom', desc: 'He rows.', role: 'ferryman', crew: 'The Tern' },
    }),
    getLocations: () => [
      { id: 'mill', name: 'The mill', desc: 'It grinds.', land: 'North' },
      { id: 'long', name: `The ${'long '.repeat(14)}quay`, desc: 'It is long.', land: 'South' },
    ],
    getWiki: () => [{ id: 'words', title: 'Words', intro: 'All words.', terms: [...terms, ['Old Tom', 'A ferryman of note.']] }],
    getCatalog: () => ({
      find: path => (texts[path] ? { path } : null),
      links: () => [],
      sections: ({ path }) => [{ title: 'Who', paras: [texts[path]] }],
      plain: ({ path }) => [
        { title: null, paras: [path] },
        { title: 'Who', paras: [texts[path]] },
      ],
    }),
    lands: ['world'],
    defaultLand: 'world',
  });
  const pages = new Map(site.sitePages().map(page => [page.path, page])),
    wiki = pages.get('wiki');
  assert.deepEqual(
    wiki.links.at(-1).groups.map(({ name, items }) => [name, items.map(item => item.name)]),
    [
      ['The Gull', ['Ann']],
      ['The Tern', ['Old Tom']],
    ],
    'each person once',
  );
  const card = pageCard(wiki, { base: '/coast/', siteName: 'Coastland' });
  assert.ok(card.includes('<h1>Coastland Wiki</h1>'));
  assert.ok(card.includes('<h2>The Tern</h2> <p><a href="/coast/person/old-tom/">Old Tom</a></p>'));
  assert.deepEqual(
    pages.get('').links[0].items.map(({ name }) => name),
    ['Events', 'Map', 'Wiki', 'Words'],
  );
  for (const at of [1, 20, 40]) {
    const [beside] = pages.get(`wiki/words/word-${at}`).links;
    assert.equal(beside.items.length, 13, 'the section and twelve beside it');
    assert.ok(beside.items.some(({ name }) => name === `Word ${at === 40 ? 39 : at + 1}`));
  }
  assert.equal(pages.get('wiki/words/old-tom').canonical, 'person/old-tom', 'one article under one name is one page to be found');
  assert.equal(pages.get('person/old-tom').desc, 'Ferryman. He rows.');
  for (const { title } of pages.values()) assert.ok(title.length <= 78 && !/· Coastland.* · Coastland/.test(title), title);
  assert.ok(
    [...pages.values()].some(({ title }) => title.startsWith('The long') && !title.includes('·')),
    'a long name stands alone',
  );
});

test('a page head names one address, a card with its picture and structured data that closes no script', () => {
  const page = {
    title: 'Quay & Light',
    description: 'A "white" tower.',
    url: 'https://example.com/coast/quay/',
    siteName: 'Coastland',
    image: { url: 'https://example.com/coast/share.jpg', ...pictureSize(COVER), alt: 'The bay' },
  };
  const head = pageHead({ ...page, data: [breadcrumbs([{ name: '</script>', url: page.url }])] });
  assert.ok(head.startsWith('<title>Quay &amp; Light</title><meta name="description" content="A &quot;white&quot; tower.">'));
  assert.ok(head.includes('<link rel="canonical" href="https://example.com/coast/quay/">'));
  assert.ok(head.includes('<meta property="og:image:width" content="1200">'));
  assert.ok(head.includes('<meta name="twitter:card" content="summary_large_image">'));
  assert.equal(head.match(/<\/script>/g).length, 1);
  assert.ok(!head.includes('noindex'));
  assert.ok(pageHead({ ...page, listed: false }).includes('<meta name="robots" content="noindex, follow">'));
});

test('a page keeps its day until it tells something else', async () => {
  const pages = [
    { path: 'a', mark: pageMark(['A']) },
    { path: 'b', mark: pageMark(['B, told anew']) },
    { path: 'c', mark: pageMark(['C']) },
  ];
  const before = { a: [pageMark(['A']), '2001-02-03'], b: [pageMark(['B']), '2001-02-03'], gone: ['0', '2001-02-03'] };
  const dates = datePages(pages, before, '2004-05-06');
  assert.deepEqual(
    Object.entries(dates).map(([page, [, day]]) => [page, day]),
    [
      ['a', '2001-02-03'],
      ['b', '2004-05-06'],
      ['c', '2004-05-06'],
    ],
  );
  const answer = (status, body) => async () => ({ status, ok: status === 200, json: async () => body });
  assert.deepEqual(await fetchPageDates('https://example.com/coast', answer(404)), {}, 'a site that has kept none yet');
  assert.deepEqual(await fetchPageDates('https://example.com/coast/', answer(200, dates)), dates);
  await assert.rejects(fetchPageDates('https://example.com/coast/', answer(500)), /500/);
});

test('pageFaults names every page that cannot be found or does not say what it is', t => {
  const site = folderFor(t),
    address = 'https://example.com/',
    image = { url: address + 'share.jpg', width: 1200, height: 630, alt: 'The bay' };
  const page = (
    file,
    title,
    { url = address + file.replace('index.html', ''), listed = true, heading = '<h1>Here</h1>', description = `Words on ${file}.` } = {},
  ) => put(site, file, pageHead({ title, description, url, siteName: 'Coastland', image, listed }) + heading);
  const list = (...files) => put(site, 'sitemap.xml', sitemapText(files.map(file => ({ url: address + file, day: '2004-05-06' }))));
  page('index.html', 'Coastland');
  page('quay/index.html', 'Quay');
  page('old-quay/index.html', 'Old quay', { url: address + 'quay/' });
  page('settings/index.html', 'Settings', { listed: false });
  list('', 'quay/');
  assert.deepEqual(pageFaults(site), []);
  assert.deepEqual(pageFaults(site, undefined, { address }), ['quay/index.html: no other page leads to it']);
  page('index.html', 'Coastland', { heading: `<h1>Here</h1><a href="${address}quay/?at=noon#top">Quay</a><a href="/gone/">Gone</a>` });
  assert.deepEqual(pageFaults(site, undefined, { address }), ['a link leads to https://example.com/gone/, which is not there']);
  // a page found at another site is shown here, and an old address may send on to it
  page('mill/index.html', 'Mill', { url: 'https://elsewhere.org/mill/' });
  put(site, 'old-mill/index.html', `<link rel="canonical" href="${address}mill/"><meta http-equiv="refresh" content="0; url=../mill/">`);
  assert.deepEqual(pageFaults(site, undefined, { address }), ['a link leads to https://example.com/gone/, which is not there']);
  for (const name of ['mill', 'old-mill']) rmSync(path.join(site, name), { recursive: true });
  list('', 'mill/', 'settings/');
  page('light/index.html', 'Quay', { heading: '' });
  page('pier/index.html', 'Pier', { heading: '<h1>A</h1><h1>B</h1>', description: 'Words on quay/index.html.' });
  page('reef/index.html', 'Reef', { description: 'Words. '.repeat(40) });
  put(site, 'bare/index.html', '<h1>Bare</h1>');
  const faults = pageFaults(site).join('\n');
  for (const said of [
    'quay/index.html: missing from the sitemap',
    'light/index.html: no heading',
    'quay/index.html: the title of light/index.html ("Quay")',
    'pier/index.html: 2 headings of the first rank',
    'quay/index.html: the description of pier/index.html ("Words on quay/index.html.")',
    'reef/index.html: a description of 280 letters',
    'bare/index.html: no title',
    'bare/index.html: no description',
    'bare/index.html: no canonical address',
    'settings/index.html: kept out of search engines, yet in the sitemap',
    'sitemap.xml: https://example.com/mill/ is no page of the site',
  ])
    assert.ok(faults.includes(said), `${said}\nin\n${faults}`);
});

test('every example has a card on the landing page or words of its own, and the public site describes and lists each page of it', t => {
  const site = folderFor(t),
    address = 'https://example.com/engine/',
    landing = readFileSync('index.html', 'utf8');
  const cards = landingCards(landing),
    // one that names an address at another site is found there, and only shown here
    standsElsewhere = file => /<link rel="canonical" href="https:/.test(readFileSync(file, 'utf8')),
    here = [...cards.keys()].filter(file => !standsElsewhere(file));
  put(site, 'index.html', landing);
  for (const [, picture] of landing.matchAll(/src="(docs\/[\w-]+\.\w+)"/g)) put(site, picture, readFileSync(picture)); // a world with an address of its own shows one too
  for (const [file, card] of cards) {
    assert.ok(card.name && card.text && card.alt, `${file}: a name, words and a picture with its own words`);
    put(site, file, readFileSync(file));
    put(site, card.picture, readFileSync(card.picture));
  }
  const rest = readdirSync('examples', { recursive: true })
    .map(file => `examples/${file.split(path.sep).join('/')}`)
    .filter(file => file.endsWith('.html') && !cards.has(file))
    .filter(file => !readFileSync(file, 'utf8').includes('content="noindex"')); // a workshop's page, which is not published
  for (const file of rest) put(site, file, readFileSync(file)); // the old address of the landing page, and what it only links to
  const shell = (heading, body) =>
    `<html><head><meta charset="utf-8"/><title>x | API</title><meta name="description" content="Documentation"/></head><body><div class="col-content">${heading}${body}<div class="col-sidebar"></div></body></html>`;
  const from = '<ul class="tsd-breadcrumb" aria-label="Breadcrumb"><li><a href="../modules/runtime.html">runtime</a></li></ul>',
    source = line => `<aside class="tsd-sources"><a href="https://example.com/blob/main/runtime/mill.js#L${line}">x</a></aside>`,
    words = `<div class="tsd-comment tsd-typography"><p>Grinds <code>corn</code>.</p><p>${'It turns with the wind. '.repeat(10)}</p></div>`,
    few = '<div class="tsd-comment tsd-typography"><p>A stone.</p></div>';
  const grind = line => shell(`${from}<h1>Function grind</h1>`, words + source(line));
  // whatever the guides lead to is found: an example that the landing page does not show has to stand in one of them
  const guides = readdirSync('docs', { recursive: true }).filter(file => file.endsWith('.md'));
  const ways = guides.flatMap(file =>
    [...readFileSync(path.join('docs', file), 'utf8').matchAll(/roamwright\/(examples\/[\w/-]+\.html)/g)].map(m => m[1]),
  );
  const reference = [
    'modules/runtime',
    'modules/old',
    'functions/runtime.grind',
    'functions/runtime_mill.grind',
    'variables/runtime_mill.STONE',
  ];
  const links = [...ways, ...reference.map(name => `docs/${name}.html`)].map(file => `<a href="${address}${file}">x</a>`).join('');
  put(site, 'docs/index.html', shell('<h1>API</h1>', `<p>What there is.</p>${links}`));
  put(
    site,
    'docs/documents/Make_a_world.html',
    shell('<h1>Make a world</h1>', '<div class="tsd-panel tsd-typography"><p>From an empty folder.</p></div>'),
  );
  put(site, 'docs/variables/runtime_mill.STONE.html', shell(`${from}<h1>Variable STONE<code class="tsd-tag">Const</code></h1>`, few));
  put(site, 'docs/modules/runtime.html', shell('<h1>Module runtime</h1>', words));
  put(site, 'docs/modules/old.html', shell('<h1 class="deprecated">Module old</h1>', words));
  put(site, 'docs/functions/runtime.grind.html', grind(4));
  put(site, 'docs/functions/runtime_mill.grind.html', grind(4).replaceAll('>runtime<', '>runtime/mill<'));

  const listed = describeSite(site, { address, today: '2004-05-06' });
  assert.equal(
    listed,
    1 + here.length + rest.filter(file => file !== 'examples/index.html' && !standsElsewhere(file)).length + 4,
    'the landing page, the examples, the reference, its guide, its module and its function once',
  );
  const read = file => readFileSync(path.join(site, file), 'utf8');
  const map = read('sitemap.xml');
  const pages = here.map(file => file.replace(/\/index\.html$/, '/')); // a page in a folder of its own goes by the folder
  for (const file of ['', ...pages, 'docs/', 'docs/modules/runtime.html', 'docs/functions/runtime_mill.grind.html'])
    assert.ok(map.includes(`<loc>${address}${file}</loc>`), `${file} in the sitemap`);
  assert.ok(
    read('docs/functions/runtime.grind.html').includes(`<link rel="canonical" href="${address}docs/functions/runtime_mill.grind.html">`),
  );
  assert.ok(
    read('docs/functions/runtime_mill.grind.html').includes('content="Grinds corn. grind is a function of runtime/mill in Roamwright'),
  );
  assert.ok(
    !map.includes('/bilkent/') &&
      read('examples/bilkent/index.html').includes('<link rel="canonical" href="https://enestaylan.com/bilkent/">'),
  );
  for (const file of here) {
    const head = read(file).split('</head>')[0];
    assert.ok(
      /<title>[^<]+ · Roamwright<\/title>/.test(head) && !/three\.?js/i.test(head.replace(/<script[\s\S]*?<\/script>/g, '')),
      `${file} names the engine alone`,
    );
  }
  assert.ok(read('docs/modules/old.html').includes('noindex'));
  assert.ok(read('docs/variables/runtime_mill.STONE.html').includes('noindex'), 'a symbol told in two words');
  assert.ok(read('docs/variables/runtime_mill.STONE.html').includes('<title>STONE · runtime · Roamwright API</title>'));
  assert.ok(
    read('docs/documents/Make_a_world.html').includes('<title>Make a procedural world in Three.js, step by step · Roamwright</title>'),
  );
  assert.ok(read('examples/index.html').includes(`<link rel="canonical" href="${address}">`));
  assert.ok(read('404.html').includes(`href="${address}docs/"`));

  // a line that moved in its file is no change; other words are
  const dates = JSON.parse(read('page-dates.json'));
  put(site, 'docs/functions/runtime_mill.grind.html', grind(9).replaceAll('>runtime<', '>runtime/mill<'));
  put(site, 'docs/modules/runtime.html', shell('<h1>Module runtime</h1>', words.replace('Grinds', 'Mills')));
  for (const file of [
    'index.html',
    ...here,
    ...rest.filter(file => !standsElsewhere(file)),
    'docs/index.html',
    'docs/documents/Make_a_world.html',
    'docs/variables/runtime_mill.STONE.html',
    'docs/modules/old.html',
    'docs/functions/runtime.grind.html',
  ])
    put(site, file, read(file).replace(/<link rel="canonical"[^>]*>/, ''));
  describeSite(site, { address, previous: dates, today: '2007-08-09' });
  const days = JSON.parse(read('page-dates.json'));
  assert.equal(days['docs/functions/runtime_mill.grind.html'][1], '2004-05-06');
  assert.equal(days['docs/modules/runtime.html'][1], '2007-08-09');
});

test('pictures tell their size, and those below the first wait until they are near', () => {
  const sized = sizePictures('<img src="a.jpg" alt="A" /><img\n src="b.jpg" alt="B">', () => ({ width: 4, height: 3 }));
  assert.equal(
    sized,
    '<img src="a.jpg" alt="A" width="4" height="3" fetchpriority="high" /><img\n src="b.jpg" alt="B" width="4" height="3" loading="lazy" decoding="async" />',
  );
});
