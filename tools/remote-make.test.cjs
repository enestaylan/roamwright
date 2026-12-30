'use strict';
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const TOOLS_DIR = __dirname;
const { testsBeside, countedSleep, ran, waitFor, written } = require('../test/turn-waits.cjs');
const test = testsBeside('remote-make.sh');
const REAL_RSYNC = ['/usr/bin/rsync', '/opt/homebrew/bin/rsync', '/usr/local/bin/rsync'].find(file => fs.existsSync(file));

// A second Mac played by a folder of this one: `ssh mac2 <command>` runs the command there with that folder as its home, and
// rsync's `mac2:<path>` is that folder's <path>. git, npm, uv and make are stand-ins that write down what they were asked.
function rig(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-remote-make-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const there = path.join(root, 'there');
  const bin = path.join(root, 'bin');
  const tree = path.join(root, 'tree');
  const common = path.join(root, 'git-common');
  const log = path.join(root, 'calls');
  // the work folder there already keeps a Playwright and a browsers folder with a headless shell in it
  const shell = path.join(there, 'work/pw/browsers/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64');
  for (const dir of [there, bin, common, path.join(common, 'passed'), shell, path.join(there, 'work/pw/playwright-core')])
    fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(shell, 'chrome-headless-shell'), '');
  fs.writeFileSync(path.join(there, 'work/pw/playwright-core/package.json'), '{}');
  fs.writeFileSync(path.join(common, 'passed', 'lint-known'), '');
  const stub = (name, text) => fs.writeFileSync(path.join(bin, name), '#!/bin/sh\n' + text, { mode: 0o755 });
  stub(
    'ssh',
    'while [ $# -gt 0 ]; do case $1 in -o) shift 2 ;; -*) shift ;; *) break ;; esac; done\nshift\n' +
      `cd "$HOME_THERE" && HOME="$HOME_THERE" exec sh -c "$*"\n`,
  );
  stub(
    'rsync',
    'n=$#; i=0\nwhile [ $i -lt $n ]; do a=$1; shift; case $a in mac2:*) a="$HOME_THERE/${a#mac2:}" ;; esac; set -- "$@" "$a"; i=$((i + 1)); done\n' +
      `exec ${REAL_RSYNC} "$@"\n`,
  );
  stub(
    'git',
    'case "$*" in\n' +
      '  *--is-inside-work-tree*) exit 0 ;;\n' +
      '  *"status --porcelain"*) exit 0 ;;\n' +
      '  *"HEAD^{tree}"*) echo tree123 ;;\n' +
      '  *--git-common-dir*) echo "$GIT_COMMON" ;;\n' +
      '  *merge-base*) echo base1 ;;\n' +
      '  *"diff --name-only"*) echo tools/a.cjs ;;\n' +
      '  *--error-unmatch*) for last; do :; done; case " $TRACKED " in *" $last "*) exit 0 ;; esac; exit 1 ;;\n' +
      '  *ls-files*) echo docs/new.md ;;\n' +
      'esac\n',
  );
  stub('npm', `echo "npm $* in $(basename "$PWD")" >>"${log}"\nrm -rf node_modules; mkdir -p node_modules/three\n`);
  stub('uv', `echo "uv $*" >>"${log}"\nmkdir -p .venv\n`);
  stub(
    'make',
    `git status >/dev/null 2>&1; echo "git-there=$?" >>"${log}"\n` +
      `echo "make $* tree=$ONCE_TREE passed=$ONCE_PASSED_DIR changed=$BROWSER_TEST_CHANGED own=$OWN where=$WHERE pw=$TW_PW shell=$TW_SHELL" >>"${log}"\n` +
      `echo "nice $(ps -o nice= -p $$ | tr -d ' ')" >>"${log}"\n` +
      'echo built >index.html\nmkdir -p app && echo new >app/new.js\ntouch "$ONCE_PASSED_DIR/check-$ONCE_TREE"\n' +
      'exit "${MAKE_EXIT:-0}"\n',
  );
  // the checkout: a world with its installed engine package, git's folder and outputs that are never sent
  const files = {
    Makefile: 'build:\n',
    'package.json': '{}',
    'package-lock.json': '{"lockfileVersion": 3}',
    'src/a.js': 'a',
    '.git': 'gitdir: elsewhere',
    '.agents_run/out/x': 'run state',
    'owner.key': 'a key',
    '.env.production.local': 'a key',
    'index.html': 'old page',
    'app/stale.js': 'stale',
    'node_modules/roamwright/package.json': '{"name": "roamwright"}',
    'node_modules/roamwright/tools/x.cjs': 'engine',
  };
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(tree, file)), { recursive: true });
    fs.writeFileSync(path.join(tree, file), text);
  }
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    HOME_THERE: there,
    GIT_COMMON: common,
    RUNNER_NAME: 'make-test',
    RUNNER_HOST: 'mac2',
    RUNNER_WORK_DIR: 'work',
    RUNNER_SLOT: 's1',
    REMOTE_MAKE_PATH: bin,
    REMOTE_MAKE_PASS: 'OWN MAKE_EXIT',
    REMOTE_MAKE_DIR_VAR: 'WHERE',
    REMOTE_MAKE_PW_ENV: 'TW',
    BROWSER_TEST_SINCE: 'main',
    OWN: "it's here",
  };
  const run = (extra = {}) =>
    ran('sh', [path.join(TOOLS_DIR, 'remote-make.sh'), tree, 'build', 'X=1'], { encoding: 'utf8', env: { ...env, ...extra } });
  const calls = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '');
  return { there, tree, common, env, run, calls, copy: path.join(there, 'work', 'build.noindex', 's1') };
}

