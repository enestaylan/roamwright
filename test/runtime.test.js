import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MessageChannel } from 'node:worker_threads';
import { createFirstUse } from '../runtime/loading/first-use.js';
import { createHandOver } from '../runtime/workers/hand-over.js';
import { looksBesideHeads } from '../geometry/people/crowd-today-jobs.js';
import { createPool, workerCapacity, workersWhileMoving } from '../runtime/workers/pool.js';
import { createVisibilityQueries } from '../runtime/frames/seen.js';
import { attachWorker } from '../runtime/workers/worker.js';

function endpoint(t, jobs, loaders = {}) {
  const { port1, port2 } = new MessageChannel();
  const close = () => {
    port1.close();
    port2.close();
  };
  t.after(close);
  port1.terminate = close;
  attachWorker({ port: port2, jobs, loaders });
  return port1;
}

test('pool routes immediate work by cost and sends a preparation before its dependents', async t => {
  const events = [[], []];
  const workers = events.map((calls, index) =>
    endpoint(t, {
      configure(value) {
        calls.push(value);
      },
      draw(value) {
        calls.push(value);
        return index;
      },
    }),
  );
  const pool = createPool({ startWorkers: () => workers, idleMs: 1 });
  pool.prepare('configure', 'settings', 2);
  const heavy = pool.run('draw', 'large', [], 'configure', 20);
  const light = pool.run('draw', 'small', [], 'configure', 1);
  assert.deepEqual(await Promise.all([heavy, light]), [0, 1]);
  assert.deepEqual(events, [
    ['settings', 'large'],
    ['settings', 'small'],
  ]);
  await pool.runOnEach('draw', 'finish');
  assert.deepEqual(
    events.map(calls => calls.at(-1)),
    ['finish', 'finish'],
  );
});

test('reply observers see workers attached after subscription and can unsubscribe', async t => {
  const pool = createPool({ startWorkers: () => [endpoint(t, { echo: value => value })], idleMs: 1 });
  const replies = [];
  const release = pool.observeReplies(answer => replies.push(answer.result));
  assert.equal(await pool.run('echo', 17), 17);
  release();
  assert.equal(await pool.run('echo', 23), 23);
  assert.deepEqual(replies, [17]);
});

test('what somebody waits for goes before all that waits, and what it needs goes with it', async t => {
  const done = [],
    worker = endpoint(t, {
      setUp: () => done.push('set up'),
      step: async name => {
        await new Promise(resolve => setTimeout(resolve, 2));
        done.push(name);
        return name;
      },
    }),
    pool = createPool({ startWorkers: () => [worker], idleMs: 1 }),
    first = pool.run('step', 'first'),
    later = ['a', 'b'].map(name => pool.run('step', name));
  pool.prepare('setUp', null);
  const near = pool.hurry(() => ['near', 'nearer'].map(name => pool.run('step', name))),
    tooSoon = pool.hurry(() => pool.run('step', 'needs', [], 'setUp'));
  assert.deepEqual(await Promise.all([first, ...later, ...near, tooSoon]), ['first', 'a', 'b', 'near', 'nearer', 'needs']);
  assert.deepEqual(done, ['near', 'nearer', 'set up', 'needs', 'first', 'a', 'b']);
});

test('a page that is about to be busy waits until its workers have their first jobs, but not for one that never comes', async t => {
  let begun = false;
  const silent = { postMessage() {}, terminate() {} },
    worker = endpoint(t, { step: () => (begun = true) });
  const pool = createPool({ startWorkers: () => [worker], idleMs: 1 }),
    step = pool.run('step');
  await pool.handedOver(5000);
  assert.ok(begun || (await step));
  const alone = createPool({ startWorkers: () => [silent], idleMs: 1 });
  void alone.run('step');
  await alone.handedOver(20);
});

test('long work done in steps is put aside for somebody in a hurry, and goes on after', async t => {
  const done = [],
    worker = endpoint(t, {
      *long() {
        for (const until = performance.now() + 200; performance.now() < until; ) yield;
        done.push('long');
      },
      short: () => done.push('short'),
    }),
    pool = createPool({ startWorkers: () => [worker], idleMs: 1 }),
    long = pool.run('long');
  await new Promise(resolve => setTimeout(resolve, 20));
  await Promise.all([long, pool.hurry(() => pool.run('short'))]);
  assert.deepEqual(done, ['short', 'long']);
});

