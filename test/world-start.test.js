// A land raised behind the bar: its times, its failures, and what the visitor came for.
import assert from 'node:assert/strict';
import test from 'node:test';
import { arrivalTarget, arriveBy, createWorldStart } from '../runtime/loading/world-start.js';

function startOn(steps, given = {}) {
  const seen = [];
  let clock = 0;
  const start = createWorldStart({
    stepsOf: () => steps.map(([text, takes]) => [text, () => (takes < 0 ? Promise.reject(new Error('lost')) : void (clock += takes))]),
    progress: (step, all, text) => seen.push(`${step}/${all} ${text}`),
    drawn: async () => {},
    onStep: (i, isLast) => isLast && seen.push('last'),
    onStop: () => seen.push('stop'),
    onFail: (error, isBegun) => seen.push([error.message, isBegun]),
    onReady: () => seen.push('ready'),
    log: (kind, text) => seen.push(`${kind}: ${text}`),
    slow: { step: 100, whole: 1000 },
    now: () => clock,
    ...given,
  });
  return { start, seen };
}

test('the steps are timed, and a slow one is written down', async () => {
  const { start, seen } = startOn([
    ['The ground', 40],
    ['The town', 140],
  ]);
  assert.equal(await start.raise('north', 0), true);
  assert.deepEqual(seen, [
    '1/2 The ground',
    '2/2 The town',
    'perf: slow loading step: The town took 140 ms',
    'last',
    'ready',
    'note: ready in 180 ms on north',
  ]);
  assert.deepEqual(
    [[...start.times], start.times.ready],
    [
      [
        ['The ground', 40],
        ['The town', 140],
      ],
      180,
    ],
  );
});

test('a land that cannot be had is told apart from one that fails half built', async () => {
  const lost = startOn([], { stepsOf: () => Promise.reject(new Error('no network')) }),
    half = startOn([['The ground', -1]]);
  assert.deepEqual([await lost.start.raise('north'), await half.start.raise('north')], [false, false]);
  assert.deepEqual([lost.seen, half.seen], [[['no network', false]], ['1/1 The ground', 'stop', ['lost', true]]]);
});

test('an arrival tells its spot and address before its land stands, and is done by its kind', () => {
  const viewOf = path => ({ from: path }),
    told = (arrival, path) => {
      const target = arrivalTarget(arrival, viewOf, path);
      return [target.path, target.spot()];
    };
  const at = { x: 1 };
  assert.deepEqual(told({ kind: 'city', id: 'quay' }), ['location/quay', { from: 'location/quay' }]);
  assert.deepEqual(told({ kind: 'path', path: 'scene/3' }, 'map'), ['scene/3', { from: 'scene/3' }]);
  assert.deepEqual(told({ kind: 'opening' }, 'place/mill'), ['place/mill', { from: 'place/mill' }]);
  assert.deepEqual(told({ kind: 'back', at }), [null, at]);
  assert.deepEqual(told({ kind: 'travel', x: 4 }), [null, { kind: 'travel', x: 4 }]);
  assert.deepEqual(
    [told({ kind: 'opening' }), told({ kind: 'spawn' }, 'map')],
    [
      [null, null],
      [null, null],
    ],
  );
  const kinds = { city: ({ id }, land) => `${id} on ${land}` },
    open = land => `the view over ${land}`;
  assert.equal(arriveBy(kinds, { kind: 'city', id: 'quay' }, 'north', open), 'quay on north');
  assert.equal(arriveBy(kinds, { kind: 'spawn' }, 'north', open), 'the view over north');
});
