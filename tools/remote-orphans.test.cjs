'use strict';
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const TOOLS = __dirname;
const TURNS = path.join(TOOLS, 'turns.sh');
const RUNNER = path.join(TOOLS, 'remote-runner.sh');
const REMOTE_GATE = path.join(TOOLS, 'remote-gate.sh');

const isAlive = pid => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const killGroup = pid => {
  for (const target of [-pid, pid]) {
    try {
      process.kill(target, 'SIGKILL');
    } catch {}
  }
};

const waitFor = async (check, ms = 5000) => {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (check()) return;
    await new Promise(resolve => setTimeout(resolve, 40));
  }
  throw new Error('condition did not become true in time');
};

const waitExit = child => new Promise(resolve => child.once('exit', resolve));

// Fakes the M5 for remote-runner.sh: ssh runs each command in sh with HOME at home, rsync copies its sources under home
// (afterCopy is shell run after each copy, $rel naming the destination under home), and lsof and python3 find nothing.
const fakeRemote = (bin, home, afterCopy = '') => {
  const stub = (name, text) => fs.writeFileSync(path.join(bin, name), text, { mode: 0o755 });
  stub(
    'ssh',
    `#!/bin/sh
while [ $# -gt 0 ]; do
  case "$1" in -o) shift 2 ;; -*) shift ;; *) shift; break ;; esac
done
HOME=${JSON.stringify(home)} exec sh -c "$*"
`,
  );
  stub(
    'rsync',
    `#!/bin/sh
args=""
for a in "$@"; do
  case "$a" in -*) continue ;; esac
  args="$args $(printf '%s' "$a")"
done
set -- $args
[ $# -ge 2 ] || exit 0
eval "dest=\\$$#"
case "$dest" in
  *:*)
    rel="\${dest#*:}"
    dst="${home}/$rel"
    case "$rel" in
      */)
        mkdir -p "$dst"
        i=1
        while [ "$i" -lt "$#" ]; do
          eval "src=\\$$i"
          if [ -d "$src" ]; then cp -R "\${src%/}/." "$dst/" 2>/dev/null || true
          elif [ -f "$src" ]; then cp "$src" "$dst/" 2>/dev/null || true
          fi
          i=$((i + 1))
        done
        ;;
      *)
        mkdir -p "$(dirname "$dst")"
        cp "$1" "$dst" 2>/dev/null || true
        ;;
    esac
${afterCopy}    ;;
esac
exit 0
`,
  );
  stub('lsof', '#!/bin/sh\nexit 1\n');
  stub('python3', '#!/bin/sh\nexit 0\n');
};