test('a folder that never changes is carried to the second Mac whole, by two runs at once and after a copy that failed', async t => {
  const { there, env } = rig(t);
  const from = path.join(there, '..', 'core');
  const files = Array.from({ length: 300 }, (_, i) => `types/${i % 7}/${i}.d.ts`);
  for (const file of files) {
    fs.mkdirSync(path.dirname(path.join(from, file)), { recursive: true });
    fs.writeFileSync(path.join(from, file), file);
  }
  const carry = (to, before = ':') =>
    new Promise(resolve => {
      const script = `. "${path.join(TOOLS_DIR, 'remote-host.sh')}"; ${before}; carry_whole "${from}" mac2 ${to}`;
      const child = spawn('sh', ['-c', script], { env, stdio: ['ignore', 'pipe', 'pipe'] });
      let said = '';
      for (const out of [child.stdout, child.stderr]) out.on('data', some => (said += some));
      child.on('close', code => resolve({ code, said }));
    });
  const whole = to => {
    assert.deepEqual(
      files.filter(file => !fs.existsSync(path.join(there, to, file))),
      [],
    );
    assert.deepEqual(fs.readdirSync(path.dirname(path.join(there, to))), [path.basename(to)], 'nothing is left beside it');
  };
  for (const { code, said } of await Promise.all([1, 2, 3].map(() => carry('work/once/core-1')))) assert.equal(code, 0, said);
  whole('work/once/core-1');
  const failing = 'rsync() { [ -n "${tried:-}" ] || { tried=1; return 23; }; command rsync "$@"; }';
  const again = await carry('work/twice/core-1', failing);
  assert.equal(again.code, 0, again.said);
  whole('work/twice/core-1');
  assert.equal((await carry('work/never/core-1', 'rsync() { return 23; }')).code, 1);
  assert.deepEqual(fs.readdirSync(path.join(there, 'work/never')), []);
});

