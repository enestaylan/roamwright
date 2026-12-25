import assert from 'node:assert/strict';
import test from 'node:test';
import { createFetchedPart } from '../runtime/loading/fetched-part.js';

const settled = () => new Promise(done => setImmediate(done));

test('a part is fetched once, at its first use, and the last ask is the one done', async () => {
  const done = [],
    waits = [];
  let fetches = 0,
    bring;
  const part = createFetchedPart({
    fetch: () => (fetches++, new Promise(resolve => (bring = resolve))),
    onWait: waiting => waits.push(waiting),
  });
  assert.equal(fetches, 0, 'not before it is asked for');
  part.use(it => done.push(['first', it]));
  part.use(it => done.push(['second', it]));
  assert.equal(part.isHere, false);
  bring('wiki');
  await settled();
  part.use(it => done.push(['third', it]));
  assert.deepEqual(done, [
    ['second', 'wiki'],
    ['third', 'wiki'],
  ]);
  assert.deepEqual([fetches, part.isHere, waits], [1, true, [true, false]]);
});

test('a fetch that failed is told and tried again; a part nobody waits for any more is kept and left alone', async () => {
  const told = [],
    done = [];
  let isOnline = false,
    isWanted = false;
  const part = createFetchedPart({
    fetch: async () => {
      if (!isOnline) throw new Error('offline');
      return 'graph';
    },
    onFail: ({ message }) => told.push(message),
    isWanted: () => isWanted,
  });
  part.use(it => done.push(it));
  await settled();
  assert.deepEqual([told, done, part.isHere], [['offline'], [], false]);
  isOnline = true;
  part.use(it => done.push(it));
  await settled();
  assert.deepEqual([done, part.isHere], [[], true], 'the visitor had shut it');
  isWanted = true;
  part.use(it => done.push(it));
  assert.deepEqual(done, ['graph']);
});
