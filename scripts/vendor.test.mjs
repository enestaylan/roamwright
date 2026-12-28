import { bundleApp } from './bundle.mjs';
import assert from 'node:assert/strict';
import { parse } from 'acorn';
import test from 'node:test';
import { engineGroup, partitionJobEngine, sharedChunks } from './engine-groups.mjs';
import { engineImports, exportName, usedEngineExports } from './vendor.mjs';

test('engineImports keeps each engine subpath once and leaves everything else out', () => {
  const imports = [
    { path: 'roamwright/math/numbers/noise.js' },
    { path: 'three' },
    { path: 'roamwright/runtime/workers/pool.js' },
    { path: 'roamwright/math/numbers/noise.js' },
    { path: './app/main.js' },
  ];
  assert.deepEqual([...engineImports(imports)].sort(), ['roamwright/math/numbers/noise.js', 'roamwright/runtime/workers/pool.js']);
  assert.deepEqual(
    [...engineImports([{ path: 'math/numbers/scalar.js' }], 'math/')],
    ['math/numbers/scalar.js'],
    'the prefix is the caller`s to say',
  );
});

test('usedEngineExports names the exports a tree-shaken output still imports, and a namespace import keeps the whole subpath', () => {
  const files = [
    {
      path: 'app/main.js',
      text: 'import { a, b as c } from "roamwright/math/numbers/noise.js"; import * as pool from "roamwright/runtime/workers/pool.js"; export { a, c, pool };',
    },
  ];
  const outputs = {
    'app/main.js': {
      imports: [
        { path: 'roamwright/math/numbers/noise.js', external: true, kind: 'import-statement' },
        { path: 'roamwright/runtime/workers/pool.js', external: true, kind: 'import-statement' },
      ],
    },
  };
  const used = usedEngineExports(files, outputs, { parse });
  assert.deepEqual(
    [...used.get('roamwright/math/numbers/noise.js')].sort(),
    ['a', 'b'],
    'by the names the engine exports, whatever they are called here',
  );
  assert.equal(used.get('roamwright/runtime/workers/pool.js'), null, 'a namespace import: every export of the subpath is kept');
});

test("engineGroup keeps what only the workers' jobs build with out of the file the page starts with", () => {
  const sets = {
      startup: new Set(['roamwright/a.js', 'roamwright/both.js', 'roamwright/boot.js']),
      workerStartup: new Set(['roamwright/boot.js']),
      workerJobs: new Set(['roamwright/both.js', 'roamwright/job.js', 'roamwright/one.js']),
      jobGroups: new Map([['roamwright/one.js', 'work-towns']]),
      optionalGroups: new Map([['roamwright/land.js', 'optional-land-0']]),
    },
    groupOf = name => engineGroup(`roamwright/${name}.js`, sets);
  assert.deepEqual(['a', 'both', 'boot', 'job', 'one', 'land', 'rest'].map(groupOf), [
    'engine',
    'jobs',
    'worker',
    'work',
    'work-towns',
    'optional-land-0',
    'optional',
  ]);
});

test('a short export name belongs to one binding whatever other imports the world adds', () => {
  const name = exportName('a.js', 'height');
  assert.match(name, /^m[\w$]{7}$/);
  assert.notEqual(name, exportName('b.js', 'height'));
  assert.notEqual(name, exportName('a.js', 'width'));
  assert.equal(name, exportName('a.js', 'height'));
});

test('a job and a land sharing a builder keep its parts out of unrelated jobs', () => {
  const entries = {
    'work-town': ['roof', 'wall', 'stone'],
    'optional-work-town': ['wall', 'stone', 'gate'],
    'work-rocks': ['stone', 'cliff'],
    'optional-lazy-scenes': ['gate'],
  };
  const chunks = sharedChunks(new Set(Object.values(entries).flat()), Object.keys(entries), name => new Set(entries[name]));
  assert.deepEqual(Object.fromEntries(chunks), { wall: 'shared-work-town', stone: 'shared-work', gate: 'shared-work-town' });
});

test('partitionJobEngine gives a job a file of its own of what no other job uses', () => {
  const jobs = new Map([
    ['src/jobs/towns.js', new Set(['wall', 'roof', 'tree'])],
    ['src/jobs/woods.js', new Set(['tree', 'moss'])],
    ['src/jobs/both.js', new Set(['roof', 'tree'])],
  ]);
  assert.deepEqual([...partitionJobEngine(jobs)].sort(), [
    ['moss', 'work-woods'],
    ['wall', 'work-towns'],
  ]);
});

test('a page of parts whose script imports all of the engine is told so in a line', async () => {
  const inputs = { 'src/main.js': { imports: [{ path: 'roamwright/index.js', kind: 'import-statement', original: 'roamwright' }] } },
    esbuild = { build: async () => ({ metafile: { inputs }, outputFiles: [] }) };
  await assert.rejects(bundleApp({ esbuild, buildOptions: { entryPoints: ['src/main.js'] } }), /src\/main\.js imports all of roamwright/);
});
