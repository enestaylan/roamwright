'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { drawSome } = require('./draw-some.cjs');

test('some of many are drawn: those a change reaches, then others by the seed alone', () => {
  const all = [...'abcdefgh', 'wiki-first', 'graph-first'].map(name => ({ name })),
    names = how => drawSome(all, { many: 4, seed: 'one', reached: ['wiki', 'graph'], ...how }).map(one => one.name);
  assert.equal(names({ many: 0 }).length, all.length);
  assert.deepEqual(names().slice(2), ['wiki-first', 'graph-first']);
  assert.deepEqual(names(), names());
  assert.ok(
    new Set(['one', 'two', 'three', 'four', 'five', 'six'].map(seed => names({ seed }).join())).size > 1,
    'every seed drew the same',
  );
});
