import test from 'node:test';
import assert from 'node:assert/strict';
import { createCompilationSchedule } from '../rendering/loading/compilation-schedule.js';
import { fittedPixelRatio, perspectivePointScale } from '../rendering/gpu/viewport.js';

test('perspective projection and an aspect-independent pixel budget', () => {
  assert.equal(fittedPixelRatio(100, 400, 2, 40000), 1);
  assert.equal(fittedPixelRatio(400, 100, 2, 40000), 1);
  assert.equal(fittedPixelRatio(20, 30, 1.5), 1.5);
  assert.ok(Math.abs(perspectivePointScale(600, 90) - 300) < 1e-10);
});

test('rectangular output limits preserve viewport aspect and native density', () => {
  const limits = { width: 2400, height: 1600 };
  for (const [w, h, dpr, expected] of [
    [1200, 800, 2, 2],
    [1000, 600, 1, 1],
    [1800, 800, 2, 2400 / 1800],
    [1400, 1000, 2, 1600 / 1000],
    [900, 1200, 2, 1600 / 1200],
  ])
    assert.equal(fittedPixelRatio(w, h, dpr, limits), expected);
});

test('early builds, scene readiness, disposal and incremental first use', async () => {
  const scene = {},
    group = {},
    info = { programs: [] },
    used = [],
    queued = [];
  const phases = [];
  const start = createCompilationSchedule({
    renderer: { info },
    scene,
    beginCompiles(root, warmed) {
      phases.push(warmed);
      info.programs.push({ root });
    },
    putToUse(list) {
      queued.push(...list);
    },
    useProgram(program) {
      used.push(program);
    },
  });
  const early = start.beginWarm();
  info.programs.pop();
  await early;
  assert.deepEqual(queued, []);
  await start.warmShaders(group);
  await start.warmShaders();
  assert.deepEqual(used, info.programs);
  await start.warmShaders(group);
  assert.deepEqual(queued, info.programs.slice(-1));
  start.beginWarm();
  assert.deepEqual(phases, [false, false, false, true]);
});

test('a blocking batch submits attached subtrees once and waits for readiness', async () => {
  const scene = {},
    info = { programs: [] },
    visits = [],
    visible = [],
    initialized = [];
  const roots = [true, false, true].map((shown, index) => ({
    parent: index === 0 ? scene : null,
    traverse(visit) {
      visit(this);
    },
    traverseVisible(visit) {
      if (shown) visit(this);
    },
  }));
  const program = {};
  let finish,
    calls = 0;
  const schedule = createCompilationSchedule({
    renderer: { info },
    scene,
    beginCompiles(root, warmed, blocking) {
      calls++;
      assert.ok(blocking);
      root.traverse(node => visits.push(node));
      root.traverseVisible(node => visible.push(node));
      info.programs.push(program);
      return new Promise(resolve => {
        finish = resolve;
      });
    },
    putToUse() {
      assert.fail('unexpected interactive warmup');
    },
    useProgram(p) {
      initialized.push(p);
    },
  });
  await schedule.warmShaders([], { blocking: true });
  const done = schedule.warmShaders(roots, { blocking: true });
  assert.deepEqual(initialized, []);
  finish();
  await done;
  assert.equal(calls, 1);
  assert.deepEqual(visits, roots);
  assert.deepEqual(visible, [roots[2]]);
  assert.deepEqual(
    roots.map(root => root.parent),
    [scene, null, null],
  );
  assert.deepEqual(initialized, [program]);
});

test('array roots expose roots on the synthetic wrapper for incremental shader warmup', async () => {
  const scene = {},
    info = { programs: [] },
    roots = [{ parent: scene, traverse() {}, traverseVisible() {} }];
  let received = null;
  const schedule = createCompilationSchedule({
    renderer: { info },
    scene,
    beginCompiles(root) {
      received = root;
    },
    putToUse() {},
    useProgram() {},
  });
  await schedule.warmShaders(roots, { blocking: true });
  assert.equal(received.roots, roots);
});

test('keepWarming starts the scene compiles every period until stopped', async () => {
  const scene = {},
    info = { programs: [] },
    begun = [],
    put = [];
  const schedule = createCompilationSchedule({
    renderer: { info },
    scene,
    beginCompiles(root, warmed, blocking, signal, paced) {
      begun.push(paced);
      info.programs.push({ n: begun.length });
    },
    putToUse: list => put.push(...list),
    useProgram() {},
  });
  const timers = [];
  const stop = schedule.keepWarming({
    everyMs: 150,
    setTimer: (run, ms) => (timers.push({ run, ms }), timers.length - 1),
    clearTimer: id => (timers[id].cleared = true),
  });
  assert.equal(begun.length, 0, 'the first start waits one period');
  assert.equal(timers[0].ms, 150);
  timers[0].run();
  timers[1].run();
  assert.deepEqual(begun, [true, true], 'each start is paced');
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual([...new Set(put.map(p => p.n))].sort(), [1, 2], 'what each start added is put to use');
  stop();
  assert.equal(timers[2].cleared, true);
  timers[2].run();
  assert.equal(begun.length, 2, 'a stopped ticker starts nothing more');
});