test('only the answers of the run being sent travel, even when it borrows a second build slot', async t => {
  const { tree, run, copy } = rig(t);
  for (const slot of ['s1', 's1cams', 's1engine']) {
    const dir = path.join(tree, '.git-answers', slot);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'answer'), slot);
  }
  const sent = path.join(copy, '.git-answers');
  for (const slot of ['s1', 's1cams']) {
    const result = await run({ REMOTE_MAKE_ANSWERS: slot === 's1' ? '' : slot });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(fs.readdirSync(sent), [slot]);
    assert.equal(fs.readFileSync(path.join(sent, slot, 'answer'), 'utf8'), slot);
  }
});

test('remote-make.sh copies the checkout, installs once, makes with what git said here, and brings the outputs back', async t => {
  const { there, tree, common, run, calls, copy } = rig(t);
  fs.mkdirSync(copy, { recursive: true });
  fs.writeFileSync(path.join(copy, 'owner.key'), 'sent before');
  const first = await run();
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /make-test: make 'build' 'X=1' for .* in mac2:~\/work\/build.noindex\/s1/);
  assert.match(first.stdout, /make-test: on .* \(mac2\), ~\/work\/build.noindex\/s1, load/);
  // sent: the source, never git's folder, the run state, node_modules, a key (one sent before goes) or the outputs
  assert.equal(fs.readFileSync(path.join(copy, 'src/a.js'), 'utf8'), 'a');
  for (const left of ['.git', '.agents_run', 'owner.key', '.env.production.local', 'app/stale.js'])
    assert.ok(!fs.existsSync(path.join(copy, left)), left);
  // installed there, the engine package laid over node_modules after the install, and make's own stamps touched
  assert.match(calls(), /npm ci --include=dev --ignore-scripts --no-audit --no-fund in \.beside/);
  assert.equal(fs.readFileSync(path.join(copy, 'node_modules/roamwright/tools/x.cjs'), 'utf8'), 'engine');
  assert.ok(fs.existsSync(path.join(copy, 'node_modules/.deps-installed')));
  // the make: its arguments, the tree and changed files read here, a passed variable with a quote in it, its folder, the
  // Playwright and shell there, no git
  assert.match(calls(), /git-there=128/);
  assert.ok(
    calls().includes(
      `make build X=1 tree=tree123 passed=${there}/work/build.noindex/passed changed=docs/new.md tools/a.cjs  own=it's here where=${there}/work/build.noindex/s1` +
        ` pw=${there}/work/pw/playwright-core shell=${there}/work/pw/browsers/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell`,
    ),
    calls(),
  );
  // back: the page and app/ as made there (the stale file gone), and the passes both ways
  assert.equal(fs.readFileSync(path.join(tree, 'index.html'), 'utf8'), 'built\n');
  assert.deepEqual(fs.readdirSync(path.join(tree, 'app')), ['new.js']);
  assert.ok(fs.existsSync(path.join(there, 'work/build.noindex/passed/lint-known')));
  assert.ok(fs.existsSync(path.join(common, 'passed/check-tree123')));
  // the turn it held is free again, and the git stand-in is first on the PATH there
  assert.deepEqual(
    fs.readdirSync(path.join(there, 'work')).filter(name => name.startsWith('turn')),
    [],
  );
  for (const name of ['git', 'gh']) {
    const refuses = spawnSync(path.join(there, 'work/build.noindex/bin', name), ['status'], { encoding: 'utf8' });
    assert.equal(refuses.status, 128);
    assert.match(refuses.stderr, new RegExp(`^${name}: not run on this Mac`));
  }
  assert.deepEqual(fs.readdirSync(path.join(there, 'work/build.noindex/bin')).sort(), ['gh', 'git']);

  // a make of seconds takes no turn: it runs though the lanes' looks hold all three
  for (const key of [1, 2, 3]) fs.mkdirSync(path.join(there, `work/turn-${key}`));
  const quick = await run({ REMOTE_MAKE_NO_TURN: '1' });
  assert.equal(quick.status, 0, quick.stderr);
  assert.match(quick.stdout, /queued \d+ s for turn none there/);
  assert.ok(!fs.existsSync(path.join(there, 'work/turn-small')), 'its mark, by which it gives way to a gate, goes with it');
  // nor does a lane's suite, which has a place of its own
  const suite = await run({ REMOTE_MAKE_SUITE: '1' });
  assert.match(suite.stdout, /queued \d+ s for turn 1s there/, suite.stdout + suite.stderr);
  assert.ok(!fs.existsSync(path.join(there, 'work/turn-1s')), 'it gives it back');
  for (const key of [1, 2, 3]) fs.rmdirSync(path.join(there, `work/turn-${key}`));

  // it gives way to the priority makes, which go at full speed unless they say how low
  const own = os.getPriority();
  for (const [extra, lower] of [
    [{}, 10],
    [{ RUNNER_PRIORITY: '1' }, 0],
    [{ RUNNER_PRIORITY: '1', RUNNER_NICE: '5' }, 5],
  ]) {
    assert.equal((await run(extra)).status, 0);
    assert.equal(calls().trim().split('\n').at(-1), `nice ${Math.min(own + lower, 20)}`);
  }

  // the same lock again: no install; a failing make returns its code and brings nothing back
  fs.writeFileSync(path.join(tree, 'index.html'), 'kept');
  const failed = await run({ MAKE_EXIT: '3' });
  assert.equal(failed.status, 3);
  assert.equal(calls().match(/npm ci/g).length, 1);
  assert.equal(fs.readFileSync(path.join(tree, 'index.html'), 'utf8'), 'kept');

  // an engine's file that changed at the same length and date, as npm dates them all, is sent
  const inEngine = path.join(tree, 'node_modules/roamwright/tools/x.cjs');
  for (const words of ['engine', 'ENGINE']) {
    fs.writeFileSync(inEngine, words);
    fs.utimesSync(inEngine, 499162500, 499162500);
    assert.equal((await run()).status, 0);
    assert.equal(fs.readFileSync(path.join(copy, 'node_modules/roamwright/tools/x.cjs'), 'utf8'), words);
  }

  // a changed lock installs again
  fs.writeFileSync(path.join(tree, 'package-lock.json'), '{"lockfileVersion": 3, "packages": {}}');
  assert.equal((await run()).status, 0);
  assert.equal(calls().match(/npm ci/g).length, 2);
  // another copy with that lock is given a clone of what was installed, and the copy itself stays whole when it changes there
  const kept = fs.readdirSync(path.join(there, 'work/build.noindex/cache/roamwright/npm'));
  const other = await run({ RUNNER_SLOT: 's2' });
  assert.equal(other.status, 0, other.stderr);
  assert.match(other.stderr, /npm: a clone of the packages kept for this lock/);
  assert.equal(calls().match(/npm ci/g).length, 2);
  assert.ok(fs.existsSync(path.join(copy, '../s2/node_modules/three')));
  assert.equal(kept.filter(name => !name.endsWith('.lock')).length, 2, kept.join(' '));
  assert.ok(
    kept.every(name => !fs.existsSync(path.join(there, 'work/build.noindex/cache/roamwright/npm', name, 'roamwright'))),
    'the engine laid over an install is not kept',
  );
});

