import assert from 'node:assert/strict';
import test from 'node:test';
import { createIrisMoods } from '../motion/people/iris-moods.js';

const run = (iris, mood, seconds) => {
  for (let t = 0; t < seconds; t += 0.05) iris.ease(mood, 0.05);
};

test('eyes take the colour of a mood that has one, pass from one to the next, and come back to their own', () => {
  const iris = createIrisMoods({ anger: 0x000000, wonder: 0x00ff00 });
  assert.equal(iris.tint[3], 0);
  run(iris, 'wonder', 0.05);
  assert.deepEqual(iris.tint.slice(0, 3), [0, 1, 0], 'the first colour comes in whole, by its share alone');
  run(iris, 'wonder', 6);
  assert.ok(iris.tint[3] > 0.98);
  run(iris, 'anger', 0.5);
  assert.ok(iris.tint[1] > 0.2 && iris.tint[1] < 0.8, 'on the way between the two');
  run(iris, 'calm', 6);
  assert.ok(iris.tint[3] < 0.02);
});
