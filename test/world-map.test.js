// A world's map, whole, on the least of a page: what a world gives it, what it shows, its keys, its card and its ways.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createSpaces } from '../motion/solids/spaces.js';
import { createPlaceList } from '../rendering/maps/map-list.js';
import { landTint, makeMapLand } from '../rendering/maps/map-land.js';
import { createMapWarmer } from '../rendering/maps/map-warmer.js';
import { createWorldMap } from '../rendering/maps/world-map.js';
import { checkRows } from '../runtime/kinds/check-rows.js';
import { createPanelFrame } from '../runtime/pages/panel-frame.js';
import { fakePage } from '../tools/fake-page.mjs';

const PLACES = [
  { name: 'Low Haven', kind: 'city', x: 0, z: 0, desc: 'Ten houses and a quay.' },
  { name: 'The Old Mill', x: 60, z: -40, desc: 'It grinds for the whole shore.', enter: true },
  { name: 'The Downs', kind: 'region', x: -90, z: 90 },
];
const LAND = {
  name: 'The Haven',
  ground: (x, z) => 4 + (x + z) / 100,
  waterLevel: 1,
  x0: -200,
  z0: -200,
  size: 400,
  streets: [
    {
      line: [
        [-50, 0],
        [50, 0],
      ],
      width: 6,
    },
  ],
  houses: [
    {
      outline: [
        [4, 4],
        [12, 4],
        [12, 10],
        [4, 10],
      ],
    },
    { x: -9, z: 9, w: 6, d: 8 },
  ],
};

function mapOn(options = {}) {
  const host = fakePage(),
    ways = [];
  const map = createWorldMap({
    land: LAND,
    places: PLACES,
    visitor: () => ({ x: 5, z: 6, yaw: 0 }),
    travel: to => ways.push(to),
    host,
    ...options,
  });
  return { host, map, ways, press: (code, at = host.document.body) => at.tell('keydown', { code }) };
}
const names = element => element.querySelectorAll('.wm-place:not([hidden])').map(card => card.querySelector('b').textContent);

test('the map opens and shuts by its key, its mini-map and Esc, and holds the keys while it is open', () => {
  const { host, map, press } = mapOn();
  assert.equal(map.isOpen(), false);
  press('KeyM');
  assert.equal(map.isOpen(), true);
  assert.equal(map.elements.title.textContent, 'The Haven');
  let heard = 0;
  host.addEventListener('keydown', () => heard++);
  press('KeyW', map.element);
  assert.equal(heard, 0, 'nobody walks behind an open map');
  press('KeyM', map.element);
  assert.equal(map.isOpen(), false);
  map.elements.mini.click();
  assert.equal(map.isOpen(), true);
  press('Escape', map.element);
  assert.equal(map.isOpen(), false);
});

test('the small map stands in the corner and at the size a page asks for', () => {
  const small = mini => mapOn({ mini }).map.elements.mini;
  assert.equal(small(true).className, 'wm-mini', 'at the top right, unasked');
  const other = small({ corner: 'bottom left', size: 180 });
  assert.equal(other.className, 'wm-mini wm-bottom wm-left');
  assert.equal(other.style['--wm-mini'], '180px');
  assert.equal(small({ corner: 'top left' }).className, 'wm-mini wm-left');
  assert.throws(() => small({ corner: 'middle' }), /corner is one of top right, .*it is middle/);
  assert.throws(() => small({ wide: 3 }), /wide/);
});

