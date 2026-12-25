'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { filmMoments, lookedLine, pickLooks, placeSpots, readLooked, seededRandom, splitLooks } = require('./look-picker.cjs');

const many = Array.from({ length: 40 }, (_, i) => `film_${i}`);
const names = looks => looks.map(look => look.name);

test('the same seed gives the same numbers, another seed others', () => {
  const take = seed => {
    const random = seededRandom(seed);
    return [random(), random(), random()];
  };
  assert.deepEqual(take('a1'), take('a1'));
  assert.notDeepEqual(take('a1'), take('a2'));
  assert.ok(take(7).every(r => r >= 0 && r < 1));
});

test('a pick keeps to its budget, is random by its seed and leaves out what was looked at', () => {
  const changes = [{ change: 'kit', touches: many }];
  const first = names(pickLooks({ changes, seed: 1 }));
  assert.equal(new Set(first).size, 3);
  assert.deepEqual(names(pickLooks({ changes, seed: 1 })), first);
  assert.notDeepEqual(names(pickLooks({ changes, seed: 2 })), first);
  const next = names(pickLooks({ changes, seed: 1, looked: first }));
  assert.ok(next.every(name => !first.includes(name)));
  assert.deepEqual(pickLooks({ changes: [{ change: 'one', touches: ['a'] }], looked: ['a'] }), []);
});

test('each change has its turn in the order given, films and places by turns', () => {
  const changes = [
    { change: 'script', touches: ['duel'] },
    { change: 'land', touches: ['ambush', 'location/ford', 'location/keep'] },
    { change: 'kit', touches: many },
  ];
  const picked = pickLooks({ changes, most: 4, seed: 5 });
  assert.deepEqual(
    picked.map(look => look.why),
    ['script', 'land', 'kit', 'land'],
  );
  assert.equal(picked[0].name, 'duel');
  assert.equal(picked.filter(look => look.name.startsWith('location/')).length, 1);
  const shared = pickLooks({ changes: [{ change: 'a', touches: ['x'] }, { change: 'b', touches: ['x', 'y'] }], most: 3 }); // prettier-ignore
  assert.deepEqual(names(shared), ['x', 'y']);
});

test('what is asked for by name is all taken, and again only by asking', () => {
  assert.deepEqual(names(pickLooks({ asked: ['a', 'b', 'c', 'd'], most: 3 })), ['a', 'b', 'c', 'd']);
  assert.deepEqual(names(pickLooks({ asked: ['a', 'b'], looked: ['a'] })), ['b']);
  assert.deepEqual(names(pickLooks({ again: ['a'], looked: ['a'] })), ['a']);
});

test('a film is looked at in bursts off its ends, one in each part', () => {
  const at = filmMoments(60, 3, seededRandom(3));
  assert.equal(at.length, 15);
  assert.deepEqual(
    at,
    [...at].sort((a, b) => a - b),
  );
  assert.ok(at[0] >= 1 && at.at(-1) <= 59);
  assert.ok(Math.abs(at[4] - at[0] - 1.6) < 0.11);
  assert.ok(filmMoments(4, 3, seededRandom(3)).every(t => t > 0 && t < 4));
});

test('the list of what was looked at is read as it is written', () => {
  const text = [
    { name: 'duel', numbers: [3.1, 3.5] },
    { name: 'location/keep', numbers: placeSpots(3, seededRandom(1)) },
  ].map(lookedLine);
  const looked = readLooked(text.join('\n') + '\n');
  assert.deepEqual(looked.get('duel'), [3.1, 3.5]);
  assert.equal(looked.get('location/keep').length, 3);
  assert.equal(readLooked('').size, 0);
});

test('looks that open by one address share a browser, unless that leaves the others idle', () => {
  const look = (name, route, cost = 1) => ({ name, route, cost });
  const [a, b] = splitLooks([look('a', 'north'), look('b', 'south'), look('c', 'north'), look('d', 'south')], 2, 5);
  assert.deepEqual(new Set(a.map(l => l.route)).size, 1);
  assert.equal(b.length, 2);
  assert.deepEqual(
    splitLooks([look('a', 'north'), look('b', 'north'), look('c', 'north')], 3).map(part => part.length),
    [1, 1, 1],
  );
  assert.deepEqual(splitLooks([], 3), []);
});
