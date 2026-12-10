import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { BASE_RULES, SHARED_GLOBALS, createEslintConfig } from './eslint-config.mjs';
import { partitionOptionalEngine } from './vendor.mjs';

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

test('test-runner.sh runs configured node tests and extra commands', t => {
  const root = mkdtempSync(join(tmpdir(), 'rw-test-runner-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  writeFileSync(join(root, 'sample.test.mjs'), 'import test from "node:test"; test("ok", () => {});\n');
  const run = spawnSync('sh', [join(SCRIPTS_DIR, 'test-runner.sh')], {
    encoding: 'utf8',
    env: { ...process.env, TEST_ROOT: root, TEST_NODE_FILES: 'sample.test.mjs', TEST_EXTRA_CMD: 'echo extra-ok' },
  });
  assert.equal(run.status, 0);
  assert.match(run.stdout, /extra-ok/);
  assert.match(run.stdout, /every unit test passed/);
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

test('partitionOptionalEngine keeps land imports ahead of lazy feature groups', () => {
  const expected = new Map([
    ['roamwright/motion/flier-lamp-swarm.js', 'optional-land-0'],
    ['roamwright/motion/flier-flight-air.js', 'optional-land-1'],
    ['roamwright/geometry/plant-tussock.js', 'optional'],
    ['roamwright/rendering/flier-carpet.js', 'optional-lazy-wildlife'],
    ['roamwright/geometry/crawl-shapes.js', 'optional-lazy-wildlife'],
    ['roamwright/geometry/plant-roots.js', 'optional-lazy-wildlife'],
    ['roamwright/geometry/quay-masonry.js', 'optional-lazy-harbour'],
    ['roamwright/geometry/harbour-gangway.js', 'optional-lazy-harbour'],
    ['roamwright/geometry/room-kit.js', 'optional-lazy-interiors'],
    ['roamwright/rendering/room-light.js', 'optional-lazy-interiors'],
    ['roamwright/rendering/interior-bake.js', 'optional-lazy-interiors'],
    ['roamwright/rendering/troop-mounts.js', 'optional-lazy-arrival'],
    ['roamwright/rendering/vehicle-train.js', 'optional-lazy-arrival'],
    ['roamwright/rendering/troop-standards.js', 'optional-lazy-arrival'],
    ['roamwright/rendering/troop-director.js', 'optional-lazy-arrival'],
    ['roamwright/rendering/camp-layout.js', 'optional-lazy-arrival'],
    ['roamwright/geometry/planked-floor.js', 'optional-lazy-arrival'],
    ['roamwright/rendering/flier-company.js', 'optional-lazy-arrival'],
    ['roamwright/geometry/ruins-walls.js', 'optional-lazy-arrival'],
    ['roamwright/rendering/perf-probe.js', 'optional-lazy-diagnostics'],
    ['roamwright/runtime/knowledge-graph-page.js', 'optional-lazy-graph'],
    ['roamwright/runtime/graph-layout.js', 'optional-lazy-graph'],
    ['roamwright/rendering/part-costs.js', 'optional-lazy-diagnostics'],
    ['roamwright/rendering/storm-silhouette.js', 'optional-lazy-scenes'],
    ['roamwright/geometry/room-halls.js', 'optional'],
  ]);
  const groups = partitionOptionalEngine([...expected.keys(), 'roamwright/rendering/core.js'], {
    excluded: new Set(['roamwright/rendering/core.js']),
    lands: [
      new Set(['roamwright/motion/flier-lamp-swarm.js', 'roamwright/geometry/plant-tussock.js', 'roamwright/geometry/room-halls.js']),
      new Set([
        'roamwright/motion/flier-flight-air.js',
        'roamwright/geometry/plant-tussock.js',
        'roamwright/rendering/flier-carpet.js',
        'roamwright/geometry/crawl-shapes.js',
        'roamwright/geometry/room-halls.js',
      ]),
    ],
    staticLands: [
      new Set(['roamwright/motion/flier-lamp-swarm.js', 'roamwright/geometry/plant-tussock.js', 'roamwright/geometry/room-halls.js']),
      new Set(['roamwright/motion/flier-flight-air.js', 'roamwright/geometry/plant-tussock.js']),
    ],
  });
  assert.deepEqual(groups, expected);
});
