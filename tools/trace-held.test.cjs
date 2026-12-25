'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const { formatHeldFrames, measuredWindows, nameHeldDraws, readHeldTrace, summarizeHeldFrames, threadSlices } = require('./trace-held.cjs');

// A page's renderer (pid 1) and a GPU process (pid 2), with a 50 ms window measured from 100 ms to 150 ms.
const meta = [
  { ph: 'M', name: 'process_name', pid: 1, args: { name: 'Renderer' } },
  { ph: 'M', name: 'thread_name', pid: 1, tid: 10, args: { name: 'CrRendererMain' } },
  { ph: 'M', name: 'process_name', pid: 2, args: { name: 'GPU Process' } },
  { ph: 'M', name: 'thread_name', pid: 2, tid: 20, args: { name: 'CrGpuMain' } },
];
const held = [
  { ph: 'b', cat: 'blink.user_timing', name: 'held-frame a 50 ms', id: '0x1', pid: 1, tid: 10, ts: 100000 },
  { ph: 'e', cat: 'blink.user_timing', name: 'held-frame a 50 ms', id: '0x1', pid: 1, tid: 10, ts: 150000 },
];

test('threadSlices nests complete and begin/end events per thread and names the threads', () => {
  const threads = threadSlices([
    ...meta,
    { ph: 'X', name: 'Task', pid: 2, tid: 20, ts: 0, dur: 100, tdur: 30 },
    { ph: 'X', name: 'Flush', pid: 2, tid: 20, ts: 10, dur: 60 },
    { ph: 'X', name: 'glTexImage2D', pid: 2, tid: 20, ts: 20, dur: 40 },
    { ph: 'X', name: 'Next', pid: 2, tid: 20, ts: 120, dur: 10 },
    { ph: 'B', name: 'Run', pid: 1, tid: 10, ts: 5, tts: 1 },
    { ph: 'E', name: 'Run', pid: 1, tid: 10, ts: 25, tts: 11 },
  ]);
  const gpu = threads.get('2:20');
  assert.equal(gpu.process, 'GPU Process');
  assert.equal(gpu.thread, 'CrGpuMain');
  assert.deepEqual(
    gpu.slices.map(s => s.name),
    ['Task', 'Next'],
  );
  assert.equal(gpu.slices[0].children[0].name, 'Flush');
  assert.equal(gpu.slices[0].children[0].children[0].name, 'glTexImage2D');
  assert.equal(gpu.slices[0].cpu, 30);
  const main = threads.get('1:10');
  assert.deepEqual([main.slices[0].name, main.slices[0].end, main.slices[0].cpu], ['Run', 25, 10]);
});

test('measuredWindows pairs a prefix of user-timing measures by name and id, in time order', () => {
  const windows = measuredWindows([
    { ph: 'b', name: 'held-frame b 60 ms', id2: { local: '0x2' }, ts: 300 },
    { ph: 'e', name: 'held-frame b 60 ms', id2: { local: '0x2' }, ts: 360 },
    ...held,
    { ph: 'b', name: 'other', id: '0x3', ts: 0 },
    { ph: 'e', name: 'other', id: '0x3', ts: 10 },
  ]);
  assert.deepEqual(
    windows,
    [
      { name: 'held-frame a 50 ms', ts: 100000, end: 150000 },
      { name: 'held-frame b 60 ms', ts: 300, end: 360 },
    ].sort((a, b) => a.ts - b.ts),
  );
});

test('summarizeHeldFrames clips each thread to the window, splits wall from CPU and follows the heaviest child', () => {
  const summary = summarizeHeldFrames({
    traceEvents: [
      ...meta,
      ...held,
      // The GPU main thread: one 60 ms task that mostly waits (12 ms of CPU), 45 ms of it inside the window.
      { ph: 'X', name: 'RunTask', pid: 2, tid: 20, ts: 95000, dur: 60000, tdur: 12000 },
      { ph: 'X', name: 'OnAsyncFlush', pid: 2, tid: 20, ts: 96000, dur: 55000 },
      { ph: 'X', name: 'MTLCommandBuffer wait', pid: 2, tid: 20, ts: 100000, dur: 50000 },
      { ph: 'X', name: 'small', pid: 2, tid: 20, ts: 96000, dur: 1000 },
      // The renderer: 3 ms inside the window, and a task wholly outside it.
      { ph: 'X', name: 'Animation Frame', pid: 1, tid: 10, ts: 147000, dur: 6000, tdur: 6000 },
      { ph: 'X', name: 'Before', pid: 1, tid: 10, ts: 0, dur: 90000 },
    ],
  });
  assert.equal(summary.length, 1);
  const [w] = summary;
  assert.equal(w.ms, 50);
  assert.deepEqual(
    w.threads.map(t => [t.thread, t.busyMs, t.cpuMs]),
    [
      ['CrGpuMain', 50, 10],
      ['CrRendererMain', 3, 3],
    ],
  );
  assert.equal(w.threads[0].tasks[0], 'RunTask 50.0 (cpu 12.0) > OnAsyncFlush 50.0 > MTLCommandBuffer wait 50.0');
  const lines = formatHeldFrames(summary);
  assert.equal(lines[0], 'trace: held-frame a 50 ms: a 50 ms window');
  assert.equal(lines[1], '  GPU Process / CrGpuMain: busy 50 ms, cpu 10 ms');
});

