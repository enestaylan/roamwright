import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { createNextTask } from '../runtime/frames/next-task.js';

test('tasks run in their order, those queued by a task after it', async () => {
  const nextTask = createNextTask(),
    ran = [];
  await new Promise(resolve => {
    nextTask(() => {
      ran.push(1);
      nextTask(() => {
        ran.push(3);
        resolve();
      });
    });
    nextTask(() => ran.push(2));
  });
  assert.deepEqual(ran, [1, 2, 3]);
});

test('a process ends once its tasks have run, and not before', async () => {
  const module = new URL('../runtime/frames/next-task.js', import.meta.url).href,
    script = `const { createNextTask } = await import('${module}');
      const nextTask = createNextTask();
      nextTask(() => { console.log('first'); nextTask(() => console.log('second')); });`;
  const { stdout } = await promisify(execFile)(process.execPath, ['--input-type=module', '-e', script], { timeout: 20000 });
  assert.equal(stdout, 'first\nsecond\n');
});