test('hurried work that waits with what it needs, behind other jobs, is shared among the workers', async t => {
  const by = [[], []],
    wait = ms => new Promise(resolve => setTimeout(resolve, ms)),
    workers = by.map(took => endpoint(t, { kit() {}, look: () => (took.push('look'), wait(20)), other: () => wait(20) })),
    pool = createPool({ startWorkers: () => workers, idleMs: 1 }),
    first = Array.from({ length: 4 }, () => pool.run('other'));
  pool.prepare('kit');
  pool.spread('kit', 2);
  await Promise.all([...pool.hurry(() => Array.from({ length: 6 }, () => pool.run('look', null, [], 'kit'))), ...first]);
  assert.deepEqual(
    by.map(took => took.length),
    [3, 3],
  );
});

test('a page that hears late of jobs done takes them for as long as they were, and does not give one worker all the next', async () => {
  const sent = [[], []],
    workers = sent.map(jobs => ({ postMessage: ({ number }) => jobs.push(number), terminate() {} })),
    pool = createPool({ startWorkers: () => workers, idleMs: 1 }),
    began = performance.timeOrigin + performance.now();
  for (let i = 0; i < 4; i++) void pool.run('tile');
  await new Promise(resolve => setTimeout(resolve, 90));
  sent[0].forEach((number, i) => workers[0].onmessage({ data: { number, doneAt: began + 40 * (i + 1) } }));
  pool.hurry(() => Array.from({ length: 4 }, () => pool.run('tile')));
  assert.deepEqual(
    sent.map(jobs => jobs.length),
    [4, 4],
  );
});

test('once somebody goes about, long jobs made ahead leave a worker to whoever is in a hurry', async t => {
  const by = [[], [], []],
    lasting = { long: 160, short: 1 },
    jobs = took =>
      Object.fromEntries(
        Object.entries(lasting).map(([job, ms]) => [job, () => (took.push(job), new Promise(resolve => setTimeout(resolve, ms)))]),
      ),
    workers = by.map(took => endpoint(t, jobs(took))),
    pool = createPool({ createWorker: () => workers.shift(), maxWorkers: 3, idleMs: 1 });
  pool.keepFewer(3);
  const ahead = Array.from({ length: 5 }, () => pool.run('long')),
    began = performance.now();
  await pool.hurry(() => pool.run('short'));
  assert.ok(performance.now() - began < 100, 'it waited behind what is made ahead');
  await Promise.all(ahead);
  assert.deepEqual(
    by.map(took => took.includes('long')),
    [true, true, false],
  );
});

test('who is in a hurry is sent to a worker that has done such a job, not to an idle one that has everything to read first', async t => {
  const by = [[], []],
    wait = ms => new Promise(resolve => setTimeout(resolve, ms)),
    workers = by.map(took =>
      endpoint(t, { tile: () => (took.push('tile'), wait(took.length > 1 ? 2 : 150)), other: () => (took.push('other'), wait(30)) }),
    ),
    pool = createPool({ startWorkers: () => workers, idleMs: 1 });
  for (const job of ['tile', 'tile', 'other']) await pool.run(job);
  const other = pool.run('other'), // the first has this to do, the second nothing
    began = performance.now();
  await pool.hurry(() => pool.run('tile'));
  assert.ok(performance.now() - began < 100);
  await other;
  assert.deepEqual(by, [['tile', 'tile', 'other', 'tile', 'other'], []]);
});

