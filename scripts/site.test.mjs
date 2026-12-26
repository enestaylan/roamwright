import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { computePreloads, partMark, shortFileList } from './site.mjs';
import { retainBuilds } from './keep-builds.mjs';
import { landOfPage, liftBuild, stepsOfPage } from './start-script.mjs';

test('computePreloads tells what every visitor loads, the file of each further part, and what a land asks for ahead', () => {
  const files = {
    'main.js': ['main.js', 'part-boot.js'],
    'workers/worker.js': ['worker.js', 'part-boot.js'],
    'world/land-a.js': ['part-landa.js', 'part-boot.js', 'part-shared.js'],
    'data/scene-scripts/1.js': ['part-s1.js', 'part-boot.js'],
    'node_modules/three/examples/jsm/postprocessing/EffectComposer.js': ['part-addon.js'],
  };
  const res = computePreloads({
    imports: files,
    engine: {
      files: [],
      preload: ['roamwright/esm/engine-1.js'],
      byAppFile: {
        'worker.js': ['roamwright/esm/worker-1.js'],
        'part-shared.js': ['roamwright/esm/engine-1.js', 'roamwright/esm/optional-1.js'],
      },
    },
    base: '/world/',
    library: 'three/three-1.js',
    addressOf: file => (file.includes('/') ? file : 'parts/' + file),
    landParts: { north: 'world/land-a.js' },
    crossingStorageKey: 'world:crossing',
  });
  assert.match(
    res.preloads,
    /^<link rel="modulepreload" href="\/world\/three\/three-1\.js"><link [^>]*\/world\/roamwright\/esm\/engine-1\.js"/,
  );
  assert.match(res.landPreloads('"north"'), /"\/world\/parts\/part-landa\.js"/);
  assert.deepEqual(res.first, [
    'three/three-1.js',
    'roamwright/esm/engine-1.js',
    'parts/main.js',
    'parts/part-boot.js',
    'parts/worker.js',
    'parts/part-addon.js',
    'roamwright/esm/worker-1.js',
    'parts/app.css',
  ]);
  assert.deepEqual(res.later, {
    'world/land-a.js': 'parts/part-landa.js',
    'data/scene-scripts/1.js': 'parts/part-s1.js',
  });
});

test('shortFileList names every file once, each part by a mark, and what a file imports by numbers', () => {
  const imports = { 'parts/part-2c.js': ['parts/part-1b.js', 'parts/main-0a.js'] };
  const list = shortFileList({
    files: ['parts/main-0a.js', 'parts/part-1b.js', 'parts/part-2c.js', 'parts/part-3d.js', 'roamwright/esm/engine-4e.js'],
    first: ['parts/main-0a.js', 'roamwright/esm/engine-4e.js'],
    later: { 'src/land.js': 'parts/part-2c.js' },
    importsOf: file => imports[file] ?? [],
  });
  assert.deepEqual(list, {
    files: 'parts/main-0a.js roamwright/esm/engine-4e.js 2c 1b 3d',
    first: 2,
    marks: partMark('src/land.js'),
    needs: '3,,',
  });
  assert.match(partMark('src/land.js'), /^[0-9a-z]{2,5}$/);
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

// A site in a folder, and the live one it takes the place of, as `retainBuilds` asks for it. `files`: path -> text.
async function siteOf(folder, build, files) {
  await writeSite(folder, { ...files, 'version.json': JSON.stringify({ build }) });
  return folder;
}
async function writeSite(folder, files) {
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(folder, path)), { recursive: true });
    await writeFile(join(folder, path), text);
  }
}
const live = 'https://example.com/world/';
function liveSite(files) {
  const fetched = [];
  const fetcher = async (url, kind) => {
    const path = url.slice(live.length);
    if (!(path in files)) throw new Error('404 ' + url);
    if (kind === 'json') return files[path];
    fetched.push(path);
    return Buffer.from(files[path]);
  };
  return { fetched, fetcher };
}

