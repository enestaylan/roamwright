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
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const home = path.join(root, 'remote-home');
  const work = path.join(home, 'rw-work');
  const bin = path.join(root, 'bin');
  const gameTools = path.join(root, 'game-tools');
  const sshPidFile = path.join(root, 'ssh.pid');
  const nodePidFile = path.join(root, 'node.pid');
  for (const dir of [path.join(work, 'test', 'serve'), path.join(work, 'test', 'tools'), bin, gameTools]) {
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
    path.join(work, 'test', 'tools', 'probe.cjs'),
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
    RUNNER_SLOT: 'test',
    RUNNER_OUT: path.join(root, 'out'),
    RUNNER_QUIET_FILE: path.join(root, 'quiet'),
    RUNNER_TURN_HERE: path.join(root, 'turn'),
    RUNNER_THERE: '1',
    RUNNER_TURN_POLL: '0.1',
    RUNNER_WATCH_POLL: '0.2',
  };

  // Case 1: SIGKILL kills local runner and fake ssh without signaling the remote process group at all.
  const run = spawn('sh', [RUNNER, 'probe.cjs'], { env: { ...baseEnv, RUNNER_KIND: 'measure' }, stdio: 'ignore' });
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
  const look = spawn('sh', [RUNNER, 'probe.cjs'], { env: { ...baseEnv, RUNNER_KIND: 'look' }, stdio: 'ignore' });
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
    env: { ...baseEnv, RUNNER_KIND: 'look', RUNNER_PRIORITY: '1', RUNNER_TURN_POLL: '2' },
    stdio: 'ignore',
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
