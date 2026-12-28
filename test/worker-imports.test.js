import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { workerImports } from '../runtime/workers/worker-imports.js';

const FILES = {
  'http://town/worker.js': "import { a } from './a.js';\nimport { plain } from './plain.js';\na(plain);\n",
  'http://town/a.js': "import * as THREE from 'three';\nexport const a = () => THREE;\n",
  'http://town/plain.js': 'export const plain = 1; // not import.meta\n',
  'http://town/place.js': "export const at = new URL('./x.png', import.meta.url);\n",
  'http://town/both.js': "import './plain.js';\nimport './place.js';\nimport { a } from './a.js';\n",
};
const real = { fetch: globalThis.fetch, create: URL.createObjectURL };
let written;
beforeEach(() => {
  written = [];
  globalThis.fetch = async url => ({ ok: url in FILES, status: 404, text: async () => FILES[url] });
  URL.createObjectURL = blob => `blob:${written.push(blob) - 1}`;
});
afterEach(() => {
  globalThis.fetch = real.fetch;
  URL.createObjectURL = real.create;
});

test('every module is given anew with the names written out, so that a worker asks the network for nothing but what a page maps', async () => {
  const entry = await workerImports('http://town/worker.js', { three: 'http://town/three.js' });
  assert.equal(entry, 'blob:2');
  const texts = await Promise.all(written.map(blob => blob.text())),
    left = texts.flatMap(text => Array.from(text.matchAll(/from '([^']+)'/g), ([, address]) => address));
  assert.deepEqual(left.sort(), ['blob:0', 'blob:1', 'http://town/three.js']);
  assert.ok(texts[2].includes('//# sourceURL=http://town/worker.js'), 'an error still tells where it was');
});

test('a module that asks for its own address is loaded from there', async () => {
  await workerImports('http://town/both.js', { three: 'http://town/three.js' });
  const texts = await Promise.all(written.map(blob => blob.text()));
  assert.equal(written.length, 3);
  assert.match(texts.at(-1), /import 'blob:\d';\nimport 'http:\/\/town\/place\.js';/);
});

test('a worker that is missing is told', async () => {
  await assert.rejects(workerImports('http://town/none.js', {}), /none\.js: 404/);
});
