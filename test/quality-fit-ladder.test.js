import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createQualityFit } from '../runtime/device/quality-fit.js';
import { createQualityLadder } from '../runtime/device/quality-ladder.js';
import { createQualityStore, presetOf } from '../runtime/device/quality-store.js';

const answered = () => new Promise(resolve => setImmediate(resolve));
function storage() {
  const box = new Map();
  return { getItem: key => box.get(key) ?? null, setItem: (key, value) => box.set(key, String(value)), removeItem: key => box.delete(key) };
}

// Six parts, each with one step down: what it costs the card and the script of the phone below when it is full.
const PARTS = {
  mirror: [3, 0.2, 0.5],
  air: [2, 0.1, 0.6],
  crowd: [0.4, 2, 1.5],
  shadow: [0.5, 2, 2],
  grass: [1, 1, 4],
  trees: [2, 0.5, 9],
};
const LEAST = { card: 5, script: 3 };
const steps = Object.entries(PARTS).map(([name, [card, script, loss]]) => ({
  name,
  settings: [{ [name]: 1 }, { [name]: 0 }],
  down: [{ card, script, loss, memory: 10 }],
}));
let clock = 1000; // of every page

/** A phone on which the parts cost so many times what they were measured at, and a page on it; `run(seconds)` draws its frames. */
function phone(
  t,
  {
    slower = { card: 1, script: 1 },
    browser = { localStorage: storage(), sessionStorage: storage() },
    isUnseen,
    mayRise,
    idle,
    opensWithin,
    reads = cost => cost, // what the timed frame shows of the card's time
  } = {},
) {
  const ladder = createQualityLadder({ steps, frame: LEAST, opensWithin }),
    state = { quality: null },
    levels = [];
  let figures = null;
  const least = ladder.figuresOf('medium'),
    page = { isAllDear: false, isMediumDear: false }; // under some loads nothing is gained before the preset itself, or before the one below
  t.mock.method(performance, 'now', () => clock);
  const idles = idle?.() ?? [];
  const costOf = (side, at) => {
    const share = state.quality === 'low' ? 0.5 : 1;
    return (
      share *
      slower[side] *
      (LEAST[side] +
        Object.entries(PARTS).reduce(
          (sum, [name, costs]) =>
            sum +
            ((figures[name] || (page.isAllDear && (page.isMediumDear || figures !== least))) && !idles.includes(name) ? costs[at] : 0),
          0,
        ))
    );
  };
  let card = 0,
    lateFrames = 0;
  const fit = createQualityFit({
    state,
    post: { on: true },
    store: createQualityStore('w', { storage: browser, levels: ladder.names, device: { aim: 'performance' } }),
    ladder,
    idle,
    isUnseen,
    mayRise,
    deviceQuality: () => 'medium',
    applyQuality(level) {
      state.quality = presetOf(level);
      figures = level.includes('+') || level === 'high' ? ladder.figuresOf(level) : least;
      levels.push(level);
    },
    warmShaders() {},
    emit() {},
    noteLog() {},
    cardBlocks: () => false,
    cardDone: () => Promise.resolve({ at: clock + card, prompt: true }),
    adaptiveResolution: false,
    page: null,
  });
  fit.startQuality();
  return Object.assign(page, {
    browser,
    fit,
    ladder,
    levels,
    slower,
    state,
    async run(seconds, until = () => false) {
      const began = clock;
      while (clock - began < seconds * 1000 && !until()) {
        const now = clock,
          script = costOf('script', 1);
        card = 0;
        const timed = fit.probeDue(now);
        if (timed) {
          clock = now + script;
          card = Math.max(0, reads(costOf('card', 0)) - script);
          fit.probed(now);
          await answered();
        }
        clock = now + Math.max(1000 / 60, script, costOf('card', 0));
        if (clock - now > 17) lateFrames++;
      }
      return (clock - began) / 1000;
    },
    drawn: name => figures[name],
    late: () => lateFrames, // the frames shown late since the page opened
  });
}

test('a phone with room gets its picture back one step at a time, to the top', async t => {
  const { fit, ladder, levels, run, state } = phone(t);
  await run(240);
  assert.deepEqual(levels, ladder.orders.card.slice(1));
  assert.equal(state.quality, 'high');
  assert.equal(fit.levelNow(), 'high');
});