test('who is in a hurry is sent to a worker that holds what the job needs, whatever other job it was given that for', async t => {
  const by = [[], []],
    lasting = { ground: 300, whole: 5, other: 150, tile: 2 },
    workers = by.map(took =>
      endpoint(
        t,
        Object.fromEntries(
          Object.entries(lasting).map(([job, ms]) => [job, () => (took.push(job), new Promise(resolve => setTimeout(resolve, ms)))]),
        ),
      ),
    ),
    pool = createPool({ startWorkers: () => workers, idleMs: 1 });
  pool.prepare('ground', null, 0.5);
  await pool.run('whole', null, [], 'ground');
  await pool.run('other');
  const other = pool.run('other'), // the first has this to do, the second nothing
    began = performance.now();
  await pool.hurry(() => pool.run('tile', null, [], 'ground'));
  assert.ok(performance.now() - began < 260);
  await other;
  assert.deepEqual(by, [['ground', 'whole', 'other', 'tile', 'other'], []]);
});

test('a rested pool keeps as many workers of a preparation as are to stay warm', async t => {
  const ended = [];
  const workers = [0, 1, 2].map(index => {
    const worker = endpoint(t, { ready: () => true, draw: () => index });
    const { terminate } = worker;
    worker.terminate = () => (ended.push(index), terminate());
    return worker;
  });
  const pool = createPool({ startWorkers: () => workers, idleMs: 5 });
  pool.prepareOnce('ready', () => null);
  pool.keepWarm('ready', 1);
  assert.deepEqual(await Promise.all([1, 2].map(() => pool.run('draw', null, [], 'ready', 9))), [0, 1]);
  await new Promise(done => setTimeout(done, 60));
  assert.deepEqual(ended.toSorted(), [1, 2]);
  assert.equal(looksBesideHeads({ poolSize: () => 1, mostWorkers: () => 7 }), 6);
  assert.equal(looksBesideHeads(createPool({ createWorker: () => workers[0], maxWorkers: 2 })), 1);
  assert.equal(await pool.run('draw', null, [], 'ready'), 0);
});

test('a preparation that passes is let go of when the pool rests: a worker started later is sent none', async t => {
  const installs = [],
    createWorker = () => endpoint(t, { ready: input => installs.push(input), draw: () => 0 }),
    pool = createPool({ createWorker, maxWorkers: 1, idleMs: 5 });
  pool.prepare('ready', 'tables', 1, true);
  await pool.run('draw', null, [], 'ready');
  await new Promise(done => setTimeout(done, 60));
  await pool.run('draw', null, [], 'ready');
  assert.deepEqual(installs, ['tables', null]);
});

test('prepareOnce shares its first input across requests and skips it without workers', async t => {
  const installs = [];
  const worker = endpoint(t, { configure: input => installs.push(input), tile: input => input });
  const pool = createPool({ startWorkers: () => [worker], idleMs: 100 });
  const unexpected = () => assert.fail('constructed an unused input');
  createPool().prepareOnce('configure', unexpected);
  pool.prepareOnce('configure', () => 'first');
  await pool.run('tile', 1, [], 'configure');
  pool.prepareOnce('configure', unexpected);
  await pool.run('tile', 2, [], 'configure');
  pool.prepare('configure', 'second');
  pool.prepareOnce('configure', unexpected);
  await pool.run('tile', 3, [], 'configure');
  assert.deepEqual(installs, ['first', 'second']);
});

test('a failed preparation rejects queued dependents and retries on the same worker', async t => {
  let tries = 0;
  const worker = endpoint(t, {
    setup() {
      if (!tries++) throw new Error('setup failed');
    },
    result: value => value,
  });
  const messages = [];
  const pool = createPool({ startWorkers: () => [worker], idleMs: 1, warn: message => messages.push(message) });
  pool.prepare('setup', null);
  assert.equal(
    await pool.runOrHere(
      'result',
      () => 5,
      () => 9,
      1,
      'setup',
    ),
    9,
  );
  assert.equal(await pool.run('result', 7, [], 'setup'), 7);
  assert.equal(tries, 2);
  assert.equal(messages.length, 2);
});