test('turns.sh: SWEEP takes back turns and turn-held whose "<pid> <host>" names a dead pid or a live non-runner process', t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-stale-reused-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const work = path.join(home, 'w');
  fs.mkdirSync(work);
  const env = { ...process.env, HOME: home, RUNNER_WORK_DIR: 'w', RUNNER_TURN_POLL: '0.1', RUNNER_TURN_TRIES: '20' };

  // Live non-shell process (PID reuse by sleep), live unrelated shell (not a runner), and a real live runner shell.
  const sleeper = spawn('/bin/sleep', ['30'], { stdio: 'ignore' });
  const unrelatedSh = spawn('sh', ['-c', '/bin/sleep 30; true'], { detached: true, stdio: 'ignore' });
  const realRunner = spawn('sh', ['-c', '/bin/sleep 30; true # /w/ turn-3'], { detached: true, stdio: 'ignore' });
  t.after(() => {
    sleeper.kill('SIGKILL');
    killGroup(unrelatedSh.pid);
    killGroup(realRunner.pid);
  });

  // turn-held: live non-shell pid; turn-1: dead pid; turn-2: live unrelated shell; turn-3: live runner shell.
  const dead = Number(spawnSync('sh', ['-c', 'echo $$'], { encoding: 'utf8' }).stdout.trim());
  fs.mkdirSync(path.join(work, 'turn-held'));
  fs.writeFileSync(path.join(work, 'turn-held.pid'), `${sleeper.pid} remote-mac\n`);
  fs.mkdirSync(path.join(work, 'turn-1'));
  fs.writeFileSync(path.join(work, 'turn-1.pid'), `${dead} remote-mac\n`);
  fs.mkdirSync(path.join(work, 'turn-2'));
  fs.writeFileSync(path.join(work, 'turn-2.pid'), `${unrelatedSh.pid} remote-mac\n`);
  fs.mkdirSync(path.join(work, 'turn-3'));
  fs.writeFileSync(path.join(work, 'turn-3.pid'), `${realRunner.pid} remote-mac\n`);

  const started = Date.now();
  const res = spawnSync('sh', ['-c', `. ${JSON.stringify(TURNS)}; eval "$TAKE_TURN"; echo got=$TURN; eval "$RELEASE_TURN"`], {
    encoding: 'utf8',
    env,
  });
  assert.equal(res.status, 0, res.stderr + res.stdout);
  assert.ok(Date.now() - started < 5000, 'stale non-runner and dead turns were swept immediately');
  assert.match(res.stdout, /got=[12]/);
  assert.match(res.stderr, new RegExp(`removed a stale .*turn-held left by pid ${sleeper.pid}`));
  assert.match(res.stderr, new RegExp(`removed a stale .*turn-1 left by pid ${dead}`));
  assert.match(res.stderr, new RegExp(`removed a stale .*turn-2 left by pid ${unrelatedSh.pid}`));
  assert.ok(!fs.existsSync(path.join(work, 'turn-held')), 'turn-held taken back');
  assert.ok(fs.existsSync(path.join(work, 'turn-3')), 'real live runner shell kept turn-3');
});

