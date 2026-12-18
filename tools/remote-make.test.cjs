'use strict';
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const TOOLS_DIR = __dirname;
const { countedSleep, waitFor } = require('../test/turn-waits.cjs');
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
  stub('npm', `echo "npm $* in $(basename "$PWD")" >>"${log}"\nmkdir -p node_modules/three\n`);
  stub('uv', `echo "uv $*" >>"${log}"\nmkdir -p .venv\n`);
  stub(
    'make',
    `git status >/dev/null 2>&1; echo "git-there=$?" >>"${log}"\n` +
      `echo "make $* tree=$ONCE_TREE passed=$ONCE_PASSED_DIR changed=$BROWSER_TEST_CHANGED own=$OWN where=$WHERE pw=$TW_PW shell=$TW_SHELL" >>"${log}"\n` +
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
    spawnSync('sh', [path.join(TOOLS_DIR, 'remote-make.sh'), tree, 'build', 'X=1'], { encoding: 'utf8', env: { ...env, ...extra } });
  const calls = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '');
  return { there, tree, common, run, calls, copy: path.join(there, 'work', 'build', 's1') };
}

test('remote-make.sh copies the checkout, installs once, makes with what git said here, and brings the outputs back', t => {
  const { there, tree, common, run, calls, copy } = rig(t);
  const first = run();
  assert.equal(first.status, 0, first.stderr);
  assert.match(first.stdout, /make-test: make 'build' 'X=1' for .* in mac2:~\/work\/build\/s1/);
  assert.match(first.stdout, /make-test: on .* \(mac2\), ~\/work\/build\/s1, load/);
  // sent: the source, never git's folder, the run state, node_modules or the outputs
  assert.equal(fs.readFileSync(path.join(copy, 'src/a.js'), 'utf8'), 'a');
  for (const left of ['.git', '.agents_run', 'app/stale.js']) assert.ok(!fs.existsSync(path.join(copy, left)), left);
  // installed there, the engine package laid over node_modules after the install, and make's own stamps touched
  assert.match(calls(), /npm ci --include=dev --ignore-scripts --no-audit --no-fund in s1/);
  assert.equal(fs.readFileSync(path.join(copy, 'node_modules/roamwright/tools/x.cjs'), 'utf8'), 'engine');
  assert.ok(fs.existsSync(path.join(copy, 'node_modules/.deps-installed')));
  // the make: its arguments, the tree and changed files read here, a passed variable with a quote in it, its folder, the
  // Playwright and shell there, no git
  assert.match(calls(), /git-there=128/);
  assert.ok(
    calls().includes(
      `make build X=1 tree=tree123 passed=${there}/work/build/passed changed=docs/new.md tools/a.cjs  own=it's here where=${there}/work/build/s1` +
        ` pw=${there}/work/pw/playwright-core shell=${there}/work/pw/browsers/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell`,
    ),
    calls(),
  );
  // back: the page and app/ as made there (the stale file gone), and the passes both ways
  assert.equal(fs.readFileSync(path.join(tree, 'index.html'), 'utf8'), 'built\n');
  assert.deepEqual(fs.readdirSync(path.join(tree, 'app')), ['new.js']);
  assert.ok(fs.existsSync(path.join(there, 'work/build/passed/lint-known')));
  assert.ok(fs.existsSync(path.join(common, 'passed/check-tree123')));
  // the turn it held is free again, and the git stand-in is first on the PATH there
  assert.deepEqual(
    fs.readdirSync(path.join(there, 'work')).filter(name => name.startsWith('turn')),
    [],
  );
  assert.match(fs.readFileSync(path.join(there, 'work/build/bin/git'), 'utf8'), /exit 128/);

  // the same lock again: no install; a failing make returns its code and brings nothing back
  fs.writeFileSync(path.join(tree, 'index.html'), 'kept');
  const failed = run({ MAKE_EXIT: '3' });
  assert.equal(failed.status, 3);
  assert.equal(calls().match(/npm ci/g).length, 1);
  assert.equal(fs.readFileSync(path.join(tree, 'index.html'), 'utf8'), 'kept');

  // a changed lock installs again
  fs.writeFileSync(path.join(tree, 'package-lock.json'), '{"lockfileVersion": 3, "packages": {}}');
  assert.equal(run().status, 0);
  assert.equal(calls().match(/npm ci/g).length, 2);
});