test('several installs of one new lock are one npm ci, and what nothing asked for in two days goes', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-npm-kept-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const store = path.join(root, 'cache/roamwright/npm');
  const log = path.join(root, 'log');
  fs.mkdirSync(path.join(store, 'old'), { recursive: true });
  const longAgo = Date.now() / 1000 - 3 * 86400;
  fs.utimesSync(path.join(store, 'old'), longAgo, longAgo);
  fs.mkdirSync(path.join(root, 'bin'));
  fs.writeFileSync(
    path.join(root, 'bin/npm'),
    `#!/bin/sh\necho "$*" >>"${log}"\nsleep 0.5\n[ -z "$FAILS" ] || exit 7\nrm -rf node_modules; mkdir -p node_modules/.bin node_modules/a\nln -s ../a node_modules/.bin/a\n`,
    { mode: 0o755 },
  );
  const install = (name, env = {}, version = '1.0.0') => {
    const dir = path.join(root, name);
    fs.mkdirSync(path.join(dir, 'node_modules/stale'), { recursive: true });
    for (const file of ['package.json', 'package-lock.json']) fs.writeFileSync(path.join(dir, file), JSON.stringify({ version }));
    if (env.LAID) fs.writeFileSync(path.join(dir, 'node_modules/.roamwright-dev'), '');
    return new Promise(resolve =>
      spawn('sh', [path.join(TOOLS_DIR, 'npm-kept.sh'), '--no-audit'], {
        cwd: dir,
        stdio: 'ignore',
        env: { ...process.env, PATH: `${root}/bin:${process.env.PATH}`, XDG_CACHE_HOME: path.join(root, 'cache'), ...env },
      }).on('close', code => resolve(code)),
    );
  };
  assert.equal(await install('fails', { FAILS: '1' }), 7);
  assert.deepEqual(await Promise.all(['one', 'two', 'three'].map(name => install(name))), [0, 0, 0]);
  assert.equal(fs.readFileSync(log, 'utf8'), 'ci --no-audit\n'.repeat(2), 'the one that failed, and one for the three');
  for (const name of ['one', 'two', 'three']) {
    assert.deepEqual(fs.readdirSync(path.join(root, name, 'node_modules')).sort(), ['.bin', '.npm-kept', 'a']);
    assert.equal(fs.readlinkSync(path.join(root, name, 'node_modules/.bin/a')), '../a');
  }
  assert.ok(!fs.existsSync(path.join(store, 'old')));
  // the packages are there already: nothing is touched, also after a release, which changes the project's own version alone
  const stale = path.join(root, 'one/node_modules/stale');
  assert.equal(await install('one', {}, '1.1.0'), 0);
  assert.ok(fs.existsSync(stale));
  // an engine laid over the installed one is taken off; six installs in one folder at once leave it whole, and at no moment empty
  const [key] = fs.readdirSync(store).filter(name => !name.endsWith('.lock'));
  for (let i = 0; i < 300; i++) fs.mkdirSync(path.join(store, key, `p${i}`));
  const packages = () => fs.readdirSync(path.join(root, 'one/node_modules')).filter(name => /^p\d+$/.test(name)).length;
  fs.writeFileSync(path.join(root, 'one/node_modules/.roamwright-dev'), '');
  assert.equal(await install('one'), 0);
  assert.ok(!fs.existsSync(stale));
  const seen = new Set();
  const watch = setInterval(() => fs.existsSync(path.join(root, 'one/node_modules')) && seen.add(packages()), 1);
  const laid = Array.from({ length: 6 }, () => install('one', { LAID: '1' }));
  assert.deepEqual(await Promise.all(laid), Array(6).fill(0));
  clearInterval(watch);
  assert.deepEqual([...seen], [300]);
  assert.equal(packages(), 300);
  assert.equal(fs.readFileSync(log, 'utf8').split('\n').length, 3, 'no npm ci more');
  assert.deepEqual(
    fs.readdirSync(store).filter(name => name.startsWith('.')),
    [],
  );
});

