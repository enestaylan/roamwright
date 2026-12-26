/**
 * Whether a visitor always sees that something loads. It plays arrivals (by the title, by an address, by a crossing, into a room, a panel or a
 * scene), looks at the page every 200 ms and names each stretch over `--max-gap` ms in which something was awaited and the bar with its
 * words was not there, in which the bar lay over a place already shown, or in which its count went back ("7 of 9", then "1 of 2").
 *
 *   npx roamwright tool loading-gaps [<address> ...] [--phone] [--gate] [--only=a,b] [--part=1/4] [--back] [--tries=1] [--at-once=2]
 *     [--max-gap=300] [--fps=2] [--require-step] [--sample=8 --seed=<word> [--reached=wiki,graph]] [--prefix=desk] [--stills=<dir>]
 *     [--json=<file>] [--phone-script=<file>]
 *
 * With `--gate` a fault fails the run. One over the limit is then tried twice more and fails only when each try is over it: a busy machine
 * only ever adds to a wait, so one short try clears it, and the check can run beside others. A count that went back is a fault on any
 * machine, and is not tried again. `--fps=2` lets the page draw only twice a second, as a phone may while a land's first pictures are made.
 * `--part=2/4` plays every fourth arrival from the second, and `--back` takes them from the last: two machines share a list by the
 * lines `judged <arrival>`. `--sample=8` plays eight: first those with a `--reached` word in their name (what a change can reach), then
 * others drawn by `--seed`, the same ones on every machine. `--phone-script` writes the watching script for the simulator (`ios-sim.sh`).
 *
 * A world tells its own arrivals as rows (`Arrival`); without them the title's button and the addresses named are played.
 * @module
 */
'use strict';
const files = require('node:fs');
const path = require('node:path');
const { drawSome } = require('./draw-some.cjs');
const { SAMPLE_MS, analyzeTimeline, formatTable, phoneScript, readPageSample } = require('./loading-judge.cjs');
const { phoneContextOptions } = require('./stills.cjs');

/**
 * @typedef {object} Step One thing asked of the page, and what is shown when it is done. One of `open`, `click` and `act` says what is asked.
 * @property {string} [name] As the arrival's, where that has one step.
 * @property {(page: object) => Promise<void>} [ready] What is done before, unwatched.
 * @property {string} [open] An address the page is loaded at.
 * @property {string} [click] The selector of what is pressed.
 * @property {(arg: unknown) => void} [act] What is called in the page, with `arg`.
 * @property {unknown} [arg]
 * @property {'play' | { space?: string, scene?: string | true, panel?: string }} shown The visitor stands in the world, in this space of it, sees this
 *   scene (or any), or has this panel open.
 * @property {number} [after=0] Milliseconds before that can be, where the page looks the same at first.
 * @property {number} [stay=1200] Milliseconds watched after it, for a bar that stays too long.
 */
/**
 * @typedef {Step & { name: string, warm?: boolean, fps?: number, from?: string, titled?: string, steps?: Step[], withhold?: string, watch?: number }} Arrival
 *   A step, or several one after another (`steps`). `warm`: in a browser that has been here. `from`: the address stood at first; '' is the title,
 *   and `titled` a selector of what must have come on it. `withhold`: a pattern of files that never come; the page is then watched for `watch` ms.
 */

const TITLE_MS = 60000,
  STAND_MS = 150000,
  STEP_MS = 120000,
  ANSWER_MS = 180, // less than the time between two samples
  MOST_STILLS = 10; // of a step, beside the first with the bar

// what is seen while one page goes and the next has not come
const BETWEEN_PAGES = {
  navigating: true,
  mode: 'booting',
  barShown: false,
  barText: '',
  barFailed: false,
  hasWords: false,
  hasStep: false,
  titleGone: false,
  curtainDown: false,
  panelId: null,
  panelLoading: null,
  space: null,
  sceneId: null,
  sceneReady: false,
  scenePreparing: false,
};