test('remote-make.sh sends the installed engine only when it is the version the lock pins', t => {
  const { tree, run, calls, copy } = rig(t);
  assert.equal(run().status, 0);
  assert.ok(fs.existsSync(path.join(copy, 'node_modules/.remote-make-carried')));
  // the lock moves to a new engine while the install here stays on the old one
  fs.writeFileSync(path.join(tree, 'node_modules/roamwright/package.json'), '{"name": "roamwright", "version": "1.0.0"}');
  fs.writeFileSync(
    path.join(tree, 'package-lock.json'),
    '{"lockfileVersion": 3, "packages": {"node_modules/roamwright": {"version": "2.0.0"}}}',
  );
  const stale = run();
  assert.equal(stale.status, 0, stale.stderr);
  assert.match(stale.stderr, /node_modules\/roamwright here is 1\.0\.0, the lock pins 2\.0\.0/);
  assert.ok(!fs.existsSync(path.join(copy, 'node_modules/.remote-make-carried')));
  assert.equal((calls().match(/npm ci/g) || []).length, 2);
});

test('remote-make.sh sends an output the checkout tracks as source and never brings it back', t => {
  const { tree, run, copy } = rig(t);
  const made = run({ TRACKED: 'index.html' });
  assert.equal(made.status, 0, made.stderr);
  // the tracked index.html went over as source, the make there rewrote it, and the checkout's own copy stands
  assert.equal(fs.readFileSync(path.join(copy, 'index.html'), 'utf8'), 'built\n');
  assert.equal(fs.readFileSync(path.join(tree, 'index.html'), 'utf8'), 'old page');
  // an untracked output is still left out and brought back
  assert.ok(fs.existsSync(path.join(tree, 'app/new.js')));
});

test('remote-make.sh refuses an unsafe slot and a missing checkout before touching the second Mac', t => {
  const { run } = rig(t);
  const bad = run({ RUNNER_SLOT: '../escape' });
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /invalid slot/);
  const none = spawnSync('sh', [path.join(TOOLS_DIR, 'remote-make.sh'), '/no/such/checkout'], { encoding: 'utf8' });
  assert.equal(none.status, 2);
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

test("remote-make.sh ends the remote make and frees its turn within a few of the remote watcher's polls when the local side is killed", async t => {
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
      'cd "$HOME_THERE" || exit 1\n' +
      'HOME="$HOME_THERE" perl -e \'setpgrp(0, 0); exec @ARGV\' -- sh -c "$*" &\n' +
      'child=$!\nwait "$child"\n',
  );
  stub('make', `echo $$ >"${makePidFile}"\n/bin/sleep 60\n`);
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
  await waitFor(() => fs.existsSync(makePidFile) && fs.existsSync(turnPidFile), child, 'the remote make to start');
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

  // the 5 s once allowed is 25 of the watcher's polls
  const WATCH_POLLS = 25;
  const polls = sleeps.taken().length;
  child.kill('SIGKILL');
  try {
    process.kill(fakeSshPid, 'SIGKILL');
  } catch {}
  await new Promise(resolve => child.once('exit', resolve));
  await waitFor(
    () => !isAlive(remotePid) && !isAlive(makePid) && !fs.existsSync(path.join(there, 'work', 'turn-1')),
    [],
    'the remote make to end and give its turn back',
  );
  const slept = sleeps.taken().length - polls;
  assert.ok(slept <= WATCH_POLLS, `remote make ended and freed turn-1 within ${WATCH_POLLS} sleeps of the kill, not ${slept}`);
});
