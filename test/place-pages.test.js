/** The pages of a world's places: each can be found, says what it is, leads into the world at its own spot, and shows itself on the map. */
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { boxOf, mapSvg, writePlacePages } from '../scripts/place-pages.mjs';
import { pageFaults, sitemapText } from '../scripts/sitemap.mjs';

const place = (slug, at, more = {}) => ({
  ...{ slug, view: `${slug}-view`, at, name: `The ${slug}`, title: `The ${slug} of Millbrook`, description: `What the ${slug} is.` },
  ...{ text: [`The ${slug} stands <here>.`], ...more },
});
const WORLD = {
  name: 'Millbrook in 3D',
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
  places: [place('mill', [0, 0], { native: 'Değirmen' }), place('inn', [100, 40]), place('pond', [-300, 0])],
};
const ADDRESS = 'https://example.com/town/';

test('a world’s places have a page each, found, told of and leading in', t => {
  const folder = mkdtempSync(path.join(tmpdir(), 'place-pages-')),
    pictures = path.join(folder, 'pictures'),
    site = path.join(folder, 'town');
  t.after(() => rmSync(folder, { recursive: true }));
  mkdirSync(pictures);
  assert.throws(() => writePlacePages({ world: WORLD, pictures, folder: site, address: ADDRESS }), /index\.webp is not there/);
  for (const name of ['index', 'mill', 'inn', 'pond']) writeFileSync(path.join(pictures, `${name}.webp`), name);
  const pages = writePlacePages({ world: WORLD, pictures, folder: site, address: ADDRESS });
  assert.deepEqual(
    pages.map(({ path: at }) => at),
    ['places/', 'places/mill/', 'places/inn/', 'places/pond/'],
  );
  writeFileSync(path.join(site, 'sitemap.xml'), sitemapText(pages.map(({ path: at }) => ({ url: ADDRESS + at, day: '2026-12-29' }))));
  assert.deepEqual(pageFaults(site), []);
  const mill = readFileSync(path.join(site, 'places/mill/index.html'), 'utf8');
  assert.ok(mill.includes('href="../../#view=mill-view"'), 'it leads into the world at its own view');
  assert.ok(mill.includes('stands &lt;here&gt;') && mill.includes('Değirmen'));
  assert.ok(mill.includes('"latitude":40,"longitude":30'));
  assert.ok(mill.indexOf('../inn/"><img') < mill.indexOf('../pond/"><img'), 'the nearest neighbour comes first');
  assert.equal(readFileSync(path.join(site, 'places/mill.webp'), 'utf8'), 'mill');
});

test('a map shows what reaches into its box, and a title too long for a search result is refused', () => {
  const box = boxOf(WORLD.places),
    drawn = mapSvg(WORLD.map, box);
  assert.deepEqual(box, [-420, -120, 220, 160]);
  assert.ok(drawn.includes('M420 120L430 120'), 'the house at the middle');
  assert.ok(!drawn.includes('9420'), 'not the one far off');
  const long = { ...WORLD, places: [place('mill', [0, 0], { title: 'x'.repeat(66) })] };
  assert.throws(() => writePlacePages({ world: long, pictures: '', folder: '', address: ADDRESS }), /a title of 66 letters/);
});
