import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSceneFade } from '../runtime/films/scene-fade.js';

test('a scene fade holds black on the scene clock and clears on end or skip', () => {
  const animations = [];
  const fade = createSceneFade((keys, options) => {
    const animation = {
      keys,
      options,
      pause() {
        this.paused = true;
      },
      cancel() {
        this.cancelled = true;
      },
    };
    animations.push(animation);
    return animation;
  });
  fade.start(12, 1, 2, 1);
  const [animation] = animations;
  assert.equal(animation.options.duration, 4000);
  assert.deepEqual(
    animation.keys.map(({ offset, opacity }) => [offset, opacity]),
    [
      [0, 0],
      [0.25, 1],
      [0.75, 1],
      [1, 0],
    ],
  );
  assert.equal(animation.paused, true);
  fade.update(14);
  assert.equal(animation.currentTime, 2000);
  fade.update(14);
  assert.equal(animation.currentTime, 2000);
  fade.update(16);
  assert.equal(animation.cancelled, true);
  fade.start(12, 0, 3, 0);
  fade.clear();
  assert.equal(animations[1].cancelled, true);
});
