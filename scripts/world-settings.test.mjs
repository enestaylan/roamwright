import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { worldSettings } from './world-settings.mjs';

function worldOf(t, files) {
  const root = mkdtempSync(join(tmpdir(), 'world-settings-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  }
  return root;
}
const PLACE = "export const places = [{ name: 'Quillanmoor' }].map(place => ({ ...place }));\n",
  MILL = "import { box } from 'roamwright';\nexport const mill = () => box();\n";

test('of a world that says nothing its code and its data are found', t => {
  const settings = worldSettings(
    worldOf(t, {
      'place.js': PLACE,
      'world.js': MILL,
      'coast/quay.js': MILL,
      'coast/quay-rows.js': PLACE,
      'eslint.config.js': '',
      'tools/count.js': MILL,
      'site/made.js': MILL,
      'node_modules/kit/index.js': MILL,
      'docs/notes.md': '',
    }),
  );
  assert.deepEqual(settings.code, ['coast', 'place.js', 'world.js']);
  assert.deepEqual(settings.data, ['coast/quay-rows.js', 'place.js']);
  assert.deepEqual([settings.generic, settings.readable], [settings.code, settings.code]);
  assert.ok(settings.names().has('quillanmoor'));
  assert.deepEqual(settings.lists.shape, 'checks/shape.yaml');
});

test('src/ is the world where there is one, and its data folder the data', t => {
  const { code, data } = worldSettings(worldOf(t, { 'src/data/places.js': PLACE, 'src/mill.js': MILL, 'serve.js': MILL }));
  assert.deepEqual([code, data], [['src'], ['src/data']]);
});

test('what a world says of itself counts, and a field there is not is told', t => {
  const said = "names:\n  - tarn\nsource: '\\bmap \\d'\nlists:\n  code: kept/code.yaml\nbuild:\n  site: public\n",
    root = worldOf(t, { 'src/data/places.js': PLACE, 'roamwright.yaml': said }),
    { names, source, lists, build } = worldSettings(root);
  assert.ok(names().has('tarn') && names().has('quillanmoor'));
  assert.ok(source.test('// after Map 3') && !source.test('// after the map'));
  assert.deepEqual([lists.code, lists.shape, build.site], ['kept/code.yaml', 'checks/shape.yaml', 'public']);
  assert.throws(() => worldSettings(worldOf(t, { 'roamwright.yaml': 'colour: red\n' })), /there is no colour; there is code, data/);
});