test('an engine that is laid over the install is no part of it: a release of it installs nothing', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-npm-carried-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, 'bin'));
  fs.writeFileSync(
    path.join(root, 'bin/npm'),
    `#!/bin/sh\ncat package.json package-lock.json | tr -d ' \\n' >>"${root}/log"\necho >>"${root}/log"\nmkdir -p node_modules/three\n`,
    { mode: 0o755 },
  );
  const install = async (name, engine, needs, inside) => {
    const dir = path.join(root, name);
    const dependencies = { roamwright: `github:x/roamwright#v${engine}`, three: '1.0.0' };
    const locked = { version: engine, ...(needs && { dependencies: { b: '1.0.0' } }) };
    const packages = { '': { dependencies }, 'node_modules/roamwright': locked, 'node_modules/three': { version: '1.0.0' } };
    if (needs) packages[inside ? 'node_modules/roamwright/node_modules/b' : 'node_modules/b'] = { version: '1.0.0' };
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ dependencies }));
    fs.writeFileSync(path.join(dir, 'package-lock.json'), JSON.stringify({ lockfileVersion: 3, packages }));
    const env = { ...process.env, PATH: `${root}/bin:${process.env.PATH}`, XDG_CACHE_HOME: path.join(root, 'cache') };
    const done = await ran('sh', [path.join(TOOLS_DIR, 'npm-kept.sh')], {
      cwd: dir,
      encoding: 'utf8',
      env: { ...env, NPM_KEPT_CARRIED: 'roamwright' },
    });
    assert.equal(done.status, 0, done.stderr);
    assert.match(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'), /roamwright/, 'the checkout keeps its own files');
    assert.ok(fs.existsSync(path.join(dir, 'node_modules/three')));
    return fs.readFileSync(path.join(root, 'log'), 'utf8').trim().split('\n');
  };
  assert.deepEqual(await install('one', '1.0.0'), [
    '{"dependencies":{"three":"1.0.0"}}{"lockfileVersion":3,"packages":{"":{"dependencies":{"three":"1.0.0"}},"node_modules/three":{"version":"1.0.0"}}}',
  ]);
  assert.equal((await install('one', '2.0.0')).length, 1);
  assert.equal((await install('two', '3.0.0')).length, 1);
  assert.equal(
    (await install('one', '4.0.0', true))[1],
    '{"dependencies":{"three":"1.0.0","b":"1.0.0"}}{"lockfileVersion":3,"packages":{"":{"dependencies":{"three":"1.0.0","b":"1.0.0"}},"node_modules/three":{"version":"1.0.0"},"node_modules/b":{"version":"1.0.0"}}}',
    'what it depends on itself is asked for in its place',
  );
  assert.equal((await install('two', '5.0.0', true)).length, 2, 'and its next release installs nothing');
  assert.match((await install('two', '6.0.0', true, true))[2], /roamwright/, 'with a package locked inside it, it is installed whole');
});

