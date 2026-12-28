import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { workerImports } from '../runtime/workers/worker-imports.js';

const FILES = {
  'http://town/worker.js': "import { a } from './a.js';\nimport { plain } from './plain.js';\na(plain);\n",
  'http://town/a.js': "import * as THREE from 'three';\nexport const a = () => THREE;\n",
  'http://town/plain.js': 'export const plain = 1;\n',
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

test('a module that names what a page maps is given anew, with all that lead to it, and no other', async () => {
  const entry = await workerImports('http://town/worker.js', { three: 'http://town/three.js' });
  assert.equal(written.length, 2);
  assert.match(entry, /^blob:/);
  const texts = await Promise.all(written.map(blob => blob.text()));
  assert.ok(texts[0].includes("from 'http://town/three.js'"));
  assert.ok(texts[1].includes("from 'blob:0'") && texts[1].includes('plain.js'));
});

test('a worker that names nothing is loaded from where it is, and one that is missing is told', async () => {
  assert.equal(await workerImports('http://town/plain.js', { three: 'http://town/three.js' }), 'http://town/plain.js');
  await assert.rejects(workerImports('http://town/none.js', {}), /none\.js: 404/);
});

test('a name that stands for a folder leads into it, and one in the comment of a module to nothing', async () => {
  const told = "/**\n * import { hill } from 'lib/hill.js';\n */\nimport { flat } from './flat.js';\nexport const hill = flat;\n";
  Object.assign(FILES, {
    'http://town/own.js': "import { hill } from 'lib/hill.js';\nhill;\n",
    'http://lib/hill.js': told,
    'http://lib/flat.js': 'export const flat = 0;\n',
  });
  const entry = await workerImports('http://town/own.js', { 'lib/': 'http://lib/' });
  assert.match(entry, /^blob:/);
  assert.equal(written.length, 1);
  assert.ok((await written[0].text()).includes("from 'http://lib/hill.js'"));
});