const safeSlug = name =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Whether a sample shows what a step ends in. */
function isShown(shown, s) {
  if (s.navigating) return false;
  if (shown.panel) return s.mode !== 'booting' && s.panelId === shown.panel && !s.panelLoading;
  if (s.curtainDown || s.scenePreparing) return false;
  if (shown.scene) return s.mode === 'scene' && s.sceneReady && (shown.scene === true || s.sceneId === shown.scene);
  return s.mode === 'play' && s.titleGone && !s.panelLoading && (!shown.space || s.space === shown.space);
}
/** Whether the page is still where it was before the step. */
function isBefore(shown, s) {
  if (shown.scene) return !s.sceneReady || (shown.scene !== true && s.sceneId !== shown.scene);
  return !!shown.space && s.space !== shown.space;
}

/** One look at the page, `t` ms after its step began. A page too busy to answer in time shows what it showed before (`last`). */
async function sampleOf(page, marks, last, t) {
  try {
    const sample = await Promise.race([
      page.evaluate(readPageSample, marks),
      new Promise((_, reject) => setTimeout(() => reject(new Error('eval-timeout')), ANSWER_MS)),
    ]);
    return { ...sample, t };
  } catch (error) {
    return last && String(error?.message || error) === 'eval-timeout' ? { ...last, t, busy: true } : { ...BETWEEN_PAGES, t };
  }
}

/** A still of what a sample saw; null when the page went away meanwhile. */
async function takeStill(page, file, { t, barShown, barText, mode }) {
  try {
    await Promise.race([
      page.screenshot({ path: file, type: 'jpeg', quality: 82 }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('shot-timeout')), 1200)),
    ]);
    return { file: path.basename(file), t, barShown, barText, mode };
  } catch {
    return null;
  }
}

/** Takes one step while sampling the page until it is done, and a while longer. */
async function playStep(page, step, { driver, marks, stills, prefix, limits, withheld = 0 }) {
  const { name, shown, after = 0, arg = null } = step,
    postMs = withheld ? 0 : (step.stay ?? 1200),
    timeoutMs = withheld ? withheld + 3000 : STEP_MS,
    isDone = (s, ms) => (withheld ? ms >= withheld : ms > after && isShown(shown, s)),
    begin = () => {
      if (step.open !== undefined) return page.goto(driver.routeUrl(step.open), { waitUntil: 'commit' });
      return step.click ? page.click(step.click) : page.evaluate(step.act, arg);
    };
  const samples = [];
  const taken = [];
  let lastKey = '';
  let barShot = false;
  let doneAt = null;
  let triggerErr = null;
  let triggerDone = false;

  const takeSample = async clock0 => {
    const t = Date.now() - clock0;
    const sample = await sampleOf(page, marks, samples.at(-1), t);
    samples.push(sample);

    const key = `${sample.mode}|${sample.barShown}|${sample.barText}|${sample.curtainDown}|${sample.panelId}|${sample.panelLoading}|${sample.sceneReady}`;
    const firstBar = !barShot && sample.barShown && sample.hasWords;
    if (stills && (firstBar || (key !== lastKey && taken.length < MOST_STILLS))) {
      const tag = firstBar ? 'bar' : `s${String(taken.length).padStart(2, '0')}`;
      const still = await takeStill(page, path.join(stills, `${prefix}-${safeSlug(name)}-${tag}.jpg`), sample);
      if (still) taken.push(still);
      if (still && firstBar) barShot = true;
    }
    lastKey = key;
    return sample;
  };

  // For fresh page.goto arrivals (starting from about:blank), start t0 once the target document commits so we measure
  // from the page's own first frame rather than Playwright's about:blank IPC latency.
  const triggerPromise = Promise.resolve()
    .then(begin)
    .catch(err => {
      triggerErr = err;
    })
    .finally(() => {
      triggerDone = true;
    });
  if (step.open !== undefined) {
    await triggerPromise;
    // Wait until HTML + render-blocking stylesheet + inline boot script finish parsing (first painted frame),
    // without waiting for deferred module scripts (so missing/stalled main.js is still sampled from frame 0).
    await page.waitForFunction(() => document.readyState !== 'loading', null, { timeout: 1000 }).catch(() => {});
  }
  const startClock = Date.now();

  while (Date.now() - startClock < timeoutMs) {
    const tickStart = Date.now();
    const s = await takeSample(startClock);
    if (triggerDone && !doneAt && isDone(s, Date.now() - startClock)) {
      doneAt = Date.now();
    }
    if (doneAt && Date.now() - doneAt >= postMs) break;
    const wait = Math.max(10, SAMPLE_MS - (Date.now() - tickStart));
    await new Promise(r => setTimeout(r, wait));
  }
  await triggerPromise;

  const analysis = analyzeTimeline(samples, {
    ...limits,
    scriptMissing: !!withheld,
    expectLoading: withheld ? undefined : s => isBefore(shown, s),
  });
  return {
    name,
    ok: !triggerErr && !!doneAt && analysis.gaps.length + analysis.overstays.length + analysis.falls.length === 0,
    timedOut: !doneAt,
    triggerError: triggerErr ? String(triggerErr.message || triggerErr).slice(0, 200) : null,
    ...analysis,
    stills: taken,
    sampleCount: samples.length,
    samples,
  };
}

