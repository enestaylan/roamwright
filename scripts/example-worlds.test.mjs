import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exampleWorlds } from './example-worlds.mjs';

test('the example worlds are found, and pages for looking at one part are none', () => {
  const worlds = exampleWorlds();
  assert.ok(worlds.includes('small-place') && worlds.includes('istanbul-1580'));
  assert.ok(worlds.every(name => !name.startsWith('try-')));
});
