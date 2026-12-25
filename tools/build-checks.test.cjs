'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const { keepLeast, formatBuildAb, formatLoadTwice } = require('./build-checks.cjs');

test('keepLeast keeps each view’s least time over rounds and the last quality', () => {
  const best = {};
  keepLeast(best, [
    ['Lake', 12.5, 'high'],
    ['Road', 9, 'high'],
  ]);
  keepLeast(best, [
    ['Lake', 11, 'medium'],
    ['Road', 10, 'medium'],
  ]);
  assert.deepEqual(best, { Lake: 11, Road: 9, q: 'medium' });
});

test('formatBuildAb lines each view with both builds and their difference, then the qualities', () => {
  const lines = formatBuildAb([
    { Lake: 11, q: 'high' },
    { Lake: 12.25, q: 'high' },
  ]);
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^Lake +this 11 base 12.25 diff -1.25$/);
  assert.equal(lines[1], 'quality high high');
});

test('formatLoadTwice names the path, the visit, the steps’ sum and any errors', () => {
  const steps = [
    ['Reading the page', 300],
    ['Ground', 200],
  ];
  assert.equal(formatLoadTwice('http://localhost:8765/', 0, steps, []), '/ first 500 ms [300,200] ');
  assert.equal(formatLoadTwice('http://localhost:8765/location/x', 1, steps, ['boom']), 'location/x again 500 ms [300,200] ERRORS boom');
});
