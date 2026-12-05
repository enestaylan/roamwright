import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { computePreloads, clipDescription, escapeHtml } from './site.mjs';
import { retainBuilds } from './keep-builds.mjs';

test('escapeHtml, clipDescription, and computePreloads produce expected markup and preload sets', () => {
  assert.equal(escapeHtml('<a "b" & c>'), '&lt;a &quot;b&quot; &amp; c&gt;');
  assert.equal(clipDescription('Short text.', 50), 'Short text.');
  assert.equal(clipDescription('One two three four five six', 14), 'One two three…');

  const res = computePreloads({
    imports: {
      'main.js': ['main.js', 'part-boot.js'],
      'workers/worker.js': ['worker.js', 'part-boot.js'],
      'world/land-a.js': ['part-landa.js', 'part-boot.js', 'part-shared.js'],
      'data/scene-scripts/1.js': ['part-s1.js', 'part-boot.js'],
      'node_modules/three/examples/jsm/postprocessing/EffectComposer.js': ['part-addon.js'],
    },
    engine: {
      files: [
        'roamwright/0.48.0/engine-1.js',
        'roamwright/0.48.0/worker-1.js',
        'roamwright/0.48.0/optional-1.js',
        'roamwright/0.48.0/shared-1.js',
        'roamwright/0.48.0/unvisited-1.js',
      ],
      preload: ['roamwright/0.48.0/engine-1.js'],
      byAppFile: {
        'worker.js': ['roamwright/0.48.0/worker-1.js'],
        'part-shared.js': ['roamwright/0.48.0/engine-1.js', 'roamwright/0.48.0/optional-1.js', 'roamwright/0.48.0/shared-1.js'],
      },
    },
    base: '/world/',
    appDir: 'app-0123456789/',
    library: '/world/three-r187/three.module.min.js',
    landParts: { north: 'world/land-a.js' },
    crossingStorageKey: 'world:crossing',
    landPartForScene: () => 'world/land-a.js',
  });
  assert.match(res.preloads, /three\.module\.min\.js/);
  assert.match(res.preloads, /engine-1\.js/);
  assert.match(res.landPreloads('north'), /part-landa\.js/);
  assert.deepEqual(res.landScenes['world/land-a.js'], ['part-s1.js']);
  assert.deepEqual(res.laterParts['world/land-a.js'], ['part-landa.js', 'part-shared.js']);
  assert.deepEqual(
    res.firstFiles.filter(file => file.includes('/roamwright/')),
    ['/world/roamwright/0.48.0/engine-1.js', '/world/roamwright/0.48.0/worker-1.js'],
  );
  assert.deepEqual(res.partEngineFiles, {
    'world/land-a.js': ['/world/roamwright/0.48.0/optional-1.js', '/world/roamwright/0.48.0/shared-1.js'],
  });
});

test('retainBuilds writes files.json and builds.json and copies prior build files', async t => {
  const folder = await mkdtemp(join(tmpdir(), 'rw-keep-builds-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  await mkdir(join(folder, 'app-aaaaaaaaaa'), { recursive: true });
  await mkdir(join(folder, 'roamwright/0.48.0'), { recursive: true });
  await mkdir(join(folder, 'three-r187'), { recursive: true });
  await writeFile(join(folder, 'version.json'), JSON.stringify({ build: 'aaaaaaaaaa' }));
  await writeFile(join(folder, 'app-aaaaaaaaaa/main.js'), 'export const x=1;');
  await writeFile(join(folder, 'app-aaaaaaaaaa/app.css'), 'body{}');
  await writeFile(join(folder, 'roamwright/0.48.0/engine-1.js'), 'export const e=1;');

  const previousThree = 'three-r187/three-0123456789abcdef.min.js';
  const fullThree = 'three-r187/three.module.min.js';
  await writeFile(join(folder, 'three-r187/three-fedcba9876543210.min.js'), 'new vendor');
  await writeFile(join(folder, 'three-r187/LICENSE'), 'shared license');
  const remote = {
    ['https://example.com/world/' + previousThree]: Buffer.from('old vendor'),
    ['https://example.com/world/' + fullThree]: Buffer.from('whole vendor'),
    'https://example.com/world/version.json': { build: 'bbbbbbbbbb' },
    'https://example.com/world/builds.json': {
      builds: [{ hash: 'bbbbbbbbbb', at: Date.now() - 1000, engineFiles: ['roamwright/0.48.0/engine-1.js'] }],
    },
    'https://example.com/world/app-bbbbbbbbbb/files.json': ['main.js', 'app.css'],
    'https://example.com/world/app-bbbbbbbbbb/main.js': Buffer.from(`import '../${previousThree}';import '../${fullThree}'`),
    'https://example.com/world/app-bbbbbbbbbb/app.css': Buffer.from('body{margin:0}'),
  };
  const { current, kept } = await retainBuilds({
    folder,
    live: 'https://example.com/world/',
    requireCurrent: true,
    fetcher: async (url, kind) => {
      if (!(url in remote)) throw new Error('404 ' + url);
      return kind === 'json' ? remote[url] : Buffer.from(remote[url]);
    },
  });
  assert.equal(await readFile(join(folder, previousThree), 'utf8'), 'old vendor');
  assert.equal(await readFile(join(folder, fullThree), 'utf8'), 'whole vendor');
  assert.equal(current, 'aaaaaaaaaa');
  assert.deepEqual(
    kept.map(b => b.hash),
    ['aaaaaaaaaa', 'bbbbbbbbbb'],
  );
});
