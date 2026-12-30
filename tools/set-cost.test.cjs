'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { formatSetCompareReport, formatSetCostReport, judgeHeld, parseSetCostArgs, runSetCost, watchHalts } = require('./set-cost.cjs');

test('set-cost arguments: single and multi-address, subset of sets, standalone spaces, order, trace, and compare', () => {
  assert.deepEqual(parseSetCostArgs(['location/a', 'x,y', '--spaces=s'], 'location/z'), {
    address: 'location/a',
    addresses: ['location/a'],
    only: ['x', 'y'],
    spaces: ['s'],
    order: 'declared',
    own: null,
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
    own: null,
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

test('set-cost judges a held set by the shortest of its runs beside the reference, so load alone never fails or excuses one', () => {
  for (const [candidate, reference, says] of [
    [[65, 33], [17, 20], 'clear'], // it held under load alone
    [[72], [17], null],
    [[72, 90], [17, 33], null],
    [[72, 90, 67], [17, 33, 17], 'newly'],
    [[72, 90, 67], [83, 33, 100], 'newly'], // two of the reference's runs met load: its own frame is short
    [[72], [83], null], // the reference's one run may have met load
    [[72, 90], [83, 67], 'reference'],
    [[683, 700, 650], [83, 67, 83], 'newly'], // both hold, and it far longer
    [[550, 50, 383], [583, 33, 383], 'reference'], // both hold in most runs, and as long: one frame between the shortest is chance
    [[50, 50, 50], [33, 33, 33], 'newly'],
    [[550, 50, 383], [67, 33, 67], 'newly'], // the reference holds too, but for far less long
    [[72, 90, 67], [], 'newly'], // a set the reference does not have
  ])
    assert.equal(judgeHeld(candidate, reference), says, `${candidate} beside ${reference}`);
});

test('set-cost compare report: flags new frame holds and unwarmed shared material variants', () => {
  const run = (...rows) => rows.map(([id, ms, more]) => ({ id, ms, took: 300, stood: true, ...more }));
  const clean = formatSetCompareReport([
    {
      address: 'location/a',
      candidate: [run(['s1', 17], ['s2', 65]), run(['s2', 67])],
      ref: [run(['s1', 17], ['s2', 58]), run(['s2', 50])],
    },
  ]);
  assert.equal(clean.failed, false);
  assert.deepEqual(clean.lines, [
    'compare location/a: s1 does not hold every time: 17 ms, on the reference 17 ms',
    'compare location/a: s2 is held as long by the reference: 65, 67 ms, on the reference 58, 50 ms',
    'OK: location/a: no set newly holds a frame',
  ]);

  const open = formatSetCompareReport([{ address: 'location/a', candidate: [run(['s1', 72])], ref: [run(['s1', 17])] }]);
  assert.equal(open.failed, false);
  assert.deepEqual(open.entries[0].undecided, ['s1']);
  assert.ok(!open.lines.some(l => l.startsWith('OK')), 'nothing passes undecided');

  const regressed = formatSetCompareReport([
    {
      address: 'location/a',
      candidate: [run(['s1', 72], ['palms', 17, { unwarmed: [{ signature: 'standard:flora' }] }]), run(['s1', 67]), run(['s1', 83])],
      ref: [run(['s1', 17]), run(['s1', 50]), run(['s1', 20])],
    },
  ]);
  assert.equal(regressed.failed, true);
  assert.deepEqual(regressed.entries[0].newly, ['s1']);
  assert.deepEqual(regressed.entries[0].unwarmedCandidate, ['palms']);
  assert.ok(regressed.lines.some(l => l.startsWith('FAILED: location/a: s1 newly held a frame')));
  assert.ok(
    regressed.lines.includes(
      'FAILED: location/a: palms reused a land material through an unwarmed program: standard:flora (plain mesh, no instance colour)',
    ),
  );
});

// Runs --compare over a stand-in world: `raise(<build's address>, <set ids>)` answers for the page.
async function comparedBy(raise, compare) {
  let at;
  const page = { on() {}, async goto() {}, evaluate: async (_measure, { filter }) => raise(at, filter) };
  const context = { newPage: async () => page };
  const driver = {
    chromium: { launch: async () => ({ newContext: async () => context, close: async () => {} }) },
    GPU: {},
    BASE: 'http://lane',
    env: 'SETCOST_TEST',
    contract: 'g',
    applyStorage: async () => {},
    routeUrl: (_address, { base }) => base,
    enter: async (_page, url) => (at = url),
  };
  process.env.SETCOST_TEST_BASE2 = 'http://main';
  const said = [],
    { log } = console;
  console.log = line => said.push(line);
  try {
    return { ok: await runSetCost(driver, { argv: ['--compare=' + compare] }), said };
  } finally {
    console.log = log;
    delete process.env.SETCOST_TEST_BASE2;
  }
}

test('set-cost --compare raises again what rose while the run was held, on either build', async () => {
  let now = 0,
    look;
  const halts = watchHalts({ now: () => now, every: each => ((look = each), () => {}) });
  for (now = 100; now <= 1000; now += 100) look();
  now = 9000; // held from 1 s to 9 s
  assert.ok(halts.during({ from: 900, took: 8000 }), 'told before the timer runs again');
  assert.ok(!halts.during({ from: 100, took: 500 }) && !halts.during({ from: 9000, took: 300 }));

  const visits = [];
  const held = { 'http://main': true };
  const { ok, said } = await comparedBy((at, ids) => {
    visits.push(`${at} ${ids}`);
    const from = Date.now();
    if (!held[at]) return ids.map(id => ({ id, ms: { 'http://main': 17, 'http://lane': 90 }[at], from, took: 1, stood: true }));
    held[at] = false;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1300); // nothing of this process runs, as when it is held
    return ids.map(id => ({ id, ms: 1300, from, took: 1300, stood: true }));
  }, 'location/a:s1');
  assert.equal(ok, false, 'a hold of the run is not the reference’s, and excuses nothing');
  assert.deepEqual(visits.slice(0, 3), ['http://main s1', 'http://main s1', 'http://lane s1']);
  assert.match(said.join('\n'), /^compare location\/a: raised while the run was held, once more: s1$/m);
  assert.match(said.join('\n'), /s1 newly holds a frame: 90, 90, 90 ms, on the reference 17, 17, 17 ms$/m);
});

test('set-cost --compare takes the two builds by turns and goes on only with what is not decided', async () => {
  const frames = {
    'http://main': { s1: [17, 17, 17], s2: [83, 90], s3: [17] },
    'http://lane': { s1: [72, 90, 67], s2: [90, 83], s3: [33] },
  };
  const visits = [];
  const { ok, said } = await comparedBy((at, ids) => {
    visits.push(`${at} ${ids}`);
    return ids.map(id => ({ id, ms: frames[at][id].shift(), took: 100, stood: true }));
  }, 'location/a:s1,s2,s3');
  assert.equal(ok, false);
  assert.deepEqual(visits, [
    'http://main s1,s2,s3',
    'http://lane s1,s2,s3',
    'http://lane s1,s2',
    'http://main s1,s2',
    'http://main s1',
    'http://lane s1',
  ]);
  assert.deepEqual(
    said.filter(l => l.startsWith('FAILED')).map(l => l.slice(0, 41)),
    ['FAILED: location/a: s1 newly held a frame'],
  );
});

test('set-cost retries keep a prerequisite ahead of the set that would raise it', async () => {
  const { ok, said } = await comparedBy((at, ids) => {
    // A set leaves the list of declared sets as soon as it stands.
    const open = new Set(ids),
      rows = [];
    for (const id of ids) {
      if (!open.delete(id)) continue;
      if (id === 'town') open.delete('town_far');
      rows.push({ id, ms: at === 'http://main' ? 17 : 50, took: 100, stood: true });
    }
    return rows;
  }, 'location/a:town_far,town');
  assert.equal(ok, false);
  for (const id of ['town_far', 'town'])
    assert.ok(said.includes(`compare location/a: ${id} newly holds a frame: 50, 50, 50 ms, on the reference 17, 17, 17 ms`));
});

test('set-cost compare report: an unwarmed program the reference has too fails nothing and is named; one more, or of another kind, fails', () => {
  const row = (...unwarmed) => ({ id: 'palms', ms: 17, took: 300, stood: true, unwarmed });
  const plain = { signature: 'standard:flora:0.8' },
    instanced = { signature: 'standard:flora:0.8', instanced: true };
  const compared = (candidate, ...ref) =>
    formatSetCompareReport([{ address: 'location/a', candidate: [[candidate]], ref: ref.map(r => [r]) }]);
  // its look changed, so its signature did: still the fault the reference has, whichever of its runs showed it
  const shared = compared(row({ signature: 'standard:flora:0.6' }), row(), row(plain));
  assert.equal(shared.failed, false);
  assert.deepEqual(shared.lines.slice(1), [
    'reference too: location/a: palms reused a land material through an unwarmed program: standard:flora:0.6 (plain mesh, no instance colour)',
    'OK: location/a: no set newly holds a frame',
  ]);
  for (const worse of [row(plain, instanced), row(plain, plain)]) {
    const report = compared(worse, row(plain), row(plain));
    assert.equal(report.failed, true);
    assert.deepEqual(report.entries[0].unwarmedCandidate, ['palms']);
    assert.equal(report.lines.filter(l => l.startsWith('FAILED: location/a: palms')).length, 1);
  }
});
