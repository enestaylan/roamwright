/** The body a crowd is drawn as from afar is sent for before there is a crowd, and once. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { TODAY_JOBS } from '../geometry/people/crowd-today-jobs.js';
import { createCrowdBatches } from '../rendering/people/crowd-batches.js';
import { dressedPeople } from '../rendering/world/dressed-people.js';
import { sendAheadForPeople } from '../rendering/world/world-people.js';
import { createBodyOrders } from '../runtime/workers/figure-orders.js';

function fakePool(isPooled = true) {
  const sent = [];
  return { sent, pooled: () => isPooled, run: (job, input) => (sent.push({ job, input }), new Promise(() => {})) };
}
const crowdOf = (pool, options = {}) =>
  createCrowdBatches({ scene: new THREE.Scene(), orderCrowdLook: createBodyOrders(pool).orderCrowdLook, ...options });

test('a crowd takes up the body that was sent for ahead of it, and only the first does', () => {
  const pool = fakePool();
  sendAheadForPeople(pool);
  assert.deepEqual(
    pool.sent.map(({ job }) => job),
    ['crowd look'],
  );
  const batches = crowdOf(pool);
  batches.orderWalker();
  assert.equal(pool.sent.length, 1, 'it is not made twice');
  assert.ok(batches.walkerOrdered() instanceof Promise, 'and can be waited for');
  crowdOf(pool).orderWalker();
  assert.equal(pool.sent.length, 2, 'another crowd has its own');
});

test('people of another table are not given the body of the first', () => {
  const pool = fakePool();
  sendAheadForPeople(pool);
  crowdOf(pool, { looks: [['miller', { garb: 'tunic', headSize: 1.05 }]] }).orderWalker();
  assert.equal(pool.sent.length, 2);
});

test('those dressed piece by piece are sent for as they are dressed', () => {
  const pool = fakePool(),
    looks = [{ name: 'miller', does: ['walk'], wears: [{ cut: 'tunic', colour: 0x8c4b3a }] }];
  sendAheadForPeople(pool, { createCrowds: dressedPeople({ looks }) });
  assert.equal(pool.sent[0].job, TODAY_JOBS.look);
  assert.deepEqual(pool.sent[0].input.look.wears, looks[0].wears);
});

test('nothing is sent without workers, nor where a world orders its bodies itself', () => {
  const none = fakePool(false),
    pool = fakePool();
  sendAheadForPeople(null);
  sendAheadForPeople(none);
  sendAheadForPeople(pool, { crowds: { orderCrowdLook: () => null } });
  assert.deepEqual([none.sent, pool.sent], [[], []]);
});
