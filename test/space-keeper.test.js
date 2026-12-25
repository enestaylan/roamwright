import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrivalsLost, createCrossing } from '../runtime/visitor/crossing.js';
import { runLoadingSteps } from '../runtime/loading/loading-steps.js';
import { createSpaceKeeper } from '../runtime/loading/space-keeper.js';

test('loading steps run in turn, each after its words are drawn, and stop at the first that fails', async () => {
  const said = [];
  const steps = [
    ['one', () => said.push('did one')],
    ['two', () => Promise.reject(new Error('no'))],
    ['three', () => said.push('did three')],
  ];
  let now = 0;
  await assert.rejects(
    runLoadingSteps(steps, {
      count: 5,
      progress: (...step) => said.push(step.join(' ')),
      drawn: async () => void said.push('drawn'),
      onEnd: (i, text, took) => said.push(`${i} ${text} ${took}`),
      now: () => (now += 5),
    }),
    /no/,
  );
  assert.deepEqual(said, ['1 5 one', 'drawn', 'did one', '0 one 5', '2 5 two', 'drawn']);
});

function storage() {
  const kept = {};
  return { getItem: key => kept[key] ?? null, setItem: (key, text) => (kept[key] = text), removeItem: key => delete kept[key], kept };
}

test('a crossing leaves a note for the next page, with where the visitor stood, until they have arrived', () => {
  const store = storage(),
    opened = [],
    crossing = createCrossing({
      key: 'crossing',
      storage: () => store,
      page: () => '/',
      carry: () => ({ hour: 9 }),
      whereabouts: () => ({ land: 'here', spot: { x: 3 } }),
      open: land => opened.push(land),
    });
  crossing.cross('there', { kind: 'spawn' });
  assert.deepEqual(opened, ['there']);
  const note = crossing.take();
  assert.deepEqual(note, { land: 'there', arrival: { kind: 'spawn' }, hour: 9, stood: { here: { x: 3 } }, tried: 0 });
  crossing.arrived();
  assert.equal(crossing.take(), null);
  store.kept.crossing = '{ torn';
  assert.equal(crossing.take(), null);
  const next = createCrossing({ key: 'crossing', storage: () => store });
  next.recall(note);
  assert.deepEqual(next.stoodOn('here'), { x: 3 });
});

test('a page loaded again before the visitor has arrived goes on to the same place, three pages at most', () => {
  const store = storage(),
    at = { page: '/' },
    crossing = createCrossing({
      key: 'k',
      storage: () => store,
      page: () => at.page,
      carry: () => ({}),
      whereabouts: () => null,
      open: () => {},
    }),
    lost = () => arrivalsLost('k', { storage: () => store, page: () => at.page });
  crossing.cross('there', { kind: 'city' });
  assert.equal(lost(), 0);
  assert.equal(crossing.take().tried, 0);
  assert.equal(lost(), 1);
  assert.equal(crossing.take().tried, 1);
  assert.equal(crossing.take().tried, 2);
  assert.equal(lost(), 0);
  assert.equal(crossing.take(), null);

  crossing.hold('there', { kind: 'city' }); // the title's own page raises the land
  assert.equal(lost(), 1);
  at.page = '/wiki'; // another address is another visit
  assert.equal(lost(), 0);
  assert.equal(crossing.take(), null);

  at.page = '/';
  crossing.hold('there', { kind: 'city' });
  crossing.arrived();
  assert.equal(crossing.take(), null);
  crossing.cross('elsewhere', {}); // a crossing begun meanwhile is not taken for the arrival made
  crossing.arrived();
  assert.equal(crossing.take().land, 'elsewhere');
});

