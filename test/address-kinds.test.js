// The addresses of a world's own beside its places: what each kind of them means, the old ones that lead on, and the panels that Back closes.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createAddressBar } from '../runtime/pages/address-bar.js';
import { createAddressKinds } from '../runtime/pages/address-kinds.js';
import { createPlaceAddresses } from '../runtime/pages/place-addresses.js';
import { fakePage } from '../tools/fake-page.mjs';

const SCENES = [{ id: 'bell', title: 'The Last Bell', at: 'valley' }],
  MILL = { name: 'The old mill', x: 0, z: 0, reach: 8 },
  leadsOn = path => ({ 'film/bell': 'scene/the-last-bell', 'location/shut-room': 'location/the-old-mill' })[path] ?? path;

function world(address, more = {}) {
  const host = fakePage(),
    log = [],
    eye = { x: 0, z: 0 },
    now = { panel: null, page: null, isIn: true, isTurned: false },
    kept = new Map(),
    kinds = createAddressKinds(
      {
        scene: {
          find: ({ is }) => SCENES.find(({ id, title }) => is(id, title)),
          open: ({ id }, { path }, more) => log.push(['scene', id, path, more]),
          missing: () => (now.panel = 'scenes') && bar.sync(),
          isDark: true,
          spot: ({ at }, land) => (at === land ? { x: 3, z: 4 } : null),
        },
        ...Object.fromEntries(['scenes', 'map'].map(kind => [kind, { open: () => log.push(['panel', (now.panel = kind)]) }])),
        book: { open: ({ path }) => log.push(['book', (now.page = path), (now.panel = 'book')]) },
        location: { find: ({ is }) => (is('', MILL.name) ? MILL : null), open: ({ name }) => log.push(['to', name]) },
      },
      { leadsOn },
    );
  host.sessionStorage = { getItem: key => kept.get(key) ?? null, setItem: (key, to) => kept.set(key, to), removeItem: key => kept.delete(key) }; // prettier-ignore
  if (more.under) {
    kept.set('panel-under', JSON.stringify(more.under));
    host.performance.getEntriesByType = () => [{ type: 'reload' }];
  }
  host.setTimeout = work => work();
  let passed = 0;
  Object.assign(host.performance, { now: () => (passed += 5000) }); // each look is long after the last
  host.history.replaceState(null, '', address);
  const bar = createAddressBar({
    ...{ name: 'The valley', places: createPlaceAddresses([MILL]), host, leadsOn },
    where: () => eye,
    lead: () => assert.fail('the world leads there itself'),
    over: () => (now.panel === 'book' ? now.page : now.panel),
    opens: path => kinds.open(path),
    missingAt: path => (kinds.isMissing(path) ? 'scenes' : null),
    dark: { leads: kinds.isDark, begin: () => log.push(['dark']) },
    raises: true,
    isActive: () => now.isIn,
    base: '/valley/',
    panels: {
      now: () => now.panel,
      has: path => /^(scenes|map|book)/.test(path),
      shows: path => path === now.panel,
      close: () => (now.panel = null),
      isOverWorld: () => now.isIn,
      isTurned: () => now.isTurned && !(now.isTurned = false),
      alone: ['book'],
    },
  });
  return { host, log, eye, now, kinds, bar, at: () => host.location.pathname.slice('/valley/'.length).replace(/\/$/, '') };
}

test('each kind of address opens in its own way, an old one as the one it leads to, and one that names nothing says so', () => {
  const { kinds, log, now } = world('/valley/');
  assert.ok(kinds.open('film/bell', 'loud') && kinds.open('scene/bell'));
  assert.deepEqual(log.splice(0), [['scene', 'bell', 'scene/the-last-bell', 'loud'], ['scene', 'bell', 'scene/bell', undefined]]); // prettier-ignore
  assert.equal(kinds.open('toString/x'), false, 'of no kind');
  assert.deepEqual([kinds.isMissing('scene/x'), kinds.isMissing('scene/last-bell'), kinds.isMissing('map')], [true, false, false]);
  assert.deepEqual([kinds.isDark('film/bell'), kinds.isDark('scene/x'), kinds.isDark('map')], [true, false, false]);
  assert.deepEqual([kinds.spotOf('scene/bell', 'valley'), kinds.spotOf('scene/bell', 'hills'), kinds.spotOf('map', 'valley')], [{ x: 3, z: 4 }, null, null]); // prettier-ignore
  assert.ok(kinds.open('scene/x'));
  assert.equal(now.panel, 'scenes');
});

test('a world that raises its land by the address leads the visitor there once they are in, by the address as it is now', () => {
  const { host, bar, log, now, at } = world('/valley/film/bell/');
  assert.equal(bar.startPath, 'scene/the-last-bell');
  assert.equal(at(), 'scene/the-last-bell');
  now.isIn = false;
  bar.start();
  host.tick();
  assert.deepEqual(log, []);
  assert.ok(bar.isArriving());
  now.isIn = true;
  host.tick();
  assert.deepEqual(log.map(([what]) => what), ['dark', 'scene']); // prettier-ignore
  assert.equal(host.history.steps.length, 1);
  const lost = world('/valley/scene/never/');
  assert.deepEqual([lost.bar.startPath, lost.bar.missing, lost.at()], ['scenes', 'scene/never', '']);
  lost.bar.start();
  lost.bar.follow(lost.bar.startPath);
  assert.equal(lost.at(), 'scenes');
});

test('a panel is a step that Back closes, a page turned in it another; Back to an old address leads on', () => {
  const { host, bar, log, now, at } = world('/valley/');
  bar.start(true);
  host.tick();
  assert.equal(at(), 'location/the-old-mill');
  now.panel = 'map';
  host.tick();
  Object.assign(now, { panel: 'book', page: 'book/one' });
  host.tick();
  Object.assign(now, { page: 'book/two', isTurned: true });
  host.tick();
  assert.deepEqual(host.history.steps.map(({ to }) => to.slice(8, -1)), ['location/the-old-mill', 'book/one', 'book/two']); // prettier-ignore
  host.history.back();
  assert.deepEqual(log.splice(0), [['book', 'book/one', 'book']]);
  host.history.back();
  assert.equal(now.panel, null);
  host.tick();
  assert.deepEqual([at(), log.length], ['location/the-old-mill', 0], 'nobody is led to where they stand');
  host.history.replaceState(null, '', '/valley/location/shut-room/');
  host.history.pushState(null, '', '/valley/map/');
  host.history.back();
  assert.deepEqual(log, [['to', MILL.name]]);
});

test('loaded again with a panel open the page comes back to the place under it, and to a panel that is a page of its own', () => {
  const over = 'location/the-old-mill';
  assert.equal(world('/valley/map/', { under: { panel: 'map', over } }).bar.startPath, over);
  assert.equal(world('/valley/book/one/', { under: { panel: 'book', over } }).bar.startPath, 'book/one');
});

test('only the places that count just now are named, and the wider one about the visitor where there is none', () => {
  const host = fakePage(),
    region = { name: 'The hills', x: 9000, z: 0 },
    eye = { x: 0, z: 0, land: 'valley' };
  host.history.replaceState(null, '', '/valley/');
  createAddressBar({
    ...{ name: 'The valley', places: createPlaceAddresses([MILL, region]), host, lead() {} },
    where: () => eye,
    counts: () => eye.land === 'valley',
    about: () => (eye.land === 'hills' ? region : null),
  }).start();
  host.tick();
  assert.equal(host.location.pathname, '/valley/location/the-old-mill/');
  eye.land = 'hills';
  host.tick();
  assert.equal(host.location.pathname, '/valley/location/the-hills/');
});