test('remote-runner.sh: killing the local side ends the remote run and frees turn-held, turns and waiters within 5 s', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-orphan-runner-'));
  const slot = path.basename(root);
  const leakedSlot = path.join(process.cwd(), 'rw-work', slot);
  t.after(() => {
    fs.rmSync(root, { recursive: true, force: true });
    assert.ok(!fs.existsSync(leakedSlot), `the test slot escaped the temporary home: ${leakedSlot}`);
  });
  const home = path.join(root, 'remote-home');
  const work = path.join(home, 'rw-work');
  const bin = path.join(root, 'bin');
  const gameTools = path.join(root, 'game-tools');
  const sshPidFile = path.join(root, 'ssh.pid');
  const nodePidFile = path.join(root, 'node.pid');
  for (const dir of [path.join(work, slot, 'serve'), path.join(work, slot, 'tools'), bin, gameTools]) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.copyFileSync(path.join(TOOLS, 'servers.sh'), path.join(work, 'servers.sh'));
  fs.writeFileSync(path.join(root, 'index.html'), '');
  fs.writeFileSync(path.join(gameTools, 'probe.cjs'), '');
  fs.symlinkSync(path.resolve(TOOLS, '..'), path.join(root, 'roamwright'), 'dir');

  const quote = value => JSON.stringify(value);
  const stub = (name, text) => fs.writeFileSync(path.join(bin, name), text, { mode: 0o755 });
  // Real node runs probe.cjs on the remote side (remote-runner.sh puts /opt/homebrew/bin first on PATH).
  fs.writeFileSync(
    path.join(work, slot, 'tools', 'probe.cjs'),
    `require('node:fs').writeFileSync(${quote(nodePidFile)}, String(process.pid)); setTimeout(() => {}, 60000);\n`,
  );
  const remoteShell = fs.existsSync('/bin/zsh') ? '/bin/zsh' : 'sh';
  // Fake ssh mimics real sshd-session: spawns the remote shell in its own process group so killing ssh alone does not signal it.
  stub(
    'ssh',
    `#!/bin/sh
while [ $# -gt 0 ]; do
  case "$1" in
    -o) shift 2 ;;
    -*) shift ;;
    *) break ;;
  esac
done
shift
case "$*" in
  *turn-held*|*turn-1*) echo $$ >${quote(sshPidFile)} ;;
esac
HOME=${quote(home)} perl -e 'setpgrp(0, 0); exec @ARGV' -- ${remoteShell} -c "$*" &
child=$!
wait "$child"
`,
  );
  stub('rsync', '#!/bin/sh\nexit 0\n');
  stub('lsof', '#!/bin/sh\nexit 1\n');
  stub('python3', '#!/bin/sh\nexit 0\n');

  const baseEnv = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    TMPDIR: root,
    RUNNER_TOOLS_DIR: gameTools,
    RUNNER_REPO: root,
    RUNNER_MAIN_CHECKOUT: root,
    RUNNER_WORK_DIR: 'rw-work',
    RUNNER_HOST: 'remote-box',
    RUNNER_SLOT: slot,
    RUNNER_OUT: path.join(root, 'out'),
    RUNNER_QUIET_FILE: path.join(root, 'quiet'),
    RUNNER_TURN_HERE: path.join(root, 'turn'),
    RUNNER_THERE: '1',
    RUNNER_TURN_POLL: '0.1',
    RUNNER_WATCH_POLL: '0.2',
  };
  // The fake SSH and rsync inherit the runner's cwd instead of starting in a login directory.
  const runnerOptions = { cwd: home, stdio: 'ignore' };

  // Case 1: SIGKILL kills local runner and fake ssh without signaling the remote process group at all.
  const run = spawn('sh', [RUNNER, 'probe.cjs'], { ...runnerOptions, env: { ...baseEnv, RUNNER_KIND: 'measure' } });
  t.after(() => run.kill('SIGKILL'));
  await waitFor(() => fs.existsSync(nodePidFile) && fs.existsSync(path.join(work, 'turn-3.pid')));
  const remotePid = Number(fs.readFileSync(path.join(work, 'turn-held.pid'), 'utf8').trim().split(/\s+/)[0]);
  const nodePid = Number(fs.readFileSync(nodePidFile, 'utf8').trim());
  const fakeSshPid = Number(fs.readFileSync(sshPidFile, 'utf8').trim());
  t.after(() => {
    for (const p of [remotePid, nodePid, fakeSshPid]) killGroup(p);
  });

  const started = Date.now();
  run.kill('SIGKILL');
  try {
    process.kill(fakeSshPid, 'SIGKILL');
  } catch {}
  await waitExit(run);
  await waitFor(
    () =>
      !isAlive(remotePid) &&
      !isAlive(nodePid) &&
      !fs.existsSync(path.join(work, 'turn-held')) &&
      !fs.existsSync(path.join(work, 'turn-1')) &&
      !fs.existsSync(path.join(work, 'turn-2')) &&
      !fs.existsSync(path.join(work, 'turn-3')),
    5000,
  );
  assert.ok(Date.now() - started < 5000, 'remote measurement ended and freed turn-held + turns within 5 s of SIGKILL');

  // Case 2: SIGTERM on remote-runner.sh forwards to ssh and frees a look turn within 5 s.
  fs.rmSync(nodePidFile, { force: true });
  const look = spawn('sh', [RUNNER, 'probe.cjs'], { ...runnerOptions, env: { ...baseEnv, RUNNER_KIND: 'look' } });
  t.after(() => look.kill('SIGKILL'));
  await waitFor(() => fs.existsSync(nodePidFile) && fs.existsSync(path.join(work, 'turn-1.pid')));
  const lookRemotePid = Number(fs.readFileSync(path.join(work, 'turn-1.pid'), 'utf8').trim().split(/\s+/)[0]);
  const lookNodePid = Number(fs.readFileSync(nodePidFile, 'utf8').trim());
  const startedTerm = Date.now();
  look.kill('SIGTERM');
  await waitExit(look);
  await waitFor(() => !isAlive(lookRemotePid) && !isAlive(lookNodePid) && !fs.existsSync(path.join(work, 'turn-1')), 5000);
  assert.ok(Date.now() - startedTerm < 5000, 'remote look ended and freed turn-1 within 5 s of SIGTERM');

  // Case 3: a priority waiter blocked in its turn-wait loop exits and clears its priority ticket within 5 s when local ssh dies.
  const blocker = spawn('sh', ['-c', '/bin/sleep 30; true # /rw-work/ turn-held'], { detached: true, stdio: 'ignore' });
  t.after(() => killGroup(blocker.pid));
  fs.mkdirSync(path.join(work, 'turn-held'));
  fs.writeFileSync(path.join(work, 'turn-held.pid'), `${blocker.pid} remote-box\n`);
  fs.rmSync(sshPidFile, { force: true });
  const prioDir = path.join(work, 'turn-priority');
  const waiter = spawn('sh', [RUNNER, 'probe.cjs'], {
    ...runnerOptions,
    env: { ...baseEnv, RUNNER_KIND: 'look', RUNNER_PRIORITY: '1', RUNNER_TURN_POLL: '2' },
  });
  t.after(() => waiter.kill('SIGKILL'));
  await waitFor(() => fs.existsSync(prioDir) && fs.readdirSync(prioDir).length === 1 && fs.existsSync(sshPidFile));
  const waiterRemotePid = Number(fs.readdirSync(prioDir)[0]);
  const waiterSshPid = Number(fs.readFileSync(sshPidFile, 'utf8').trim());
  const startedWait = Date.now();
  waiter.kill('SIGKILL');
  try {
    process.kill(waiterSshPid, 'SIGKILL');
  } catch {}
  await waitExit(waiter);
  await waitFor(() => !isAlive(waiterRemotePid) && !fs.existsSync(path.join(prioDir, String(waiterRemotePid))), 5000);
  assert.ok(Date.now() - startedWait < 5000, 'remote waiter ended and cleared turn-priority within 5 s of SIGKILL');
});