/** Waits, unwatched, until the visitor stands at an address and nothing loads any more; at '' until the title offers its ways. */
async function standAt(page, address, { driver, titled = null }) {
  await page.goto(driver.routeUrl(address), { waitUntil: 'domcontentloaded' });
  if (address) {
    await page.waitForFunction(
      name => {
        const world = window[name],
          part = id => document.getElementById(id),
          fade = part('fade');
        return (
          world?.state?.mode === 'play' &&
          part('title')?.hidden &&
          fade?.style.opacity !== '1' &&
          parseFloat(getComputedStyle(fade).opacity || '0') < 0.05 &&
          part('load')?.hidden &&
          !world.director?.preparing
        );
      },
      driver.debug,
      { timeout: STAND_MS },
    );
    return page.waitForTimeout(400);
  }
  await page.waitForFunction(
    ([name, wanted]) => window[name]?.state?.mode === 'choosing' && (!wanted || !document.querySelector(wanted)?.hidden),
    [driver.debug, titled],
    { timeout: TITLE_MS },
  );
  return page.waitForTimeout(300);
}

/** Plays an arrival in a page of its own: what the judge says of each of its steps. */
async function playArrival(context, arrival, how) {
  const page = await context.newPage(),
    { steps = [arrival], from, titled, withhold, watch } = arrival,
    held = [],
    said = [];
  try {
    if (withhold) await page.route(withhold, route => held.push(route));
    if (from !== undefined) await standAt(page, from, { ...how, titled });
    for (const step of steps) {
      await step.ready?.(page);
      said.push(await playStep(page, { name: arrival.name, ...step }, { ...how, withheld: withhold ? watch : 0 }));
    }
    return said;
  } finally {
    for (const route of held) await route.abort().catch(() => {});
    await page.close();
  }
}

/** The arrivals of a world that names none: the first button of its title, and the addresses in the words. */
const plainArrivals = argv => [
  { name: 'title-button', from: '', titled: '#t-enter', fps: 2, click: '#start', shown: 'play' },
  ...argv.filter(word => !word.startsWith('--')).map(open => ({ name: safeSlug(open), open, shown: 'play' })),
];

const faultOf = item => {
  if (item.falls.length) return `the count fell back: ${item.falls.map(f => `"${f.from}" then "${f.to}"`).join(', ')}`;
  if (item.gaps.length) return `gaps: ${item.gaps.map(g => `${g.ms}ms(${g.why})`).join(', ')}`;
  if (item.overstays.length) return `overstays: ${item.overstays.map(o => `${o.ms}ms(${o.mode})`).join(', ')}`;
  return item.timedOut ? 'TIMEOUT' : `${item.totalMs}ms`;
};

/**
 * Plays the arrivals and prints what was found.
 *
 * @param {object} driver The page driver (`createPageDriver`).
 * @param {object} [options]
 * @param {string[]} [options.argv] The words, as the head of this module says.
 * @param {Arrival[] | ((browser: object) => Promise<Arrival[]>)} [options.arrivals] The world's own.
 * @param {string[]} [options.slowest] The names of those that take longest: they come last, so that a second machine, which takes the list from
 *   its end (`--back`), has them first.
 * @param {string} [options.waiting] What the world's wiki says until it is there.
 * @returns {Promise<boolean>} False only with `--gate`, when an arrival has a fault.
 */
