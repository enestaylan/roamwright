import assert from 'node:assert/strict';
import test from 'node:test';
import { createFirstUse } from '../runtime/first-use.js';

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
