import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lowerQualityLevel } from '../runtime/device/context-lost.js';
import { levelFaults } from '../runtime/device/level-faults.js';
import { createQualityFit } from '../runtime/device/quality-fit.js';
import { offerFor } from '../runtime/device/quality-offer.js';
import { createQualityStore, openedByHand } from '../runtime/device/quality-store.js';

const tick = () => new Promise(resolve => setImmediate(resolve));
function storage(entries = {}) {
  const box = new Map(Object.entries(entries));
  return { getItem: key => box.get(key) ?? null, setItem: (key, value) => box.set(key, String(value)), removeItem: key => box.delete(key) };
}
const browserWith = (local, session) => ({ localStorage: storage(local), sessionStorage: storage(session) });

// A page whose presets cost so many milliseconds a frame; `run` draws frames for so many seconds.
function page({ costs, browser = browserWith(), offers = null, opens = 'high' }) {
  const state = { quality: null },
    applied = [],
    renewed = [];
  let now = performance.now(),
    free = 0;
  const fit = createQualityFit({
    state,
    post: { on: true },
    store: createQualityStore('w', { storage: browser }),
    deviceQuality: () => opens,
    applyQuality: name => applied.push((state.quality = name)),
    warmShaders() {},
    emit() {},
    noteLog() {},
    cardBlocks: () => true,
    cardDone: () => Promise.resolve({ at: (free += costs[state.quality]) }),
    adaptiveResolution: false,
    page: null,
    renew: to => renewed.push(to),
    offers,
  });
  fit.startQuality();
  return {
    fit,
    state,
    applied,
    renewed,
    browser,
    async run(seconds) {
      for (const from = now; now - from < seconds * 1000; ) {
        now += Math.max(1000 / 60, costs[state.quality]);
        if (fit.probeDue(now)) fit.probed(now);
        await tick();
      }
    },
  };
}
const FAST = { low: 1, medium: 1, high: 1, ultra: 1 },
  OFFERS = offerFor({ kind: 'desktop', handheld: false });

test('nothing but the choice opens a page on the level taken by hand', () => {
  for (const key of ['quality-fit', 'quality-too-much', 'quality-offer']) {
    const { applied } = page({ costs: FAST, browser: browserWith({ [`w:${key}`]: 'ultra' }) });
    assert.deepEqual(applied, ['high'], key);
  }
  for (const key of ['quality-once', 'quality-trial']) {
    const { applied } = page({ costs: FAST, browser: browserWith({}, { [`w:${key}`]: 'ultra' }) });
    assert.deepEqual(applied, ['high'], key);
  }
  const asked = createQualityStore('w', { storage: browserWith(), query: { get: () => 'ultra' } });
  assert.equal(asked.keptOnce(), null, 'an address');
  assert.deepEqual(page({ costs: FAST, browser: browserWith({ 'w:quality': 'ultra' }) }).applied, ['ultra']);
});

test('however much room there is, Automatic stays at the highest of its own, and only the word is given', async () => {
  const { applied, fit, run, renewed } = page({ costs: FAST, offers: OFFERS });
  assert.equal(fit.recommendedQuality(), 'high');
  await run(120);
  assert.equal(fit.recommendedQuality(), 'ultra');
  assert.equal(fit.suggestedQuality(), 'high');
  assert.deepEqual([...new Set(applied)], ['high']);
  assert.deepEqual(renewed, []);
});

test('a strong card that lowers its clock until the work fills the frame has room all the same', async () => {
  let asked = 0;
  const costs = {
    ...FAST,
    get high() {
      return ++asked % 5 ? 16 : 8.5;
    },
  };
  const { applied, fit, run } = page({ costs, offers: OFFERS });
  await run(120);
  assert.equal(fit.recommendedQuality(), 'ultra');
  assert.ok(!applied.includes('ultra'));
});

test('without room, or where the page offers none, it is not suggested', async () => {
  const slow = page({ costs: { ...FAST, high: 12 }, offers: OFFERS });
  await slow.run(120);
  assert.equal(slow.fit.recommendedQuality(), 'high');
  for (const kind of ['phone', 'tablet']) {
    const held = page({ costs: FAST, offers: offerFor({ kind, handheld: true }) });
    await held.run(120);
    assert.equal(held.fit.recommendedQuality(), 'high', kind);
  }
});

test('taking it and leaving it load the page again, the choice kept', () => {
  const { applied, browser, fit, renewed } = page({ costs: FAST });
  fit.chooseQuality('ultra');
  assert.deepEqual([renewed, applied], [['ultra'], ['high']]);
  assert.equal(openedByHand('w', { storage: browser }), 'ultra');
  const there = page({ costs: FAST, browser });
  there.fit.chooseQuality(null);
  assert.deepEqual(there.renewed, ['high']);
  assert.equal(openedByHand('w', { storage: browser }), null);
});

test('however late its frames are, nothing is lowered while it is on', async () => {
  const { applied, run, browser } = page({ costs: { ...FAST, ultra: 400 }, browser: browserWith({ 'w:quality': 'ultra' }) });
  await run(240);
  assert.deepEqual(applied, ['ultra']);
  assert.equal(browser.localStorage.getItem('w:quality-fit'), null);
});

test('a page lost with it opens once on the level below, and it is not suggested for a while', () => {
  const browser = browserWith({ 'w:quality': 'ultra', 'w:quality-offer': 'ultra' }),
    store = createQualityStore('w', { storage: browser });
  assert.equal(store.keptOffer(), 'ultra');
  store.keepOnce(lowerQualityLevel('ultra'));
  store.keepTooMuch('ultra');
  assert.equal(store.keptOffer(), null);
  assert.equal(openedByHand('w', { storage: browser }), null);
  assert.deepEqual(page({ costs: FAST, browser }).applied, ['high']);
  assert.deepEqual(page({ costs: FAST, browser }).applied, ['ultra'], 'the page after that is as chosen');
});

test('the check names a figure without its highest value, one that is less, and a level a page could take', () => {
  const fuller = { reach: 'more', every: 'less', half: 'off' },
    high = { reach: 10, every: 2, half: true },
    of = (ultra, more = {}) => levelFaults({ levels: { high: { ...high, ...more }, ultra }, fuller });
  assert.deepEqual(of({ reach: 20, every: 1, half: false }), []);
  assert.match(of({ reach: 20, every: 1 }).join(), /half: ultra has no figure/);
  assert.match(of({ reach: 5, every: 1, half: false }).join(), /reach: ultra shows less/);
  assert.match(of({ reach: 20, every: 1, half: false }, { newer: 1 }).join(), /newer: nothing says.*newer: ultra has no figure/);
  const levels = { high, ultra: { reach: 20, every: 1, half: false } };
  assert.match(levelFaults({ levels, fuller, automatic: ['high', 'ultra'] }).join(), /by itself/);
});
