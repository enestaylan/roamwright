'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { formatSetCompareReport, formatSetCostReport, parseSetCostArgs } = require('./set-cost.cjs');

test('set-cost arguments: single and multi-address, subset of sets, standalone spaces, order, trace, and compare', () => {
  assert.deepEqual(parseSetCostArgs(['location/a', 'x,y', '--spaces=s'], 'location/z'), {
    address: 'location/a',
    addresses: ['location/a'],
    only: ['x', 'y'],
    spaces: ['s'],
    order: 'declared',
    trace: '',
    traceCommands: false,
    watchPipelines: false,
    renewal: { fresh: false, start: undefined, parallel: false },
    compare: [],
  });
  assert.deepEqual(parseSetCostArgs([], 'location/z'), {
    address: 'location/z',
    addresses: ['location/z'],
    only: [],
    spaces: [],
    order: 'declared',
    trace: '',
    traceCommands: false,
    watchPipelines: false,
    renewal: { fresh: false, start: undefined, parallel: false },
    compare: [],
  });
  assert.deepEqual(parseSetCostArgs(['location/a,location/b,location/c'], 'location/z').addresses, [
    'location/a',
    'location/b',
    'location/c',
  ]);
  assert.deepEqual(parseSetCostArgs(['--compare=location/a:x,y;location/b:z'], 'location/z').compare, [
    { address: 'location/a', only: ['x', 'y'] },
    { address: 'location/b', only: ['z'] },
  ]);
  assert.equal(parseSetCostArgs(['--order=reverse'], 'location/z').order, 'reverse');
  assert.equal(parseSetCostArgs(['--trace=/tmp/raise.json'], 'location/z').trace, '/tmp/raise.json');
  assert.equal(parseSetCostArgs(['--trace=raise.json', '--trace-commands'], 'location/z').traceCommands, true);
  assert.deepEqual(parseSetCostArgs(['--fresh=40', 'location/z', 'a,b'], 'location/y').renewal, {
    fresh: true,
    start: 40,
    parallel: false,
  });
  assert.deepEqual(parseSetCostArgs(['--fresh=40', 'location/z', 'a,b'], 'location/y').only, ['a', 'b']);
  assert.equal(parseSetCostArgs(['--watch-pipelines'], 'location/z').watchPipelines, true);
});

test('set-cost report: sets that stood within the frame limit pass', () => {
  const r = formatSetCostReport([{ id: 'camp', ms: 20, took: 900, stood: true }], { address: 'location/a' });
  assert.equal(r.failed, false);
  assert.equal(r.lines.length, 2);
  assert.match(r.lines[0], /20 ms longest frame, raised in +900 ms {2}camp$/);
});

test('set-cost report: a shared material variant the land did not warm fails, named with its mesh variant', () => {
  const r = formatSetCostReport(
    [
      {
        id: 'palms',
        ms: 17,
        took: 500,
        stood: true,
        unwarmed: [{ signature: 'standard:flora', instanced: true, instanceColor: false }],
      },
    ],
    { address: 'location/a' },
  );
  assert.equal(r.failed, true);
  assert.deepEqual(
    r.unwarmed.map(x => x.id),
    ['palms'],
  );
  assert.match(r.lines[0], /palms {2}UNWARMED$/);
  assert.ok(
    r.lines.includes(
      'FAILED: palms reused a land material through an unwarmed program: standard:flora (instanced mesh, no instance colour)',
    ),
  );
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

test('set-cost compare report: flags new frame holds and unwarmed shared material variants', () => {
  const clean = formatSetCompareReport([
    {
      address: 'location/a',
      candidate: [
        { id: 's1', ms: 17, took: 300, stood: true },
        { id: 's2', ms: 65, took: 400, stood: true },
      ],
      ref: [
        [
          { id: 's1', ms: 17, took: 300, stood: true },
          { id: 's2', ms: 58, took: 410, stood: true },
        ],
        [
          { id: 's1', ms: 17, took: 290, stood: true },
          { id: 's2', ms: 20, took: 390, stood: true },
        ],
      ],
    },
  ]);
  assert.equal(clean.failed, false);
  assert.deepEqual(clean.entries[0].newly, []);
  assert.ok(clean.lines.some(l => l.includes('OK: location/a: no set newly holds a frame')));

  const regressed = formatSetCompareReport([
    {
      address: 'location/a',
      candidate: [
        { id: 's1', ms: 72, took: 300, stood: true },
        { id: 'palms', ms: 17, took: 300, stood: true, unwarmed: [{ signature: 'standard:flora' }] },
      ],
      ref: [[{ id: 's1', ms: 17, took: 300, stood: true }], [{ id: 's1', ms: 20, took: 280, stood: true }]],
    },
  ]);
  assert.equal(regressed.failed, true);
  assert.deepEqual(regressed.entries[0].newly, ['s1']);
  assert.deepEqual(regressed.entries[0].unwarmedCandidate, ['palms']);
  assert.ok(regressed.lines.some(l => l.startsWith('FAILED: location/a: s1 newly held a frame')));
  assert.ok(regressed.lines.includes('FAILED: location/a: palms reused a land material through an unwarmed program'));
});