test('turns.sh: turn-gate holds normal callers without timing out, logs wait/resume, sweeps stale gates, and renices running normal turns', async t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-turn-gate-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const work = path.join(home, 'w');
  const gateDir = path.join(work, 'turn-gate');
  fs.mkdirSync(gateDir, { recursive: true });
  const baseEnv = { ...process.env, HOME: home, RUNNER_WORK_DIR: 'w', RUNNER_TURN_POLL: '0.1', RUNNER_TURN_TRIES: '3' };

  // Stale gate marker is swept immediately.
  const dead = Number(spawnSync('sh', ['-c', 'echo $$'], { encoding: 'utf8' }).stdout.trim());
  fs.writeFileSync(path.join(gateDir, 'stale'), `${dead} remote-box\n`);

  // Live gate holder shell whose argv matches _turns_alive (contains /w/ and turn-gate).
  const gateShell = spawn('sh', ['-c', '/bin/sleep 30; true # /w/ turn-gate'], { detached: true, stdio: 'ignore' });
  const runningNormal = spawn('sh', ['-c', '/bin/sleep 30; true # /w/ turn-1'], { detached: true, stdio: 'ignore' });
  const runningPrio = spawn('sh', ['-c', '/bin/sleep 30; true # /w/ turn-2'], { detached: true, stdio: 'ignore' });
  t.after(() => {
    killGroup(gateShell.pid);
    killGroup(runningNormal.pid);
    killGroup(runningPrio.pid);
  });
  fs.writeFileSync(path.join(gateDir, 'live-gate'), `${gateShell.pid} remote-box\n`);
  fs.mkdirSync(path.join(work, 'turn-1'));
  fs.writeFileSync(path.join(work, 'turn-1.pid'), `${runningNormal.pid} remote-box normal\n`);
  fs.mkdirSync(path.join(work, 'turn-2'));
  fs.writeFileSync(path.join(work, 'turn-2.pid'), `${runningPrio.pid} remote-box priority\n`);

  // GATE_RENICE renices running normal turn but leaves priority turn untouched.
  const niceOf = pid => Number(spawnSync('ps', ['-o', 'nice=', '-p', String(pid)], { encoding: 'utf8' }).stdout.trim());
  const prioNiceBefore = niceOf(runningPrio.pid);
  const reniceRes = spawnSync('sh', ['-c', `. ${JSON.stringify(TURNS)}; eval "$SWEEP"; eval "$GATE_RENICE"`], {
    encoding: 'utf8',
    env: { ...baseEnv, RUNNER_PRIORITY: '1' },
  });
  assert.equal(reniceRes.status, 0, reniceRes.stderr);
  assert.ok(!fs.existsSync(path.join(gateDir, 'stale')), 'stale gate file swept');
  assert.ok(niceOf(runningNormal.pid) >= 15, `expected normal turn nice >= 15, got ${niceOf(runningNormal.pid)}`);
  assert.equal(niceOf(runningPrio.pid), prioNiceBefore, 'priority turn must not be reniced');

  // COUNT reports 3 for normal callers while gate is live, and actual count (2) for priority callers.
  const countNormal = spawnSync('sh', ['-c', `. ${JSON.stringify(TURNS)}; eval "$COUNT"`], { encoding: 'utf8', env: baseEnv });
  const countPrio = spawnSync('sh', ['-c', `. ${JSON.stringify(TURNS)}; eval "$COUNT"`], {
    encoding: 'utf8',
    env: { ...baseEnv, RUNNER_PRIORITY: '1' },
  });
  assert.equal(countNormal.stdout.trim(), '3');
  assert.equal(countPrio.stdout.trim(), '2');

  // Priority TAKE_TURN succeeds immediately on turn-3 despite active turn-gate.
  const prioTake = spawnSync('sh', ['-c', `. ${JSON.stringify(TURNS)}; eval "$TAKE_TURN"; echo got=$TURN; eval "$RELEASE_TURN"`], {
    encoding: 'utf8',
    env: { ...baseEnv, RUNNER_PRIORITY: '1' },
  });
  assert.equal(prioTake.status, 0, prioTake.stderr + prioTake.stdout);
  assert.match(prioTake.stdout, /got=3/);

  // Normal TAKE_TURN with RUNNER_TURN_TRIES=3 (0.3 s normal timeout) waits >0.7 s while gate is active without failing, then resumes.
  const normalGot = path.join(home, 'normal-got');
  let normalErr = '';
  const normalProc = spawn(
    'sh',
    ['-c', `. ${JSON.stringify(TURNS)}; eval "$TAKE_TURN"; echo got=$TURN >${JSON.stringify(normalGot)}; eval "$RELEASE_TURN"`],
    { env: { ...baseEnv, RUNNER_NAME: 'm5' } },
  );
  normalProc.stderr.on('data', d => {
    normalErr += d.toString();
  });
  t.after(() => normalProc.kill('SIGKILL'));

  await new Promise(resolve => setTimeout(resolve, 700));
  assert.ok(!fs.existsSync(normalGot), 'normal caller must stay held while turn-gate is live');
  killGroup(gateShell.pid);
  assert.equal(await waitExit(normalProc), 0, normalErr);
  assert.match(fs.readFileSync(normalGot, 'utf8'), /got=3/);
  assert.match(normalErr, /m5: waiting for a running gate to finish on the second Mac/);
  assert.match(normalErr, /m5: waited \d+ s for a running gate; resuming/);
});