test('on pale ground the names of places are dark, on other ground light, and as told where they are told', () => {
  const inkOf = colours => {
    const { map } = mapOn({ colours }),
      context = map.elements.canvas.getContext('2d'),
      inks = {};
    context.fillText = text => (inks[text] = context.fillStyle);
    map.open();
    map.update(0.01);
    return inks['Low Haven'];
  };
  assert.match(inkOf({ low: [205, 200, 190] }), /^#2/);
  assert.match(inkOf({}), /^#(e|f)/);
  assert.equal(inkOf({ low: [205, 200, 190], name: '#123456' }), '#123456');
});

test("a map is painted in a world's own colours, each over the usual one", () => {
  const usual = landTint(() => 20, 0),
    own = landTint(() => 20, 0, { colours: { high: [10, 20, 200] } });
  assert.ok(own(0, 0, 20)[2] > usual(0, 0, 20)[2] + 5, 'the hills are bluer');
  assert.notEqual(own(0, 0, 0.1)[0], undefined, 'and the shore is still the usual');
  const land = mapOn({ colours: { house: [1, 2, 3], river: '#123456' } }).map.state.land;
  assert.equal(land.plots[1].f, 'rgb(1,2,3)');
  assert.equal(mapOn().map.state.land.plots[1].f, 'rgb(156,118,86)');
  assert.throws(() => mapOn({ colours: { hills: [1, 2, 3] } }), /hills/);
});

test('the open map and the small one are painted, the small one a few times a second', () => {
  const { map } = mapOn();
  map.update(1);
  const small = map.elements.mini.getContext('2d').calls;
  assert.ok(small.drawImage, 'the land in the small map');
  const drawn = small.drawImage;
  map.update(0.01);
  assert.equal(small.drawImage, drawn);
  map.open();
  map.update(0.01);
  assert.ok(map.elements.canvas.getContext('2d').calls.fillText, 'names on the sheet');
});

test('a tap on a place opens its card, whose way shuts the map and leads there', () => {
  const { map, ways, press } = mapOn();
  map.open();
  map.update(0.01);
  const mill = map.state.hits.find(hit => hit.loc?.name === 'The Old Mill');
  assert.ok(mill, 'the mill is a mark that can be tapped');
  map.show(mill.loc);
  const { card } = map.elements;
  assert.deepEqual([card.root.hidden, card.name.textContent, card.kind.textContent], [false, 'The Old Mill', 'Landmark']);
  assert.equal(card.read.hidden, true, 'no article, no button');
  press('Space', map.element);
  assert.equal(map.isOpen(), false);
  assert.deepEqual([ways.length, ways[0].x, ways[0].z, ways[0].place.name], [1, 60, -40, 'The Old Mill']);
});

test('the keys zoom the sheet and show all of it again', () => {
  const { map, press } = mapOn();
  map.open();
  map.update(0.01);
  press('Equal', map.element);
  assert.equal(map.state.zoom, 1.5);
  press('Digit0', map.element);
  assert.equal(map.state.zoom, 1);
});

test('the arrows move the open sheet, and leave the list of places its own', () => {
  const { map, press } = mapOn();
  map.open();
  map.update(0.01);
  press('Equal', map.element);
  map.update(0.01);
  const { cx, cz } = map.state;
  press('ArrowRight', map.element);
  press('ArrowUp', map.element);
  assert.ok(map.state.cx > cx, 'to the right is east');
  assert.ok(map.state.cz < cz, 'and up is north');
  press('ArrowLeft', map.element);
  press('ArrowDown', map.element);
  assert.ok(Math.abs(map.state.cx - cx) + Math.abs(map.state.cz - cz) < 1e-9, 'and back again');
  map.panel.setView('places');
  assert.equal(map.key({ code: 'ArrowDown', preventDefault: () => assert.fail('the list scrolls') }), false);
});

test('the list finds a place by half a word or a misspelling, and leads there', () => {
  const { map, ways } = mapOn();
  map.open();
  map.elements.tabs.places.click();
  const { list } = map.elements;
  assert.deepEqual(names(list), ['Low Haven', 'The Old Mill', 'The Downs']);
  map.list.find('mil');
  assert.deepEqual(names(list), ['The Old Mill']);
  map.list.find('hvaen');
  assert.deepEqual(names(list), ['Low Haven']);
  assert.equal(list.querySelectorAll('section:not([hidden])').length, 1, 'a group with nothing to show is hidden');
  list.querySelector('.wm-place:not([hidden])').querySelector('[data-act="go"]').click();
  assert.deepEqual([ways[0].x, ways[0].z, ways[0].name], [0, 0, 'Low Haven']);
});

test('a row of the legend is a switch, and there is none for what a land has not', () => {
  const { map } = mapOn();
  map.open();
  const { region } = map.elements.legends,
    rows = region.querySelectorAll('[data-layer]').map(row => row.dataset.layer);
  assert.ok(rows.includes('roads') && rows.includes('cities') && !rows.includes('rivers'));
  region.querySelector('[data-layer="roads"]').click();
  assert.equal(map.state.layers.roads, false);
});

test('rows of a world of its own follow the legend, switched on, with no heading but theirs', () => {
  const { map } = mapOn({ legendMore: () => ({ heading: 'Who lives here', rows: [{ id: 'group:millers', label: 'The millers' }] }) });
  map.open();
  assert.equal(map.state.layers['group:millers'], true);
  const legend = map.elements.legends.region,
    headings = legend.querySelectorAll('h4').map(heading => heading.textContent);
  assert.equal(headings.at(-1), 'Who lives here');
  assert.ok(!headings.includes('undefined'));
  assert.equal(legend.querySelectorAll('[data-layer="group:millers"]').length, 1);
});

test("a page's own style of its header and asides does not reach into the map", () => {
  const { map, host } = mapOn();
  map.open('region');
  assert.deepEqual(host.document.body.querySelectorAll('header').concat(host.document.body.querySelectorAll('aside')), []);
});

test('a world with no way to travel offers none', () => {
  const { map } = mapOn({ travel: null });
  map.open();
  map.show(map.state.land.locations[1]);
  assert.equal(map.elements.card.go.hidden, true);
  map.elements.tabs.places.click();
  assert.equal(map.elements.list.querySelectorAll('[data-act="go"]').length, 0);
});

test('the land comes from the spaces a visitor walks in, with nothing said of it', () => {
  const host = fakePage(),
    spaces = createSpaces({ id: 'yard', flyable: true, bound: 100, waterLevel: 0 });
  spaces.setTerrain(() => 3);
  const land = makeMapLand({ name: 'The yard' }, { places: [], spaces, host });
  assert.deepEqual([land.id, land.size, land.x0, land.z0], ['yard', 260, -130, -130]);
});

test('a sheet is sand at the water, green low down and rock where it is steep', () => {
  const flat = landTint(() => 20, 0);
  const [r, g] = flat(0, 0, 20);
  assert.ok(g > r, 'green');
  const sand = [...landTint(() => 0.2, 0)(0, 0, 0.2)],
    rock = [...landTint(x => x * 3, 0)(4, 0, 12)];
  assert.ok(sand[0] > r && Math.abs(rock[0] - rock[1]) < 10);
});

test('what is wrong with the data is said in one line', () => {
  const said = work => {
    try {
      work();
    } catch (error) {
      return error.message;
    }
    return null;
  };
  assert.equal(
    said(() => mapOn({ places: [{ name: 'Mill', x: 1, z: 2, kind: 'villag' }] })),
    'createWorldMap: places[0] ("Mill") has the kind "villag", which is not one of: city, landmark, district, region',
  );
  assert.equal(
    said(() => checkRows('call', 'rows', [{ name: 'a' }], { x: 'number' })),
    'call: rows[0] ("a") has no number x (it is undefined)',
  );
  assert.match(
    said(() => mapOn({ land: { name: 'x' } })),
    /land\.ground is missing/,
  );
  assert.match(
    said(() => mapOn({ land: { ground: () => 0 } })),
    /land\.size is missing/,
  );
  assert.equal(
    said(() => mapOn({ land: { ground: () => 0, x0: 0, z0: 0, size: 100, roads: [{ name: 'Mill road', pts: [] }] } })),
    'createWorldMap: land.roads[0] ("Mill road") has no line of two points or more, [[x, z], ...] (it is undefined)',
  );
  assert.match(
    said(() => checkRows('call', 'rows', 'no', {})),
    /rows is a list of rows \(it is "no"\)/,
  );
});

test('one frame of a page is open at a time, and gives the keys back', () => {
  const host = fakePage(),
    told = [];
  const [first, second] = ['KeyA', 'KeyB'].map(key => createPanelFrame({ title: key, key, onClose: () => told.push(key), host }));
  first.open();
  second.open();
  assert.deepEqual([first.isOpen(), second.isOpen(), told], [false, true, ['KeyA']]);
  second.dispose();
  host.document.body.tell('keydown', { code: 'KeyB' });
  assert.equal(host.document.querySelectorAll('.pf-panel').length, 1);
  assert.equal(host.document.querySelectorAll('#pf-style').length, 1, 'one style for them all');
});

test('a list files groups under larger headings, and forgets the page when it goes', () => {
  const host = fakePage(),
    element = host.document.createElement('div'),
    place = name => ({ name, kind: 'Town', shown: true });
  const list = createPlaceList({
    element,
    groups: () => [
      { title: 'Shore', part: 'North', places: [place('B'), place('The A')] },
      { title: 'Rocks', part: 'North', within: 'An isle', places: [place('C')] },
      { title: 'None', part: 'South', places: [] },
    ],
  });
  list.render();
  assert.deepEqual(
    element.querySelectorAll('h3').map(h => h.textContent),
    ['North'],
  );
  assert.deepEqual(names(element), ['The A', 'B', 'C']);
  list.dispose();
  assert.equal(element.children.length, 0);
});

test('a map goes from the page whole', () => {
  const { host, map } = mapOn();
  map.dispose();
  assert.equal(host.document.body.children.length, 0);
  assert.equal(host.document.body.tell('keydown', { code: 'KeyM' }).isKept, undefined);
});

test('an atlas is readied ahead of its first opening, once a size', async () => {
  const done = [],
    host = { setTimeout: work => work(), Worker: class {}, OffscreenCanvas: class {}, requestIdleCallback: work => work() };
  let size = 10;
  const warmer = createMapWarmer({
    panel: { predictWorldView: () => ({ w: size, h: size, u: 1 }), primeWorld: async view => done.push(view.w) },
    mayWarm: () => true,
    warmRelief: async () => true,
    warmLetters: () => done.push('letters'),
    host,
  });
  const settled = () => new Promise(resolve => setTimeout(resolve, 60));
  warmer.tend();
  warmer.tend();
  await settled();
  assert.deepEqual(done, ['letters', 10]);
  size = 20;
  warmer.renew();
  await settled();
  assert.deepEqual(done, ['letters', 10, 20]);
});

test('the open map tells whose data it is made of, with a link where one is given', () => {
  const credits = [{ text: 'Map data by the surveyors', url: 'https://example.org/licence' }, { text: 'Heights by hand' }],
    foot = mapOn({ credits }).map.element.querySelector('.wm-credits');
  assert.equal(foot.querySelector('a').href, credits[0].url);
  assert.equal(foot.querySelector('span').textContent, credits[1].text);
  assert.equal(mapOn().map.element.querySelector('.wm-credits'), null);
  assert.throws(() => mapOn({ credits: [{ url: 'https://example.org' }] }), /credits/);
});
