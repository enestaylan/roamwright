import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { BASE_RULES, SHARED_GLOBALS, createEslintConfig } from './eslint-config.mjs';
import { partitionOptionalEngine } from './engine-groups.mjs';

const SCRIPTS_DIR = dirname(fileURLToPath(import.meta.url));

test('createEslintConfig merges base globals/rules with consumer overrides', () => {
  const cfg = createEslintConfig({
    files: ['src/**/*.js'],
    extraGlobals: { CUSTOM: 'readonly' },
    extraRules: { 'no-console': 'warn' },
  });
  assert.equal(cfg.length, 1);
  assert.deepEqual(cfg[0].files, ['src/**/*.js']);
  assert.equal(cfg[0].languageOptions.globals.window, SHARED_GLOBALS.window);
  assert.equal(cfg[0].languageOptions.globals.CUSTOM, 'readonly');
  assert.equal(cfg[0].rules['no-undef'], BASE_RULES['no-undef']);
  assert.equal(cfg[0].rules['no-console'], 'warn');
});

test('check-app.sh validates built app syntax and fails cleanly when app/main.js is missing', t => {
  const root = mkdtempSync(join(tmpdir(), 'rw-check-app-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const script = join(SCRIPTS_DIR, 'check-app.sh');

  const missing = spawnSync('sh', [script], { encoding: 'utf8', env: { ...process.env, CHECK_ROOT: root } });
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /no app\/main\.js/);

  mkdirSync(join(root, 'app'), { recursive: true });
  writeFileSync(join(root, 'app/main.js'), 'export const ok = 1;\n');
  const ok = spawnSync('sh', [script], {
    encoding: 'utf8',
    env: { ...process.env, CHECK_ROOT: root, CHECK_TESTED: '1', CHECK_VERIFY_CMD: 'true' },
  });
  assert.equal(ok.status, 0);
  assert.match(ok.stdout, /script syntax and bundle minification OK/);
});

test('test-runner.sh runs the node tests, the longest of the last run first, and extra commands', t => {
  const root = mkdtempSync(join(tmpdir(), 'rw-test-runner-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const file = (name, ms, end = '') =>
    writeFileSync(
      join(root, name),
      `import fs from 'node:fs'; import test from 'node:test'; fs.appendFileSync('order', '${name} '); test('${name}', async () => { await new Promise(done => setTimeout(done, ${ms}));${end} });\n`,
    );
  file('a.test.mjs', 1);
  file('b.test.mjs', 400);
  const suite = () => {
    writeFileSync(join(root, 'order'), '');
    const run = spawnSync('sh', [join(SCRIPTS_DIR, 'test-runner.sh')], {
      encoding: 'utf8',
      env: {
        ...process.env,
        TEST_ROOT: root,
        TEST_NODE_FILES: 'a.test.mjs',
        TEST_NODE_MOCK_FILES: '[ab].test.mjs',
        TEST_EXTRA_CMD: 'echo extra-ok',
        TEST_CONCURRENCY: '1',
        ONCE_PASSED_DIR: join(root, 'passed'),
      },
    });
    return { ...run, order: readFileSync(join(root, 'order'), 'utf8').trim() };
  };
  const first = suite();
  assert.equal(first.status, 0, first.stdout + first.stderr);
  assert.equal(first.order, 'a.test.mjs b.test.mjs');
  assert.match(first.stdout, /test: the longest of 2 files: b\.test\.mjs \d+ s, a\.test\.mjs/);
  assert.match(first.stdout, /extra-ok/);
  assert.match(first.stdout, /every unit test passed/);
  file('a.test.mjs', 1, " throw new Error('broken')");
  const second = suite();
  assert.equal(second.order, 'b.test.mjs a.test.mjs a.test.mjs', 'the one that failed, once more alone');
  assert.equal(second.status, 1);
  assert.match(second.stdout, /broken/);
  assert.doesNotMatch(second.stdout, /every unit test passed/);
});

test('world.mk defines generic world targets without consumer names', () => {
  const mk = readFileSync(join(SCRIPTS_DIR, 'world.mk'), 'utf8');
  for (const target of ['format:', 'lint:', 'test:', 'check:', 'deps:', 'pin-engine:', 'clean:']) {
    assert.ok(mk.includes(target), `expected ${target} in world.mk`);
  }
});

test('test_build.py unit suite passes', () => {
  const run = spawnSync('python3', [join(SCRIPTS_DIR, 'test_build.py'), '-q'], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr || run.stdout);
});

test('build.py says in one sentence that a Python is too old for it', () => {
  const old = 'import sys; sys.version_info = (3, 9, 6, "final", 0); sys.path.insert(0, sys.argv[1]); import build';
  const run = spawnSync('python3', ['-c', old, SCRIPTS_DIR], { encoding: 'utf8' });
  assert.deepEqual([run.status, run.stderr], [1, 'build.py: needs Python 3.10 or newer, found 3.9.6\n']);
});

test('dev-engine.py resolves local paths and computes stable fingerprints', t => {
  const scratch = mkdtempSync(join(tmpdir(), 'rw-dev-engine-'));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  const check = [
    'import importlib.util, json, sys',
    'from pathlib import Path',
    'spec = importlib.util.spec_from_file_location("dev_engine", sys.argv[1])',
    'mod = importlib.util.module_from_spec(spec)',
    'spec.loader.exec_module(mod)',
    'resolved = str(mod.source_for(sys.argv[2], Path(sys.argv[2])))',
    'fp = mod.source_fingerprint(Path(sys.argv[3]))',
    'print(json.dumps({"resolved": resolved, "fp_len": len(fp or "")}))',
  ].join('\n');
  const engineRoot = join(SCRIPTS_DIR, '..');
  const run = spawnSync('python3', ['-c', check, join(SCRIPTS_DIR, 'dev-engine.py'), scratch, engineRoot], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  const parsed = JSON.parse(run.stdout);
  // the fingerprint is read from git: a copy of the engine without its .git (tools/remote-make.sh's) has none
  assert.equal(parsed.fp_len, existsSync(join(engineRoot, '.git')) ? 64 : 0);
});

test('dev-engine.py writes only the files that differ from the installed package', t => {
  const tree = realpathSync(mkdtempSync(join(tmpdir(), 'rw-dev-engine-')));
  t.after(() => rmSync(tree, { recursive: true, force: true }));
  const engine = join(tree, 'engine'),
    held = join(tree, 'node_modules/roamwright');
  const put = (folder, files) => {
    for (const [name, text] of Object.entries(files)) {
      mkdirSync(dirname(join(folder, name)), { recursive: true });
      writeFileSync(join(folder, name), text);
    }
  };
  const said = three => JSON.stringify({ name: 'roamwright', version: '1.0.0', files: ['a.js', 'lib'], peerDependencies: { three } });
  put(engine, { 'package.json': said('1'), 'a.js': 'one', 'lib/b.js': 'two', 'lib/new.js': 'three', 'left-out.js': '' });
  put(held, { 'package.json': said('1'), 'a.js': 'one', 'lib/b.js': 'old', 'lib/gone.js': '', 'node_modules/kept/index.js': '' });
  const before = statSync(join(held, 'a.js')).ino;
  const make = () => {
    const env = {
      ...process.env,
      ROAMWRIGHT: engine,
      npm_config_offline: 'true',
      npm_config_cache: join(tree, 'cache'),
      PATH: `${tree}:${process.env.PATH}`,
    };
    const run = spawnSync('python3', [join(SCRIPTS_DIR, 'dev-engine.py')], { cwd: tree, encoding: 'utf8', env });
    assert.deepEqual([run.status, run.stderr], [0, ''], run.stdout + run.stderr);
    return run.stdout;
  };
  assert.match(
    make(),
    /^Using roamwright@1\.0\.0 from .*: 2 of its 4 files are new\n$/,
    'a fresh copy ends without an error, its last line said',
  );
  assert.equal(statSync(join(held, 'a.js')).ino, before);
  assert.deepEqual(readdirSync(held, { recursive: true }).sort(), [
    'a.js',
    'lib',
    'lib/b.js',
    'lib/new.js',
    'node_modules',
    'node_modules/kept',
    'node_modules/kept/index.js',
    'package.json',
  ]);
  assert.equal(readFileSync(join(held, 'lib/b.js'), 'utf8'), 'two');
  assert.match(make(), /: 0 of its 4 files are new/);
  // an engine that is only linked in keeps every file of its checkout
  const checkout = join(tree, 'checkout');
  put(checkout, { 'package.json': said('1'), 'a.js': 'old', 'test/own.js': '' });
  rmSync(held, { recursive: true });
  symlinkSync(checkout, held);
  assert.match(make(), /: 3 of its 4 files are new/);
  assert.deepEqual([readFileSync(join(checkout, 'a.js'), 'utf8'), existsSync(join(checkout, 'test/own.js'))], ['old', true]);
  assert.equal(readFileSync(join(held, 'a.js'), 'utf8'), 'one');
  // An engine kept in git names its commit, and one that has not changed since is not laid again. A stand-in answers for git, which a machine
  // that runs the tests from plain copies does not have.
  mkdirSync(join(engine, '.git'));
  const git = status =>
    writeFileSync(
      join(tree, 'git'),
      `#!/bin/sh\ncase "$*" in "rev-parse HEAD") echo 0123456789 ;; "rev-parse --short HEAD") echo 0123456 ;; status*) printf '${status}' ;; esac\n`,
      { mode: 0o755 },
    );
  git('');
  assert.match(make(), / 0123456: 0 of its 4 files are new\n$/);
  assert.equal(make(), '');
  git(' M a.js');
  put(engine, { 'a.js': 'another' });
  assert.match(make(), /: 1 of its 4 files are new/);
});

test('no install writes through a node_modules or .venv that links to another checkout', t => {
  const scratch = mkdtempSync(join(tmpdir(), 'rw-linked-modules-'));
  t.after(() => rmSync(scratch, { recursive: true, force: true }));
  const main = join(scratch, 'main'),
    bin = join(scratch, 'bin'),
    engine = join(scratch, 'engine');
  for (const dir of [bin, engine, join(main, 'node_modules/three'), join(main, '.venv/bin')]) mkdirSync(dir, { recursive: true });
  writeFileSync(join(engine, 'package.json'), '{"name":"roamwright","version":"1.0.0"}');
  // as npm and uv do: what stands in the folder goes, through a link too
  const stub = (name, text) => writeFileSync(join(bin, name), `#!/bin/sh\n${text}`, { mode: 0o755 });
  stub(
    'npm',
    `case "$1" in
  pack) echo '[{"filename":"engine.tgz","id":"roamwright","integrity":"x"}]' ;;
  ci) mkdir -p node_modules && rm -rf node_modules/* && mkdir node_modules/fresh ;;
  install) mkdir -p node_modules && rm -rf node_modules/three && mkdir -p node_modules/roamwright ;;
esac
`,
  );
  stub('uv', 'mkdir -p .venv && rm -rf .venv/* && mkdir .venv/fresh\n');
  const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, ROAMWRIGHT: engine, XDG_CACHE_HOME: scratch, MAKEFLAGS: '' };
  const cases = [
    ['deps', 'world.mk', ['make', '-s', 'deps']],
    ['pin', 'world.mk', ['make', '-s', 'pin-engine', 'VERSION=1.2.3', 'NOBUILD=1']],
    ['engine-deps', '../Makefile', ['make', '-s', 'deps']],
    ['dev-engine', 'world.mk', ['python3', join(SCRIPTS_DIR, 'dev-engine.py')]],
  ];
  for (const [name, makefile, [command, ...args]] of cases) {
    const tree = join(scratch, name);
    mkdirSync(tree);
    for (const file of ['package.json', 'package-lock.json']) writeFileSync(join(tree, file), '{}'); // an install reads both
    for (const file of ['pyproject.toml', 'uv.lock']) writeFileSync(join(tree, file), '');
    writeFileSync(join(tree, 'Makefile'), `include ${join(SCRIPTS_DIR, makefile)}\n`);
    symlinkSync(join(main, 'node_modules'), join(tree, 'node_modules'));
    symlinkSync(join(main, '.venv'), join(tree, '.venv'));
    const run = spawnSync(command, args, { cwd: tree, encoding: 'utf8', env });
    assert.equal(run.status, 0, `${name}: ${run.stdout}${run.stderr}`);
    assert.deepEqual(readdirSync(join(main, 'node_modules')), ['three'], `${name} emptied the other checkout's modules`);
    assert.deepEqual(readdirSync(join(main, '.venv')), ['bin'], `${name} emptied the other checkout's .venv`);
    assert.ok(!lstatSync(join(tree, 'node_modules')).isSymbolicLink(), `${name} left the link`);
  }
});

test('partitionOptionalEngine keeps land imports ahead of lazy feature groups', () => {
  const expected = new Map([
    ['roamwright/motion/animals/flier-lamp-swarm.js', 'optional-land-0'],
    ['roamwright/motion/animals/flier-flight-air.js', 'optional-land-1'],
    ['roamwright/geometry/plants/plant-tussock.js', 'optional'],
    ['roamwright/rendering/animals/flier-carpet.js', 'optional-lazy-wildlife'],
    ['roamwright/geometry/animals/plated-body.js', 'optional-lazy-wildlife'],
    ['roamwright/geometry/plants/plant-roots.js', 'optional-lazy-wildlife'],
    ['roamwright/geometry/towns/quay-masonry.js', 'optional-lazy-harbour'],
    ['roamwright/geometry/towns/harbour-gangway.js', 'optional-lazy-harbour'],
    ['roamwright/geometry/rooms/room-kit.js', 'optional-lazy-interiors'],
    ['roamwright/rendering/rooms/room-light.js', 'optional-lazy-interiors'],
    ['roamwright/rendering/light/interior-bake.js', 'optional-lazy-interiors'],
    ['roamwright/rendering/people/troop-mounts.js', 'optional-lazy-arrival'],
    ['roamwright/rendering/vehicles/vehicle-train.js', 'optional-lazy-arrival'],
    ['roamwright/rendering/people/troop-standards.js', 'optional-lazy-arrival'],
    ['roamwright/rendering/people/troop-director.js', 'optional-lazy-arrival'],
    ['roamwright/rendering/props/camp-layout.js', 'optional-lazy-arrival'],
    ['roamwright/geometry/towns/planked-floor.js', 'optional-lazy-arrival'],
    ['roamwright/rendering/animals/flier-company.js', 'optional-lazy-arrival'],
    ['roamwright/geometry/towns/ruins-walls.js', 'optional-lazy-arrival'],
    ['roamwright/rendering/measure/perf-probe.js', 'optional-lazy-diagnostics'],
    ['roamwright/rendering/maps/world-map.js', 'optional-lazy-map'],
    ['roamwright/rendering/maps/map-works.js', 'optional-lazy-map'],
    ['roamwright/runtime/wiki/wiki.js', 'optional-lazy-pages'],
    ['roamwright/runtime/graph/graph-page.js', 'optional-lazy-graph'],
    ['roamwright/runtime/graph/ties-layout.js', 'optional-lazy-graph'],
    ['roamwright/rendering/measure/part-costs.js', 'optional-lazy-diagnostics'],
    ['roamwright/rendering/sky/storm-silhouette.js', 'optional-lazy-scenes'],
    ['roamwright/geometry/rooms/room-halls.js', 'optional-land-0'],
  ]);
  const groups = partitionOptionalEngine([...expected.keys(), 'roamwright/rendering/core.js'], {
    excluded: new Set(['roamwright/rendering/core.js']),
    lands: [
      new Set([
        'roamwright/motion/animals/flier-lamp-swarm.js',
        'roamwright/geometry/plants/plant-tussock.js',
        'roamwright/geometry/rooms/room-halls.js',
      ]),
      new Set(['roamwright/motion/animals/flier-flight-air.js', 'roamwright/geometry/plants/plant-tussock.js']),
    ],
  });
  assert.deepEqual(groups, expected);
});
