import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createQualityFit } from '../runtime/device/quality-fit.js';
import { createQualityStore, LEVELS } from '../runtime/device/quality-store.js';

const tick = () => new Promise(resolve => setImmediate(resolve));

function storage() {
  const box = new Map();
  return {
    getItem: key => box.get(key) ?? null,
    setItem: (key, value) => box.set(key, String(value)),
    removeItem: key => box.delete(key),
  };
}

// A device on which each preset costs so many milliseconds a frame, and the page on it. `run(seconds)` draws frames as such a
// device would, at sixty a second at most.
function device({
  costs,
  opens = 'medium',
  browser = { localStorage: storage(), sessionStorage: storage() },
  prepare,
  mayChange,
  page = null,
  reads = cost => cost, // what the timed frame shows of a preset's cost
}) {
  const state = { quality: null },
    applied = [],
    byItself = [];
  let now = performance.now(),
    free = 0;
  const fit = createQualityFit({
    state,
    post: { on: true },
    store: createQualityStore('w', { storage: browser }),
    deviceQuality: () => opens,
    applyQuality(name, options) {
      state.quality = name;
      applied.push(name);
      byItself.push(!!options?.byItself);
    },
    warmShaders() {},
    emit() {},
    noteLog() {},
    cardBlocks: () => true,
    cardDone: () => Promise.resolve({ at: (free += reads(costs[state.quality])) }),
    adaptiveResolution: false,
    mayChange,
    page,
  });
  fit.startQuality();
  return {
    applied,
    byItself,
    browser,
    costs,
    fit,
    state,
    async run(seconds, until = () => false) {
      const from = now;
      for (let frame = 0; now - from < seconds * 1000 && !until(); frame++) {
        now += Math.max(1000 / 60, costs[state.quality]);
        const timed = fit.probeDue(now);
        if (timed) fit.probed(now);
        if (timed || frame % 20 === 0) await tick(); // the card's answer
      }
      return (now - from) / 1000;
    },
  };
}

test('opened fresh it follows the device, from the preset guessed for it', () => {
  const { fit, state } = device({ costs: { low: 5, medium: 8, high: 12 } });
  assert.equal(fit.chosenQuality(), null);
  assert.equal(state.quality, 'medium');
  assert.equal(fit.suggestedQuality(), 'medium');
});

test('slow frames step the preset down within ten seconds, one step at a time', async () => {
  const page = device({ costs: { low: 9, medium: 24, high: 40 }, opens: 'high' });
  const took = await page.run(30, () => page.state.quality !== 'high');
  assert.equal(page.state.quality, 'medium');
  assert.ok(took <= 10, `stepped down after ${took} s`);
  await page.run(30, () => page.state.quality !== 'medium');
  assert.equal(page.state.quality, 'low');
});

test('room steps it up as far as the device holds, and it stays there', async () => {
  const page = device({ costs: { low: 4, medium: 6, high: 11 }, opens: 'low' });
  await page.run(180);
  assert.deepEqual(page.applied, ['low', 'medium', 'high']);
  assert.deepEqual(page.byItself, [false, true, true], 'the world is told that the page took them');
  page.fit.chooseQuality('low');
  assert.equal(page.byItself.at(-1), false);
});

test('the next page opens on the lowest preset only where its figures did not do', async () => {
  const enough = device({ costs: { low: 9, medium: 24, high: 40 } });
  await enough.run(60);
  assert.deepEqual(enough.applied, ['medium', 'low']);
  assert.equal(device({ costs: enough.costs, browser: enough.browser }).state.quality, 'medium');
  const short = device({ costs: { low: 20, medium: 30, high: 40 } });
  await short.run(60);
  assert.deepEqual(short.applied, ['medium', 'low'], 'this page is left as it is');
  assert.equal(device({ costs: short.costs, browser: short.browser }).state.quality, 'low');
});

test('a preset that did not hold is not tried again until it would', async () => {
  const page = device({ costs: { low: 5, medium: 10, high: 25 } });
  await page.run(1800);
  assert.deepEqual(page.applied, ['medium', 'high', 'medium'], 'half an hour in the same place: tried once');
  Object.assign(page.costs, { medium: 5, high: 12.5 });
  await page.run(700, () => page.state.quality === 'high');
  assert.equal(page.state.quality, 'high', 'a lighter place: tried again');
  await page.run(600);
  assert.equal(page.applied.length, 4);
});

test('a passing load costs the picture no longer than it lasts', async () => {
  const costs = { low: 5, medium: 8, high: 12 },
    page = device({ costs, opens: 'high' });
  await page.run(60);
  Object.assign(costs, { low: 15, medium: 24, high: 36 });
  await page.run(30);
  assert.equal(page.state.quality, 'low');
  Object.assign(costs, { low: 5, medium: 8, high: 12 });
  const took = await page.run(200, () => page.state.quality === 'high');
  assert.ok(took < 100, `back after ${took} s`);
});

test('a load that ends just as the preset steps down does not make that preset look dear', async () => {
  const free = { low: 3, medium: 5, high: 9 },
    busy = { low: 60, medium: 90, high: 150 };
  for (const before of [40, 0]) {
    const costs = { ...(before ? free : busy) },
      page = device({ costs, opens: 'high' });
    await page.run(before);
    Object.assign(costs, busy);
    await page.run(30, () => page.state.quality === 'medium');
    Object.assign(costs, free);
    const took = await page.run(600, () => page.state.quality === 'high'),
      longest = before ? 40 : 240; // one that never held here is left alone for longer
    assert.ok(took < longest, `after ${before} s of holding: back after ${took} s`);
    await page.run(300);
    assert.deepEqual(page.applied, ['high', 'medium', 'high']);
  }
});

