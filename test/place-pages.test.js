/** The pages of a world's places: each is the world itself at that place's address, can be found and says what it is; one more shows them all on a map. */
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { boxOf, joinPages, mapSvg, openedAt, readWorldPlaces, writePlacePages } from '../scripts/place-pages.mjs';
import { pageFaults, sitemapText } from '../scripts/sitemap.mjs';

const place = (slug, [x, z], more = {}) => ({ slug, name: `The ${slug}`, x, z, ...more }),
  words = (slug, more = {}) => ({
    ...{ slug, name: `The ${slug}`, title: `The ${slug} of Millbrook`, description: `What the ${slug} is.` },
    ...{ text: [`The ${slug} stands <here>.`], ...more },
  });
const READ = {
    name: 'Millbrook',
    places: [
      place('inn', [100, 40]),
      place('mill', [0, 0]),
      place('pond', [-300, 0]),
      place('the-ferry', [60, 0], { name: 'İskele', called: 'The ferry', desc: 'It crosses <twice> a day.' }),
    ],
  },
  PAGES = {
    name: 'Millbrook in 3D',
    language: 'tr',
    index: {
      name: 'Places',
      title: 'Millbrook’s places',
      description: 'All of them.',
      heading: 'Places',
      text: ['A town.'],
      picture: 'aerial',
    },
    globe: { lat: 40, lon: 30, perLat: 100000, perLon: 80000 },
    map: { houses: ['0,0 10,0 10,8 0,8', '9000,0 9010,0 9010,8'], roads: [{ width: 4, line: '-50,20 90,20' }] },
    places: [words('mill', { native: 'Değirmen' }), words('inn')],
  },
  WORLD = joinPages(READ, PAGES);
const ADDRESS = 'https://example.com/town/',
  // as `makePages` writes a world's page
  PAGE = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Millbrook</title><meta name="description" content="A town."><link rel="canonical" href="${ADDRESS}">
