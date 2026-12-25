import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { parse } from 'acorn';
import { marshBeds, PLANT_NAMES, SHADE_DRIFTS } from '../index.js';
import { plantedNames } from '../scripts/plant-names.mjs';

test('the names planted are read through picks, tables and lists', () => {
  const names = source => plantedNames(source, parse).map(({ name }) => name);
  assert.deepEqual(names("plant('oak', t, m); set.plant(dry ? 'ash' : 'elm', t, m); plant(x, z, 3);"), ['oak', 'ash', 'elm']);
  assert.deepEqual(names("const A = Object.freeze({ kinds: ['fir', 'yew'] }), k = A.kinds[2]; plant(k, t, m);"), ['fir', 'yew']);
  assert.deepEqual(names("const W = ['fern']; const w = pick(rng, W); plant(w, t, m); shrubStand(['box', ...W]);"), [
    'fern',
    'box',
    'fern',
  ]);
  assert.deepEqual(names("standRows(group, [{ names: ['reed'], rows }]);"), ['reed']);
});

test('every plant the engine and its examples name is one that is grown', () => {
  const known = new Set(PLANT_NAMES),
    root = new URL('../', import.meta.url);
  let told = 0;
  for (const folder of ['geometry', 'rendering', 'examples'])
    for (const file of readdirSync(new URL(folder, root), { recursive: true }).filter(name => name.endsWith('.js')))
      for (const { name, line } of plantedNames(readFileSync(new URL(`${folder}/${file}`, root), 'utf8'), parse)) {
        told++;
        assert.ok(known.has(name), `${folder}/${file}:${line} plants '${name}', which no grower knows`);
      }
  assert.ok(told > 15, `${told} names read`);
});

test('so is every plant a marsh and a wood are laid out with', () => {
  const rows = Array.from({ length: 400 }, (_, i) => [i, -(i % 20) * 0.1 + 0.4, i * 3.7, 1, 0, 1]),
    beds = marshBeds(rows, { waterLevel: 0, noise: (x, z) => Math.abs(Math.sin(x * 12.9 + z * 7.1)) });
  assert.ok(beds.length > 3);
  for (const name of [...beds.flatMap(bed => bed.names), ...Object.keys(SHADE_DRIFTS)]) assert.ok(PLANT_NAMES.includes(name), name);
});