test('a phone with some room keeps the levels it holds, and gave up first what is hardly seen', async t => {
  const page = phone(t, { slower: { card: 1.35, script: 1 } });
  await page.run(900);
  assert.equal(page.state.quality, 'medium', 'to a visitor it is still that preset');
  assert.equal(page.fit.suggestedQuality(), 'medium');
  assert.equal(page.drawn('trees'), 1);
  assert.equal(page.drawn('mirror'), 0);
  assert.ok(page.levels.length < 20, `it does not swing: ${page.levels}`);
});

test('a card grown slow is met within ten seconds, at once by as many steps as it takes', async t => {
  const page = phone(t);
  await page.run(240);
  page.slower.card = 1.7;
  const before = page.levels.length,
    took = await page.run(30, () => page.levels.length > before);
  assert.ok(took <= 10, `after ${took} s`);
  await page.run(8);
  assert.equal(page.levels.length, before + 1, 'and one change is enough');
  assert.ok(page.slower.card * 9 < 16.7 && page.drawn('trees'));
});

test('after a busy moment the picture is whole again within fifty seconds, and a load that comes and goes does not make it swing', async t => {
  const page = phone(t);
  await page.run(240);
  page.slower.card = 2.3;
  await page.run(20);
  assert.ok(page.levels.includes('medium+card1') && page.fit.levelNow() !== 'high');
  page.slower.card = 1;
  const took = await page.run(240, () => page.fit.levelNow() === 'high');
  assert.ok(took <= 50, `after ${took} s`);

  const before = page.levels.length;
  for (let i = 0; i < 10; i++) {
    page.slower.card = 1.7;
    await page.run(20);
    page.slower.card = 1;
    await page.run(20);
  }
  assert.ok(page.levels.length - before < 30, `${page.levels.length - before} changes in 400 s`);
});

test('a slow script gives up what the script does first', async t => {
  const page = phone(t);
  await page.run(240);
  Object.assign(page.slower, { card: 0.8, script: 2.2 });
  await page.run(15);
  assert.ok(page.fit.levelNow().startsWith('medium+script'), page.fit.levelNow());
  assert.equal(page.drawn('air'), 1, 'what only the card pays for stays');
  assert.equal(page.drawn('crowd'), 0);
});

test('a step with nothing to give up here is no answer to a slow frame', async t => {
  const page = phone(t, { slower: { card: 1.4, script: 1 }, idle: () => ['mirror'] });
  await page.run(240);
  page.slower.card = 1.75;
  const before = page.levels.length;
  await page.run(9);
  assert.equal(page.levels.length, before + 1);
  assert.equal(page.drawn('air'), 0);
});

test('more is drawn only while nobody sees it come, and less waits a second at most', async t => {
  let turns = false;
  const page = phone(t, { isUnseen: () => turns });
  await page.run(60);
  assert.deepEqual(page.levels, ['medium']);
  turns = true;
  await page.run(240);
  assert.equal(page.state.quality, 'high');
  turns = false;
  page.slower.card = 1.7;
  assert.ok((await page.run(30, () => page.state.quality !== 'high')) <= 10);
});

// A page in another tab, once this one was left as pages are.
const next = (t, { browser }, options) => phone(t, { ...options, browser: { ...browser, sessionStorage: storage() } });
test('the next page opens on what has held for a minute, within the memory it may take, and never below the preset for phones', async t => {
  const first = phone(t);
  await first.run(30);
  assert.equal(next(t, first).levels[0], 'medium', 'nothing has held for long yet');
  await first.run(300);
  assert.equal(next(t, first).levels[0], 'high');
  assert.equal(next(t, first, { opensWithin: 30 }).levels[0], 'medium+card3');
  first.slower.card = 5;
  await first.run(120);
  assert.equal(first.state.quality, 'low');
  assert.equal(next(t, first).levels[0], 'medium');
});

test('a level chosen by hand stays, however slow it is', async t => {
  const page = phone(t);
  page.fit.chooseQuality('high');
  page.slower.card = 4;
  await page.run(120);
  assert.equal(page.fit.levelNow(), 'high');
  assert.equal(phone(t, { browser: page.browser, slower: { card: 4, script: 1 } }).levels[0], 'high');
});

const QUICKLY = 10, // seconds: sixty frames are back within so long of a load that some level holds
  AGAIN = 60; // and High within so long of its end
