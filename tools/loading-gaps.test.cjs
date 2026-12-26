/** Whether a visitor always sees that something loads: the judge of samples, and arrivals played on a page made of them. */
'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { analyzeTimeline, formatTable } = require('./loading-judge.cjs');
const { runLoadingGaps } = require('./loading-gaps.cjs');

const loading = (barText, more) => ({
    mode: 'preparing',
    barShown: !!barText,
    barText,
    hasWords: !!barText,
    hasStep: /^\d/.test(barText),
    ...more,
  }),
  standing = more => ({ mode: 'play', titleGone: true, barShown: false, barText: '', space: 'valley', ...more }),
  timeline = samples => samples.map((sample, i) => ({ ...sample, t: i * 200 }));

test('a wait without the bar, a bar over the place, a bar without its step and a falling count are named', () => {
  const good = timeline([loading('1 of 2 · The hills'), loading('2 of 2 · The mill'), standing(), standing()]);
  assert.deepEqual(analyzeTimeline(good, { requireStep: true }), {
    gaps: [],
    overstays: [],
    noStepSpans: [],
    falls: [],
    barTexts: ['1 of 2 · The hills', '2 of 2 · The mill'],
    totalMs: 600, // prettier-ignore
  });
  const bare = analyzeTimeline(timeline([loading(''), loading(''), loading(''), standing()]));
  assert.deepEqual([bare.gaps[0].ms, bare.gaps[0].why], [600, 'preparing']);
  const left = { barShown: true, barText: '2 of 2 · The mill' };
  assert.equal(analyzeTimeline(timeline([standing(left), standing(left), standing(left), standing()])).overstays[0].ms, 600);
  const wordy = timeline([loading('The hills'), loading('The hills'), loading('The hills'), standing()]);
  assert.equal(analyzeTimeline(wordy).gaps.length, 0);
  assert.equal(analyzeTimeline(wordy, { requireStep: true }).gaps.length, 1);
  assert.equal(analyzeTimeline(wordy).noStepSpans[0].ms, 600);
  const back = timeline([loading('7 of 9 · The mill'), loading('1 of 2 · The mill'), standing(), loading('1 of 2 · The inn')]);
  assert.equal(analyzeTimeline(back).falls.length, 1, 'a count begins anew only once the visitor has stood somewhere');
  assert.match(formatTable([{ name: 'mill', ...bare }], { prefix: 'desk' }), /\| mill \| 600 \| 600 ms @0-600 \(preparing/);
});

/** A driver whose every page shows these samples one after another, the last one for ever, from each address on. */
function driverOf(shows, did = []) {
  const newPage = async () => {
    let samples = [];
    return {
      goto: async url => {
        did.push(url);
        samples = [...shows(url)];
      },
      click: async selector => {
        did.push(selector);
        samples = [...shows(selector)];
      },
      evaluate: async (run, arg) => {
        if (run.name === 'readPageSample') return samples.length > 1 ? samples.shift() : samples[0];
        did.push(arg);
        samples = [...shows(arg)];
      },
      waitForFunction: async () => {},
      waitForTimeout: async () => {},
      close: async () => {},
    };
  };
  const context = { newPage, addInitScript: async () => {}, close: async () => {} };
  return {
    did,
    OUT: '.',
    debug: 'WORLD',
    routeUrl: address => `/${address}`,
    applyStorage: async () => {},
    chromium: { launch: async () => ({ newContext: async () => context }) },
    closeBrowser: async () => {},
  };
}

test('arrivals are played step by step, and one with a fault fails a gate', async t => {
  const said = [];
  t.mock.method(console, 'log', line => said.push(line));
  const shows = asked => (asked === 'cave' ? [loading(''), loading(''), loading(''), standing({ space: 'cave' })] : [loading('1 of 1 · The mill'), standing()]), // prettier-ignore
    driver = driverOf(shows),
    act = () => {},
    arrivals = [
      { name: 'by-address', open: 'mill', shown: { space: 'valley' }, stay: 0 },
      { name: 'to-the-cave', from: 'mill', act, arg: 'cave', shown: { space: 'cave' }, stay: 0 },
    ];
  assert.equal(await runLoadingGaps(driver, { argv: ['--gate', '--only=by-address'], arrivals }), true);
  assert.deepEqual(driver.did, ['/mill']);
  assert.equal(await runLoadingGaps(driver, { argv: ['--gate', '--tries=1'], arrivals, slowest: ['by-address'] }), false);
  assert.deepEqual(driver.did, ['/mill', '/mill', 'cave', '/mill'], 'the slowest come last');
  assert.ok(said.includes('  judged by-address passed') && said.includes('  judged to-the-cave over'));
  assert.equal(await runLoadingGaps(driver, { argv: ['--only=cave'], arrivals }), true, 'without --gate it only tells');
  await assert.rejects(runLoadingGaps(driver, { argv: ['--part=5/4'], arrivals }), /--part=5\/4/);
});

test('a world that names no arrivals has its title and the addresses in the words', async t => {
  t.mock.method(console, 'log', () => {});
  const driver = driverOf(() => [standing()]);
  assert.equal(await runLoadingGaps(driver, { argv: ['place/mill', '--gate', '--at-once=2'] }), true);
  assert.deepEqual(driver.did.toSorted(), ['#start', '/', '/place/mill']);
});
