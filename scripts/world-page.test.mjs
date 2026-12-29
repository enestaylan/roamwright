import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { OWN_WAYS, ownWaysOf, runWorldPage } from './world-page.mjs';

test('what every world has from the engine is told where a world does it itself', () => {
  const told = ownWaysOf(
    [
      "import { createWorld } from 'roamwright/rendering/world/world.js';",
      'renderer.setPixelRatio(Math.min(2, devicePixelRatio));',
      '// localStorage is spoken of here and not used',
      "canvas.addEventListener('pointerdown', look);",
      "const kept = localStorage.getItem('quality');",
      'requestAnimationFrame(draw);',
      'start(); // as requestAnimationFrame would',
      "const sheet = document.createElement('div');",
    ].join('\n'),
  );
  assert.deepEqual(
    told.map(({ line, way }) => [line, way]),
    [[2, 'size'], [4, 'input'], [5, 'store'], [6, 'frames'], [8, 'parts']], // prettier-ignore
  );
  for (const { way } of told) assert.ok(way in OWN_WAYS);
});

test('a world of data and calls does nothing of the kind', () => {
  assert.deepEqual(ownWaysOf("export const places = [{ name: 'The mill', x: 12, z: 4 }];\ncreateWorld({ places });"), []);
});

test('a world is refused for one such line, and shown those of a folder that is asked for', () => {
  const root = mkdtempSync(join(tmpdir(), 'world-page-')),
    lines = [],
    out = { log: text => lines.push(text), error: text => lines.push(text) };
  try {
    for (const folder of ['src/ui', 'src/land']) mkdirSync(join(root, folder), { recursive: true });
    writeFileSync(join(root, 'src/ui/map.js'), "map.innerHTML = '';\n");
    writeFileSync(join(root, 'src/land/hill.js'), 'export const HIGH = 40;\n');
    assert.equal(runWorldPage({ root, entries: ['src'], out }), 1);
    assert.match(lines[0], /^page: src\/ui\/map\.js:1: buttons, words and panels/);
    lines.length = 0;
    assert.equal(runWorldPage({ root, entries: ['src'], args: ['src/land'], out }), 0);
    assert.deepEqual(lines, ['page: 1 modules, and nothing of a page of their own']);
  } finally {
    rmSync(root, { recursive: true });
  }
});
