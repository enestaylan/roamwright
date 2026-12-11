'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { formatSetCostReport, parseSetCostArgs } = require('./set-cost.cjs');

test('set-cost arguments: address, a subset of sets, standalone spaces, the order the declared are raised in and a trace file', () => {
  assert.deepEqual(parseSetCostArgs(['location/a', 'x,y', '--spaces=s'], 'location/z'), {
    address: 'location/a',
    only: ['x', 'y'],
    spaces: ['s'],
    order: 'declared',
    trace: '',
  });
  assert.deepEqual(parseSetCostArgs([], 'location/z'), { address: 'location/z', only: [], spaces: [], order: 'declared', trace: '' });
  assert.equal(parseSetCostArgs(['--order=reverse'], 'location/z').order, 'reverse');
  assert.equal(parseSetCostArgs(['--trace=/tmp/raise.json'], 'location/z').trace, '/tmp/raise.json');
});

test('set-cost report: sets that stood within the frame limit pass', () => {
  const r = formatSetCostReport([{ id: 'camp', ms: 20, took: 900, stood: true }], { address: 'location/a' });
  assert.equal(r.failed, false);
  assert.equal(r.lines.length, 2);
  assert.match(r.lines[0], /20 ms longest frame, raised in +900 ms {2}camp$/);
});

test('set-cost report: a set that timed out fails it, named, with no frame held', () => {
  const r = formatSetCostReport(
    [
      { id: 'camp', ms: 20, took: 900, stood: true },
      { id: 'hall', ms: 18, took: 60000, stood: false, timedOut: true },
    ],
    { address: 'location/a' },
  );
  assert.equal(r.failed, true);
  assert.deepEqual(
    r.timedOut.map(x => x.id),
    ['hall'],
  );
  assert.equal(r.held.length, 0);
  assert.match(
    r.lines.find(l => l.includes(' hall')),
    /hall {2}TIMED OUT$/,
  );
  assert.ok(r.lines.includes('FAILED: hall did not answer before the deadline (timed out)'));
});

test('set-cost report: a set that threw fails it as a page error, named, and is not counted as timed out', () => {
  const r = formatSetCostReport([{ id: 'hall', ms: 70, took: 400, stood: false, timedOut: true, error: 'no group' }], {
    address: 'location/a',
  });
  assert.equal(r.failed, true);
  assert.equal(r.timedOut.length, 0);
  assert.deepEqual(
    r.threw.map(x => x.id),
    ['hall'],
  );
  assert.match(r.lines[0], /hall {2}THREW no group {2}HELD$/);
  assert.ok(r.lines.includes('FAILED: PAGE ERROR as hall was raised: no group'));
});