test('lazy worker modules load once in FIFO order and transfer shared backing stores once', async t => {
  let loads = 0;
  const order = [];
  let bytes;
  const worker = endpoint(
    t,
    {},
    {
      views: async () => {
        loads++;
        return {
          jobs: {
            async views() {
              await Promise.resolve();
              order.push('views');
              bytes = new Uint8Array([42, 7]);
              return { whole: bytes, tail: bytes.subarray(1), backing: bytes.buffer };
            },
            next() {
              order.push('next');
              return null;
            },
          },
        };
      },
    },
  );
  const pool = createPool({ startWorkers: () => [worker], idleMs: 1, warn: () => {} });
  pool.ready('views');
  const [result] = await Promise.all([pool.run('views'), pool.run('next')]);
  assert.deepEqual(order, ['views', 'next']);
  assert.equal(loads, 1);
  assert.deepEqual([...result.tail], [7]);
  assert.equal(result.tail.buffer, result.whole.buffer);
  assert.equal(result.backing, result.whole.buffer);
  assert.equal(bytes.byteLength, 0);
  await assert.rejects(pool.run('missing'), /Unknown job/);
  assert.equal(await pool.run('next'), null);
});

test('an unavailable worker factory uses the caller fallback', async () => {
  const pool = createPool({
    startWorkers() {
      throw new Error('disabled');
    },
    warn() {},
  });
  assert.equal(
    await pool.runOrHere(
      'draw',
      () => null,
      () => 10,
    ),
    10,
  );
  assert.equal(pool.pooled(), false);
  assert.equal(pool.poolSize(), 0);
});

test('upload pacing yields at the byte budget and restores mesh state on the first draw', async () => {
  let paints = 0;
  const upload = createHandOver({
    painted: async () => {
      paints++;
    },
    frameShare: () => 8,
  });
  function* steps() {
    yield 3;
    yield 5;
    yield 1;
    return 12;
  }
  assert.equal(await upload.paced(steps()), 12);
  assert.equal(paints, 1);
  // If the current frame's budget is already exhausted before paced() starts, wait for the next frame first.
  upload.countHanded(8);
  let ranStep = false;
  function* deferredStep() {
    ranStep = true;
    yield 2;
    return 7;
  }
  assert.equal(await upload.paced(deferredStep()), 7);
  assert.equal(ranStep, true);
  assert.equal(paints, 2);
  assert.equal(upload.drain(steps()), 12);
  const geometry = {
    attributes: { position: { array: new Float32Array(6), onUploadCallback() {} } },
    drawRange: { start: 1, count: 6 },
    setDrawRange(start, count) {
      this.drawRange = { start, count };
    },
  };
  const mesh = { isMesh: true, geometry, visible: false, frustumCulled: true };
  await upload.handToCard([{ traverse: callback => callback(mesh) }]);
  assert.deepEqual(geometry.drawRange, { start: 0, count: 0 });
  assert.equal(mesh.visible, true);
  upload.frameDrawn();
  assert.deepEqual(geometry.drawRange, { start: 1, count: 6 });
  assert.equal(mesh.visible, false);
  assert.equal(mesh.frustumCulled, true);
  assert.equal(upload.anyFrameDrawn(), true);
  assert.equal(upload.heldBytes(geometry), 24);
});

test('pending programs are warmed one per frame with the renderer debug setting restored', async () => {
  const warmed = [];
  const renderer = { debug: { checkShaderErrors: true }, getContext: () => ({ getProgramParameter: () => true }) };
  const queue = createFirstUse({ renderer, now: () => 0, waitMs: 1 });
  const programs = [1, 2].map(id => ({
    program: {},
    getUniforms() {
      assert.equal(renderer.debug.checkShaderErrors, false);
      warmed.push(id);
    },
  }));
  queue.useAtFrameStart();
  const pending = queue.putToUse(programs);
  queue.useAtFrameStart();
  assert.deepEqual(warmed, [1]);
  queue.useAtFrameStart();
  await pending;
  queue.useProgram(programs[0]);
  assert.deepEqual(warmed, [1, 2]);
  programs[0].program = {};
  queue.useProgram(programs[0]);
  assert.deepEqual(warmed, [1, 2, 1]);
  assert.equal(renderer.debug.checkShaderErrors, true);
});

