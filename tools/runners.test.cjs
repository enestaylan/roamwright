'use strict';
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const TOOLS_DIR = __dirname;

test('turns.sh exports parameterized SWEEP and COUNT snippets for the configured work directory', () => {
  const run = spawnSync(
    'sh',
    ['-c', 'RUNNER_WORK_DIR=sample-work . "$1/turns.sh"; printf "%s\\n---\\n%s\\n" "$SWEEP" "$COUNT"', '--', TOOLS_DIR],
    { encoding: 'utf8' },
  );
  assert.equal(run.status, 0);
  const [sweep, count] = run.stdout.split('\n---\n');
  assert.match(sweep, /~\/sample-work/);
  assert.match(count, /~\/sample-work/);
  assert.doesNotMatch(run.stdout, /roamwright-work/);
});

test('servers.sh tracks active runs, respects keep markers, and purges idle slots', t => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-servers-'));
  t.after(() => fs.rmSync(work, { recursive: true, force: true }));
  const servers = path.join(TOOLS_DIR, 'servers.sh');
  const env = { ...process.env, RUNNER_WORK_DIR: work };

  // Register current live PID on slot-a; clean must leave it intact while live.
  assert.equal(spawnSync('sh', [servers, 'use', 'slot-a', String(process.pid)], { env }).status, 0);
  assert.ok(fs.existsSync(path.join(work, 'slot-a', 'users', String(process.pid))));
  assert.equal(spawnSync('sh', [servers, 'clean', 'slot-a'], { env }).status, 0);
  assert.ok(fs.existsSync(path.join(work, 'slot-a')));

  // Mark keep and unregister live PID; clean keeps the slot, stop removes it.
  fs.writeFileSync(path.join(work, 'slot-a', 'keep'), '');
  assert.equal(spawnSync('sh', [servers, 'done', 'slot-a', String(process.pid)], { env }).status, 0);
  assert.equal(spawnSync('sh', [servers, 'clean', 'slot-a'], { env }).status, 0);
  assert.ok(fs.existsSync(path.join(work, 'slot-a')));

  assert.equal(spawnSync('sh', [servers, 'stop', 'slot-a'], { env }).status, 0);
  assert.ok(!fs.existsSync(path.join(work, 'slot-a')));

  // Reserved names ('pw', 'tmp') are never deleted even by stop.
  fs.mkdirSync(path.join(work, 'pw'));
  assert.equal(spawnSync('sh', [servers, 'stop', 'pw'], { env }).status, 0);
  assert.ok(fs.existsSync(path.join(work, 'pw')));
});

test('remote-runner.sh rejects invalid slot names and missing required config', () => {
  const runner = path.join(TOOLS_DIR, 'remote-runner.sh');
  const bad = spawnSync('sh', [runner], {
    encoding: 'utf8',
    env: { ...process.env, RUNNER_TOOLS_DIR: TOOLS_DIR, RUNNER_REPO: TOOLS_DIR, RUNNER_SLOT: '../escape' },
  });
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /invalid slot/);
});

test('speed-guard.sh dispatches m1 and shared modes cleanly and validates arguments', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-speed-guard-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const tools = path.join(root, 'tools');
  fs.mkdirSync(tools, { recursive: true });
  fs.writeFileSync(path.join(root, 'index.html'), '');
  const fakeRunner = path.join(tools, 'runner.sh');
  fs.writeFileSync(fakeRunner, '#!/bin/sh\necho "$TEST_HERE $TEST_KIND $TEST_REPO $*"\nexit 0\n', { mode: 0o755 });
  const guard = path.join(TOOLS_DIR, 'speed-guard.sh');
  const env = {
    ...process.env,
    GUARD_TOOLS_DIR: tools,
    GUARD_ROOT: root,
    GUARD_RUNNER: fakeRunner,
    GUARD_RUNNER_PREFIX: 'TEST',
  };
  const m1 = spawnSync('sh', [guard, 'm1', 'http://localhost:8765/'], { encoding: 'utf8', env });
  assert.equal(m1.status, 0);
  assert.equal(m1.stdout.trim(), `1 measure ${root} city-flight.cjs --chrome --guard http://localhost:8765/`);
  assert.equal(spawnSync('sh', [guard, 'm1', 'https://example.com/'], { env }).status, 2);
  assert.equal(spawnSync('sh', [guard, 'bogus'], { env }).status, 2);
});