async function runLoadingGaps(driver, { argv = process.argv.slice(2), arrivals = plainArrivals(argv), slowest = [], waiting = '' } = {}) {
  const flag = name => argv.find(word => word.startsWith(`--${name}=`))?.slice(name.length + 3) || '',
    has = name => argv.includes(`--${name}`),
    list = name => flag(name).split(',').map(word => word.trim()).filter(Boolean), // prettier-ignore
    phone = has('phone'),
    gate = has('gate'),
    prefix = flag('prefix') || (phone ? 'phone' : 'desk'),
    maxGapMs = Number(flag('max-gap') || 300),
    tries = Number(flag('tries')) || (gate ? 3 : 1),
    [part, parts] = (flag('part') || '1/1').split('/').map(Number),
    out = named => path.resolve(driver.OUT, named),
    marks = { contract: driver.debug, waiting };
  if (!(part >= 1 && part <= parts)) throw new Error(`--part=${flag('part')}: give the part and how many there are, as 2/4`);
  if (flag('phone-script')) {
    files.writeFileSync(flag('phone-script'), phoneScript(marks));
    console.log(`wrote simulator loading-gaps init script to ${flag('phone-script')}`);
    return true;
  }
  const stills = flag('stills') && out(flag('stills'));
  if (stills) files.mkdirSync(stills, { recursive: true });
  const how = { driver, marks, stills, prefix, limits: { maxGapMs, requireStep: has('require-step') || gate } };

  const browser = await driver.chromium.launch({ executablePath: driver.shell, ...driver.GPU });
  const contextOf = async fps => {
    const context = await browser.newContext(phone ? phoneContextOptions({ upright: false }) : { viewport: { width: 1280, height: 800 } });
    await driver.applyStorage(context, { muted: '1' });
    if (fps)
      await context.addInitScript(fps => {
        const draw = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = run => setTimeout(() => draw(run), 1000 / fps);
      }, fps);
    return context;
  };
  const results = [];
  let warm = null;
  try {
    const all = typeof arrivals === 'function' ? await arrivals(browser) : arrivals,
      only = list('only'),
      drawn = only.length
        ? all.filter(({ name }) => only.some(word => name.includes(word)))
        : drawSome(all, { many: Number(flag('sample')), seed: flag('seed'), reached: list('reached') }),
      left = drawn.filter((_arrival, i) => i % parts === part - 1);
    console.log(`loading-gaps: running ${left.length} scenario(s) on ${prefix} (max gap ${maxGapMs} ms)...`);
    left.sort((one, other) => slowest.indexOf(one.name) - slowest.indexOf(other.name));
    if (has('back')) left.reverse();
    const judge = async arrival => {
      let said;
      for (let tried = 1; ; tried++) {
        const context = await (arrival.warm ? (warm ??= contextOf(Number(flag('fps')))) : contextOf(Number(flag('fps')) || arrival.fps));
        try {
          said = await playArrival(context, arrival, how);
        } finally {
          if (!arrival.warm) await context.close();
        }
        if (tried === tries || said.every(item => item.ok) || said.some(item => item.falls.length)) break;
        console.log(`  ${arrival.name}: over the limit on try ${tried}, once more`);
      }
      for (const item of said) console.log(`  [${item.ok ? 'PASS' : 'FAIL'}] ${item.name}: ${faultOf(item)}`);
      results.push(...said);
      console.log(`  judged ${arrival.name} ${said.every(item => item.ok) ? 'passed' : 'over'}`);
    };
    const inTurn = async () => {
      while (left.length) await judge(left.shift());
    };
    await Promise.all(Array.from({ length: Number(flag('at-once')) || 1 }, inTurn));
  } finally {
    if (warm) await (await warm).close();
    await driver.closeBrowser(browser);
  }

  console.log(`\n${formatTable(results, { prefix, maxGapMs })}\n`);
  if (flag('json')) {
    const file = out(flag('json'));
    files.mkdirSync(path.dirname(file), { recursive: true });
    files.writeFileSync(file, JSON.stringify({ prefix, maxGapMs, results }, null, 2));
  }
  const failed = results.filter(item => !item.ok);
  if (!failed.length) {
    console.log(`SUMMARY: PASS — all ${results.length} arrival(s) stayed within ${maxGapMs} ms with no overstay.`);
    return true;
  }
  console.log(`SUMMARY: ${failed.length} of ${results.length} arrival(s) had gaps/overstays > ${maxGapMs} ms, or a count that fell back:`);
  for (const { name } of failed) console.log(`  FAIL ${name}`);
  return !gate;
}

module.exports = { runLoadingGaps };