test('remote-gate.sh acquires turn-gate, prints READY, renices normal turns, and releases when owner exits or on SIGTERM', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-remote-gate-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const home = path.join(root, 'remote-home');
  const work = path.join(home, 'rw-work');
  const bin = path.join(root, 'bin');
  fs.mkdirSync(work, { recursive: true });
  fs.mkdirSync(bin, { recursive: true });

  // Fake ssh running the remote shell locally under HOME=remote-home.
  fs.writeFileSync(
    path.join(bin, 'ssh'),
    `#!/bin/sh
while [ $# -gt 0 ]; do
  case "$1" in
    -o) shift 2 ;;
    -*) shift ;;
    *) shift; break ;;
  esac
done
HOME=${JSON.stringify(home)} exec sh -c "$*"
`,
    { mode: 0o755 },
  );

  const runningNormal = spawn('sh', ['-c', '/bin/sleep 30; true # /rw-work/ turn-1'], { detached: true, stdio: 'ignore' });
  const owner = spawn('sleep', ['30']);
  t.after(() => {
    killGroup(runningNormal.pid);
    owner.kill('SIGKILL');
  });
  fs.mkdirSync(path.join(work, 'turn-1'));
  fs.writeFileSync(path.join(work, 'turn-1.pid'), `${runningNormal.pid} remote-box normal\n`);

  const gateFile = path.join(work, 'turn-gate', 'lane-1');
  let out = '';
  const keeper = spawn('sh', [REMOTE_GATE, String(owner.pid), 'lane-1'], {
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      RUNNER_HOST: 'fake-mac',
      RUNNER_WORK_DIR: 'rw-work',
      RUNNER_GATE_POLL: '0.1',
      RUNNER_WATCH_POLL: '0.2',
    },
  });
  keeper.stdout.on('data', d => {
    out += d.toString();
  });
  t.after(() => keeper.kill('SIGKILL'));

  await waitFor(() => out.includes('READY') && fs.existsSync(gateFile), 5000);
  const nice = Number(spawnSync('ps', ['-o', 'nice=', '-p', String(runningNormal.pid)], { encoding: 'utf8' }).stdout.trim());
  assert.ok(nice >= 15, `expected remote-gate to renice normal turn >= 15, got ${nice}`);

  // When the owner PID exits (even abruptly), remote-gate releases turn-gate/lane-1 promptly.
  const started = Date.now();
  owner.kill('SIGKILL');
  assert.equal(await waitExit(keeper), 0);
  await waitFor(() => !fs.existsSync(gateFile), 5000);
  assert.ok(Date.now() - started < 5000, 'turn-gate released within 5 s of owner exit');
});

