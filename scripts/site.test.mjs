import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { computePreloads } from './site.mjs';
import { landOfPage, liftBuild, stepsOfPage } from './start-script.mjs';
import { retainBuilds } from './keep-builds.mjs';

test('computePreloads produces the expected markup and preload sets', () => {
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
  assert.match(res.landPreloads('"north"'), /part-landa\.js/);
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

test('liftBuild leaves a page that stands still from build to build, and a start script that says the same as the page did', () => {
  const built = hash =>
    `<head><title>x</title><script>var w="/w/app-${hash}/worker.js"</script><link rel="stylesheet" href="/w/app-${hash}/app.css" /></head>` +
    `<body><p id="t-updated" class="u">Updated <time datetime="${hash}">${hash}</time></p><p>words</p><script type="module" src="/w/app-${hash}/main.js" onerror="failed()"></script></body>`;
  const of = hash =>
    liftBuild(built(hash), { appFolder: `app-${hash}/`, src: '/w/start.js', links: '<link rel="modulepreload" href="/w/e.js">' });
  const [one, two] = [of('aaaaaaaaaa'), of('bbbbbbbbbb')];
  assert.equal(one.page, two.page);
  assert.match(landOfPage(one.page, 'north'), /<title>x<\/title><script src="\/w\/start\.js" data-land="north"><\/script><\/head>/);
  assert.match(landOfPage(one.page, null), /<script src="\/w\/start\.js"><\/script>/);
  assert.equal(stepsOfPage('<body class="x"><p>', 11), '<body data-arrival-steps="11" class="x"><p>');
  assert.equal(stepsOfPage('<body>', null), '<body>');
  const said = [],
    window = {},
    document = { write: text => said.push(text) };
  new Function('window', 'document', one.start)(window, document);
  assert.equal(window.worldTime, '<time datetime="aaaaaaaaaa">aaaaaaaaaa</time>');
  assert.match(one.page, /<p id="t-updated" class="u">Updated <script>document\.write\(worldTime\)<\/script><\/p>/);
  const late = one.page.match(/<p>words<\/p><script>([\s\S]*?)<\/script>/)[1];
  new Function('worldScript', 'document', late)(window.worldScript, document);
  assert.deepEqual(said, [
    '<link rel="modulepreload" href="/w/e.js"><link rel="stylesheet" href="/w/app-aaaaaaaaaa/app.css" />',
    '<script type="module" src="/w/app-aaaaaaaaaa/main.js" onerror="failed()"></script>',
  ]);
  assert.match(one.start, /var w="\/w\/app-aaaaaaaaaa\/worker\.js"/);
  assert.throws(() => liftBuild('<p>no build</p>', { appFolder: 'app-aaaaaaaaaa/', src: '/w/start.js' }), /names no build/);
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

test('retainBuilds with a cache fetches each retained file once, and keeps in the cache only what it retained', async t => {
  const root = await mkdtemp(join(tmpdir(), 'rw-keep-cache-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const cache = join(root, 'cache');
  const live = 'https://example.com/world/';
  const site = async (current, previous, olderBuilds) => {
    const folder = join(root, current);
    await mkdir(join(folder, `app-${current}`), { recursive: true });
    await mkdir(join(folder, 'roamwright/0.48.0'), { recursive: true });
    await writeFile(join(folder, 'version.json'), JSON.stringify({ build: current }));
    await writeFile(join(folder, `app-${current}/main.js`), 'export const x=1;');
    await writeFile(join(folder, `app-${current}/app.css`), 'body{}');
    await writeFile(join(folder, 'roamwright/0.48.0/engine-1.js'), 'export const e=1;');
    const remote = {
      [live + 'version.json']: { build: previous },
      [live + 'builds.json']: {
        builds: olderBuilds.map(hash => ({ hash, at: Date.now() - 1000, engineFiles: ['roamwright/0.47.0/engine-0.js'] })),
      },
      [live + 'roamwright/0.47.0/engine-0.js']: 'old engine',
    };
    for (const hash of olderBuilds) {
      remote[`${live}app-${hash}/files.json`] = ['main.js', 'app.css'];
      remote[`${live}app-${hash}/main.js`] = `export const build='${hash}';`;
      remote[`${live}app-${hash}/app.css`] = 'body{margin:0}';
    }
    const fetched = [];
    await retainBuilds({
      folder,
      live,
      requireCurrent: true,
      cache,
      fetcher: async (url, kind) => {
        if (!(url in remote)) throw new Error('404 ' + url);
        if (kind !== 'json') fetched.push(url.slice(live.length));
        return kind === 'json' ? remote[url] : Buffer.from(remote[url]);
      },
    });
    return { folder, fetched: fetched.sort() };
  };
  const first = await site('cccccccccc', 'bbbbbbbbbb', ['bbbbbbbbbb']);
  assert.deepEqual(first.fetched, [
    'app-bbbbbbbbbb/app.css',
    'app-bbbbbbbbbb/files.json',
    'app-bbbbbbbbbb/main.js',
    'roamwright/0.47.0/engine-0.js',
  ]);
  // the next publish: the build just made is live, read from the cache like the one before it (its own files went in)
  const second = await site('dddddddddd', 'cccccccccc', ['cccccccccc', 'bbbbbbbbbb']);
  assert.deepEqual(second.fetched, []);
  assert.equal(await readFile(join(second.folder, 'app-bbbbbbbbbb/main.js'), 'utf8'), "export const build='bbbbbbbbbb';");
  assert.equal(await readFile(join(second.folder, 'roamwright/0.47.0/engine-0.js'), 'utf8'), 'old engine');
  // one more: bbbbbbbbbb is no longer live anywhere, so it leaves the cache, folder and all
  await site('eeeeeeeeee', 'dddddddddd', ['dddddddddd', 'cccccccccc']);
  assert.deepEqual((await readdir(cache)).sort(), ['app-cccccccccc', 'app-dddddddddd', 'app-eeeeeeeeee', 'roamwright']);
  assert.deepEqual((await readdir(join(cache, 'roamwright'))).sort(), ['0.47.0', '0.48.0']);
});