test('retainBuilds adds to a site the files that only the live build has, and lists the files of both', async t => {
  const folder = await mkdtemp(join(tmpdir(), 'rw-keep-builds-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  const shared = { 'parts/part-5e.js': 'shared', 'three-r1/LICENSE': 'MIT' };
  await siteOf(folder, 'aaaaaaaaaa', { ...shared, 'parts/main-aa.js': 'new', 'roamwright/esm/engine-aa.js': 'new', 'index.html': '' });
  const before = ['parts/main-bb.js', 'parts/part-5e.js', 'three-r1/LICENSE'];
  const { fetched, fetcher } = liveSite({
    'version.json': { build: 'bbbbbbbbbb' },
    'builds.json': { builds: [{ hash: 'bbbbbbbbbb', at: Date.now() - 1000, files: before }] },
    'parts/main-bb.js': 'old',
  });
  const { current, kept } = await retainBuilds({ folder, live, requireCurrent: true, fetcher });
  assert.equal(current, 'aaaaaaaaaa');
  assert.deepEqual(fetched, ['parts/main-bb.js'], 'what both builds have is there already');
  assert.equal(await readFile(join(folder, 'parts/main-bb.js'), 'utf8'), 'old');
  assert.deepEqual(
    kept.map(({ hash, files }) => [hash, files]),
    [
      ['aaaaaaaaaa', ['parts/main-aa.js', 'parts/part-5e.js', 'roamwright/esm/engine-aa.js', 'three-r1/LICENSE']],
      ['bbbbbbbbbb', before],
    ],
  );
  assert.deepEqual(JSON.parse(await readFile(join(folder, 'builds.json'), 'utf8')).builds, kept);
  for (const file of ['../version.json', 'parts/../../x.js', 'index.html']) {
    const strange = liveSite({
      'version.json': { build: 'bbbbbbbbbb' },
      'builds.json': { builds: [{ hash: 'bbbbbbbbbb', at: 1, files: [file] }] },
    });
    await assert.rejects(retainBuilds({ folder, live, requireCurrent: true, fetcher: strange.fetcher }), /could not retain the live build/);
  }
});

test('retainBuilds keeps a build of the layout before, which had a folder of its own', async t => {
  const folder = await mkdtemp(join(tmpdir(), 'rw-keep-builds-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  await siteOf(folder, 'aaaaaaaaaa', { 'parts/main-aa.js': 'new', 'roamwright/esm/engine-aa.js': 'new', 'three-r187/LICENSE': 'MIT' });
  const three = 'three-r187/three-0123456789abcdef.min.js';
  const { fetcher } = liveSite({
    'version.json': { build: 'bbbbbbbbbb' },
    'builds.json': { builds: [{ hash: 'bbbbbbbbbb', at: Date.now() - 1000, engineFiles: ['roamwright/esm/engine-bb.js'] }] },
    'app-bbbbbbbbbb/files.json': ['main.js', 'app.css'],
    'app-bbbbbbbbbb/main.js': `import '../${three}'`,
    'app-bbbbbbbbbb/app.css': 'body{margin:0}',
    'roamwright/esm/engine-bb.js': 'old engine',
    [three]: 'old vendor',
  });
  const asBytes = async (url, kind) =>
    url.endsWith('files.json') && kind !== 'json' ? Buffer.from(JSON.stringify(await fetcher(url, 'json'))) : fetcher(url, kind);
  await retainBuilds({ folder, live, requireCurrent: true, fetcher: asBytes });
  for (const [path, text] of [
    ['app-bbbbbbbbbb/app.css', 'body{margin:0}'],
    ['app-bbbbbbbbbb/files.json', '["main.js","app.css"]'],
    ['roamwright/esm/engine-bb.js', 'old engine'],
    [three, 'old vendor'],
  ])
    assert.equal(await readFile(join(folder, path), 'utf8'), text);
});

test('retainBuilds with a cache fetches each file once, and drops a part when no kept build names it', async t => {
  const root = await mkdtemp(join(tmpdir(), 'rw-keep-cache-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const cache = join(root, 'cache');
  const partsOf = hash => ({ [`parts/main-${hash[0]}.js`]: hash, 'parts/part-5e.js': 'shared' });
  const publish = async (hash, builds) => {
    const folder = await siteOf(join(root, hash), hash, partsOf(hash));
    const site = liveSite({
      ...Object.assign({}, ...builds.map(partsOf)),
      'version.json': { build: builds[0] },
      'builds.json': { builds: builds.map(hash => ({ hash, at: Date.now() - 1000, files: Object.keys(partsOf(hash)) })) },
    });
    await retainBuilds({ folder, live, requireCurrent: true, keep: 1, cache, fetcher: site.fetcher });
    return { fetched: site.fetched, parts: (await readdir(join(folder, 'parts'))).sort() };
  };
  const [b, c, d, e] = ['b', 'c', 'd', 'e'].map(letter => letter.repeat(10));
  assert.deepEqual(await publish(c, [b]), { fetched: ['parts/main-b.js'], parts: ['main-b.js', 'main-c.js', 'part-5e.js'] });
  // the next publish: the build just made is live, and its own files went into the cache
  assert.deepEqual(await publish(d, [c, b]), { fetched: [], parts: ['main-c.js', 'main-d.js', 'part-5e.js'] });
  assert.deepEqual(await publish(e, [d, c]), { fetched: [], parts: ['main-d.js', 'main-e.js', 'part-5e.js'] });
  assert.deepEqual((await readdir(join(cache, 'parts'))).sort(), ['main-d.js', 'main-e.js', 'part-5e.js']);
});