test('remote-make.sh sends the installed engine only when it is the version the lock pins', async t => {
  const { tree, run, calls, copy } = rig(t);
  assert.equal((await run()).status, 0);
  assert.ok(fs.existsSync(path.join(copy, 'node_modules/.remote-make-carried')));
  // the lock moves to a new engine while the install here stays on the old one
  fs.writeFileSync(path.join(tree, 'node_modules/roamwright/package.json'), '{"name": "roamwright", "version": "1.0.0"}');
  fs.writeFileSync(
    path.join(tree, 'package-lock.json'),
    '{"lockfileVersion": 3, "packages": {"node_modules/roamwright": {"version": "2.0.0"}}}',
  );
  const stale = await run();
  assert.equal(stale.status, 0, stale.stderr);
  assert.match(stale.stderr, /node_modules\/roamwright here is 1\.0\.0, the lock pins 2\.0\.0/);
  assert.ok(!fs.existsSync(path.join(copy, 'node_modules/.remote-make-carried')));
  assert.equal((calls().match(/npm ci/g) || []).length, 2);
});

test('remote-make.sh sends an output the checkout tracks as source and never brings it back', async t => {
  const { tree, run, copy } = rig(t);
  fs.mkdirSync(path.join(tree, 'build/docs'), { recursive: true });
  const made = await run({ TRACKED: 'index.html' });
  assert.equal(made.status, 0, made.stderr);
  assert.ok(!fs.existsSync(path.join(copy, 'build/docs')), 'the reference, which any docs check may be writing just then');
  // the tracked index.html went over as source, the make there rewrote it, and the checkout's own copy stands
  assert.equal(fs.readFileSync(path.join(copy, 'index.html'), 'utf8'), 'built\n');
  assert.equal(fs.readFileSync(path.join(tree, 'index.html'), 'utf8'), 'old page');
  // an untracked output is still left out and brought back
  assert.ok(fs.existsSync(path.join(tree, 'app/new.js')));
});

