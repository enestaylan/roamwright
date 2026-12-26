import assert from 'node:assert/strict';
import test from 'node:test';
import { watchBuildFreshness } from '../runtime/loading/build-freshness.js';
import { watchContextLost } from '../runtime/device/context-lost.js';

function eventTarget() {
  const listeners = new Map();
  return {
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type) || [];
      listeners.set(
        type,
        list.filter(listener => listener !== fn),
      );
    },
    dispatch(type) {
      for (const fn of listeners.get(type) || []) fn();
    },
  };
}

const refused = () => new DOMException('Blocked', 'SecurityError');

function hostWith(href = 'https://example.com/world/', replace = () => {}) {
  return {
    window: eventTarget(),
    document: { hidden: false, addEventListener() {}, removeEventListener() {} },
    location: { href, replace },
    fetch: async () => ({ json: async () => ({ build: '222222' }) }),
    setTimeout: fn => {
      fn();
      return 1;
    },
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {},
  };
}

// Some privacy settings throw on the storage property itself, not only on its methods.
function deniedHost(href, replace) {
  return Object.defineProperty(hostWith(href, replace), 'sessionStorage', {
    get() {
      throw refused();
    },
  });
}

function renewedOnce(host) {
  const canvas = eventTarget();
  let renewed = 0;
  const watch = watchContextLost({
    canvas,
    getQuality: () => 'high',
    isInWorld: () => true,
    keepOnce() {},
    keepFit() {},
    hasManualChoice: () => 'high',
    onRenew: () => renewed++,
    host,
  });
  canvas.dispatch('webglcontextlost');
  watch.dispose();
  return renewed === 1;
}

async function askOnTitle(host) {
  const watch = watchBuildFreshness({
    scriptUrl: 'https://example.com/world/app-111111/main.js',
    versionUrl: '/world/version.json',
    isInWorld: () => false,
    canRenewInWorld: () => false,
    onRenewInWorld() {},
    host,
  });
  await watch.ask(false);
  watch.dispose();
}

test('graphics recovery works when storage or every storage method is denied', () => {
  assert.equal(renewedOnce(deniedHost()), true);
  assert.equal(
    renewedOnce({
      ...hostWith(),
      sessionStorage: {
        getItem() {
          throw refused();
        },
        setItem() {
          throw refused();
        },
      },
    }),
    true,
  );
});

test('a part that is gone with its build offers the renewal, and one the network lost does not', async () => {
  const offers = [],
    reloads = [];
  const watchOf = (published, inWorld, href) =>
    watchBuildFreshness({
      scriptUrl: 'https://example.com/world/app-111111/main.js',
      versionUrl: '/world/version.json',
      isInWorld: () => inWorld,
      canRenewInWorld: () => true,
      onRenewInWorld: assert.fail,
      onPartGone: () => offers.push(published),
      host: { ...hostWith(href, url => reloads.push(String(url))), fetch: async () => ({ json: async () => ({ build: published }) }) },
    });
  await watchOf('111111', true).partGone(); // this build is the published one
  const offline = watchOf('', true);
  await offline.partGone();
  assert.deepEqual(offers, []);
  const old = watchOf('222222', true);
  await old.partGone();
  await old.partGone();
  assert.deepEqual(offers, ['222222', '222222'], 'each part that does not come offers it again');
  await watchOf('222222', false).partGone(); // on the title nothing is lost by the reload
  assert.equal(reloads.length, 1);
  await watchOf('222222', false, reloads[0]).partGone(); // reloaded for it already: no second reload by itself
  assert.equal(reloads.length, 1);
  assert.equal(offers.length, 3);
});

test('build renewal works without storage and does not repeat a title reload', async () => {
  let inWorldRenewals = 0;
  const blockedFresh = watchBuildFreshness({
    scriptUrl: 'https://example.com/world/app-111111/main.js',
    versionUrl: '/world/version.json',
    isInWorld: () => true,
    canRenewInWorld: () => true,
    onRenewInWorld: () => inWorldRenewals++,
    host: deniedHost(),
  });
  await blockedFresh.ask(true);
  assert.equal(inWorldRenewals, 1);
  blockedFresh.dispose();

  // The title's own reload leaves the build in its address. That marker takes the renewal note's place when storage is denied,
  // so a build that is announced but not yet served cannot reload the title on every check.
  const reloads = [],
    notesReload = url => reloads.push(String(url)),
    noted = new Map();
  await askOnTitle(deniedHost(undefined, notesReload));
  await askOnTitle(deniedHost('https://example.com/world/?b=222222', notesReload));
  assert.deepEqual(reloads, ['https://example.com/world/?b=222222']);

  reloads.length = 0;
  const notingHost = href => ({
    ...hostWith(href, notesReload),
    sessionStorage: { getItem: k => noted.get(k) ?? null, setItem: (k, v) => noted.set(k, v) },
  });
  await askOnTitle(notingHost());
  await askOnTitle(notingHost());
  assert.deepEqual(reloads, ['https://example.com/world/?b=222222']);
});

test('a picture lost while the page is not shown is renewed only when it is shown again, and on the same level', () => {
  const said = [],
    host = hostWith(),
    doc = Object.assign(eventTarget(), { hidden: true }),
    canvas = eventTarget();
  watchContextLost({
    canvas,
    getQuality: () => 'medium',
    isInWorld: () => true,
    keepOnce: () => said.push('lowered'),
    keepFit: () => said.push('lowered'),
    hasManualChoice: () => null,
    onRenew: () => said.push('renewed'),
    host: Object.assign(host, { document: doc }),
  });
  canvas.dispatch('webglcontextlost');
  assert.deepEqual(said, []);
  doc.hidden = false;
  doc.dispatch('visibilitychange');
  assert.deepEqual(said, ['renewed']);
});
