import test from 'node:test';
import assert from 'node:assert/strict';
import { createGpuTiming } from 'roamwright/runtime/frames/gpu-timing.js';

test('GPU fence polling yields time to other tasks and reports failed fences', async t => {
  // Run queued tasks without keeping a browser port alive in the Node test runner.
  t.mock.method(
    globalThis,
    'MessageChannel',
    class {
      port1 = {};
      port2 = { postMessage: () => setImmediate(() => this.port1.onmessage()) };
    },
  );
  let status,
    polls = 0,
    deleted = 0;
  const gl = {
    TIMEOUT_EXPIRED: 1,
    WAIT_FAILED: 2,
    fenceSync: () => ({}),
    flush() {},
    deleteSync: () => deleted++,
    clientWaitSync() {
      polls++;
      return status;
    },
  };
  const timer = createGpuTiming({ getContext: () => gl });
  status = gl.TIMEOUT_EXPIRED;
  // a long wait, so a loaded machine that runs the 20 ms timer late does not give up first: this checks the polling, not the clock
  const done = timer.cardDone(10_000);
  // the card finishes only after the poller has seen it busy twice, so the answer is never prompt however late timers run
  const finish = setInterval(() => {
    if (polls >= 2) {
      status = 0;
      clearInterval(finish);
    }
  }, 5);
  const result = await done;
  assert.equal(result.gaveUp, false);
  assert.equal(result.prompt, false);
  assert.ok(polls < 60);
  status = gl.WAIT_FAILED;
  assert.equal((await timer.cardDone()).gaveUp, true);
  assert.equal(deleted, 2);
});

test('A wait asked to run long goes past the usual 400 ms, and a short one gives up when asked', async t => {
  const LOOK_MS = 10;
  let clock = 1000,
    status = 0,
    since = 0;
  t.mock.method(performance, 'now', () => clock);
  // The page's clock moves 10 ms as each look at a fence begins, so what a wait did is read from the looks it took: how
  // long a loaded Mac made them is not in it.
  t.mock.method(
    globalThis,
    'MessageChannel',
    class {
      port1 = {};
      port2 = {
        postMessage: () =>
          setImmediate(() => {
            clock += LOOK_MS;
            this.port1.onmessage();
          }),
      };
    },
  );
  const gl = {
    TIMEOUT_EXPIRED: 1,
    WAIT_FAILED: 2,
    fenceSync: () => ({}),
    flush() {},
    deleteSync() {},
    // busy until 600 ms of the page's clock have passed since the wait began: past the 400 ms a usual wait gives up at
    clientWaitSync: () => (status = clock - since >= 600 ? 0 : gl.TIMEOUT_EXPIRED),
  };
  const timer = createGpuTiming({ getContext: () => gl });
  // asked to wait long: looked at through the usual give-up time, and answered by the fence that passes 600 ms in
  since = clock;
  const long = await timer.cardDone(5000);
  assert.deepEqual([long.gaveUp, long.prompt, long.at - since], [false, false, 600]);
  // asked for 30 ms: given up at the first look past them, 30 ms in on the page's clock, not held to the usual 400
  globalThis.document = { hidden: true }; // a page in the background: a wait given up does not mark the fences as failing
  try {
    since = clock;
    const short = await timer.cardDone(30);
    assert.deepEqual([short.gaveUp, short.prompt, short.at - since], [true, false, 30]);
  } finally {
    delete globalThis.document;
  }
});