test('remote-make.sh refuses an unsafe slot and a missing checkout before touching the second Mac', async t => {
  const { run } = rig(t);
  const bad = await run({ RUNNER_SLOT: '../escape' });
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /invalid slot/);
  const none = spawnSync('sh', [path.join(TOOLS_DIR, 'remote-make.sh'), '/no/such/checkout'], { encoding: 'utf8' });
  assert.equal(none.status, 2);
});

test('remote_ask: a short question has a deadline, after which there is no answer and nothing of it is left', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-ask-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const pid = path.join(root, 'pid');
  // a connection whose far end is dead: it lives, and says nothing
  fs.writeFileSync(
    path.join(root, 'ssh'),
    `#!/bin/sh\ncase "$*" in *jammed*) echo $$ >"${pid}"; exec sleep 900 ;; *" true") ;; *) echo 3 ;; esac; exit "\${FAIL:-0}"\n`,
    { mode: 0o755 },
  );
  const ask = async (host, FAIL = '') =>
    (
      await ran(
        'sh',
        [
          '-c',
          `. "${TOOLS_DIR}/remote-host.sh"; answer=$(remote_ask ${host} count) || answer="none $?"; echo $answer; remote_host ${host} other`,
        ],
        {
          env: { ...process.env, PATH: `${root}:${process.env.PATH}`, RUNNER_ASK_MOST: '1', FAIL },
        },
      )
    ).stdout;
  assert.equal(await ask('mac2'), '3\nmac2\n');
  assert.equal(await ask('mac2', '7'), 'none 7\nother\n');
  assert.equal(await ask('jammed'), 'none 124\nother\n');
  assert.throws(() => process.kill(Number(fs.readFileSync(pid, 'utf8')), 0), 'its ssh has ended');
});