test('through two steps down as a load ends it comes all the way up again', async () => {
  const costs = { low: 3, medium: 5, high: 9 },
    page = device({ costs, opens: 'high' });
  await page.run(40);
  Object.assign(costs, { low: 60, medium: 90, high: 150 });
  await page.run(60, () => page.state.quality === 'low');
  Object.assign(costs, { low: 3, medium: 5, high: 9 });
  const took = await page.run(600, () => page.state.quality === 'high');
  assert.ok(took < 120, `back after ${took} s`);
});

test('a load that even the lowest preset could not hold keeps the others away no longer than any other', async () => {
  const page = device({ costs: { low: 18, medium: 30, high: 66 }, opens: 'high' });
  await page.run(60);
  assert.equal(page.state.quality, 'low');
  Object.assign(page.costs, { low: 3, medium: 5, high: 11 });
  const took = await page.run(200, () => page.state.quality === 'high');
  assert.ok(took < 60, `up again after ${took} s`);
});

test('a device that never held a preset tries it in vain once', async () => {
  const page = device({ costs: { low: 5, medium: 10, high: 25 }, opens: 'high' });
  await page.run(3600);
  assert.deepEqual(page.applied, ['high', 'medium', 'high', 'medium']);
});

// A card that lowers its clock when it has little to do: no frame seems to take less than most of a sixtieth of a second.
const lazy = cost => Math.max(cost, 15);

test('a card that slows down when it has little to do brings the picture back after a load all the same', async () => {
  const costs = { low: 7, medium: 8, high: 9 },
    page = device({ costs, opens: 'high', reads: lazy });
  await page.run(60);
  Object.assign(costs, { low: 24, medium: 28, high: 31 });
  await page.run(40);
  assert.equal(page.state.quality, 'low');
  Object.assign(costs, { low: 7, medium: 8, high: 9 });
  const took = await page.run(300, () => page.state.quality === 'high');
  assert.ok(took < 60, `back after ${took} s`);
  await page.run(1800);
  assert.deepEqual(page.applied, ['high', 'medium', 'low', 'medium', 'high']);
});

test('a preset just out of reach of such a card is tried ever more seldom', async () => {
  const page = device({ costs: { low: 9, medium: 14, high: 19 }, opens: 'high', reads: lazy });
  await page.run(3600);
  const trials = page.applied.filter(name => name === 'high').length - 1;
  assert.ok(trials >= 1 && trials <= 8, `${trials} trials in an hour`);
});

test('a preset far out of its reach, or never had and not guessed for the device, is not tried without room', async () => {
  const far = device({ costs: { low: 9, medium: 14, high: 40 }, opens: 'high', reads: lazy });
  await far.run(170);
  assert.deepEqual(far.applied, ['high', 'medium']);
  const phone = device({ costs: { low: 9, medium: 14, high: 19 }, reads: lazy });
  await phone.run(3600);
  assert.deepEqual(phone.applied, ['medium']);
});

test('nothing changes and nothing counts while no change may be seen', async () => {
  let film = true;
  const page = device({ costs: { low: 5, medium: 30, high: 40 }, mayChange: () => !film });
  await page.run(60);
  assert.deepEqual(page.applied, ['medium']);
  film = false;
  const took = await page.run(30, () => page.state.quality === 'low');
  assert.ok(took > 3 && took <= 10, `stepped down ${took} s after`);
});

test('a page lost on a preset above the one guessed for it is not brought there again', async () => {
  const costs = { low: 4, medium: 6, high: 11 },
    page = Object.assign(new EventTarget(), { visibilityState: 'visible' }),
    first = device({ costs, page });
  await first.run(60);
  assert.equal(first.state.quality, 'high');

  // hidden, as a phone does before it puts a page away: the next page may try again
  page.visibilityState = 'hidden';
  page.dispatchEvent(new Event('visibilitychange'));
  const second = device({ costs, browser: first.browser });
  await second.run(60);
  assert.equal(second.state.quality, 'high');

  // lost while it was shown
  const third = device({ costs, browser: first.browser });
  await third.run(300);
  assert.deepEqual(third.applied, ['medium']);
  assert.equal(third.state.quality, 'medium');
  third.fit.chooseQuality('high');
  assert.equal(third.state.quality, 'high', 'a pick by hand is the visitor’s own');
  assert.deepEqual(LEVELS, ['low', 'medium', 'high']);
});

test('a frame that stops or restarts the fitting while it is timed gives no verdict and throws nothing', async () => {
  const { fit, applied } = device({ costs: { low: 5, medium: 8, high: 12 } });
  for (const during of [() => fit.settleQuality(), () => fit.holdQuality(true), () => fit.holdQuality(false)]) {
    let now = performance.now() + 60000;
    while (!fit.probeDue((now += 1000)) && now < performance.now() + 90000);
    during();
    assert.doesNotThrow(() => fit.probed(now));
    await tick();
  }
  assert.deepEqual(applied, ['medium']);
});
