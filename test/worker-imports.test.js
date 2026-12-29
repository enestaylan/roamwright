import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { afterEach, beforeEach, test } from 'node:test';
import { workerImports } from '../runtime/workers/worker-imports.js';

const FILES = {
  'http://town/worker.js': "import { a } from './a.js';\nimport { plain } from './plain.js';\na(plain);\n",
  'http://town/a.js': "import * as THREE from 'three';\nexport const a = () => THREE;\n",
  'http://town/plain.js': 'export const plain = 1;\n',
};
const real = { fetch: globalThis.fetch, create: URL.createObjectURL };
let written, asked;
beforeEach(() => {
  written = [];
  asked = [];
  globalThis.fetch = async url => {
    asked.push(url);
    return { ok: url in FILES, status: 404, text: async () => FILES[url] };
  };
  URL.createObjectURL = blob => `blob:${written.push(blob) - 1}`;
});
afterEach(() => {
  globalThis.fetch = real.fetch;
  URL.createObjectURL = real.create;
});

test('each module is asked for once and given anew, with the names of the page written out', async () => {
  const entry = await workerImports('http://town/worker.js', { three: 'http://town/three.js' });
  assert.deepEqual(asked.toSorted(), Object.keys(FILES).toSorted());
  const texts = await Promise.all(written.map(blob => blob.text())),
    named = text => Array.from(text.matchAll(/from '([^']+)'/g), found => found[1]);
  assert.deepEqual(
    texts.flatMap(named).filter(name => !name.startsWith('blob:')),
    ['http://town/three.js'],
    'a worker asks for nothing else',
  );
  const last = texts.at(Number(entry.slice(5)));
  assert.equal(named(last).length, 2);
  assert.match(last, /sourceURL=http:\/\/town\/worker\.js/, 'an error in it is told by its own name');
});

test('a name for a folder, and what is loaded only when asked for, are written out too', async () => {
  Object.assign(FILES, {
    'http://town/late.js': "/** @type {import('./no-such.js').Late} */\nexport const jobs = { late: () => import('./job.js') };\n",
    'http://town/job.js': "import { plain } from 'town/plain.js';\nimport { gone } from 'elsewhere/gone.js';\n",
  });
  const entry = await workerImports('http://town/late.js', { 'town/': 'http://town/' }),
    texts = await Promise.all(written.map(blob => blob.text()));
  assert.deepEqual(asked, ['http://town/late.js', 'http://town/job.js', 'http://town/plain.js']);
  assert.match(texts.at(Number(entry.slice(5))), /import\('\.\/no-such\.js'\)[^]*import\('blob:1'\)/);
  assert.match(texts[1], /from 'blob:0'[^]*from 'elsewhere\/gone\.js'/);
});

test('a worker that is missing is told', async () => {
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
  const texts = await Promise.all(written.map(blob => blob.text())),
    hill = texts.findIndex(text => text.includes('sourceURL=http://lib/hill.js'));
  assert.equal(texts.length, 3, 'the modules of the folder are given anew too');
  assert.ok(texts[Number(entry.slice(5))].includes(`from 'blob:${hill}'`));
  assert.ok(texts[hill].startsWith("/**\n * import { hill } from 'lib/hill.js';\n"), 'the comment stays as it was');
});

test('modules that name each other in a circle are told, by whatever way they are come to', async () => {
  Object.assign(FILES, {
    'http://town/round.js': "import { left } from './left.js';\nimport { right } from './right.js';\nleft(right);\n",
    'http://town/left.js': "import { right } from './right.js';\nexport const left = () => right;\n",
    'http://town/right.js': "import { left } from './left.js';\nexport const right = () => left;\n",
  });
  await assert.rejects(workerImports('http://town/round.js', {}), /(left|right)\.js name each other in a circle/);
});

test('no worker of the engine or of its examples has modules in a circle', async () => {
  const root = new URL('../', import.meta.url);
  globalThis.fetch = async url => ({ ok: true, text: () => readFile(new URL(url), 'utf8') });
  for (const worker of ['rendering/world/world-worker.js', 'examples/bilkent/worker.js'])
    assert.match(await workerImports(new URL(worker, root), { three: 'http://town/three.js', 'roamwright/': root.href }), /^blob:/, worker);
});