test('remote-host.sh names the Chromium folders a Playwright browsers.json asks for', () => {
  const json = JSON.stringify(
    {
      browsers: [
        { name: 'chromium', revision: '1255', installByDefault: true },
        { name: 'chromium-headless-shell', revision: '1255', installByDefault: true },
        { name: 'webkit', revision: '2248', installByDefault: true },
      ],
    },
    null,
    2,
  );
  const run = spawnSync('sh', ['-c', '. "$1/remote-host.sh"; browser_folders', '--', TOOLS_DIR], { input: json, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(run.stdout.trim().split('\n'), ['chromium-1255', 'chromium_headless_shell-1255']);
});

// Killed on the local side, the remote make ends and gives its turn back; also when the remote shell is too slow at tidying (a
// busy Mac) for the watcher's grace, and is killed before it reached its turn, or half way through giving it back.
for (const [slow, how] of [
  ['', ''],
  ['before', ', however slow the remote shell tidies'],
  ['within', ', and when it is killed between the two steps of giving the turn back'],
])
  test(`remote-make.sh ends the remote make and frees its turn within a few of the remote watcher's polls when the local side is killed${how}`, t =>
    killedLocally(t, slow));

async function killedLocally(t, slow) {
  const { there, tree } = rig(t);
  const bin = path.join(path.dirname(there), 'bin');
  const makePidFile = path.join(path.dirname(there), 'make.pid');
  const sshPidFile = path.join(path.dirname(there), 'ssh.pid');
  const stub = (name, text) => fs.writeFileSync(path.join(bin, name), '#!/bin/sh\n' + text, { mode: 0o755 });
  // Fake ssh spawns the remote command in its own process group so killing local ssh leaves it orphaned unless watched.
  stub(
    'ssh',
    'while [ $# -gt 0 ]; do case $1 in -o) shift 2 ;; -*) shift ;; *) break ;; esac; done\nshift\n' +
      `case "$*" in *turn-1*) echo $$ >"${sshPidFile}" ;; esac\n` +
      'cd "$HOME_THERE" || exit 1\nexec 3<&0\n' +
      'HOME="$HOME_THERE" perl -e \'setpgrp(0, 0); exec @ARGV\' -- sh -c "$*" <&3 &\n' +
      'child=$!\nwait "$child"\n',
  );
  stub('make', `echo $$ >"${makePidFile}"\n/bin/sleep 60\n`);
  const killed = path.join(path.dirname(there), 'killed');
  const hangs = `[ ! -e "${killed}" ] || /bin/sleep 30`;
  if (slow === 'before') stub('rmdir', `case "$*" in *turn-1) ;; *) ${hangs} ;; esac\nexec /bin/rmdir "$@"\n`);
  // the shell's own rmdir only: the watcher's, which comes after it, works
  if (slow === 'within')
    stub(
      'rmdir',
      `case "$*" in *turn-1) [ -e "${killed}.once" ] || { [ ! -e "${killed}" ] || { touch "${killed}.once"; /bin/sleep 30; }; } ;; esac\nexec /bin/rmdir "$@"\n`,
    );
  // a sleep that notes each call, on the PATH of every process here: the remote watcher's polls (RUNNER_WATCH_POLL, 0.2 s)
  // between the kill and the turn given back are counted, never timed
  const sleeps = countedSleep(bin);

  const child = spawn('sh', [path.join(TOOLS_DIR, 'remote-make.sh'), tree, 'build'], {
    stdio: 'ignore',
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      HOME_THERE: there,
      GIT_COMMON: path.join(path.dirname(there), 'git-common'),
      RUNNER_NAME: 'make-test',
      RUNNER_HOST: 'mac2',
      RUNNER_WORK_DIR: 'work',
      RUNNER_SLOT: 's1',
      REMOTE_MAKE_PATH: bin,
      RUNNER_WATCH_POLL: '0.2',
    },
  });
  t.after(() => child.kill('SIGKILL'));

  const turnPidFile = path.join(there, 'work', 'turn-1.pid');
  const isAlive = pid => {
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  };
  await waitFor(() => [makePidFile, turnPidFile, sshPidFile].every(written), child, 'the remote make to start');
  const remotePid = Number(fs.readFileSync(turnPidFile, 'utf8').trim().split(/\s+/)[0]);
  const makePid = Number(fs.readFileSync(makePidFile, 'utf8').trim());
  const fakeSshPid = Number(fs.readFileSync(sshPidFile, 'utf8').trim());
  t.after(() => {
    for (const p of [remotePid, makePid, fakeSshPid]) {
      try {
        process.kill(-p, 'SIGKILL');
      } catch {}
      try {
        process.kill(p, 'SIGKILL');
      } catch {}
    }
  });

  // the watcher's next polls, its 20 of grace after the TERM and 10 more before it kills the shell itself (turns.sh WATCH_PARENT)
  const WATCH_POLLS = 34;
  const polls = sleeps.taken().length;
  fs.writeFileSync(killed, '');
  child.kill('SIGKILL');
  try {
    process.kill(fakeSshPid, 'SIGKILL');
  } catch {}
  await new Promise(resolve => child.once('exit', resolve));
  await waitFor(
    () => !isAlive(remotePid) && !isAlive(makePid) && !fs.existsSync(path.join(there, 'work', 'turn-1')),
    'the remote make to end and give its turn back',
  );
  const slept = sleeps.taken().length - polls;
  assert.ok(slept <= WATCH_POLLS, `remote make ended and freed turn-1 within ${WATCH_POLLS} sleeps of the kill, not ${slept}`);
}
