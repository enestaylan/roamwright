// Preloaded into a lane's measurement on a shared Mac (remote-runner.sh, node --require): while the tool counts frames the
// other runs there are held (hush.cjs), and while it loads a page, or has none open, they go on. So a measurement needs no
// empty Mac and keeps nobody out. It patches Playwright, whoever asks for it:
//   loading   from a launch, a new page, goto, reload or the driver's enter until the first wait after it has ended;
//   counting  from the next thing asked of the page until it loads another or closes.
// What was asked last is read before the others go on, once a stretch has lasted LONG_MS; they then have BREATH_MS before the
// next. A stretch lasts hush.cjs's MOST_S at most: beyond that they go on beside it, and that is said, since its numbers are
// not to be trusted. None begins while a gate is on the Mac, and one that meets a gate ends: a gate waits for no lane.
// A tool that times the loading itself, or counts for longer at a time, holds the Mac alone: it runs without RUNNER_COUNTS.
'use strict';
const { existsSync, readdirSync, readFileSync } = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const { MOST_S, hush } = require('./hush.cjs');

const SETTLE_MS = 250; // what the held runs had given the graphics card already
const LONG_MS = 10_000;
const BREATH_MS = 5_000; // a third of the time at least: a page they load has 30 s to answer
const LOADS = ['goto', 'reload', 'setContent', 'goBack', 'goForward'];
const READS = ['evaluate', 'evaluateHandle', '$eval', '$$eval'];
const WAITS = ['waitForFunction', 'waitForSelector', 'waitForLoadState', 'waitForURL'];
const OTHERS = ['click', 'waitForTimeout', 'waitForEvent'];
const LOADING = Symbol.for('roamwright.loading'); // set while the driver's enter runs (page-driver.cjs)

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/** Whether a gate is on this Mac: a live holder in turn-gate/ (turns.sh). */
function gateThere(work) {
  const folder = path.join(work, 'turn-gate');
  for (const name of existsSync(folder) ? readdirSync(folder) : [])
    try {
      process.kill(parseInt(readFileSync(path.join(folder, name), 'utf8'), 10), 0);
      return true;
    } catch {
      // it has ended
    }
  return false;
}

/**
 * The stretches of one run in which it alone works.
 *
 * @param {string} work The runners' work folder.
 * @param {object} [options]
 * @returns {{ begin: () => Promise<void>, end: () => void, read: () => void, said: () => string }} `read` ends a stretch that
 *   has lasted long enough.
 */
function stretches(
  work,
  { hold = hush, gate = gateThere, say = console.error, settleMs = SETTLE_MS, longMs = LONG_MS, breathMs = BREATH_MS } = {},
) {
  let at = null; // the stretch at work: { ready, letGo, since }
  let breathes = 0; // until when the others go on after a long one
  let count = 0,
    alone = 0,
    beside = 0;
  const end = () => {
    const last = at;
    at = null;
    clearInterval(last?.meets);
    if (!last?.letGo) return;
    const { seconds } = last.letGo();
    count++;
    alone += seconds;
    if (seconds >= MOST_S)
      say(
        `counting: the others went on after ${MOST_S} s of ${seconds.toFixed(0)}: its numbers are noisier (M5_KIND=measure holds the Mac alone)`,
      );
  };
  const begin = () => {
    if (at) return at.ready;
    const mine = (at = {});
    mine.ready = (async () => {
      if (breathes > Date.now()) await sleep(breathes - Date.now());
      if (at !== mine) return;
      if (gate(work)) {
        if (!beside++) say('counting: a gate is on the Mac: counted beside its runs');
        at = null;
        return;
      }
      const letGo = await hold(work);
      if (at !== mine) return void letGo();
      mine.since = Date.now();
      mine.letGo = letGo;
      mine.meets = setInterval(() => at === mine && gate(work) && end(), 500);
      mine.meets.unref();
      await sleep(settleMs);
    })();
    return mine.ready;
  };
  const read = () => {
    if (!at?.letGo || Date.now() - at.since < longMs) return;
    end();
    breathes = Date.now() + breathMs;
  };
  const said = () =>
    count + beside
      ? `counting: alone for ${alone.toFixed(1)} s in ${count} stretch(es)${beside ? `, ${beside} beside a gate` : ''}`
      : 'counting: it asked no page of Playwright, so nothing was held while it counted: M5_KIND=measure holds the Mac alone';
  return { begin, end, read, said };
}

/** Patches a Playwright browser type's pages to tell `parts` when they load and when they are asked. */
function watchPages(browserType, parts) {
  const wrap = (object, name, around) => {
    const was = object[name];
    if (typeof was === 'function') object[name] = around(was.bind(object));
  };
  const loads =
    was =>
    (...args) => {
      parts.end();
      return was(...args);
    };
  const page = one => {
    let loading = true; // nothing is on it yet
    let opened = false;
    for (const name of LOADS)
      wrap(one, name, was => async (...args) => {
        parts.end();
        loading = true;
        try {
          return await was(...args);
        } finally {
          opened = true;
        }
      });
    const asks = (name, after) =>
      wrap(one, name, was => async (...args) => {
        if (!opened || globalThis[LOADING]) return was(...args);
        const waits = loading && WAITS.includes(name);
        if (!waits) {
          loading = false;
          await parts.begin();
        }
        try {
          return await was(...args);
        } finally {
          loading = false;
          after?.();
        }
      });
    for (const name of READS) asks(name, parts.read);
    for (const name of [...WAITS, ...OTHERS]) asks(name);
    wrap(one, 'close', loads);
    return one;
  };
  const makes = (object, name, made) =>
    wrap(
      object,
      name,
      was =>
        async (...args) => (parts.end(), made(await was(...args))),
    );
  const context = one => {
    makes(one, 'newPage', page);
    wrap(one, 'close', loads);
    return one;
  };
  const browser = one => {
    makes(one, 'newPage', page);
    makes(one, 'newContext', context);
    wrap(one, 'close', loads);
    return one;
  };
  makes(browserType, 'launch', browser);
  makes(browserType, 'launchPersistentContext', context);
}

module.exports = { LOADING, gateThere, stretches, watchPages };

if (process.env.ROAMWRIGHT_COUNTS) {
  const parts = stretches(process.env.ROAMWRIGHT_COUNTS);
  const watched = new WeakSet();
  const load = Module._load;
  Module._load = function (...args) {
    const got = load.apply(this, args);
    const type = /playwright/.test(args[0]) && got?.chromium;
    if (type && !watched.has(type)) {
      watched.add(type);
      watchPages(type, parts);
    }
    return got;
  };
  process.on('exit', () => {
    parts.end();
    console.error(parts.said());
  });
}
