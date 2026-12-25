import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bufferBytes, createFrameBurst, formatBurstFrame, transferableSize } from '../rendering/measure/frame-burst.js';
import { emptyTotals, formatFrameAverage, frameAverage, totalsSince } from '../rendering/measure/frame-totals.js';
import { fakeGL } from './fake-gl.js';

test('running totals give what one frame hands the card on average, over a whole run or from a snapshot', () => {
  const totals = {
    ...emptyTotals(),
    draws: 900,
    targetChanges: 45,
    bufferStores: 6,
    bufferStoreBytes: 6000,
    bufferWrites: 12,
    bufferWriteBytes: 2400,
    textures: 0,
    textureBytes: 0,
    links: 0,
    workers: 0,
  };
  totals.frames = 60;
  const whole = frameAverage(totalsSince(totals));
  assert.deepEqual(whole, {
    frames: 60,
    draws: 15,
    targetSwitches: 0.8,
    bufferWrites: 0.3,
    bufferBytes: 140,
    textureWrites: 0,
    textureBytes: 0,
    links: 0,
    workerReplies: 0,
  });
  const later = { ...totals, frames: 30, draws: 450 };
  const snapshot = { frames: 20, draws: 300, targetChanges: 15, bufferStores: 2, bufferStoreBytes: 2000 };
  const since = totalsSince(later, snapshot);
  assert.equal(since.frames, 10);
  assert.equal(since.draws, 150);
  assert.equal(since.targetChanges, 30);
  assert.equal(since.bufferWrites, 12, "a field the snapshot lacks counts as none, so the whole of it is the period's");
  assert.deepEqual(frameAverage(totalsSince(emptyTotals(), emptyTotals())), {
    frames: 0,
    draws: 0,
    targetSwitches: 0,
    bufferWrites: 0,
    bufferBytes: 0,
    textureWrites: 0,
    textureBytes: 0,
    links: 0,
    workerReplies: 0,
  });
  assert.equal(
    formatFrameAverage(whole),
    'each frame handed the card 15 draws and 0.8 target switches, 0.3 buffer writes of 140 B, 0 texture writes of 0 B, 0 links; 0 worker replies',
  );
  assert.match(formatFrameAverage({ ...whole, textureBytes: 2097152 }), /texture writes of 2\.0 MB/);
});

test('buffer and worker byte accounting keeps offsets and shared backing stores straight', () => {
  assert.equal(bufferBytes(4096), 4096);
  assert.equal(bufferBytes(new Uint16Array(12)), 24);
  assert.equal(bufferBytes(new Uint16Array(12), 3, 4), 8);
  assert.equal(bufferBytes(new Uint16Array(12), 3), 18);
  const buffer = new ArrayBuffer(128),
    size = transferableSize({ first: new Uint8Array(buffer, 0, 8), nested: [new Float32Array(buffer, 0, 4)] });
  assert.deepEqual(size, { bytes: 128, objects: 4 });
  assert.deepEqual(transferableSize(null), { bytes: 0, objects: 0 });
});

test('frame records name the measured submissions and mark heap support explicitly', () => {
  const text = formatBurstFrame({
    at: 1234,
    ms: 127,
    bufferStores: 1,
    bufferStoreBytes: 100,
    bufferWrites: 2,
    bufferWriteBytes: 200,
    copies: 3,
    copyBytes: 300,
    textures: 4,
    textureBytes: 400,
    links: 5,
    draws: 6,
    targetChanges: 2,
    firstPrograms: 6,
    firstPairs: 7,
    pairIds: ['2:0', '2:1'],
    workers: 8,
    workerBytes: 800,
    workerObjects: 9,
    snapshotMs: 0,
    storageMs: 0,
    decodes: 10,
    decodeMs: 2.5,
    gcEntries: 11,
    gcMs: 12.5,
    heap: null,
    heapDelta: null,
  });
  assert.match(text, /burst at 1\.234 s: 127 ms/);
  assert.match(text, /GPU copies 3\/300 B/);
  assert.match(text, /first program-target pairs 7 \(2:0,2:1\)/);
  assert.match(text, /worker replies 8\/800 B in 9 objects/);
  assert.match(text, /heap unavailable/);
});

