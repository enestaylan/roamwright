/** How many workers a world starts: one for every core but one, and never so many that they break the page they share their memory with. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorldWorkers } from '../rendering/world/world-workers.js';

test('a world has a worker for every core but one, eight at the most, and as many as it is told', async () => {
  const createWorker = () => ({ postMessage() {}, terminate() {}, addEventListener() {} });
  const mostOf = async (cores, options) => {
    const pool = await createWorldWorkers({
      host: { Worker: class {}, navigator: { hardwareConcurrency: cores } },
      createWorker,
      ...options,
    });
    const most = pool.mostWorkers();
    pool.dispose?.();
    return most;
  };
  assert.equal(await mostOf(4), 3);
  assert.equal(await mostOf(10), 8);
  assert.equal(await mostOf(32), 8);
  assert.equal(await mostOf(32, { maxWorkers: 2 }), 2);
});
