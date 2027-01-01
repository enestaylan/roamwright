/** Every place of a world at an address of its own: the names of the addresses, the bar that follows, Back and Forward, and where one is set down. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { createHouseFronts } from '../geometry/premises/house-fronts.js';
import { createPlaceStands } from '../motion/visitor/place-stands.js';
import { createSpaces } from '../motion/solids/spaces.js';
import { createAddressBar, worldFolder } from '../runtime/pages/address-bar.js';
import { addressSlug, createPlaceAddresses } from '../runtime/pages/place-addresses.js';
import { createWorldAddresses } from '../rendering/world/world-addresses.js';
import { addressedPlaces } from '../rendering/world/world-places.js';
import { fakePage } from '../tools/fake-page.mjs';

const MILL = { name: 'The old mill', x: 0, z: 0, reach: 8 },
  GATE = { name: 'Çarşı Kapısı', called: 'The market gate', x: 200, z: 0, reach: 5 },
  TOWER = { name: 'Işık Kulesi', x: 0, z: 300 };

test('an address is made of the letters a to z, whatever the name is written in', () => {
  assert.equal(addressSlug('Şıkğçöü İĞDIR'), 'sikgcou-igdir');
  assert.equal(addressSlug("  Bram's mill, 2nd  "), 'brams-mill-2nd');
  assert.equal(addressSlug('Łódź Straße'), 'lodz-strasse');
  assert.equal(addressSlug('北京'), '');
});

test('each place has one address, and two that would share one are refused', () => {
  const list = createPlaceAddresses([MILL, GATE, TOWER]);
  assert.deepEqual(list.rows.map(list.pathOf), ['location/the-old-mill', 'location/the-market-gate', 'location/isik-kulesi']);
  assert.equal(list.find('location/the-market-gate/'), GATE);
  assert.equal(list.find('location/market-gate'), GATE, 'the article may be left out');
  assert.equal(list.find('location/I%C5%9F%C4%B1k-Kulesi'), TOWER, 'and the name typed as it is');
  assert.equal(list.find('location/nowhere'), null);
  assert.equal(list.find('wiki/the-old-mill'), null);
  assert.throws(
    () => createPlaceAddresses([GATE, { ...GATE, name: 'The Market Gate', called: undefined }]),
    /both be at location\/the-market-gate/,
  );
  assert.throws(() => createPlaceAddresses([{ name: '北京', x: 0, z: 0 }]), /gives no address/);
});

test('the places are read from all that a world names, and the pieces of a street are one', () => {
  const lane = [[-50, 100], [50, 100]], // prettier-ignore
    rows = addressedPlaces({
      places: [MILL],
      roads: [{ name: 'Mill Lane', line: lane }, { name: MILL.name, line: lane }, { line: lane }],
      names: { streets: [{ name: 'Mill Lane', line: lane }, { name: 'High Street', line: [[90, 0], [90, 80]] }, { name: 'High Strèet', line: [[90, 80], [90, 160]] }] }, // prettier-ignore
      search: {
        entries: [
          { name: 'The mills together', kind: 'Works', x: 5, z: 5 },
          { name: 'Bram', kind: 'Person', spots: [] },
        ],
      },
    }),
    list = createPlaceAddresses(rows);
  assert.deepEqual(list.rows.map(list.slugOf), ['the-old-mill', 'mill-lane', 'high-street', 'the-mills-together']);
  assert.equal(list.at(-48, 103)?.name, 'Mill Lane', 'one is in a street all along it');
});

test('a visitor is at the smallest place that reaches over them, else at the nearest, and changes not to and fro between two', () => {
  const yard = { name: 'The yard', x: 10, z: 0, reach: 60 },
    list = createPlaceAddresses([MILL, yard, GATE, TOWER]);
  assert.equal(list.at(3, 0), MILL);
  assert.equal(list.at(30, 0), yard);
  assert.equal(list.at(0, 280), TOWER);
  assert.equal(list.at(0, 220), null);
  const two = [
      { name: 'West', x: 0, z: 0 },
      { name: 'East', x: 40, z: 0 },
    ],
    pair = createPlaceAddresses(two);
  assert.equal(pair.at(21, 0), two[1]);
  assert.equal(pair.at(21, 0, { last: two[0] }), two[0], 'a step over the middle is not enough');
  assert.equal(pair.at(25, 0, { last: two[0] }), two[1]);
});

test('the folder of a page is the same at the address of its places, and a page with a name of its own has none', () => {
  assert.equal(worldFolder({ pathname: '/town/' }), '/town/');
  assert.equal(worldFolder({ pathname: '/town/index.html' }), '/town/');
  assert.equal(worldFolder({ pathname: '/town/location/the-old-mill/' }), '/town/');
  assert.equal(worldFolder({ pathname: '/town/location/the-old-mill' }), '/town/');
  assert.equal(worldFolder({ pathname: '/worlds/town.html' }), null);
  assert.equal(worldFolder({ pathname: '/town/', protocol: 'file:' }), null);
});

function opened(address = '/town/', more = {}) {
  const host = fakePage(),
    eye = { x: 0, z: 0 },
    told = { lead: [], said: [] };
  host.document.title = 'A town to walk in';
  host.history.replaceState(null, '', address);
  const list = createPlaceAddresses([MILL, GATE, TOWER]),
    bar = createAddressBar({
      ...{ name: 'The town', places: list, host },
      where: () => eye,
      lead(place) {
        told.lead.push(place?.name ?? null);
        Object.assign(eye, place ? { x: place.x + 20, z: place.z } : { x: 500, z: 500 });
      },
      say: line => told.said.push(line),
      ...more,
    }),
    at = () => host.location.pathname + host.location.search;
  return { host, eye, told, list, bar, at };
}

test('walking about, the bar follows without a step of history, and the tab is named after the place', () => {
  const { host, eye, bar, at } = opened('/town/index.html?quality=low&r=&seen=1');
  Object.assign(eye, { x: 500, z: 500 });
  bar.start();
  host.tick();
  assert.equal(at(), '/town/?quality=low&seen=1');
  assert.equal(host.document.title, 'A town to walk in');
  Object.assign(eye, { x: 5, z: 0 });
  host.tick();
  assert.equal(at(), '/town/location/the-old-mill/?quality=low&seen=1', 'every word of the query stays');
  assert.equal(host.document.title, 'The old mill · The town');
  Object.assign(eye, { x: 200, z: 9 });
  host.tick();
  assert.equal(host.document.title, 'The market gate (Çarşı Kapısı) · The town');
  assert.equal(host.history.steps.length, 1);
});

test('travelling is a step of history: Back and Forward lead there again', () => {
  const { host, eye, told, bar, at } = opened();
  bar.start();
  host.tick();
  Object.assign(eye, { x: 225, z: 0 });
  bar.travelled(GATE);
  assert.equal(at(), '/town/location/the-market-gate/');
  Object.assign(eye, { x: 226, z: 2 });
  host.tick();
  Object.assign(eye, { x: 0, z: 290 });
  bar.travelled(TOWER);
  assert.equal(host.history.steps.length, 3);
  host.history.back();
  assert.deepEqual(told.lead, [GATE.name]);
  assert.equal(at(), '/town/location/the-market-gate/');
  host.tick();
  assert.equal(at(), '/town/location/the-market-gate/', 'and the bar stays there');
  host.history.back();
  host.history.forward();
  assert.deepEqual(told.lead, [GATE.name, MILL.name, GATE.name]);
  assert.equal(host.history.steps.length, 3);
});

test('a page opened at the address of a place begins there, and one of no place says so once the visitor is in', () => {
  const { host, eye, told, bar, at } = opened('/town/?r=location/the-old-mill&quality=low');
  assert.equal(bar.opened, MILL);
  assert.equal(at(), '/town/location/the-old-mill/?quality=low');
  assert.equal(host.document.title, 'The old mill · The town');
  Object.assign(eye, { x: 20, z: 0 });
  bar.start();
  host.tick();
  assert.deepEqual(told, { lead: [], said: [] }, 'nobody is led there twice');
  const lost = opened('/town/location/the-new-mill/');
  assert.equal(lost.bar.opened, null);
  assert.equal(lost.at(), '/town/');
  assert.deepEqual(lost.told.said, []);
  lost.bar.start();
  assert.deepEqual(lost.told.said, ['There is no place called “the new mill” here.']);
});

test('a picture that stands in the page keeps its file when the address changes', () => {
  const picture = attributes => ({ getAttribute: name => attributes[name] ?? null, setAttribute: (name, to) => (attributes[name] = to), attributes }), // prettier-ignore
    all = [picture({ src: './title.webp' }), picture({ srcset: 'tall.webp' }), picture({ srcset: 'a.webp 1x, b.webp 2x' })],
    host = fakePage('https://example.com/town/?r=location/the-old-mill');
  Object.assign(host.document, { baseURI: 'https://example.com/town/', querySelectorAll: () => all });
  createAddressBar({ name: 'The town', places: createPlaceAddresses([MILL]), where: () => null, lead() {}, host });
  assert.deepEqual(
    all.map(({ attributes }) => Object.values(attributes)[0]),
    [
      'https://example.com/town/title.webp',
      'https://example.com/town/tall.webp',
      'https://example.com/town/a.webp 1x, https://example.com/town/b.webp 2x',
    ],
  );
});

test('what lies over the view has its own address, and what stands behind the # leads nowhere', () => {
  let open = null;
  const went = [],
    { host, told, bar, at } = opened('/town/', { over: () => open, opens: path => path === 'map' && !!went.push(path) });
  bar.start();
  host.tick();
  open = 'map';
  bar.sync();
  assert.equal(at(), '/town/map/');
  open = null;
  host.history.pushState(null, '', '/town/location/the-old-mill/#wiki/mill');
  bar.sync();
  host.tell('popstate');
  assert.deepEqual(told.lead, []);
  host.history.pushState(null, '', '/town/map/');
  host.tell('popstate');
  assert.deepEqual(went, ['map']);
  bar.dispose();
  open = 'map';
  host.tick();
});

test('a visitor in a house is at that house, and not at the place they travelled to beside it', () => {
  let house = null;
  const { host, bar, at } = opened('/town/', { within: () => house });
  bar.start();
  bar.travelled(GATE);
  assert.equal(at(), '/town/location/the-market-gate/');
  house = TOWER;
  host.tick();
  assert.equal(at(), '/town/location/isik-kulesi/');
});

const land = (more = {}) => createSpaces({ id: 'town', flyable: true, ground: (x, z) => z * 0.01, bound: 200, ...more }),
  far = ({ eye, look }) => Math.hypot(eye[0] - look[0], eye[2] - look[2]);

test('one is set down before a place just over the ground, clear of walls and trees, and sees it', () => {
  const bare = createPlaceStands({ spaces: land(), towards: { x: 100, z: 0 } })(MILL);
  assert.deepEqual([bare.eye.map(Math.round), bare.look.map(Math.round)], [[14, 2, 0], [0, 2, 0]]); // prettier-ignore
  const spaces = land();
  spaces.addSolids(spaces.worldSpace, [{ x: 14, z: 0, hx: 3, hz: 3 }]);
  const aside = createPlaceStands({ spaces, towards: { x: 100, z: 0 } })(MILL);
  assert.ok(Math.hypot(aside.eye[0] - 14, aside.eye[2]) > 3, 'not in a wall');
  const tree = createPlaceStands({ spaces: land(), towards: { x: 100, z: 0 }, isFree: (x, z, room) => Math.hypot(x - 12, z) > room })(MILL);
  assert.ok(Math.hypot(tree.eye[0] - 12, tree.eye[2]) > 2.6, 'nor in a tree');
  assert.equal(createPlaceStands({ spaces: land(), isFree: () => false })(MILL), null);
});

test('a house with a door is met there, what has a view and no door in that view, and what is several houses at no door of theirs', () => {
  const doorOf = place => (place.x === 0 ? { x: 9, y: 0, z: 0, nx: 1, nz: 0 } : null),
    stood = [],
    world = {
      ...{ spaces: land(), premises: { doorOf } },
      views: { standAt: ({ name }) => name },
      visitor: { hover: stand => stood.push(stand) },
    },
    views = ['mill', 'well', 'all'].map((name, i) => ({ name, place: ['The old mill', 'The well', 'The mills'][i], eye: [0, 1.7, 0], look: [1, 1.7, 0] })), // prettier-ignore
    given = { places: [MILL, { name: 'The well', x: 60, z: 0 }], search: { entries: [{ name: 'The mills', x: 0, z: 0 }] }, views: { views } },
    { goTo } = createWorldAddresses(world, { given, name: 'The town', start: {}, isIn: () => true, host: { location: { pathname: '/town.html' } } }); // prettier-ignore
  for (const row of [MILL, given.places[1], given.search.entries[0]]) goTo(row);
  assert.deepEqual(stood[0].eye.map(Math.round), [20, 2, 0], 'before the door, not where the view stands');
  assert.deepEqual(stood.slice(1), ['well', 'all']);
});

test('a house is met at its main door, a street in its middle', () => {
  const door = { x: 0, y: 1, z: 8, nx: 0, nz: 1 },
    before = createPlaceStands({ spaces: land(), towards: { x: 0, z: -100 }, doorOf: () => door })(MILL);
  assert.equal(before.eye[2], 19, 'out from the door, though the visit opens on the other side');
  assert.deepEqual(before.look, [0, 3.4, 8]);
  const shut = land();
  shut.addSolids(shut.worldSpace, [{ x: 0, z: 9, hx: 1.3, hz: 1.3 }]); // a drum that turns
  assert.deepEqual(
    createPlaceStands({ spaces: shut, doorOf: () => ({ ...door, wide: 2.6 }) })(MILL),
    before,
    'and what is of the door itself hides nothing',
  );
  const under = top => {
    const spaces = land();
    spaces.addOverhead({ ground: (x, z, limit) => (z > 8 && z < 26 && Math.abs(x) < 5 && top <= limit ? top : -Infinity) });
    return createPlaceStands({ spaces, doorOf: () => door })(MILL);
  };
  assert.deepEqual(under(7), before, 'under a high canopy one stands straight before the door');
  assert.ok(Math.abs(under(3).eye[0]) > 5, 'beside a low roof');
  const lane = { name: 'Lane', x: 0, z: 100, line: [[-50, 100], [50, 100]] }, // prettier-ignore
    down = createPlaceStands({ spaces: land() })(lane);
  assert.ok(Math.abs(down.eye[2] - 100) < 0.01 && Math.abs(down.look[2] - 100) < 0.01 && far(down) > 20);
});

test('whoever opens the page before a door has nobody right before their eyes for the first seconds, though no wall stands yet', () => {
  const mill = {
      name: 'mill',
      outline: [[-6, -6], [-6, 6], [6, 6], [6, -6]], // prettier-ignore
      storeys: [{ height: 3, rooms: { name: 'floor', doors: [{ at: [0, 6], wide: 1.2 }] } }],
    },
    world = { spaces: land(), premises: null },
    opensAt = (pathname, more) => {
      const given = { places: [MILL, GATE], ...more },
        options = { given, name: 'The town', start: {}, isIn: () => true, plans: [mill], host: { location: { pathname, search: '', hash: '' } } }; // prettier-ignore
      return createWorldAddresses(world, options).free();
    },
    free = opensAt('/town/location/the-old-mill/'),
    { z } = createHouseFronts([mill]).doorOf(MILL);
  assert.ok(free.holds(0, z + 11) && free.holds(0, z + 9), 'where they stand and two metres on');
  assert.ok(!free.holds(0, z + 1), 'and at the door people come and go');
  free.begin();
  free.pass(13);
  assert.equal(free.holds(0, z + 9), false, 'and then they come');
  assert.equal(opensAt('/town/'), null);
  const views = { views: [{ name: 'gate', place: GATE.name, eye: [180, 1.7, 0], look: [200, 3, 0] }] };
  assert.equal(opensAt('/town/location/the-market-gate/', { views }), null, 'its view keeps its own ground free');
});

test('where the ground is still to be laid finely, one is set down when it lies, and only at the last place asked for', async () => {
  const spaces = createSpaces({ id: 'valley', flyable: true, ground: () => 0, bound: 400 }),
    seen = [],
    lies = [],
    [near, far, last] = [['The near mill', 40], ['The far mill', 200], ['The last mill', 300]].map(([name, x]) => ({ name, x, z: 0, reach: 8 })), // prettier-ignore
    world = {
      spaces,
      visitor: { hover: ({ eye }) => seen.push(Math.round(eye[0] / 50) * 50) },
      readyBefore: ({ x }) => (x < 100 ? null : new Promise(resolve => lies.push(resolve))),
    },
    { goTo } = createWorldAddresses(world, { given: { places: [near, far, last] }, name: 'The valley', start: { x: 0, z: 0, look: [0, 1] }, isIn: () => true, host: { location: { pathname: '/valley.html' } } }); // prettier-ignore
  goTo(near);
  assert.equal(seen.length, 1, 'at once where it lies');
  goTo(far);
  goTo(last);
  assert.equal(seen.length, 1, 'not before');
  for (const lie of lies) lie();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(seen.slice(1), [300]);
});

test('tree clearance counts metres from each candidate eye along the view', () => {
  const seen = [];
  const isFree = (x, z, room, gone) => {
    seen.push(gone);
    return !(x > 10 && gone > 1 && gone <= 3);
  };
  const stand = createPlaceStands({ spaces: land(), towards: { x: 100, z: 0 }, isFree })(MILL);
  assert.ok(stand.eye[0] < 14, 'low branches in the first steps hide the mill');
  assert.equal(seen[0], 0);
  assert.ok(seen.filter(distance => distance === 0).length > 1);
  assert.ok(seen.some(distance => distance > 3));
});
