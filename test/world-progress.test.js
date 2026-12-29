/** `createWorldProgress`: a bar that goes on while a step runs, never back, slower on a slow device, and is full at the end. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorldProgress } from '../rendering/world/world-progress.js';

const steps = ['land', 'build', 'waiting', 'settling'],
  words = { land: 'Laying the land', build: 'Building the place', waiting: 'Waiting', settling: 'Settling' };

function open(kept = {}) {
  const told = [],
    clock = { now: 0 },
    store = { getItem: () => JSON.stringify(kept), setItem: (_, text) => (store.kept = JSON.parse(text)) },
    progress = createWorldProgress({ steps, words, storage: { localStorage: store }, now: () => clock.now });
  progress.show({ show: (step, of, text, { full, until, within }) => told.push({ step, text, full, until, within }) });
  return { progress, told, clock, store };
}

test('each step begins where the one before could end, and the bar goes on towards its end by the time it is thought to take', async () => {
  const { progress, told, clock } = open({ land: 1000, build: 2000, waiting: 3000, settling: 4000 });
  for (const step of steps) {
    await progress.begin(step);
    clock.now += { land: 1000, build: 2000, waiting: 3000, settling: 0 }[step];
  }
  progress.end();
  const begun = told.slice(1);
  assert.deepEqual(begun.map(({ full }) => full), [0, 0.1, 0.3, 0.6, 1]); // prettier-ignore
  assert.deepEqual(begun.slice(0, 4).map(({ within }) => within), [1000, 2000, 3000, 4000]); // prettier-ignore
  for (const [i, { until }] of begun.slice(0, 4).entries()) assert.ok(until > begun[i].full && until < begun[i + 1].full, `step ${i}`);
});

test('a device slower than thought goes on more slowly, and a part of a step done moves the bar up', async () => {
  const { progress, told, clock } = open({ land: 1000, build: 1000, waiting: 1000, settling: 1000 });
  await progress.begin('land');
  clock.now = 5000;
  await progress.begin('waiting');
  assert.equal(told.at(-1).within, 2500, 'two steps thought to take two seconds took five');
  const before = told.at(-1);
  await progress.everyOne({ ground: Promise.resolve(), trees: undefined });
  assert.ok(told.at(-1).full > before.full && told.at(-1).until > before.until && told.at(-1).within < before.within);
});

test('what is still raised after the first frame is waited for no longer than the bar says', async () => {
  const { progress, told, clock } = open({ land: 10, build: 10, waiting: 10, settling: 4000 });
  await progress.begin('land');
  clock.now = 60000;
  await progress.begin('settling');
  progress.raised({ 'Raising the houses': 0.5 });
  assert.equal(progress.isRaising(), true);
  assert.equal(told.at(-1).text, 'Raising the houses');
  assert.equal(told.at(-1).within, 10000);
  clock.now += 10001;
  assert.equal(progress.isRaising(), false);
  progress.end();
  assert.deepEqual([told.at(-1).text, told.at(-1).full], ['Raising the houses', 1]);
});