test('an occlusion answer hides the mesh only while it remains fresh', () => {
  let frame = 0;
  let available = false;
  let queries = 0;
  const gl = {
    QUERY_RESULT_AVAILABLE: 1,
    createQuery: () => ({}),
    beginQuery() {
      queries++;
    },
    endQuery() {},
    getQueryParameter: (_, key) => (key === 1 ? available : 0),
  };
  const camera = {},
    mesh = {};
  const visibility = createVisibilityQueries({ renderer: { getContext: () => gl }, camera, frame: () => frame });
  const watch = visibility.watchSeen(mesh);
  mesh.onBeforeRender(null, null, {});
  mesh.onAfterRender();
  assert.equal(queries, 0);
  mesh.onBeforeRender(null, null, camera);
  mesh.onAfterRender();
  assert.equal(visibility.hidden(watch), false);
  available = true;
  assert.equal(visibility.hidden(watch), true);
  frame = 5;
  assert.equal(visibility.hidden(watch), false);
});

test('worker capacity follows device concurrency and grows only for concurrent work', async t => {
  assert.deepEqual(
    [1, 2, 6, 12, 24, NaN, Infinity].map(n => workerCapacity(n)),
    [1, 1, 5, 11, 23, 1, 1],
  );
  let started = 0;
  const pool = createPool({
    maxWorkers: 3,
    idleMs: 5,
    createWorker: () => {
      const id = ++started;
      let state;
      return endpoint(t, {
        ping: () => id,
        set: value => {
          state = value;
        },
        get: () => state,
      });
    },
  });
  assert.equal(await pool.run('ping'), 1);
  assert.equal(await pool.run('ping'), 1);
  assert.deepEqual(await Promise.all(Array.from({ length: 5 }, () => pool.run('ping'))), [1, 2, 3, 1, 2]);
  await new Promise(resolve => setTimeout(resolve, 25));
  assert.equal(pool.poolSize(), 0);
  assert.deepEqual(await pool.runOnEach('ping', null, { activeOnly: true }), []);
  assert.equal(await pool.run('ping'), 4);
  assert.deepEqual(await pool.runOnEach('ping', null, { activeOnly: true }), [4]);
  await pool.runOnEach('set', 'configured');
  assert.deepEqual(await Promise.all([1, 2, 3].map(() => pool.run('get'))), Array(3).fill('configured'));
});

test('worker creation limit keeps the available workers usable', async t => {
  let calls = 0;
  const pool = createPool({
    maxWorkers: 8,
    idleMs: 1,
    createWorker: () => {
      if (++calls > 2) throw Error('resource limit');
      return endpoint(t, { echo: value => value });
    },
  });
  assert.deepEqual(await pool.runOnEach('echo', 7), [7, 7]);
  assert.equal(await pool.run('echo', 8), 8);
  assert.equal(calls, 3);
});

test('setIdleMs reschedules an active idle timer to release idle workers sooner', async t => {
  const pool = createPool({
    maxWorkers: 2,
    idleMs: 60000,
    createWorker: () => endpoint(t, { ping: () => 1 }),
  });
  assert.equal(await pool.run('ping'), 1);
  assert.equal(pool.poolSize(), 1);
  pool.setIdleMs(15);
  await new Promise(resolve => setTimeout(resolve, 60));
  assert.equal(pool.poolSize(), 0, 'idle worker terminated on shortened idle timeout');
});

test('once a world stands its pool keeps fewer workers: what was asked is done, and a warm one stays', async t => {
  assert.deepEqual(
    [1, 4, 6, 8, 14, NaN].map(cores => workersWhileMoving(cores)),
    [1, 1, 2, 4, 6, 1],
  );
  const pool = createPool({
    maxWorkers: 4,
    createWorker: () => endpoint(t, { told: () => true, double: n => new Promise(done => setTimeout(done, 5, n * 2)) }),
  });
  pool.prepare('told', null);
  pool.keepWarm('told', 1);
  const asked = [1, 2, 3, 4, 5].map((n, i) => pool.run('double', n, [], i ? null : 'told'));
  assert.equal(pool.poolSize(), 4);
  pool.keepFewer(2);
  assert.deepEqual(await Promise.all(asked), [2, 4, 6, 8, 10]);
  assert.equal(pool.poolSize(), 2);
  assert.deepEqual(await Promise.all([1, 2, 3].map(n => pool.run('double', n))), [2, 4, 6]);
  assert.equal(pool.poolSize(), 2, 'and it grows no further than that again');
});

