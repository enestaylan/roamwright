// A small map in an article: what it shows and from where to where, its picture, its links, and the same in words.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createPlaceMap, layOutPlaceMap, placeMapFigure, placeMapHtml } from '../rendering/maps/place-map.js';
import { nearPlaces, wayBetween } from '../runtime/maps/near-places.js';
import { createWikiCatalog } from '../runtime/wiki/wiki-catalog.js';
import { wikiPages } from '../runtime/wiki/wiki-pages.js';
import { createWiki } from '../runtime/wiki/wiki.js';
import { fakePage } from '../tools/fake-page.mjs';
import { fetchedFigure } from '../runtime/wiki/wiki-figure.js';

const LAND = { ground: (x, z) => 4 + (x + z) / 100, waterLevel: 1, x0: -200, z0: -200, size: 400 },
  BOUNDS = { x0: -200, z0: -200, width: 400, depth: 400 };
const nodes = [
  { id: 'depot', name: 'Tram Depot', place: { x: 0, z: 0 }, path: 'wiki/stop/depot' },
  { id: 'bakery', name: 'Corner <Bakery>', place: { x: 0, z: -40 }, path: 'wiki/shop/bakery' },
  { id: 'park', name: 'Mill Park', place: { x: 60, z: 60, kind: 'region' }, path: 'wiki/stop/park' },
  { id: 'pier', name: 'The Pier', place: { x: 190, z: 190 }, path: 'wiki/stop/pier' },
  { id: 'ada', name: 'Ada Moss', path: 'wiki/person/ada' },
];

test('how far and which way a place is, in a world’s own words', () => {
  const at = { x: 0, z: 0 };
  assert.equal(wayBetween(at, { x: 0, z: -44 }), '44 m north');
  assert.equal(wayBetween(at, { x: -30, z: 30 }), '42 m south-west');
  assert.equal(wayBetween(at, { x: 2600, z: 0 }), '2.6 km east');
  const german = { compass: ['Norden', 'Osten', 'Süden', 'Westen'], way: (distance, compass) => `${distance} nach ${compass}` };
  assert.equal(wayBetween(at, { x: -5, z: 1 }, german), '5 m nach Westen');
  assert.deepEqual(
    nearPlaces({ nodes, at, apart: [nodes[0]], most: 2 }).map(({ node, distance }) => [node.id, Math.round(distance)]),
    [
      ['bakery', 40],
      ['park', 85],
    ],
  );
});

test('a place stands in the middle with its neighbours in view, never past the edge of the land; a journey is seen whole', () => {
  const size = { bounds: BOUNDS, width: 560, height: 300 },
    seen = ({ x0, z0, k }, { x, z }) => x > x0 && z > z0 && x < x0 + 560 / k && z < z0 + 300 / k;
  const round = layOutPlaceMap({ nodes, chosen: 'Tram Depot', ...size });
  assert.equal(round.chosen, nodes[0]);
  assert.ok(Math.abs(round.x0 + 280 / round.k) < 1e-9, 'in the middle');
  assert.deepEqual(round.others.slice(0, 2).map(({ node }) => node.id), ['bakery', 'park']); // prettier-ignore
  assert.ok(round.others.slice(0, 2).every(({ at }) => seen(round, at)));
  const corner = layOutPlaceMap({ nodes, chosen: 'pier', within: 50, ...size });
  assert.ok(seen(corner, corner.at));
  assert.ok(corner.x0 + 560 / corner.k <= 200 + 1e-9 && corner.z0 + 300 / corner.k <= 200 + 1e-9);
  const way = layOutPlaceMap({ nodes, links: [{ from: 'bakery', to: 'park', line: [[0, -40], [-150, 0], [60, 60]] }, { from: 'park', to: 'pier' }], ...size }); // prettier-ignore
  assert.ok([[-150, 0], [0, -40], [190, 190]].every(([x, z]) => seen(way, { x, z }))); // prettier-ignore
  assert.deepEqual(way.others.map(({ node }) => node.id), ['bakery', 'park', 'pier']); // prettier-ignore
  const all = layOutPlaceMap({ nodes, ...size });
  assert.equal(all.others.length, 4, 'without a chosen place, all of them');
});

test('it is painted once the page stands, with a link over each place and the same in words; shut meanwhile, it paints nothing', async () => {
  const host = fakePage(),
    root = host.document.body,
    map = createPlaceMap({ root, host, land: LAND, nodes, chosen: 'depot' });
  const canvas = map.element.querySelector('canvas');
  assert.equal(canvas.getContext('2d').calls.drawImage, undefined);
  await map.painted();
  const { calls } = canvas.getContext('2d');
  assert.ok(calls.drawImage && calls.fillText, 'the land and its names');
  assert.equal(map.element.querySelector('.rwf-map p'), null, 'nothing is waited for any more');
  const links = map.element.querySelectorAll('.rwf-map a').map(link => link.dataset.open);
  assert.ok(links.includes('wiki/shop/bakery') && !links.includes('wiki/stop/depot'));
  assert.equal(map.element.querySelector('details li small').textContent, '40 m north');
  const gone = createPlaceMap({ root, host, land: LAND, nodes, chosen: 'depot' }),
    untouched = gone.element.querySelector('canvas');
  gone.destroy();
  await gone.painted();
  assert.equal(untouched.getContext('2d').calls.drawImage, undefined);
});