// What a card shows of its time: all of it; none of its room, for it lowers its clock; or, as a desk's at 3840 x 2160 was seen to, more than the
// time between two frames though each is in time, for they wait for each other in its queue.
const CARDS = {
  'shows its room': cost => cost,
  'lowers its clock': cost => Math.max(cost, 15),
  'has a queue': cost => (cost > 1000 / 60 ? cost : Math.max(cost, 19)),
};
const turns = () => clock % 4000 < 330; // the lens turns for a third of a second in every four
const atHigh = page => page.fit.levelNow() === 'high';
async function high(t, options) {
  const browser = { localStorage: storage(), sessionStorage: storage() };
  browser.localStorage.setItem('w:quality-fit', 'high'); // it held on the last visit
  const page = phone(t, { isUnseen: turns, browser, ...options });
  await page.run(70);
  assert.ok(atHigh(page));
  return page;
}

for (const [card, reads] of Object.entries(CARDS)) {
  test(`where the card ${card}: sixty at once under a steady load, and High soon after it, however often it came`, async t => {
    for (const load of [1.3, 1.6, 2.2, 3]) {
      const page = await high(t, { reads });
      page.slower.card = load;
      await page.run(QUICKLY);
      const late = page.late();
      await page.run(4);
      assert.equal(page.late(), late, `sixty within ten seconds of a load of ${load}`);
      page.slower.card = 1;
      const took = await page.run(400, () => atHigh(page));
      assert.ok(took <= AGAIN, `High ${took} s after a load of ${load}`);
    }
    const page = await high(t, { reads });
    for (let i = 0; i < 4; i++) {
      page.slower.card = 3;
      await page.run(15);
      page.slower.card = 1;
      await page.run(12);
    }
    const took = await page.run(400, () => atHigh(page));
    assert.ok(took <= AGAIN, `High ${took} s after the last of four loads`);
  });

  test(`where the card ${card}: a level that does not hold is tried seldom, and only while nobody looks`, async t => {
    const page = await high(t, { reads });
    page.slower.card = 1.6;
    await page.run(300);
    const settled = page.levels.length;
    await page.run(3000);
    const tries = (page.levels.length - settled) / 2;
    assert.ok(tries <= 17, `${tries} tries in fifty minutes`);
    assert.ok(settled < 24, `${settled} changes before`);
  });
}

// Recorded on a desk at 3840 x 2160 (a great city, each solid draw one and a half times): High 20.7 ms and 48 frames shown, the level reckoned
// to hold 20.9 ms and 44, Medium in time and read as 21.7 ms; with the load gone 17.8 to 20.5 ms were read, every frame in time.
test('a first guess that gains nothing is answered at once by the preset itself, and High comes back though the card shows no room', async t => {
  const page = await high(t, { reads: CARDS['has a queue'] }),
    before = page.levels.length;
  page.isAllDear = true;
  page.slower.card = 1.6;
  await page.run(QUICKLY);
  const late = page.late();
  await page.run(5);
  assert.equal(page.late(), late, 'sixty within ten seconds');
  assert.deepEqual([page.levels.length - before, page.fit.levelNow()], [2, 'medium']);
  page.isAllDear = false;
  page.slower.card = 1;
  const took = await page.run(400, () => atHigh(page));
  assert.ok(took <= AGAIN, `High after ${took} s`);
});

// Seen on the same desk: 50 to 55 frames a second on every level but the lowest.
test('a mild load that the lowest preset alone holds is answered within ten seconds too', async t => {
  const page = await high(t, { reads: CARDS['has a queue'] });
  Object.assign(page, { isAllDear: true, isMediumDear: true });
  page.slower.card = 1.32;
  await page.run(QUICKLY);
  const late = page.late();
  await page.run(5);
  assert.equal(page.late(), late, 'sixty within ten seconds');
  assert.equal(page.fit.levelNow(), 'low');
});

test('a load at the limit is answered though every third second is in time', async t => {
  const page = await high(t, { reads: CARDS['has a queue'] });
  page.isAllDear = true;
  let seconds = 0;
  for (; atHigh(page) && seconds < 60; seconds += 3.6) {
    page.slower.card = 1.32;
    await page.run(2.4);
    page.slower.card = 1;
    await page.run(1.2);
  }
  assert.ok(seconds <= 15, `after ${seconds} s`);
});

test('what one load took away comes back though nobody turns, but never while the world is drawn smaller', async t => {
  let sees = false,
    isWhole = true;
  const page = await high(t, { isUnseen: () => !sees, mayRise: () => isWhole });
  sees = true;
  page.slower.card = 1.6;
  await page.run(15);
  assert.ok(!atHigh(page));
  page.slower.card = 1;
  isWhole = false;
  const { length } = page.levels;
  await page.run(60);
  assert.equal(page.levels.length, length);
  isWhole = true;
  assert.ok((await page.run(100, () => atHigh(page))) <= 20);
});
