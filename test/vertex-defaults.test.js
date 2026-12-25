// A value set for a vertex attribute the geometry lacks stays in the graphics card's slot after the draw, and the next mesh whose
// geometry lacks another attribute in that slot reads it: the banks of a river (8, 1, 99, 99), read as the tag of a hair tuft,
// once cut whole dragons away. So no material of the engine sets one: its shader takes the card's own unset value, (0, 0, 0, 1),
// for "nothing said".

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const FOLDERS = ['geometry', 'motion', 'rendering', 'runtime'];

test('no material leaves a loose value behind for a vertex attribute', () => {
  const setting = FOLDERS.flatMap(folder =>
    readdirSync(new URL(`../${folder}/`, import.meta.url), { recursive: true })
      .filter(file => file.endsWith('.js'))
      .map(file => `${folder}/${file}`),
  ).filter(file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').includes('defaultAttributeValues'));
  assert.deepEqual(setting, []);
});