test('a page that was left before it arrived is not a page lost', () => {
  const store = storage(),
    leaving = new EventTarget(),
    crossing = createCrossing({
      key: 'k',
      storage: () => store,
      page: () => '/',
      leaving,
      carry: () => ({}),
      whereabouts: () => null,
      open: () => {},
    }),
    lost = () => arrivalsLost('k', { storage: () => store, page: () => '/' }),
    shownAgain = Object.assign(new Event('pageshow'), { persisted: true });
  crossing.hold('there', { kind: 'city' }); // the title raises a land, and the visitor goes to a film by its address
  assert.equal(lost(), 1);
  leaving.dispatchEvent(new Event('pagehide'));
  assert.equal(lost(), 0);
  leaving.dispatchEvent(shownAgain);
  assert.equal(lost(), 1, 'a page brought back can still be lost');
  leaving.dispatchEvent(new Event('pagehide'));
  assert.equal(crossing.take().land, 'there', 'loaded again it still goes there');
  assert.equal(lost(), 1, 'and may be lost on that way');
  crossing.arrived();
  leaving.dispatchEvent(new Event('pagehide'));
  assert.equal(store.getItem('k'), null);
});

test('a crossing still opens its page when storage is denied', () => {
  const opened = [],
    denied = () => {
      throw new Error('denied');
    };
  createCrossing({ key: 'k', storage: denied, carry: () => ({}), whereabouts: () => null, open: land => opened.push(land) }).cross(
    'there',
    {},
  );
  assert.deepEqual(opened, ['there']);
});

function keeper(over = {}) {
  const built = new Set(),
    crossed = [],
    said = [],
    spaces = {};
  let here = { id: 'nowhere' };
  const kept = createSpaceKeeper({
    registry: {
      spaces,
      current: () => here,
      isBuilt: id => built.has(id),
      markBuilt: id => built.add(id),
      markUnbuilt: id => built.delete(id),
    },
    lands: ['north', 'south'],
    stepsOf: id => [[`raising ${id}`, () => (id === 'ruin' ? Promise.reject(new Error('fell')) : (spaces[id] = { id }))]],
    standsAlone: id => id === 'dream',
    hostOf: () => 'north',
    cross: (land, arrival) => crossed.push([land, arrival.kind]),
    visitor: { x: 1, z: 2, yaw: 0 },
    screen: { progress: (step, count, text) => said.push(`${step}/${count} ${text}`), handOn: () => said.push('handed on') },
    nextFrame: async () => {},
    warm: async () => {},
    onFailed: id => said.push(`lost ${id}`),
    ...over,
  });
  return { kept, crossed, said, spaces, built, go: id => (here = spaces[id]) };
}
const settled = () => new Promise(resolve => setImmediate(() => setImmediate(resolve)));

test('a set is built on its land, once, and built afresh after it is let go', async () => {
  const { kept, said, spaces, go } = keeper();
  await kept.ensure('north');
  await Promise.all([kept.ensure('hut'), kept.ensure('hut')]);
  assert.equal(said.filter(line => line === '1/2 raising hut').length, 1);
  go('hut');
  assert.equal(kept.release('hut'), false, 'the visitor is in it');
  go('north');
  assert.equal(kept.release('hut'), true);
  assert.equal(spaces.hut, undefined);
  assert.equal(kept.release('north'), false, 'a land stays');
});

test('another land, and a set of another land, are a crossing', async () => {
  const { kept, crossed } = keeper();
  kept.ensure('hut');
  kept.ensure('dream', { kind: 'scene' });
  await kept.ensure('south');
  kept.ensure('north');
  await settled();
  assert.deepEqual(crossed, [
    ['north', 'set'],
    ['dream', 'scene'],
    ['north', 'spawn'],
  ]);
});

test('a space that fails is told and does not hold up the next', async () => {
  const { kept, said, built } = keeper();
  await kept.ensure('north');
  let went = false;
  kept.ensure('ruin').then(() => (went = true));
  await kept.ensure('hut');
  assert.deepEqual([went, said.includes('lost ruin'), built.has('hut')], [false, true, true]);
});

test('a page raised for one space alone renews alone, and a land where the visitor stands', async () => {
  const { kept, crossed, spaces, built, go } = keeper();
  kept.begin('dream');
  assert.equal(kept.alone(), 'dream');
  spaces.dream = { id: 'dream' };
  kept.finish('dream');
  assert.equal(built.has('dream'), true);
  go('dream');
  kept.renew();
  spaces.north = { id: 'north' };
  go('north');
  kept.renew();
  assert.deepEqual(crossed, [
    ['dream', 'set'],
    ['north', 'travel'],
  ]);
});
