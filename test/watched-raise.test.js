/** A raise in a drawn world: a clean frame first, and whoever held one is told of by name. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { createWatchedRaise } from '../runtime/loading/watched-raise.js';

function watched(options = {}, held = 90) {
  const told = [],
    waits = [],
    frames = {
      nextFrame: async () => void waits.push('frame'),
      painted: async () => void waits.push('painted'),
      watchFrames: () => (waits.push('watch'), () => held),
    };
  return { told, waits, raise: createWatchedRaise({ isDrawn: () => true, onHeld: (...row) => told.push(row), frames, ...options }) };
}

test('what held a frame is told of with its name, and what did not is not', async () => {
  const slow = watched(),
    quick = watched({}, 12);
  await slow.raise('mill', async () => {});
  await quick.raise('inn', async () => {});
  assert.deepEqual(slow.told, [['mill', 90]]);
  assert.deepEqual(quick.told, []);
  assert.deepEqual(slow.waits, ['frame', 'watch']);
});

test('nothing waits or is watched where no frame shows the world, nor watched behind a curtain', async () => {
  const title = watched({ isDrawn: () => false }),
    curtain = watched({ isUnseen: () => true });
  await title.raise('mill', async () => {});
  await curtain.raise('mill', async () => {});
  assert.deepEqual([title.waits, curtain.waits], [[], ['frame']]);
  assert.deepEqual([...title.told, ...curtain.told], []);
});

test('the first raise after a long job gives a painted frame more, once', async () => {
  const { raise, waits } = watched({ isSettling: () => true });
  await raise('mill', async () => {});
  await raise('inn', async () => {});
  assert.deepEqual(waits, ['frame', 'painted', 'frame', 'watch', 'frame', 'watch']);
});

test('a raise that fails is told of too, and its fault goes on to the caller', async () => {
  const { raise, told } = watched();
  await assert.rejects(
    raise('mill', async () => {
      throw new Error('no stone');
    }),
    /no stone/,
  );
  assert.equal(told.length, 1);
});
