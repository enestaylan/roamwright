import assert from 'node:assert/strict';
import test from 'node:test';
import { atOnce, inBreaths, isWork, overFrames } from '../runtime/frames/in-steps.js';
import { createPool } from '../runtime/workers/pool.js';
import { attachWorker } from '../runtime/workers/worker.js';

function* count(to, seen = []) {
  for (let i = 1; i <= to; i++) {
    seen.push(i);
    yield;
  }
  return to;
}

test('work in steps gives the same answer at once and over frames, and holds a page no longer than it may', async () => {
  assert.equal(atOnce(count(5)), 5);
  assert.ok(isWork(count(1)));
  for (const answer of [null, undefined, 3, [1], new Float32Array(2), { next: 1 }]) assert.ok(!isWork(answer));
  let clock = 0,
    turns = 0,
    from = 0,
    longest = 0;
  function* slow() {
    for (let i = 0; i < 20; i++) {
      clock += 2;
      yield;
    }
    return 'done';
  }
  const wait = async () => {
    turns++;
    longest = Math.max(longest, clock - from);
    from = clock;
  };
  assert.equal(await overFrames(slow(), { workMs: 6, now: () => clock, wait }), 'done');
  assert.equal(turns, 6);
  assert.equal(longest, 6);
});

test('pieces of work are done one after another, and one that fails does not stop the next', async () => {
  const seen = [],
    wait = async () => {};
  const failing = overFrames(
    (function* () {
      yield;
      throw new Error('no');
    })(),
    { wait },
  );
  const both = Promise.all([overFrames(count(3, seen), { workMs: 0, wait }), overFrames(count(2, seen), { workMs: 0, wait })]);
  await assert.rejects(failing, /no/);
  assert.deepEqual(await both, [3, 2]);
  assert.deepEqual(seen, [1, 2, 3, 1, 2]);
});

test('a pool with no workers does the jobs the page may do on the page, and refuses the rest', async () => {
  const pool = createPool({ warn: () => {} });
  pool.doOnPage({ count: async () => ({ jobs: { count: to => count(to) } }) });
  assert.ok(!pool.pooled());
  assert.ok(pool.takes('count') && !pool.takes('other'));
  assert.equal(await pool.run('count', 4), 4);
  await assert.rejects(pool.run('other', 4));
});

test('a worker runs a job written in steps to its end', async () => {
  const answers = [],
    port = { postMessage: answer => answers.push(answer) };
  attachWorker({ port, jobs: { count: to => count(to) } });
  port.onmessage({ data: { job: 'count', input: 3, number: 7 } });
  await new Promise(resolve => setTimeout(resolve, 5));
  assert.ok(answers[1].doneAt <= performance.timeOrigin + performance.now(), 'and tells when it was done');
  assert.deepEqual(answers, [{ isUp: true }, { result: 3, number: 7, yields: true, doneAt: answers[1].doneAt }]);
});

test("work done in a builder's breaths asks for one between each two of its steps", async () => {
  const seen = [];
  assert.equal(await inBreaths(count(3, seen), async () => seen.push('breath')), 3);
  assert.deepEqual(seen, [1, 'breath', 2, 'breath', 3, 'breath']);
});

test('work that asks somebody else for something is given it, whoever runs it a step at a time', async () => {
  function* asks() {
    yield;
    const got = yield Promise.resolve(4);
    return got + ((yield) ?? 1);
  }
  assert.equal(await inBreaths(asks(), async () => {}), 5);
  assert.equal(await overFrames(asks(), { wait: async () => {} }), 5);
});
