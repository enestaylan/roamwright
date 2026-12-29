import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWikiAddress } from '../runtime/wiki/wiki-address.js';
import { createUrlRouter } from '../runtime/pages/url-router.js';
import { createQualityStore, openedByHand, withAskedQuality } from '../runtime/device/quality-store.js';

// A browser's storage, in memory.
function browser(kept = {}) {
  const box = new Map(Object.entries(kept)),
    area = {
      getItem: key => box.get(key) ?? null,
      setItem: (key, value) => box.set(key, String(value)),
      removeItem: key => box.delete(key),
    };
  return { box, storage: { localStorage: area, sessionStorage: area } };
}

test('a preset chosen by hand holds from visit to visit until another is chosen or it is taken back', () => {
  const { box, storage } = browser(),
    open = () => createQualityStore('w', { storage });
  assert.equal(open().keptChoice(), null);
  open().keepChoice('high');
  assert.equal(open().keptChoice(), 'high');
  open().keepChoice('low');
  assert.equal(open().keptChoice(), 'low');
  open().keepChoice(null);
  assert.equal(open().keptChoice(), null);
  assert.equal(box.size, 0);
});

test('without storage a choice is not kept, and nothing throws', () => {
  const refuse = () => {
      throw new Error('no storage');
    },
    area = { getItem: refuse, setItem: refuse, removeItem: refuse },
    store = createQualityStore('w', { storage: { localStorage: area, sessionStorage: area } });
  store.keepChoice('high');
  assert.equal(store.keptChoice(), null);
});

test('a world that opens on a level keeps it until the visitor chooses, Automatic too', () => {
  const { storage } = browser(),
    open = (more = {}) => createQualityStore('w', { storage, first: 'high', ...more });
  assert.equal(open().keptChoice(), 'high');
  assert.equal(open({ device: { aim: 'performance' } }).keptChoice(), null, 'a phone opens on what suits it');
  open().keepChoice(null);
  assert.equal(open().keptChoice(), null, 'Automatic was chosen, and holds on the next visit');
  open().keepChoice('low');
  assert.equal(open().keptChoice(), 'low');
});

test('a level named in the address goes before all that is kept, keeps nothing, and leaves with a choice of the visitor', () => {
  const { box, storage } = browser({ 'w:quality': 'low', 'w:quality-fit': 'medium' }),
    location = { pathname: '/w/', search: '?mute&quality=Ultra', hash: '#x' },
    written = [],
    host = { ...storage, location, history: { replaceState: (_, __, to) => written.push(to) } },
    store = createQualityStore('w', { storage: host, first: 'high' });
  assert.equal(store.keptChoice(), 'ultra');
  assert.equal(openedByHand('w', { storage: host }), 'ultra');
  assert.equal(box.get('w:quality'), 'low');

  location.search = '?quality=auto';
  assert.equal(store.keptChoice(), null, 'Automatic, whatever was chosen');
  location.search = '?quality=best';
  assert.equal(store.keptChoice(), 'low', 'no level of that name');

  location.search = '?mute=&quality=high';
  store.keepChoice('medium');
  assert.deepEqual([written, box.get('w:quality')], [['/w/?mute=#x'], 'medium']);
});

test('an address of the same site keeps the level the page was opened with', () => {
  const location = { search: '?quality=low' };
  assert.equal(withAskedQuality('/w/place/mill', location), '/w/place/mill?quality=low');
  assert.equal(withAskedQuality('/w/?a=1#b', location), '/w/?a=1&quality=low#b');
  assert.equal(withAskedQuality('/w/', { search: '?mute' }), '/w/');
});

test('the router and the wiki write the named level into the addresses they give, and nothing where none is named', () => {
  for (const [search, end] of [
    ['', ''],
    ['?mute', ''],
    ['?quality=low', '?quality=low'],
  ]) {
    const written = [],
      host = {
        location: { pathname: '/w/', hash: '', search },
        history: { state: null, replaceState: (_, __, to) => written.push(to), pushState: (_, __, to) => written.push(to) },
        addEventListener() {},
      },
      router = createUrlRouter({
        basePath: '/w/',
        isActive: () => true,
        getCurrentPath: () => 'place/mill',
        onNavigate() {},
        getTitle: () => '',
        host,
      });
    router.forgetAddress();
    router.sync();
    const wiki = createWikiAddress({ onMove() {}, owns: path => path === 'wiki/mill', base: '/w/', host });
    wiki.shown('wiki/mill', true);
    assert.deepEqual(written, [`/w/${end}`, `/w/place/mill${end}`, `/w/wiki/mill/${end}`]);
  }
});