test('a worn worker is let go when it rests, a fresh one starts, and what every worker was told is kept', async t => {
  let started = 0;
  const pool = createPool({
    maxWorkers: 2,
    wornMs: 5,
    createWorker: () => {
      const id = ++started;
      let told = null;
      return endpoint(t, {
        id: () => id,
        tell: value => {
          told = value;
        },
        told: () => told,
        work: () => new Promise(done => setTimeout(done, 12)),
      });
    },
  });
  await pool.run('work');
  assert.equal(pool.poolSize(), 0, 'it had worked past its limit and had nothing left to do');
  assert.equal(await pool.run('id'), 2, 'the next job starts a fresh one');

  await pool.runOnEach('tell', 'ground');
  await Promise.all([pool.run('work'), pool.run('work')]);
  assert.deepEqual(await Promise.all([pool.run('told'), pool.run('told')]), ['ground', 'ground'], 'told workers stay');

  const last = pool.run('work');
  pool.renew();
  assert.equal(pool.poolSize(), 1, 'one at rest goes at once, one at work when it is done');
  await last;
  assert.equal(pool.poolSize(), 0);
});

test('successors fetch their scripts beside the workers of a stage, are given nothing, and take over at its end', async t => {
  let started = 0;
  const fetched = [];
  const pool = createPool({
    maxWorkers: 2,
    wornMs: 60000,
    createWorker: () => {
      const id = ++started;
      return endpoint(t, { id: () => id }, { city: async () => (fetched.push(id), { jobs: { city: () => id } }) });
    },
  });
  const rows = [pool.run('id'), pool.run('id')];
  pool.successors(['city']);
  assert.equal(pool.poolSize(), 4, 'they come on top of the most it may have');
  assert.deepEqual(await Promise.all([...rows, pool.run('id'), pool.run('id')]), [1, 2, 1, 2], 'the stage goes on with its own');
  pool.renew();
  assert.equal(pool.poolSize(), 2);
  assert.deepEqual(await Promise.all([pool.run('city'), pool.run('city')]), [3, 4]);
  assert.deepEqual(fetched, [3, 4], 'each script once, before it was asked for');
  assert.equal(started, 4);
});

test('a pool that keeps its workers however long they worked neither renews them nor starts successors', async t => {
  let started = 0;
  const pool = createPool({
    maxWorkers: 2,
    createWorker: () =>
      endpoint(t, {
        id: (
          (id = ++started) =>
          () =>
            id
        )(),
      }),
  });
  assert.equal(await pool.run('id'), 1);
  pool.successors(['city']);
  assert.equal(pool.renew(), false);
  assert.equal(await pool.run('id'), 1);
  assert.equal(started, 1);
});

test('a worker that never came up is started again with its jobs, and a script that never does is given up', async () => {
  const messages = [],
    started = [],
    poolOf = isBroken =>
      createPool({
        maxWorkers: 2,
        idleMs: 1,
        warn: message => messages.push(message),
        createWorker() {
          const worker = {
            terminate: () => (worker.isOver = true),
            postMessage({ job, input }) {
              setTimeout(() => !worker.isOver && !worker.fails && worker.onmessage({ data: { result: `${job} ${input}` } }));
            },
          };
          worker.fails = isBroken(started.push(worker));
          if (worker.fails) setTimeout(() => worker.onerror?.({}));
          return worker;
        },
      });
  const pool = poolOf(count => count === 1);
  assert.deepEqual(await Promise.all([pool.run('a', 1), pool.run('b', 2), pool.run('c', 3)]), ['a 1', 'b 2', 'c 3']);
  assert.deepEqual([started.length, messages.length, pool.pooled()], [3, 0, true]);
  const broken = poolOf(() => true);
  await assert.rejects(broken.run('a', 1), /could not start/);
  assert.equal(broken.pooled(), false);
  assert.equal(messages.length, 1);
});
