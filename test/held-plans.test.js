import assert from 'node:assert/strict';
import test from 'node:test';

import { askOfHouse } from '../geometry/premises/held-plans.js';
import { readBuilding } from '../geometry/premises/building-plan.js';
import { buildCell } from '../geometry/premises/room-faces.js';
import { worldJobs } from '../rendering/world/world-jobs.js';
import { createPool } from '../runtime/workers/pool.js';
import { attachWorker } from '../runtime/workers/worker.js';
import { SMALL_HOUSE } from './walk-in-plan.js';

test('the rooms of a house are furnished by a worker that was sent its plan once', async t => {
  const { port1, port2 } = new MessageChannel(),
    sent = [],
    post = port1.postMessage.bind(port1);
  t.after(() => port1.close());
  port1.terminate = () => port1.close();
  port1.postMessage = (message, transfer) => {
    sent.push(message);
    post(message, transfer);
  };
  attachWorker({ port: port2, jobs: worldJobs() });
  const pool = createPool({ startWorkers: () => [port1], idleMs: 1 }),
    building = readBuilding(SMALL_HOUSE),
    rooms = building.cells.flatMap(cell => [...buildCell(building, cell).floors]).slice(0, 3);
  const made = await Promise.all(rooms.map(([id, within]) => askOfHouse(pool, 'room furniture', SMALL_HOUSE, { id, within })));
  assert.equal(made.length, 3);
  assert.ok(made.every(({ meshes }) => Array.isArray(meshes)));
  assert.deepEqual(
    sent.map(({ job }) => job),
    ['house plan', ...rooms.map(() => 'room furniture')],
  );
  assert.ok(sent.slice(1).every(({ input }) => !('plan' in input)));
});
