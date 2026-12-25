import assert from 'node:assert/strict';
import test from 'node:test';
import { createFirstUse } from '../runtime/loading/first-use.js';

test('useAtFrameStart skips unready parallel-compiling programs and initializes ready ones one per frame', async () => {
  const used = [];
  let t = 100;
  const renderer = {
    debug: { checkShaderErrors: true },
    getContext: () => ({ LINK_STATUS: 0x8b82, getProgramParameter: () => true }),
  };
  const firstUse = createFirstUse({ renderer, waitMs: 500, now: () => t });
  // Mark the render loop as active.
  firstUse.useAtFrameStart();
  assert.equal(firstUse.hasWaiting(), false);

  let slowReady = false;
  const slow = { program: { id: 'slow' }, isReady: () => slowReady, getUniforms: () => used.push('slow') };
  const fast = { program: { id: 'fast' }, isReady: () => true, getUniforms: () => used.push('fast') };

  const pending = firstUse.putToUse([slow, fast]);
  assert.equal(firstUse.hasWaiting(), true);

  // Frame 1: slow is not ready, so fast is initialized first without blocking on slow.
  t += 16;
  firstUse.useAtFrameStart();
  assert.deepEqual(used, ['fast']);
  assert.equal(firstUse.hasWaiting(), true);

  // Frame 2: slow is still not ready; nothing blocks.
  t += 16;
  firstUse.useAtFrameStart();
  assert.deepEqual(used, ['fast']);
  assert.equal(firstUse.hasWaiting(), true);

  // Frame 3: slow finishes compiling; initialized cleanly on this frame.
  slowReady = true;
  t += 16;
  firstUse.useAtFrameStart();
  await pending;
  assert.deepEqual(used, ['fast', 'slow']);
  assert.equal(firstUse.hasWaiting(), false);
});

test('createFirstUse skips already-initialized programs and merges schedule with putToUse', async () => {
  const used = [];
  let t = 0;
  const renderer = {
    debug: { checkShaderErrors: false },
    getContext: () => ({ LINK_STATUS: 1, getProgramParameter: () => true }),
  };
  const firstUse = createFirstUse({ renderer, now: () => t });
  firstUse.useAtFrameStart();

  const p1 = { program: { id: 'p1' }, isReady: () => true, getUniforms: () => used.push('p1') };
  const p2 = { program: { id: 'p2' }, isReady: () => true, getUniforms: () => used.push('p2') };

  firstUse.useProgram(p1);
  assert.deepEqual(used, ['p1']);

  // Scheduling p1 again is a no-op; scheduling p2 queues once and merges cleanly with putToUse.
  firstUse.schedule(p1);
  firstUse.schedule(p2);
  firstUse.schedule(p2);
  assert.equal(firstUse.hasWaiting(), true);

  const done = firstUse.putToUse([p1, p2]);
  t += 16;
  firstUse.useAtFrameStart();
  await done;
  assert.deepEqual(used, ['p1', 'p2']);
  assert.equal(firstUse.hasWaiting(), false);
});
