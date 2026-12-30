// A world's search, whole, on the least of a page: its key and button, what it finds, the way there, the line of the arrival and "Another".
import assert from 'node:assert/strict';
import test from 'node:test';
import { createPanelFrame } from '../runtime/pages/panel-frame.js';
import { createWorldSearch } from '../runtime/search/world-search-page.js';
import { fakePage } from '../tools/fake-page.mjs';

const ENTRIES = [
  { name: 'The Old Mill', kind: 'Mill', x: 60, z: -40 },
  {
    name: 'Bram the ferryman',
    kind: 'Person',
    aliases: ['boatman'],
    spots: [
      { x: 4, z: 9, place: 'The quay' },
      { x: 50, z: -38, place: 'The mill' },
    ],
  },
];

function searchOn(t, options = {}) {
  const host = options.host ?? fakePage(),
    ways = [];
  const search = createWorldSearch({ entries: ENTRIES, travel: to => void ways.push(to), random: () => 0, host, ...options });
  t.after(() => search.dispose());
  const body = host.document.body;
  return {
    host,
    search,
    ways,
    body,
    press: (given, at = body) => at.tell('keydown', given),
    line: () => search.box.banner.querySelector('.ws-banner-text').textContent,
  };
}
const told = () => new Promise(resolve => setImmediate(resolve));

test('its key and its button open the box; one part of the page is open at a time', t => {
  const { host, search, body, press } = searchOn(t);
  press({ key: '/' });
  assert.ok(search.isOpen());
  const notes = createPanelFrame({ title: 'Notes', host });
  notes.open();
  assert.ok(!search.isOpen(), 'a panel shuts it');
  body.querySelector('.ws-open').tell('click', {});
  assert.ok(search.isOpen() && !notes.isOpen(), 'and it shuts a panel');
  body.querySelector('.ws-open').tell('click', {});
  assert.ok(!search.isOpen());
});

test('where the first of what was found lies is told once nobody types any more', async t => {
  const foreseen = [],
    { search } = searchOn(t, { foresee: ({ x, z }) => foreseen.push([x, z]) });
  search.open('old');
  search.open('old mil');
  await new Promise(resolve => setTimeout(resolve, 300));
  assert.deepEqual(foreseen, [[60, -40]]);
});

test('a misspelt name leads there, and the line says where one is', async t => {
  const { search, ways, press, line } = searchOn(t);
  search.open('old mil');
  press({ key: 'Enter' }, search.box.input);
  assert.deepEqual([ways[0].name, ways[0].x, ways[0].z], ['The Old Mill', 60, -40]);
  await told();
  assert.equal(line(), 'The Old Mill');
  assert.ok(search.box.banner.querySelector('.ws-banner-next').hidden, 'it stands in one place');
});

test('R goes to each place of a name once before one comes again', async t => {
  const { search, ways, press, line } = searchOn(t);
  search.open('boatman');
  press({ key: 'Enter' }, search.box.input);
  await told();
  const first = line();
  press({ code: 'KeyR' });
  await told();
  assert.deepEqual([first, line()].sort(), ['Bram the ferryman: The mill, 1 of 2', 'Bram the ferryman: The quay, 2 of 2'].sort());
  press({ code: 'KeyR' });
  await told();
  assert.equal(ways.length, 3);
  assert.notEqual(ways[2].place, ways[1].place);
});

test('the places seen are kept in the tab over a new load', async t => {
  const kept = new Map(),
    sessionStorage = { getItem: name => kept.get(name) ?? null, setItem: (name, value) => kept.set(name, value) },
    page = () => Object.assign(fakePage(), { sessionStorage });
  const first = searchOn(t, { host: page(), keep: 'haven' });
  await first.search.go(first.search.entries[1]);
  const second = searchOn(t, { host: page(), keep: 'haven' });
  await second.search.go(second.search.entries[1]);
  assert.notEqual(first.ways[0].place, second.ways[0].place);
});

test('a way that says its arrival later shows the line only then', async t => {
  const { search, line } = searchOn(t, { travel: () => false });
  await search.go(search.entries[0]);
  assert.ok(!search.isBannerShown());
  search.arrived({ name: 'The Old Mill', place: '', visit: 1, total: 1 });
  assert.equal(line(), 'The Old Mill');
});

test('what is wrong is said in one line', t => {
  const wrong = options => () => searchOn(t, options);
  assert.throws(wrong({ entries: [{ name: 'Mill', kind: 'Mill', x: 4 }] }), /createWorldSearch: entries\[0\] \("Mill"\) has no number z/);
  assert.throws(wrong({ entries: [{ name: 'Mill', x: 4, z: 1 }] }), /has no text kind/);
  assert.throws(wrong({ travel: null }), /it has no way to go there/);
});

test('it opens over a page of its own while that shows, under its button, and over the world after', t => {
  const host = fakePage(),
    make = (tag, given = {}) => Object.assign(host.document.createElement(tag), given),
    title = make('div', { scrollTop: 10 }),
    under = make('button', { offsetHeight: 40, offsetTop: 200, offsetParent: title }),
    page = make('main');
  Object.assign(title, { offsetTop: 5, offsetParent: page });
  title.append(under);
  page.append(title);
  host.document.body.append(page);
  let isTitle = true;
  const { search } = searchOn(t, { host, over: () => (isTitle ? { page: title, under } : null) }),
    { box } = search.box;
  search.open();
  assert.equal(box.parentNode, page);
  assert.ok(box.classList.contains('over-title'));
  assert.equal(box.style.getPropertyValue?.('--under') ?? box.style['--under'], '243px');
  search.close();
  isTitle = false;
  search.open();
  assert.equal(box.parentNode, host.document.body);
  assert.ok(!box.classList.contains('over-title'));
});