test('a sheet of a world’s own is painted in its place, in steps too; one that fails says so', async () => {
  const host = fakePage(),
    told = [];
  function* paint(context, view, { pick, spots }) {
    yield;
    told.push([view.x0, view.z0, pick]);
    spots.push({ x: 40, y: 30, node: { name: 'The Weir', path: 'wiki/stop/the-weir' } });
  }
  const map = createPlaceMap({
    ...{ root: host.document.body, host, nodes, chosen: 'depot', paint, bounds: BOUNDS, within: 100 },
    whereOf: ({ place }) => place && { x: place.x / 2, z: place.z / 2 },
    ready: () => Promise.resolve(),
  });
  await map.painted();
  assert.equal(told.length, 1);
  assert.equal(told[0][2].name, 'Tram Depot', 'whose pin is the painter’s to draw');
  assert.deepEqual(
    map.element.querySelectorAll('.rwf-map a').map(link => link.getAttribute('title')),
    ['The Weir'],
    'what it marked can be pressed, and nothing else',
  );
  host.console = { error: error => told.push(error.message) };
  const without = createPlaceMap({ root: host.document.body, host, nodes, chosen: 'depot' });
  await without.painted();
  assert.match(told[1], /no land to show/);
  assert.equal(without.element.querySelector('.rwf-map p').textContent, 'The map could not be drawn.');
});

test('in a wiki it stands under an article, living in the world and as words on a page of the site', async () => {
  const town = {
    kinds: [{ id: 'stop', name: 'Stop' }],
    articles: [
      { name: 'Tram Depot', kind: 'stop', lede: 'Where it ends.', place: { x: 0, z: 0 } },
      { name: 'Mill Park', kind: 'stop', lede: 'Where it begins.', place: { x: 60, z: 60 } },
    ],
    rows: article => [
      { name: 'Where it is', ...placeMapFigure({ land: LAND, chosen: article.name }) },
      { name: 'The line', ...placeMapFigure({ land: LAND, links: [{ from: 'Mill Park', says: 'by tram', to: 'Tram Depot' }] }) },
    ],
  };
  const catalog = createWikiCatalog(town),
    page = wikiPages({ ...town, catalog, site: 'Millbrook' }).find(({ path }) => path === 'wiki/stop/tram-depot');
  assert.match(page.html, /Where it is[\s\S]*Mill Park<\/a> <small>85 m south-east/);
  assert.match(page.html, /by tram · 85 m north-west/);
  assert.ok(!page.html.includes('<canvas'));
  const host = fakePage(),
    wiki = createWiki({ ...town, host, address: false });
  wiki.open('wiki/stop/tram-depot');
  assert.equal(wiki.element.querySelectorAll('canvas').length, 2);
  assert.equal(placeMapHtml({ nodes, chosen: 'ada' }), '', 'who has no place has no map');
});

test('a drawing that is fetched stands in the article once it is here, and not in one that was left meanwhile', async () => {
  const host = fakePage(),
    put = [];
  const figure = fetchedFigure(async () => ({
    mount(root, part, catalog, page) {
      put.push([root, page]);
      return { destroy: () => put.push('gone') };
    },
  }));
  const root = host.document.body,
    shown = figure.mount(root, {}, {}, host);
  await new Promise(done => setTimeout(done));
  assert.deepEqual(put, [[root, host]]);
  shown.destroy();
  assert.equal(put[1], 'gone');
  figure.mount(root, {}, {}, host).destroy();
  await new Promise(done => setTimeout(done));
  assert.equal(put.length, 2, 'the article was left before it came');
  const said = [];
  host.console = { error: error => said.push(error.message) };
  fetchedFigure(() => Promise.reject(new Error('no net'))).mount(root, {}, {}, host);
  await new Promise(done => setTimeout(done));
  assert.deepEqual(said, ['no net'], 'the article is read without it');
});

test('on a phone, held either way, it is no higher than what is in view', () => {
  const heightOn = screen => {
    const host = Object.assign(fakePage(), screen);
    const map = createPlaceMap({ root: host.document.body, host, nodes, chosen: 'depot', land: LAND });
    const [height] = map.element.querySelector('.rwf-map').getAttribute('style').match(/\d+/);
    map.destroy();
    return Number(height);
  };
  const free = heightOn({});
  assert.ok(heightOn({ innerWidth: 932, innerHeight: 430 }) <= 258);
  assert.equal(heightOn({ innerWidth: 430, innerHeight: 932 }), heightOn({ innerWidth: 932, innerHeight: 430 }));
  assert.equal(heightOn({ innerWidth: 1440, innerHeight: 900 }), free);
});

test('of two marks that nearly touch, a press on either opens its own', async () => {
  const host = fakePage(),
    mark = (name, x) => ({ x, y: 30, node: { name, path: 'wiki/stop/' + name } });
  const map = createPlaceMap({
    ...{ root: host.document.body, host, nodes, chosen: 'depot', bounds: BOUNDS },
    paint: (context, view, { spots }) => void spots.push(mark('a', 40), mark('b', 52), mark('c', 200)),
  });
  await map.painted();
  const sizes = map.element.querySelectorAll('.rwf-map a').map(link => link.getAttribute('style').match(/--size:(\d+)px/)?.[1]);
  assert.deepEqual(sizes, ['12', '12', undefined]);
});
