'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { resolveServeScript } = require('./bake-publish.cjs');
const { formatSetCostReport, parseSetCostArgs } = require('./set-cost.cjs');

test('resolveServeScript finds engine scripts/serve.py by default and honors caller overrides', t => {
  const found = resolveServeScript();
  assert.ok(found.endsWith(path.join('scripts', 'serve.py')));
  assert.ok(fs.existsSync(found));

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-serve-resolve-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const custom = path.join(tmp, 'custom-serve.py');
  fs.writeFileSync(custom, '');
  assert.equal(resolveServeScript({ serveScript: custom }), custom);
});

test('parseSetCostArgs applies default address and splits comma-separated set ids', () => {
  assert.deepEqual(parseSetCostArgs([], 'location/harbour'), {
    address: 'location/harbour',
    addresses: ['location/harbour'],
    only: [],
    spaces: [],
    order: 'declared',
    own: null,
    trace: '',
    traceCommands: false,
    watchPipelines: false,
    renewal: { fresh: false, start: undefined, parallel: false },
    compare: [],
  });
  assert.deepEqual(parseSetCostArgs(['location/market', 'gate,dock'], 'location/harbour'), {
    address: 'location/market',
    addresses: ['location/market'],
    only: ['gate', 'dock'],
    spaces: [],
    order: 'declared',
    own: null,
    trace: '',
    traceCommands: false,
    watchPipelines: false,
    renewal: { fresh: false, start: undefined, parallel: false },
    compare: [],
  });
  assert.deepEqual(parseSetCostArgs(['--spaces=room,hall', 'location/market'], 'location/harbour'), {
    address: 'location/market',
    addresses: ['location/market'],
    only: [],
    spaces: ['room', 'hall'],
    order: 'declared',
    own: null,
    trace: '',
    traceCommands: false,
    watchPipelines: false,
    renewal: { fresh: false, start: undefined, parallel: false },
    compare: [],
  });
  assert.deepEqual(parseSetCostArgs(['location/market', '--order=reverse'], 'location/harbour').order, 'reverse');
  assert.deepEqual(parseSetCostArgs(['--order=7', 'location/market'], 'location/harbour'), {
    address: 'location/market',
    addresses: ['location/market'],
    only: [],
    spaces: [],
    order: '7',
    own: null,
    trace: '',
    traceCommands: false,
    watchPipelines: false,
    renewal: { fresh: false, start: undefined, parallel: false },
    compare: [],
  });
});

test('formatSetCostReport sorts slowest first and flags sets exceeding the frame-hold limit', () => {
  const pass = formatSetCostReport(
    [
      { id: 'dock', ms: 16, took: 120, stood: true },
      { id: 'gate', ms: 34, took: 240, stood: true },
    ],
    { address: 'location/harbour', limitMs: 40 },
  );
  assert.equal(pass.failed, false);
  assert.equal(pass.sorted[0].id, 'gate');
  assert.match(pass.lines.at(-1), /2 sets raised on location\/harbour: 0 held a frame over 40 ms/);

  const fail = formatSetCostReport(
    [
      { id: 'dock', ms: 16, took: 120, stood: true },
      { id: 'citadel', ms: 58, took: 400, stood: false },
    ],
    { address: 'location/harbour', limitMs: 40 },
  );
  assert.equal(fail.failed, true);
  assert.equal(fail.held.length, 1);
  assert.match(fail.lines[0], /\(not fetched\).*HELD/);
  assert.match(fail.lines.at(-1), /FAILED: citadel held a frame/);
});
