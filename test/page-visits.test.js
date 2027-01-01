// Each direct address and each worker count gets a fresh tab and shares the same opening limit.
import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { visitPages } from '../scripts/page-visits.mjs';

test('one world can use both free places to open its other addresses and worker counts', async () => {
  let opening = 0,
    peak = 0,
    walked = false;
  const seen = [];
  await visitPages(
    ['town'],
    2,
    1,
    async (world, whileWalked) => {
      assert.equal(world, 'town');
      await whileWalked(async () => {
        walked = true;
      });
    },
    () =>
      ['first', 'second', 'none', 'one'].map(name => async () => {
        assert.ok(walked);
        seen.push(name);
        peak = Math.max(peak, ++opening);
        await nextTurn();
        opening--;
      }),
  );
  assert.deepEqual(seen, ['first', 'second', 'none', 'one']);
  assert.equal(opening, 0);
  assert.equal(peak, 2);
});

test('walks and later openings share their limits across worlds, and failed visits fail the check', async () => {
  let opening = 0,
    walking = 0;
  const visit = async () => {
    assert.ok(++opening <= 2);
    await nextTurn();
    opening--;
  };
  const open = async (world, whileWalked) => {
    await visit();
    await whileWalked(async () => {
      assert.equal(++walking, 1);
      await nextTurn();
      walking--;
    });
  };
  await visitPages(['one', 'two', 'three'], 2, 1, open, () => [visit, visit]);
  await assert.rejects(
    visitPages(['one'], 2, 1, open, () => [
      async () => {
        throw new Error('missing page');
      },
    ]),
    /missing page/,
  );
});