test('A wait given up on a page that is shown is followed by pixel reads until a fence passes again', async t => {
  t.mock.method(
    globalThis,
    'MessageChannel',
    class {
      port1 = {};
      port2 = { postMessage: () => setImmediate(() => this.port1.onmessage()) };
    },
  );
  // The page's clock stands still unless a look at a fence moves it: a wait is given up after four looks.
  let clock = 1000,
    status = 0,
    reads = 0,
    fences = 0;
  t.mock.method(performance, 'now', () => clock);
  const gl = {
    TIMEOUT_EXPIRED: 1,
    WAIT_FAILED: 2,
    RGBA: 3,
    UNSIGNED_BYTE: 4,
    SYNC_GPU_COMMANDS_COMPLETE: 5,
    fenceSync: () => (fences++, {}),
    flush() {},
    deleteSync() {},
    clientWaitSync: () => ((clock += 100), status),
    readPixels: (x, y, width, height) => {
      assert.deepEqual([x, y, width, height], [0, 0, 1, 1]);
      reads++;
    },
  };
  const timer = createGpuTiming({ getContext: () => gl });
  assert.equal((await timer.cardDone()).gaveUp, false);

  // a fence not passed in the usual time on a page that is shown: from here on pixels are read
  status = gl.TIMEOUT_EXPIRED;
  assert.equal((await timer.cardDone()).gaveUp, true);
  assert.equal(timer.cardBlocks(), true);
  assert.equal(reads, 0, 'the wait that was given up reads nothing itself');
  const askAgainAt = 1100 + 400 + 2000; // given up 400 ms after it began on the page's clock, and asked again 2000 ms after that

  status = 0; // fences would pass now, but none is asked for before the time
  const read = await timer.cardDone();
  assert.deepEqual([read.gaveUp, read.prompt, read.at], [false, false, clock]);
  assert.equal(reads, 1);
  assert.equal(timer.cardBlocks(), true);

  globalThis.document = { hidden: true }; // a page in the background is never asked again: its fences need never pass
  clock = askAgainAt + 100;
  try {
    await timer.cardDone();
    assert.equal(reads, 2);
    assert.equal(fences, 2);
  } finally {
    delete globalThis.document;
  }
  await timer.cardDone(8000); // a caller that asks to wait long gets its answer read, not a wait it may lose
  assert.equal(reads, 3);
  assert.equal(fences, 2, 'no fence went out for a hidden page or a long wait');

  status = 0; // asked again once the time has come, on a page that is shown: the fence passes and the reads end
  clock = askAgainAt + 100;
  const passed = await timer.cardDone();
  assert.equal(passed.gaveUp, false);
  assert.equal(fences, 3);
  assert.equal(reads, 3, 'the call that asked again did not read');
  assert.equal(timer.cardBlocks(), false);
  await timer.cardDone();
  assert.equal(fences, 4);
  assert.equal(reads, 3);

  // asked again and given up: the reads go on, and the next ask waits as long again
  status = gl.TIMEOUT_EXPIRED;
  await timer.cardDone();
  assert.equal(timer.cardBlocks(), true);
  clock += 2500;
  const failedFences = fences;
  assert.equal((await timer.cardDone()).gaveUp, true);
  assert.equal(fences, failedFences + 1);
  assert.equal(timer.cardBlocks(), true);
  await timer.cardDone();
  assert.equal(fences, failedFences + 1, 'no second fence goes out at once');
  assert.equal(reads, 4);

  // while that fence is out, the calls that come read, and the fence's passing ends the reads
  clock += 2500;
  const out = timer.cardDone();
  assert.equal(fences, failedFences + 2);
  await timer.cardDone();
  assert.equal(reads, 5);
  status = 0;
  assert.equal((await out).gaveUp, false);
  assert.equal(timer.cardBlocks(), false);

  // A retry that cannot make a fence has not passed one: the next call reads, and a later retry can still end the reads.
  status = gl.TIMEOUT_EXPIRED;
  await timer.cardDone();
  assert.equal(timer.cardBlocks(), true);
  clock += 2500;
  const makeFence = gl.fenceSync;
  gl.fenceSync = () => (fences++, null);
  assert.equal((await timer.cardDone()).gaveUp, true);
  assert.equal(timer.cardBlocks(), true);
  await timer.cardDone();
  assert.equal(reads, 6, 'a failed fence creation does not replace the pixel reads with retry after retry');
  gl.fenceSync = makeFence;
  clock += 2500;
  status = 0;
  await timer.cardDone();
  assert.equal(timer.cardBlocks(), false);
});