test('remote-runner.sh + remote-yield.cjs: non-priority browser tools yield mid-run to a gate, free their turn, and resume cleanly; priority tools never yield', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-remote-yield-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const home = path.join(root, 'remote-home');
  const work = path.join(home, 'rw-work');
  const bin = path.join(root, 'bin');
  const gameTools = path.join(root, 'game-tools');
  const eventsLog = path.join(root, 'events.log');
  const step1Done = path.join(root, 'step1-done');
  const allowStep2 = path.join(root, 'allow-step2');
  for (const dir of [work, bin, gameTools, path.join(root, 'vendor')]) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(root, 'index.html'), '<html></html>\n');
  fs.symlinkSync(path.resolve(TOOLS, '..'), path.join(root, 'roamwright'), 'dir');

  // Tool simulating a 2-step browser run that yields between steps via remote-yield.cjs.
  fs.writeFileSync(
    path.join(gameTools, 'multi.cjs'),
    `const fs = require('node:fs');
const { yieldRemoteTurn } = require('roamwright/tools/remote-yield.cjs');
const fakePage = {
  goto: async url => fs.appendFileSync(${JSON.stringify(eventsLog)}, 'goto:' + url + '\\n'),
};
(async () => {
  fs.appendFileSync(${JSON.stringify(eventsLog)}, 'step1:work=' + (process.env.ROAMWRIGHT_TURN_WORK ? 'yes' : 'no') + '\\n');
  fs.writeFileSync(${JSON.stringify(step1Done)}, '1');
  while (!fs.existsSync(${JSON.stringify(allowStep2)})) await new Promise(r => setTimeout(r, 25));
  const y = await yieldRemoteTurn({ page: fakePage });
  fs.appendFileSync(${JSON.stringify(eventsLog)}, 'step2:yielded=' + y.yielded + ':turn=' + y.turn + '\\n');
})();
`,
  );

  fakeRemote(bin, home);

  const baseEnv = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    TMPDIR: root,
    RUNNER_TOOLS_DIR: gameTools,
    RUNNER_REPO: root,
    RUNNER_MAIN_CHECKOUT: root,
    RUNNER_WORK_DIR: 'rw-work',
    RUNNER_HOST: 'fake-box',
    RUNNER_SLOT: 'lane1',
    RUNNER_PORT: '9101',
    RUNNER_OUT: path.join(root, 'out'),
    RUNNER_THERE: '1',
    RUNNER_KIND: 'look',
    RUNNER_TURN_POLL: '0.05',
    RUNNER_PRIORITY: '',
    TURN_PRIORITY: '',
    RUNNER_GATE_DIR: path.join(root, 'local-gates'),
  };

  // 1. Start a non-priority multi-step tool; once step 1 holds turn-1, start a live gate in turn-gate/.
  let laneErr = '';
  const lane = spawn('sh', [RUNNER, 'multi.cjs'], { env: baseEnv });
  lane.stderr.on('data', d => {
    laneErr += d.toString();
  });
  t.after(() => lane.kill('SIGKILL'));

  await waitFor(() => fs.existsSync(step1Done) && fs.existsSync(path.join(work, 'turn-1')), 5000);
  // Activate remote gate and release step 1 to reach its yield boundary.
  const gateHolder = spawn('sh', ['-c', 'sleep 30; true # /rw-work/ turn-gate'], { detached: true, stdio: 'ignore' });
  t.after(() => killGroup(gateHolder.pid));
  fs.mkdirSync(path.join(work, 'turn-gate'), { recursive: true });
  fs.writeFileSync(path.join(work, 'turn-gate', 'g1'), `${gateHolder.pid} fake-box\n`);
  fs.writeFileSync(allowStep2, '1');

  // Lane must navigate page to about:blank and release turn-1 while the gate lives.
  await waitFor(() => !fs.existsSync(path.join(work, 'turn-1')) && laneErr.includes('yielding remote turn to a running gate'), 5000);
  // Hold turn-1 with another live turn so the resumed lane must re-acquire turn-2 (proving RELEASE_TURN tracks the new turn).
  const occupy1 = spawn('sh', ['-c', 'sleep 30; true # /rw-work/ turn-1'], { detached: true, stdio: 'ignore' });
  t.after(() => killGroup(occupy1.pid));
  fs.mkdirSync(path.join(work, 'turn-1'));
  fs.writeFileSync(path.join(work, 'turn-1.pid'), `${occupy1.pid} fake-box priority\n`);

  // Release gate: lane resumes on turn-2, finishes cleanly, and RELEASE_TURN cleans up turn-2 (leaving occupy1's turn-1 intact).
  killGroup(gateHolder.pid);
  fs.rmSync(path.join(work, 'turn-gate', 'g1'), { force: true });
  assert.equal(await waitExit(lane), 0, laneErr);
  const events = fs.readFileSync(eventsLog, 'utf8').trim().split('\n');
  assert.deepEqual(events, ['step1:work=yes', 'goto:about:blank', 'step2:yielded=true:turn=2']);
  assert.match(laneErr, /waited \d+ s for a running gate; resuming/);
  assert.ok(!fs.existsSync(path.join(work, 'turn-2')), 'RELEASE_TURN cleaned up the re-acquired turn-2 on exit');
  assert.ok(fs.existsSync(path.join(work, 'turn-1')), 'other holder turn-1 left untouched');

  // 2. Priority run never gets ROAMWRIGHT_TURN_WORK and never yields even while turn-gate is live.
  fs.writeFileSync(eventsLog, '');
  fs.rmSync(step1Done, { force: true });
  const gate2 = spawn('sh', ['-c', 'sleep 30; true # /rw-work/ turn-gate'], { detached: true, stdio: 'ignore' });
  t.after(() => killGroup(gate2.pid));
  fs.writeFileSync(path.join(work, 'turn-gate', 'g2'), `${gate2.pid} fake-box\n`);
  const prio = spawnSync('sh', [RUNNER, 'multi.cjs'], {
    encoding: 'utf8',
    env: { ...baseEnv, RUNNER_SLOT: 'gate1', RUNNER_PORT: '9102', RUNNER_PRIORITY: '1', TURN_PRIORITY: '1' },
  });
  assert.equal(prio.status, 0, prio.stdout + prio.stderr);
  assert.deepEqual(fs.readFileSync(eventsLog, 'utf8').trim().split('\n'), ['step1:work=no', 'step2:yielded=false:turn=']);
});