test('a fake WebGL frame attributes a long gap and stop restores every wrapper', () => {
  let time = 0,
    nextFrame = 0,
    reportReply;
  const callbacks = new Map(),
    logs = [],
    gl = fakeGL(),
    originalBuffer = gl.bufferData,
    page = {
      performance: { memory: { usedJSHeapSize: 40 * 1048576 } },
      requestAnimationFrame(callback) {
        callbacks.set(++nextFrame, callback);
        return nextFrame;
      },
      cancelAnimationFrame() {},
      addEventListener() {},
      removeEventListener() {},
    },
    renderer = { info: { programs: [] }, getContext: () => gl, renderBufferDirect() {} },
    recorder = createFrameBurst({
      renderer,
      observeReplies(observe) {
        reportReply = observe;
        return () => {
          reportReply = null;
        };
      },
      page,
      now: () => time,
      noteLog: (kind, text) => logs.push([kind, text]),
    });
  const program = {};
  gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(1024), gl.STREAM_COPY);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Uint16Array(12), 3, 4);
  gl.copyBufferSubData(1, 2, 0, 0, 512);
  gl.texImage2D(0, 0, 0, 2, 2, 0, 0, 0, new Uint8Array(64));
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
  renderer.renderBufferDirect(null, null, null, { type: 'MeshBasicMaterial' }, { name: 'marker' });
  gl.drawArrays(0, 0, 3);
  reportReply({ result: new Uint8Array(256) });
  time = 100;
  callbacks.get(nextFrame)(100);
  const entry = logs.find(([kind]) => kind === 'perf');
  assert.ok(entry, 'the long frame was logged');
  assert.match(entry[1], /burst at 0\.100 s: 100 ms/);
  assert.match(entry[1], /buffer stores 1\/1024 B, writes 1\/8 B, GPU copies 1\/512 B/);
  assert.match(entry[1], /texture writes 1\/64 B/);
  assert.match(entry[1], /links 1, first uses 1, first program-target pairs 1 \(1:0\)/);
  assert.match(entry[1], /worker replies 1\/256 B in 2 objects/);
  assert.ok(logs.some(([, text]) => text.includes('1:0 MeshBasicMaterial marker')));
  time = 116;
  callbacks.get(nextFrame)(116);
  assert.equal(logs.filter(([kind]) => kind === 'perf').length, 1);
  // the submissions were all made before the first frame's callback, and nothing changed the target: the second frame is empty
  assert.deepEqual(recorder.totals(), {
    frames: 2,
    bufferStores: 1,
    bufferStoreBytes: 1024,
    bufferWrites: 1,
    bufferWriteBytes: 8,
    copies: 1,
    copyBytes: 512,
    textures: 1,
    textureBytes: 64,
    links: 1,
    draws: 1,
    targetChanges: 0,
    workers: 1,
    workerBytes: 256,
  });
  recorder.stop();
  assert.equal(gl.bufferData, originalBuffer);
  assert.equal(reportReply, null);
});

test('a fence observed between callbacks distinguishes finished GPU work from a later animation callback', () => {
  let clock = 0,
    tick,
    frame,
    signalled = false,
    deleted = 0,
    cleared = false;
  const logs = [];
  const gl = {
    TIMEOUT_EXPIRED: 1,
    WAIT_FAILED: 2,
    CONDITION_SATISFIED: 3,
    fenceSync: () => ({}),
    deleteSync: () => deleted++,
    clientWaitSync: () => (signalled ? 3 : 1),
  };
  const page = {
    requestAnimationFrame(fn) {
      frame = fn;
      return 1;
    },
    setInterval(fn) {
      tick = fn;
      return 2;
    },
    clearInterval(id) {
      cleared = id === 2;
    },
  };
  const recorder = createFrameBurst({
    renderer: { getContext: () => gl, info: {} },
    page,
    now: () => clock,
    measureFence: true,
    noteLog: (_, message) => logs.push(message),
  });
  frame((clock = 16));
  tick((clock = 24));
  signalled = true;
  tick((clock = 32));
  for (clock = 40; clock < 96; clock += 8) tick();
  frame(clock);
  assert.ok(logs.some(message => message.includes('signalled by +16 ms, 64 ms before this callback')));
  assert.ok(logs.some(message => message.includes('preceding submission: burst at 0.016 s')));
  recorder.stop();
  assert.equal(cleared, true);
  assert.equal(deleted, 2);
});
