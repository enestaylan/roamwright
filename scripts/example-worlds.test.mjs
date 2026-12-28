import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exampleWorlds, OWN_WAYS, ownWaysOf } from './example-worlds.mjs';

test('what every world has from the engine is told where an example does it itself', () => {
  const told = ownWaysOf(
    [
      "import { createWorld } from 'roamwright/rendering/world/world.js';",
      'renderer.setPixelRatio(Math.min(2, devicePixelRatio));',
      '// localStorage is spoken of here and not used',
      "canvas.addEventListener('pointerdown', look);",
      "const kept = localStorage.getItem('quality');",
      'requestAnimationFrame(draw);',
    ].join('\n'),
  );
  assert.deepEqual(
    told.map(({ line }) => line),
    [2, 4, 5, 6],
  );
  for (const { way } of told) assert.ok(way in OWN_WAYS);
});

test('a world of data and calls does nothing of the kind', () => {
  assert.deepEqual(ownWaysOf("export const places = [{ name: 'The mill', x: 12, z: 4 }];\ncreateWorld({ places });"), []);
});

test('the example worlds are found, and pages for looking at one part are none', () => {
  const worlds = exampleWorlds();
  assert.ok(worlds.includes('small-place') && worlds.includes('istanbul-1580'));
  assert.ok(worlds.every(name => !name.startsWith('try-')));
});