<link rel="modulepreload" href="made-1/world.js"><script type="importmap">{"imports":{"x":"./x.js","href=\"y":"z"}}</script></head>
<body><h1 class="tt-name">Millbrook</h1><img src="../logo.svg"><div class="tt-picture"><picture><source srcset="tall.webp" /><img srcset="wide.webp 1920w, /sharp.webp 3840w" src="wide.webp" /></picture></div><div id="t-enter"><button>Enter</button></div><a href="https://example.com/">out</a><script type="module" src="made-1/world.js"></script></body></html>
`;

function emptySite(t) {
  const folder = mkdtempSync(path.join(tmpdir(), 'place-pages-')),
    pictures = path.join(folder, 'pictures'),
    site = path.join(folder, 'town');
  t.after(() => rmSync(folder, { recursive: true }));
  for (const each of [pictures, site]) mkdirSync(each);
  writeFileSync(path.join(site, 'index.html'), PAGE);
  return { pictures, site, read: at => readFileSync(path.join(site, at, 'index.html'), 'utf8') };
}

test('each place of a world has the world itself at its address, found and told of', t => {
  const { pictures, site, read } = emptySite(t);
  assert.throws(() => writePlacePages({ world: WORLD, pictures, folder: site, address: ADDRESS }), /index\.webp is not there/);
  for (const name of ['index', 'mill', 'inn']) writeFileSync(path.join(pictures, `${name}.webp`), name);
  const visits = '<script>count()</script>',
    pages = writePlacePages({ world: WORLD, pictures, folder: site, address: ADDRESS, visits });
  assert.deepEqual(
    pages.map(({ path: at }) => at),
    ['places/', 'location/mill/', 'location/inn/', 'location/pond/', 'location/the-ferry/'],
  );
  writeFileSync(path.join(site, 'sitemap.xml'), sitemapText(['', ...pages.map(({ path: at }) => at)].map(at => ({ url: ADDRESS + at, day: '2026-12-29' })))); // prettier-ignore
  writeFileSync(path.join(site, 'index.html'), openedAt(PAGE, { head: '<title>Millbrook</title><meta name="description" content="A town."><link rel="canonical" href="https://example.com/town/">', card: '<h1>Millbrook</h1>' }).replaceAll('../../', '')); // prettier-ignore
  assert.deepEqual(pageFaults(site), []);

  for (const { path: at } of pages) assert.equal(read(at).split(`${visits}</head>`).length, 2, `${at} counts who comes`);
  const mill = read('location/mill');
  assert.equal(mill.match(/<title>/g).length, 1);
  assert.ok(mill.includes('<title>The mill of Millbrook</title>') && mill.includes(`rel="canonical" href="${ADDRESS}location/mill/"`));
  assert.ok(
    mill.includes('src="../../made-1/world.js"') && mill.includes('href="../../made-1/world.js"'),
    'it loads the world two folders up',
  );
  assert.ok(mill.includes('src="../../../logo.svg"') && mill.includes('href="https://example.com/">out'));
  assert.ok(mill.includes('{"imports":{"x":"./x.js","href=\"y":"z"}}'), 'a script stays as it is');
  assert.ok(mill.includes('stands &lt;here&gt;') && mill.includes('<p lang="tr">Değirmen.</p>'));
  assert.ok(mill.includes('"latitude":40,"longitude":30') && mill.includes(`${ADDRESS}places/mill.webp`));
  assert.equal(mill.match(/<h1/g).length, 1, 'the heading is the place');
  assert.ok(mill.indexOf('<h1>The mill</h1>') < mill.indexOf('<div id="t-enter"'), 'its words stand over the way in');
  assert.ok(mill.indexOf('href="../the-ferry/"') < mill.indexOf('href="../pond/"'), 'the nearest neighbour comes first');

  assert.ok(
    mill.includes('<div class="tt-picture"><img src="../../places/mill.webp"') && !mill.includes('wide.webp'),
    'its title shows the place',
  );

  const ferry = read('location/the-ferry');
  assert.ok(ferry.includes('srcset="../../tall.webp"') && ferry.includes('src="../../wide.webp"'));
  assert.ok(ferry.includes('srcset="../../wide.webp 1920w, /sharp.webp 3840w"'));
  assert.ok(ferry.includes('<title>The ferry (İskele) · Millbrook in 3D</title>'), 'one without a word in `pages.js` tells of itself');
  assert.ok(ferry.includes('crosses &lt;twice&gt; a day'));
});

test('the page of all the places shows those with a picture and names the others', t => {
  const { pictures, site, read } = emptySite(t);
  for (const name of ['index', 'mill', 'inn']) writeFileSync(path.join(pictures, `${name}.webp`), name);
  writePlacePages({ world: WORLD, pictures, folder: site, address: ADDRESS });
  const all = read('places');
  for (const { slug } of WORLD.places) assert.ok(all.includes(`href="../location/${slug}/"`), slug);
  assert.ok(all.includes('src="mill.webp"') && !all.includes('src="pond.webp"') && all.includes('The ferry (İskele)'));
  assert.equal(readFileSync(path.join(site, 'places/mill.webp'), 'utf8'), 'mill');
  assert.ok(!existsSync(path.join(site, 'places/mill')), 'a place has one address');
});

test('a world without a `pages.js` has its places’ pages all the same, each leading to all the others', t => {
  const { site, read } = emptySite(t);
  assert.equal(writePlacePages({ world: READ, folder: site, address: ADDRESS }).length, 4);
  const pond = read('location/pond');
  for (const slug of ['inn', 'mill', 'the-ferry']) assert.ok(pond.includes(`href="../${slug}/"`), slug);
  assert.ok(!existsSync(path.join(site, 'places')));
  const plain = openedAt('<html><head><meta charset="utf-8"><title>Old</title></head><body><canvas></canvas></body></html>', { head: '<title>New</title>', card: '<h1>Pond</h1>' }); // prettier-ignore
  assert.ok(
    plain.includes('<noscript><h1>Pond</h1></noscript></body>') && !plain.includes('Old'),
    'a page without a title has them for who runs no script',
  );
});

test('words of a place that is not there are refused, and a title too long for a search result', () => {
  assert.throws(() => joinPages(READ, { ...PAGES, places: [words('mil')] }), /tells of "mil"/);
  const site = mkdtempSync(path.join(tmpdir(), 'place-pages-'));
  writeFileSync(path.join(site, 'index.html'), PAGE);
  const long = joinPages(READ, { ...PAGES, places: [words('mill', { title: 'x'.repeat(66) })] });
  assert.throws(() => writePlacePages({ world: long, pictures: '', folder: site, address: ADDRESS }), /a title of 66 letters/);
  rmSync(site, { recursive: true });
});

test('a map shows what reaches into its box', () => {
  const box = boxOf(READ.places),
    drawn = mapSvg(PAGES.map, box);
  assert.deepEqual(box, [-420, -120, 220, 160]);
  assert.ok(drawn.includes('M420 120L430 120'), 'the house at the middle');
  assert.ok(!drawn.includes('9420'), 'not the one far off');
});

test('every example world gives each of its places an address of its own, read from the world as it is', async () => {
  const examples = new URL('../examples/', import.meta.url),
    worlds = readdirSync(examples).filter(name => existsSync(new URL(`${name}/world.js`, examples)));
  assert.ok(worlds.length > 4);
  for (const world of worlds) {
    const { name, places } = await readWorldPlaces(new URL(`${world}/world.js`, examples).pathname);
    assert.ok(name && places.length > 1, world);
    assert.equal(new Set(places.map(({ slug }) => slug)).size, places.length, world);
    for (const { slug } of places) assert.match(slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    const pages = new URL(`${world}/pages.js`, examples);
    if (!existsSync(pages)) continue;
    for (const { slug, page } of joinPages({ places }, (await import(pages)).PAGES).places)
      if (page) assert.ok(existsSync(new URL(`${world}/places/${slug}.webp`, examples)), `${world}: no picture of ${slug}`);
  }
});

test('the index points at a distant sight and links to the lookout, leaving crowded links accessible', async () => {
  const { placesPageHtml } = await import('../runtime/pages/place-page.js');
  const places = WORLD.places.map(row => (row.slug === 'mill' ? { ...row, sight: [1000, 60, 0] } : row));
  const html = placesPageHtml({ ...WORLD, places }, { address: ADDRESS, box: [-100, -100, 100, 100] });
  assert.match(html, /href="..\/location\/mill\/" class="sight west" style="left:97.07%;top:50.00%;--turn:0.0000rad"/);
  const crowd = Array.from({ length: 12 }, (_, i) => ({ ...places[0], slug: 'view-' + i }));
  const page = placesPageHtml({ ...WORLD, places: crowd }, { address: ADDRESS, box: [-100, -100, 100, 100] });
  assert.equal(page.match(/aria-label="The mill"/g).length, crowd.length);
  assert.equal(page.match(/class="names"/g).length, 3);
});