test('remote-runner.sh protects staged slots from concurrent clean, validates rsync sources, and reports missing tools cleanly', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-slot-race-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const remoteHome = path.join(root, 'remote-home');
  const work = path.join(remoteHome, 'rw-work');
  const bin = path.join(root, 'bin');
  const gameTools = path.join(root, 'game-tools');
  const out = path.join(root, 'out');
  fs.mkdirSync(work, { recursive: true });
  fs.mkdirSync(bin, { recursive: true });
  fs.mkdirSync(gameTools, { recursive: true });
  fs.symlinkSync(path.resolve(TOOLS, '..'), path.join(root, 'roamwright'), 'dir');

  // Fake ssh runs commands against remoteHome; fake rsync copies into it and can fire a concurrent clean or wipe the tools.
  fakeRemote(
    bin,
    remoteHome,
    `# Simulate a concurrent slot cleanup racing right after tools rsync before ssh starts!
    if [ "\${TEST_RACE_CLEAN:-0}" = 1 ] && [ "$rel" = "rw-work/94sw2/tools/" ] && [ -f "${work}/servers.sh" ]; then
      RUNNER_WORK_DIR="${work}" sh "${work}/servers.sh" clean 94sw2
    fi
    # Optionally wipe tools right before node runs to verify clean error (never uv_cwd ENOENT).
    if [ "\${TEST_WIPE_TOOLS:-0}" = 1 ] && [ "$rel" = "rw-work/94sw2/tools/" ]; then
      rm -rf "${work}/94sw2/tools"
    fi
`,
  );

  const baseEnv = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    TMPDIR: root,
    RUNNER_TOOLS_DIR: gameTools,
    RUNNER_REPO: root,
    RUNNER_MAIN_CHECKOUT: root,
    RUNNER_WORK_DIR: 'rw-work',
    RUNNER_HOST: 'fake-box',
    RUNNER_SLOT: '94sw2',
    RUNNER_PORT: '9494',
    RUNNER_OUT: out,
    RUNNER_THERE: '1',
    RUNNER_KIND: 'look',
    RUNNER_TURN_POLL: '0.05',
  };

  // 1. Missing built page (index.html) fails immediately via step_failed before touching remote host.
  const noBuild = spawnSync('sh', [path.join(TOOLS, 'remote-runner.sh'), 'probe.cjs'], { encoding: 'utf8', env: baseEnv });
  assert.equal(noBuild.status, 1);
  assert.match(noBuild.stderr, /index\.html missing/);

  // 2. Empty tools folder fails immediately via step_failed.
  fs.writeFileSync(path.join(root, 'index.html'), '<html></html>\n');
  fs.mkdirSync(path.join(root, 'vendor'), { recursive: true });
  const noTools = spawnSync('sh', [path.join(TOOLS, 'remote-runner.sh'), 'probe.cjs'], { encoding: 'utf8', env: baseEnv });
  assert.equal(noTools.status, 1);
  assert.match(noTools.stderr, /no \*\.cjs files/);

  // 3. Concurrent `servers.sh clean 94sw2` during staging must NOT delete the staged slot; tool runs cleanly.
  fs.writeFileSync(path.join(gameTools, 'probe.cjs'), 'console.log("PROBE_OK:" + process.cwd());\n');
  const raced = spawnSync('sh', [path.join(TOOLS, 'remote-runner.sh'), 'probe.cjs'], {
    encoding: 'utf8',
    env: { ...baseEnv, TEST_RACE_CLEAN: '1' },
  });
  assert.equal(raced.status, 0, raced.stdout + raced.stderr);
  assert.match(raced.stdout, /PROBE_OK:.*94sw2\/tools/);

  // 4. If tools/ is externally wiped before tool start, remote-runner exits cleanly with a clear message (never uv_cwd ENOENT).
  const wiped = spawnSync('sh', [path.join(TOOLS, 'remote-runner.sh'), 'probe.cjs'], {
    encoding: 'utf8',
    env: { ...baseEnv, TEST_WIPE_TOOLS: '1' },
  });
  assert.equal(wiped.status, 1);
  assert.match(wiped.stderr, /slot folder .*tools.*missing/);
  assert.doesNotMatch(wiped.stdout + wiped.stderr, /uv_cwd/);
});
