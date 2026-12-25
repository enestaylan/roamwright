'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  clearLogInPage,
  findBusyStretches,
  formatCallFrame,
  parseJumpArgs,
  readEnteredMarkInPage,
  summarizeCpuProfile,
} = require('./cpu-profile.cjs');
const { verifyShaderArrival } = require('./shader-arrival.cjs');
const { summarizeSamplingProfile } = require('./memory-audit.cjs');

test('summarizeCpuProfile computes self, inclusive, and caller-filtered times', () => {
  const profile = {
    startTime: 0,
    nodes: [
      { id: 1, callFrame: { functionName: '(root)', url: '', lineNumber: 0, columnNumber: 0 }, children: [2, 4] },
      {
        id: 2,
        callFrame: { functionName: 'buildLand', url: 'http://localhost:8765/app.js', lineNumber: 10, columnNumber: 0 },
        children: [3],
      },
      { id: 3, callFrame: { functionName: 'noise', url: 'http://localhost:8765/app.js', lineNumber: 40, columnNumber: 0 } },
      { id: 4, callFrame: { functionName: '(idle)', url: '', lineNumber: 0, columnNumber: 0 } },
    ],
    samples: [2, 3, 3, 4],
    timeDeltas: [5000, 10000, 15000, 20000],
  };
  const all = summarizeCpuProfile(profile, { excludeIdle: true });
  assert.equal(all.totalMs, 30);
  assert.equal(all.self[0][0], 'noise app.js:41');
  assert.equal(all.self[0][1], 25);
  const totalMap = new Map(all.total);
  assert.equal(totalMap.get('buildLand app.js:11'), 30);
  assert.equal(totalMap.get('(root) :1'), 30);

  const under = summarizeCpuProfile(profile, { under: 'buildLand', style: 'short' });
  assert.equal(under.totalMs, 30);
  assert.equal(under.self[0][0], 'noise:41');
});

test('findBusyStretches groups contiguous non-idle samples separated by pauses', () => {
  const profile = {
    startTime: 0,
    nodes: [
      { id: 1, callFrame: { functionName: '(root)', url: '', lineNumber: 0 }, children: [2, 3] },
      { id: 2, callFrame: { functionName: 'heavy', url: 'http://localhost/a.js', lineNumber: 5 } },
      { id: 3, callFrame: { functionName: '(idle)', url: '', lineNumber: 0 } },
    ],
    samples: [2, 2, 3, 2, 2, 2],
    timeDeltas: [10000, 10000, 10000, 15000, 15000, 15000],
  };
  const stretches = findBusyStretches(profile, { pauseMs: 4, limit: 2 });
  assert.equal(stretches.length, 2);
  assert.equal(stretches[0].busyMs, 45);
  assert.equal(stretches[1].busyMs, 20);
});

test('summarizeSamplingProfile ranks live allocation chains descending', () => {
  const ranked = summarizeSamplingProfile({
    head: {
      callFrame: { functionName: '(root)', url: '', lineNumber: 0 },
      selfSize: 0,
      children: [
        {
          callFrame: { functionName: 'buildWorld', url: 'http://localhost/world.js', lineNumber: 9 },
          selfSize: 100,
          children: [
            { callFrame: { functionName: 'makeMesh', url: 'http://localhost/mesh.js', lineNumber: 19 }, selfSize: 5000, children: [] },
          ],
        },
      ],
    },
  });
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0][1], 5000);
  assert.match(ranked[0][0], /^makeMesh mesh\.js:20  <  buildWorld world\.js:10/);
});

test('verifyShaderArrival accepts clean 4K arrival and flags draws that link programs', () => {
  const prevExit = process.exitCode;
  const view = { quality: 'high', pixels: [3840, 2160], drawn: [3840, 2160] };
  const clean = {
    entryDisplay: view,
    firstWorldDraw: view,
    ...view,
    firstDrawsBeforeEntry: [],
    later: [[3, 'preparation', 'mesh', 'prog']],
  };
  assert.deepEqual(verifyShaderArrival('clean', clean), []);

  const bad = { ...clean, later: [[4, 'draw', 'mesh', 'prog']] };
  const origErr = console.error;
  console.error = () => {};
  try {
    const failures = verifyShaderArrival('bad', bad);
    assert.equal(failures.length, 1);
    assert.match(failures[0], /programs linked inside draws/);
  } finally {
    console.error = origErr;
    process.exitCode = prevExit;
  }
});

test('parseJumpArgs and jump in-page helpers talk through window[debug]', () => {
  assert.deepEqual(parseJumpArgs(['location/harbour', 'arrive', '5', '2']), {
    address: 'location/harbour',
    script: 'arrive',
    arrive: true,
    seconds: 5,
    stretches: 2,
  });
  assert.deepEqual(parseJumpArgs(['', 'APP.env.time = 0.2']), {
    address: '',
    script: 'APP.env.time = 0.2',
    arrive: false,
    seconds: 8,
    stretches: 3,
  });

  let cleared = 0;
  globalThis.window = { APP: { clearLog: () => cleared++ } };
  const origPerf = globalThis.performance;
  globalThis.performance = { getEntriesByName: name => (name === 'jump:entered' ? [{ startTime: 412.5 }] : []) };
  try {
    clearLogInPage({ debug: 'APP' });
    assert.equal(cleared, 1);
    assert.equal(readEnteredMarkInPage({ markName: 'jump:entered' }), 412.5);
  } finally {
    delete globalThis.window;
    globalThis.performance = origPerf;
  }
});

test('formatCallFrame names a function and the file it is in, without the host, counting lines from one', () => {
  const node = { callFrame: { functionName: 'buildWorld', url: 'http://localhost:8765/app/main.js', lineNumber: 42 } };
  assert.equal(formatCallFrame(node, 'file'), 'buildWorld main.js:43');
  const anonymous = formatCallFrame({ callFrame: { functionName: '', url: 'http://localhost:8765/app/engine.js', lineNumber: 0 } }, 'file');
  assert.ok(anonymous.includes('engine.js:1'), anonymous);
});