test('summarizeHeldFrames leaves out threads under the least busy time, and says when nothing was marked', () => {
  const summary = summarizeHeldFrames([...meta, ...held, { ph: 'X', name: 'tiny', pid: 1, tid: 10, ts: 110000, dur: 1000 }], { minMs: 2 });
  assert.deepEqual(summary[0].threads, []);
  assert.deepEqual(formatHeldFrames([]), ['trace: no held frame was marked in the trace']);
});

test("readHeldTrace reads Chrome's one-event-a-line file, gzipped or not, or any JSON trace, keeping only what is near a window", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trace-held-'));
  const near = { ph: 'X', name: 'near', pid: 2, tid: 20, ts: 120000, dur: 1000 };
  const far = { ph: 'X', name: 'far', pid: 2, tid: 20, ts: 9000000, dur: 1000 };
  const events = [...meta, ...held, near, far];
  const lines = '{"traceEvents":[\n' + events.map(e => JSON.stringify(e)).join(',\n') + '],\n"metadata":{"a":1}}\n';
  const plain = path.join(dir, 't.json'),
    gz = path.join(dir, 't.json.gz'),
    compact = path.join(dir, 'c.json');
  fs.writeFileSync(plain, lines);
  fs.writeFileSync(gz, zlib.gzipSync(lines));
  fs.writeFileSync(compact, JSON.stringify(events));
  for (const file of [plain, gz, compact]) {
    const kept = await readHeldTrace(file, { padMs: 100 });
    assert.deepEqual(
      kept.filter(e => e.ph === 'X').map(e => e.name),
      ['near'],
      file,
    );
    assert.equal(kept.filter(e => e.ph === 'M').length, meta.length);
    assert.equal(measuredWindows(kept).length, 1);
  }
  assert.deepEqual(await readHeldTrace(plain, { prefix: 'nothing' }), []);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("nameHeldDraws counts a long WebGL draw back to its glHint run and names it from the page's draw log", () => {
  const gl = (name, ts, dur = 10) => ({ ph: 'X', name: 'TraceGLAPI::gl' + name, pid: 2, tid: 20, ts, dur });
  const events = [
    // the page's context: frame 5 (5 % 4 = 1, two hints), its draws 0 and 1, then draw 2 waits 60 ms
    { ph: 'X', name: 'CommandBufferService:PutChanged', args: { handler: '.WebGL-0x1' }, pid: 2, tid: 20, ts: 1000, dur: 70000 },
    gl('Hint', 1010),
    gl('Hint', 1020),
    gl('DrawElements', 1030),
    gl('DrawArrays', 1040),
    { ...gl('DrawElementsInstancedANGLE', 1050, 60000), tdur: 400 },
    // another context's long draw in the same thread is not the page's
    {
      ph: 'X',
      name: 'CommandBufferService:PutChanged',
      args: { handler: '.RendererRasterWorker-0x2' },
      pid: 2,
      tid: 20,
      ts: 80000,
      dur: 30000,
    },
    gl('DrawArrays', 80010, 20000),
  ];
  // the page logged frames 4 and 5 at a held frame whose window began at 900 us in the trace and 100 ms in its own clock
  const logs = [
    {
      ts: 900,
      last: 100,
      frames: [
        { seq: 4, t: 83, draws: ['a', 'b', 'c'] },
        { seq: 5, t: 100, draws: ['ground', 'sky', 'tent MeshStandardMaterial | 7|c0|opaque|1111|4|position3'] },
      ],
    },
  ];
  assert.deepEqual(nameHeldDraws(events, logs, { minMs: 8 }), [
    {
      ts: 1050,
      ms: 60,
      cpuMs: 0.4,
      call: 'glDrawElementsInstancedANGLE',
      frame: 5,
      place: 2,
      draw: 'tent MeshStandardMaterial | 7|c0|opaque|1111|4|position3',
    },
  ]);
  // with no log for its frame, the draw is still told, unnamed
  assert.equal(nameHeldDraws(events, [], { minMs: 8 })[0].draw, null);
});
