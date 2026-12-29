/** A world's wiki: joined to its places, its search and its map before anything of it is fetched, and fetched once when it is opened. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { placeMapFigure } from '../rendering/maps/place-map.js';
import { createWorldPage } from '../rendering/world/world-page.js';
import { createWorldWiki } from '../runtime/wiki/world-wiki.js';
import { createWikiCatalog } from '../runtime/wiki/wiki-catalog.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { fakePage } from '../tools/fake-page.mjs';

const KINDS = [{ id: 'place', name: 'Place' }, { id: 'person', name: 'Person' }], // prettier-ignore
  ARTICLES = [
    { name: 'The Old Mill', kind: 'place', lede: 'It grinds.', also: ['Mill'] },
    { name: 'Ada Moss', kind: 'person', lede: 'Miller.', place: 'The Old Mill' },
    { name: 'The flood', kind: 'place', lede: 'Long ago.' },
  ],
  PLACES = [{ name: 'The Old Mill', x: 60, z: -40, kind: 'landmark' }, { name: 'The ford', x: 5, z: 5, kind: 'landmark' }]; // prettier-ignore

// `createWiki` with nothing drawn: it tells what it was given and what is opened.
function wikiModule() {
  const told = { fetched: 0, opened: [], given: null };
  const createWiki = given => {
    told.given = given;
    const element = { hidden: true, remove: () => (told.removed = true) };
    return {
      element,
      catalog: createWikiCatalog(given),
      open(path = 'wiki') {
        element.hidden = false;
        told.opened.push(path);
        given.onDraw(element);
      },
      close() {
        element.hidden = true;
        given.onClose();
      },
    };
  };
  return { told, fetchWiki: async () => (told.fetched++, { createWiki }) };
}

test('it is fetched when it is opened, and once', async () => {
  const { told, fetchWiki } = wikiModule(),
    host = fakePage(),
    ways = [],
    wiki = createWorldWiki({ kinds: KINDS, articles: ARTICLES, places: PLACES, travel: to => ways.push(to), fetchWiki, host });
  assert.ok(wiki.has('the old mill') && wiki.has('Mill') && !wiki.has('The ford'));
  assert.deepEqual([told.fetched, wiki.isOpen()], [0, false]);
  await wiki.open('Ada Moss');
  await wiki.open();
  assert.deepEqual([told.fetched, told.opened, wiki.isOpen()], [1, ['wiki/person/ada-moss', 'wiki'], true]);
  const [mill, ada, flood] = told.given.articles;
  assert.deepEqual([mill.place.x, ada.place.x, flood.place], [60, 60, undefined], 'by its own name, by the one it says, and nowhere');
  told.given.travel(ada);
  assert.deepEqual(ways, [PLACES[0]]);
  host.tell?.('keydown', { code: 'KeyP' });
  wiki.dispose();
  assert.ok(told.removed);
});

test('after a failure the next who opens it tries again', async () => {
  const { told, fetchWiki } = wikiModule();
  let isDown = true;
  const wiki = createWorldWiki({
    ...{ kinds: KINDS, articles: ARTICLES, places: PLACES, host: fakePage() },
    fetchWiki: () => (isDown ? Promise.reject(new Error('no net')) : fetchWiki()),
  });
  await assert.rejects(wiki.open(), /no net/);
  isDown = false;
  await wiki.open();
  assert.deepEqual(told.opened, ['wiki']);
});

test('what is wrong with it is told in one line, before it is fetched', () => {
  const make = articles => () => createWorldWiki({ kinds: KINDS, articles, places: PLACES, host: fakePage() });
  assert.throws(make([{ name: 'Ada', kind: 'persn' }]), /articles\[0\] \("Ada"\) has the kind "persn", which is not one of: place, person/);
  assert.throws(
    make([{ name: 'Ada', kind: 'person', place: 'The mil' }]),
    /the article "Ada" is at "The mil", and nothing in the world is called that/,
  );
});

test('on a page it has a button, its articles are found, and the map reads about the places it tells of', async t => {
  const host = Object.assign(fakePage(), { devicePixelRatio: 1 }),
    arrived = [],
    spaces = createSpaces({ id: 'v', ground: () => 0, bound: 200 });
  const page = createWorldPage({
    camera: new THREE.PerspectiveCamera(),
    ...{ name: 'V', spaces, places: PLACES, host, guide: false },
    land: { groundAt: () => 0, seaLevel: null, size: 400 },
    visitor: { arrive: to => arrived.push(to.name), where: () => new THREE.Vector3() },
    wiki: { kinds: KINDS, articles: ARTICLES },
  });
  t.after(() => page.dispose());
  page.show();
  const opened = [];
  page.wiki.open = async name => void opened.push(name);
  page.edges.at('b-wiki').tell('click');
  const { entries, go } = page.search,
    found = name => entries.filter(entry => entry.name === name).map(entry => entry.kind);
  assert.deepEqual(found('The Old Mill'), ['Landmark', 'Wiki: Place']);
  assert.deepEqual(found('The flood'), ['Wiki: Place']);
  await go(entries.find(({ kind }) => kind === 'Wiki: Person'));
  await go(entries.find(({ kind }) => kind === 'Landmark'));
  assert.deepEqual([opened, arrived], [[undefined, 'Ada Moss'], ['The Old Mill']]);
});

test('a small map under its articles shows the land that the world’s own map has painted', async t => {
  const host = Object.assign(fakePage(), { devicePixelRatio: 1 });
  const world = createWorldPage({
    camera: new THREE.PerspectiveCamera(),
    ...{ name: 'V', spaces: createSpaces({ id: 'v', ground: () => 0, bound: 200 }), places: PLACES, host, guide: false },
    land: { groundAt: () => 0, seaLevel: null, size: 400 },
    wiki: {
      ...{ kinds: KINDS, articles: ARTICLES },
      rows: ({ name, place }) => [place && { name: 'Where it is', ...placeMapFigure({ land: () => world.map.state.land, chosen: name }) }],
    },
  });
  t.after(() => world.dispose());
  world.show();
  await world.wiki.open('The flood');
  assert.equal(host.document.body.querySelector('.rwf-map'), null, 'it stands nowhere, so it has none');
  await world.wiki.open('The Old Mill');
  const canvas = host.document.body.querySelector('.rwf-map canvas');
  for (let i = 0; i < 50 && !canvas.getContext('2d').calls.drawImage; i++) await new Promise(done => setTimeout(done, 5));
  assert.ok(canvas.getContext('2d').calls.drawImage, 'the land is painted');
});

test('Esc puts away what lies over the world, and then takes the visitor out of the building they are in', t => {
  const host = Object.assign(fakePage(), { devicePixelRatio: 1 });
  let isIn = true;
  const page = createWorldPage({
    camera: new THREE.PerspectiveCamera(),
    ...{ name: 'V', spaces: createSpaces({ id: 'v', ground: () => 0, bound: 200 }), places: PLACES, host, guide: false },
    land: { groundAt: () => 0, seaLevel: null, size: 400 },
    indoors: () => ({ isIn: () => isIn, leave: () => isIn && !(isIn = false) }),
  });
  t.after(() => page.dispose());
  page.show();
  page.update(1 / 60);
  assert.equal(page.edges.at('b-leave').hidden, false);
  const esc = () => page.press({ code: 'Escape', key: 'Escape', target: {}, preventDefault() {} });
  page.map.open();
  assert.deepEqual([esc(), page.map.isOpen(), isIn], [true, false, true]);
  assert.deepEqual([esc(), isIn], [true, false]);
  assert.equal(esc(), false, 'out of doors it is nobody’s');
  page.update(1 / 60);
  assert.equal(page.edges.at('b-leave').hidden, true);
});
