/** Many long jobs that share one budget of each frame. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { createSharedTurns } from '../runtime/frames/shared-turns.js';

test('thirty jobs hold a frame no longer than one budget and its last piece, and the first one begun ends first', async () => {
  let time = 0,
    held = 0;
  const frames = [],
    ended = [],
    turns = createSharedTurns({
      budgetMs: 6,
      now: () => time,
      async wait() {
        frames.push(held);
        held = 0;
        await null;
      },
    });
  async function job(name) {
    const nextTurn = turns.join();
    for (let i = 0; i < 5; i++) {
      await nextTurn();
      time += 3; // a piece of its work
      held += 3;
    }
    ended.push(name);
  }
  await Promise.all(Array.from({ length: 30 }, (_, i) => job(i)));
  assert.ok(Math.max(...frames, held) <= 9, `${Math.max(...frames, held)} ms in one frame`);
  assert.deepEqual(
    ended,
    [...ended].sort((a, b) => a - b),
  );
  assert.ok(frames.length <= 80, 'and no frame goes by with nothing done');
});

test('a job that waits for something else holds up nobody', async () => {
  const turns = createSharedTurns(),
    done = [];
  let letGo;
  const gate = new Promise(resolve => {
    letGo = resolve;
  });
  const slow = (async () => {
    const nextTurn = turns.join();
    await nextTurn();
    await gate;
    await nextTurn();
    done.push('slow');
  })();
  await (async () => {
    const nextTurn = turns.join();
    for (let i = 0; i < 3; i++) await nextTurn();
    done.push('quick');
  })();
  letGo();
  await slow;
  assert.deepEqual(done, ['quick', 'slow']);
});
