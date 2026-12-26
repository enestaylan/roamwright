// The search's door keeps what is typed while the search is fetched, and its packed index comes out as it went in.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createSearchDoor } from '../runtime/search/search-door.js';
import { createSearchGatherer, firstRule, shortPlace } from '../runtime/search/search-index-gather.js';
import { packSearchIndex, unpackSearchIndex } from '../runtime/search/search-index-pack.js';

function pageWithKeys() {
  const heard = new Set();
  return {
    addEventListener: (_, listen) => heard.add(listen),
    removeEventListener: (_, listen) => heard.delete(listen),
    press(key, more = {}) {
      const event = { key, kept: false, preventDefault() {}, stopImmediatePropagation: () => (event.kept = true), ...more };
      for (const listen of heard) listen(event);
      return event.kept;
    },
  };
}
const searchOf = log => {
  let isOpen = false;
  return {
    open: text => ((isOpen = true), log.push(['open', text])),
    close: () => ((isOpen = false), log.push(['close'])),
    isOpen: () => isOpen,
  };
};

test('letters typed while the search is fetched are kept for it, and from the world', async () => {
  const log = [],
    host = pageWithKeys();
  let bring;
  const door = createSearchDoor({ fetch: () => new Promise(done => (bring = done)), onWait: waiting => log.push(waiting), host });
  assert.equal(host.press('m'), false);
  door.open();
  assert.equal(host.press('m'), true);
  host.press('x');
  host.press('Backspace');
  host.press('i');
  assert.equal(host.press('c', { ctrlKey: true }), false);
  door.open(); // asked twice, opened once
  bring(searchOf(log));
  await new Promise(setImmediate);
  assert.deepEqual(log, [true, false, ['open', 'mi']]);
  assert.equal(host.press('l'), false);
  assert.equal(door.close(), true);
  assert.equal(door.close(), false);
});

test('a search that did not come is fetched again, and none opens where it may not', async () => {
  const log = [];
  let tries = 0,
    may = true;
  const door = createSearchDoor({
    fetch: async () => {
      if (!tries++) throw new Error('no answer');
      return searchOf(log);
    },
    mayOpen: () => may,
    onFail: error => log.push(error.message),
    host: pageWithKeys(),
  });
  door.open();
  await new Promise(setImmediate);
  door.open();
  may = false;
  await new Promise(setImmediate);
  assert.deepEqual([log, tries], [['no answer'], 2]);
});

test('an index comes out of its packing as it went in, by name, each spot once', () => {
  const mill = { space: 'vale', place: 'Mill', x: 112, z: -40, target: 'place' },
    ann = { space: 'vale', place: 'Mill', x: 113, z: -41, target: 'person', ref: 'ann', book: 2, chapter: 9 };
  const packed = packSearchIndex(
    [
      { name: 'Mill', kind: 'building', spots: [mill, { ...mill }] },
      { name: 'Ann', kind: 'person', spots: [ann, mill], aliases: ['ann', 'the miller'], large: true, sceneOnly: true },
      { name: 'Nobody', kind: 'person', spots: [] },
    ],
    { originOf: () => [100.4, -50] },
  );
  assert.deepEqual(packed.o, [100, -50]);
  const [first, second, ...more] = unpackSearchIndex(JSON.parse(JSON.stringify(packed)));
  assert.equal(more.length, 0);
  assert.deepEqual(
    [first.name, first.aliases, first.large, first.fly, first.sceneOnly, first.spots],
    ['Ann', ['the miller'], true, false, true, [ann, { ...mill, ref: '' }]],
  );
  assert.deepEqual(second.spots, [{ ...mill, ref: '' }]);
});

test('a name met twice is one entry, and who stands in the world is looked for where they stand', () => {
  const { entry, addSpot, entries } = createSearchGatherer({ isOpen: space => space !== 'shut', placeOf: () => 'Millbrook' });
  const ann = entry('ann', 'Ann', 'person', { aliases: ['ann', 'the miller’s girl'] });
  addSpot(ann, { space: 'vale', x: 500, z: 0, book: 1, chapter: 2 }, { standing: false });
  addSpot(entry('ann', 'Ann', 'person', { large: true }), { space: 'vale', x: 10.4, z: 0, target: 'person', ref: 'ann' });
  addSpot(ann, { space: 'vale', x: 13, z: 0 }); // the same spot
  addSpot(ann, { space: 'shut', x: 0, z: 0 });
  addSpot(entry('ghost', 'Ghost', 'person'), { space: 'vale', x: 1, z: 1 }, { standing: false });
  const [first, second] = entries();
  assert.deepEqual([...first.aliases, first.large, first.sceneOnly], ["the miller's girl", true, false]);
  assert.deepEqual(
    first.spots.map(spot => [spot.x, spot.place, spot.ref]),
    [[10, 'Millbrook', 'ann']],
  );
  assert.deepEqual([second.sceneOnly, second.spots.length], [true, 1]);
});

test('a place is told as a row has room for it, and a thing is listed by the first rule that holds', () => {
  const without = /, some weeks earlier$/;
  assert.equal(shortPlace('The quay at Low Haven, some weeks earlier', { without }), 'The quay at Low Haven');
  assert.equal(shortPlace('The long gallery of the old keep, over the western gate'), 'The long gallery of the old keep');
  assert.equal(
    shortPlace('Yard, behind the long gallery of the old keep'),
    'Yard, behind the long gallery of the old keep',
    'too little would be left',
  );
  const rules = [
    ['ship', ({ name }) => /boat/.test(name)],
    ['house', ({ door }) => door],
  ];
  assert.deepEqual(
    [{ name: 'boat', door: 1 }, { name: 'inn', door: 1 }, { name: 'hill' }].map(thing => firstRule(rules, thing, 'place')),
    ['ship', 'house', 'place'],
  );
});