test('look-guard.sh parses filters and invokes the configured runner and comparator', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-look-guard-sh-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const tools = path.join(root, 'tools');
  fs.mkdirSync(tools, { recursive: true });
  const fakeRunner = path.join(tools, 'runner.sh');
  fs.writeFileSync(fakeRunner, '#!/bin/sh\necho "RUN:$TEST_KIND:$TEST_BASE2:$*"\n', { mode: 0o755 });
  const fakeCompare = path.join(tools, 'compare.cjs');
  fs.writeFileSync(fakeCompare, 'console.log("CMP:" + process.argv.slice(2).join("|"));\n');
  const look = path.join(TOOLS_DIR, 'look-guard.sh');
  const env = {
    ...process.env,
    LOOK_TOOLS_DIR: tools,
    LOOK_ROOT: root,
    LOOK_OUT: path.join(root, 'out'),
    LOOK_RUNNER: fakeRunner,
    LOOK_RUNNER_PREFIX: 'TEST',
    LOOK_COMPARE_SCRIPT: fakeCompare,
    LOOK_BASELINE: path.join(tools, 'base.yaml'),
  };
  const res = spawnSync('sh', [look, 'compare', 'http://localhost:8788/', '--land=north', '--strict'], { encoding: 'utf8', env });
  assert.equal(res.status, 0, res.stderr);
  const lines = res.stdout.trim().split('\n');
  assert.match(lines[0], /^RUN:look:http:\/\/localhost:8788\/:look-guard\.cjs .* --land=north$/);
  assert.equal(lines[1], `CMP:${path.join(root, 'out', 'look.yaml')}|${path.join(tools, 'base.yaml')}|--strict`);
  assert.equal(spawnSync('sh', [look, '--unknown'], { env }).status, 2);
});

test('phone-guard.py parses baselines, extracts probe metrics, evaluates floors, and formats kept baselines', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-phone-guard-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const baseline = path.join(tmp, 'phone-baseline.yaml');
  fs.writeFileSync(
    baseline,
    '# header\npreset: medium\nstanding:\n  location/harbour: 55\nflown:\n  location/harbour: { least: 48, over100: 1, over50: 2 }\n',
  );
  const script = [
    'import importlib.util, json, sys',
    'spec = importlib.util.spec_from_file_location("pg", sys.argv[1])',
    'mod = importlib.util.module_from_spec(spec)',
    'spec.loader.exec_module(mod)',
    'preset, standing, flown = mod.read_baseline(sys.argv[2])',
    'st = mod.parse_standing_log(["LOG note probe at harbour, medium: 56 59 58 frames shown"])',
    'fl = mod.parse_flown_log(["LOG note flown leg1: 52 frames a second, 2 stood over 25 ms, 1 over 50, 0 over 100", "LOG note flown leg2: 50 frames a second, 3 stood over 25 ms, 2 over 50, 1 over 100"])',
    'out = {',
    '  "preset": preset, "standing": standing, "flown": flown,',
    '  "st": st, "fl": fl,',
    '  "ok_st": mod.evaluate_standing(st, standing["location/harbour"]),',
    '  "fail_st": mod.evaluate_standing(50, standing["location/harbour"]),',
    '  "ok_fl": mod.evaluate_flown(fl, flown["location/harbour"]),',
    '  "fail_fl": mod.evaluate_flown({"least": 45, "over50": 1, "over100": 0}, flown["location/harbour"]),',
    '  "kept": mod.format_baseline("# header\\n", preset, {"location/harbour": st}, {"location/harbour": fl}, margin=3),',
    '}',
    'print(json.dumps(out))',
  ].join('\n');
  const run = spawnSync('python3', ['-c', script, path.join(TOOLS_DIR, 'phone-guard.py'), baseline], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  const parsed = JSON.parse(run.stdout);
  assert.equal(parsed.preset, 'medium');
  assert.equal(parsed.st, 58);
  assert.deepEqual(parsed.fl, { least: 50, over50: 2, over100: 1 });
  assert.equal(parsed.ok_st, true);
  assert.equal(parsed.fail_st, false);
  assert.equal(parsed.ok_fl, true);
  assert.equal(parsed.fail_fl, false);
  assert.match(parsed.kept, /location\/harbour: 55/);
  assert.match(parsed.kept, /least: 47, over100: 1, over50: 2/);
});
