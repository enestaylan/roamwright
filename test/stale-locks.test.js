import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TOOLS = path.resolve(HERE, '..', 'tools');
const QUEUE = path.join(TOOLS, 'turn-queue.sh');
const TURNS = path.join(TOOLS, 'turns.sh');
const IOS_SIM = path.join(TOOLS, 'ios-sim.sh');
const RUNNER = path.join(TOOLS, 'remote-runner.sh');

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function sandbox(t, prefix) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

async function waitFor(predicate, timeoutMs = 4000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await sleep(30);
  }
  throw new Error('condition did not become true in time');
}

function waitExit(child) {
  return new Promise(resolve => {
    let stdout = '';
    let stderr = '';
    child.stdout?.on('data', chunk => {
      stdout += chunk;
    });
    child.stderr?.on('data', chunk => {
      stderr += chunk;
    });
    if (child.exitCode !== null || child.signalCode !== null) {
      resolve({ status: child.exitCode, signal: child.signalCode, stdout, stderr });
      return;
    }
    child.on('exit', (code, signal) => resolve({ status: code, signal, stdout, stderr }));
  });
}

test('turn-queue.sh: a kill -9 holder frees the turn within 5 s with a stderr notice, while a live holder blocks', async t => {
  const root = sandbox(t, 'rw-stale-turn-');
  const turn = path.join(root, 'turn');
  const env = { ...process.env, TURN_POLL: '0.1' };

  const holder = spawn('sh', ['-c', `. ${JSON.stringify(QUEUE)}; turn_take ${JSON.stringify(turn)} 10 && exec sleep 30`], {
    env,
    stdio: 'ignore',
  });
  t.after(() => holder.kill('SIGKILL'));
  await waitFor(() => fs.existsSync(path.join(turn, 'pid')) && fs.readFileSync(path.join(turn, 'pid'), 'utf8').trim() !== '');
  const holderPid = fs.readFileSync(path.join(turn, 'pid'), 'utf8').trim();
  assert.equal(holderPid, String(holder.pid));

  // While the holder is alive, a waiter must block and time out without touching the lock.
  const blocked = spawnSync('sh', ['-c', `. ${JSON.stringify(QUEUE)}; turn_take ${JSON.stringify(turn)} 1`], {
    encoding: 'utf8',
    env,
  });
  assert.equal(blocked.status, 2);
  assert.equal(fs.readFileSync(path.join(turn, 'pid'), 'utf8').trim(), holderPid);

  // Kill the holder with -9; the next taker breaks the stale lock within 5 s and prints a notice.
  holder.kill('SIGKILL');
  await waitExit(holder);
  const started = Date.now();
  const next = spawnSync(
    'sh',
    [
      '-c',
      `. ${JSON.stringify(QUEUE)}; turn_take ${JSON.stringify(turn)} 5 && cat ${JSON.stringify(turn)}/pid && turn_give ${JSON.stringify(turn)}`,
    ],
    { encoding: 'utf8', env },
  );
  assert.equal(next.status, 0, next.stderr);
  assert.ok(Date.now() - started < 5000, 'next taker acquired within 5 s');
  assert.match(next.stderr, new RegExp(`removed a stale .* left by pid ${holderPid}`));
  assert.ok(!fs.existsSync(turn));
});

test('turn-queue.sh: a kill -9 waiter in the queue is swept with a stderr notice and does not stall later waiters', async t => {
  const root = sandbox(t, 'rw-stale-ticket-');
  const turn = path.join(root, 'turn');
  const env = { ...process.env, TURN_POLL: '0.1' };

  const holder = spawn('sh', ['-c', `. ${JSON.stringify(QUEUE)}; turn_take ${JSON.stringify(turn)} 10 && exec sleep 30`], {
    env,
    stdio: 'ignore',
  });
  t.after(() => holder.kill('SIGKILL'));
  await waitFor(
    () => fs.existsSync(path.join(turn, 'pid')) && (!fs.existsSync(turn + '.queue') || fs.readdirSync(turn + '.queue').length === 0),
  );

  const deadWaiter = spawn(
    'sh',
    ['-c', `. ${JSON.stringify(QUEUE)}; turn_take ${JSON.stringify(turn)} 30 && turn_give ${JSON.stringify(turn)}`],
    { env, stdio: 'ignore' },
  );
  t.after(() => deadWaiter.kill('SIGKILL'));
  await waitFor(() => fs.existsSync(turn + '.queue') && fs.readdirSync(turn + '.queue').some(f => f.endsWith(`-${deadWaiter.pid}`)));

  deadWaiter.kill('SIGKILL');
  await waitExit(deadWaiter);
  holder.kill('SIGKILL');
  await waitExit(holder);

  const started = Date.now();
  const next = spawnSync(
    'sh',
    ['-c', `. ${JSON.stringify(QUEUE)}; turn_take ${JSON.stringify(turn)} 5 && turn_give ${JSON.stringify(turn)}`],
    {
      encoding: 'utf8',
      env,
    },
  );
  assert.equal(next.status, 0, next.stderr);
  assert.ok(Date.now() - started < 5000);
  assert.match(next.stderr, new RegExp(`removed a stale .* left by pid ${deadWaiter.pid}`));
  assert.match(next.stderr, new RegExp(`removed a stale .* left by pid ${holder.pid}`));
});

test('turn-queue.sh quiet helpers: write pid, block while live, never let another process drop a live lock, and break on kill -9', async t => {
  const root = sandbox(t, 'rw-stale-quiet-');
  const quiet = path.join(root, 'quiet-here');
  const env = { ...process.env, TURN_POLL: '0.1' };

  const holder = spawn('sh', ['-c', `. ${JSON.stringify(QUEUE)}; quiet_take ${JSON.stringify(quiet)} && exec sleep 30`], {
    env,
    stdio: 'ignore',
  });
  t.after(() => holder.kill('SIGKILL'));
  await waitFor(() => fs.existsSync(quiet) && fs.readFileSync(quiet, 'utf8').trim() !== '');
  assert.equal(fs.readFileSync(quiet, 'utf8').trim(), String(holder.pid));

  // Another process calling quiet_held sees it held, and quiet_give must leave a live holder's lock intact.
  const probe = spawnSync(
    'sh',
    [
      '-c',
      `. ${JSON.stringify(QUEUE)}; quiet_held ${JSON.stringify(quiet)} && quiet_give ${JSON.stringify(quiet)} && quiet_held ${JSON.stringify(quiet)}`,
    ],
    { encoding: 'utf8', env },
  );
  assert.equal(probe.status, 0, probe.stderr);
  assert.equal(fs.readFileSync(quiet, 'utf8').trim(), String(holder.pid));

  holder.kill('SIGKILL');
  await waitExit(holder);
  const started = Date.now();
  const swept = spawnSync(
    'sh',
    [
      '-c',
      `. ${JSON.stringify(QUEUE)}; ! quiet_held ${JSON.stringify(quiet)} && quiet_take ${JSON.stringify(quiet)} && cat ${JSON.stringify(quiet)} && quiet_give ${JSON.stringify(quiet)}`,
    ],
    { encoding: 'utf8', env },
  );
  assert.equal(swept.status, 0, swept.stderr);
  assert.ok(Date.now() - started < 5000);
  assert.match(swept.stderr, new RegExp(`removed a stale .* left by pid ${holder.pid}`));
  assert.ok(!fs.existsSync(quiet));
});

test('ios-sim.sh: records pid in SIM_QUIET_FILE, breaks stale quiet+turn locks after kill -9 within 5 s, and respects live holders', async t => {
  const root = sandbox(t, 'rw-stale-sim-');
  const repo = path.join(root, 'repo');
  const bin = path.join(root, 'bin');
  const quiet = path.join(root, 'quiet-here');
  const turn = path.join(root, 'turn-here');
  fs.mkdirSync(path.join(repo, 'scripts'), { recursive: true });
  fs.mkdirSync(bin, { recursive: true });
  fs.writeFileSync(path.join(repo, 'index.html'), '');
  fs.writeFileSync(path.join(repo, 'scripts', 'serve.py'), '');

  const stub = (name, text) => fs.writeFileSync(path.join(bin, name), text, { mode: 0o755 });
  stub('pgrep', '#!/bin/sh\nexit 1\n');
  stub('lsof', '#!/bin/sh\nexit 1\n');
  stub(
    'python3',
    `#!/bin/sh\n[ "$1" = "-" ] && exit 0\nprintf 'GET /?r=location/test&mute&q=medium \\nGET /app/main.js?x" 200\\n'\n/bin/sleep 60\n`,
  );
  stub(
    'xcrun',
    `#!/bin/sh
case "$*" in
  *"list devices available"*) echo 'iPhone 14 Pro Max (AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA)'; exit 0 ;;
  *"list devices booted"*) echo 'iPhone 14 Pro Max (AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA) Booted'; exit 0 ;;
esac
exit 0
`,
  );

  const baseEnv = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    TMPDIR: root,
    TURN_POLL: '0.1',
    SIM_REPO: repo,
    SIM_OUT: path.join(root, 'out'),
    SIM_QUIET_FILE: quiet,
    SIM_TURN_HERE: turn,
    SIM_PORT: '9871',
    SIM_ARRIVE: '5',
  };

  // Start a holder running ios-sim.sh for 30 s so it holds both turn and quiet-here with its pid.
  const holder = spawn('sh', [IOS_SIM, 'location/test', '30', 'first', 'medium'], {
    env: { ...baseEnv, SIM_WAIT: '5' },
    detached: true,
    stdio: 'ignore',
  });
  t.after(() => {
    try {
      process.kill(-holder.pid, 'SIGKILL');
    } catch {}
  });
  await waitFor(() => fs.existsSync(quiet) && fs.readFileSync(quiet, 'utf8').trim() !== '');
  const holderPid = fs.readFileSync(quiet, 'utf8').trim();
  assert.equal(holderPid, String(holder.pid));
  assert.equal(fs.readFileSync(path.join(turn, 'pid'), 'utf8').trim(), holderPid);

  // While alive: another ios-sim.sh run blocks and times out; --stop leaves both locks alone.
  const blocked = spawnSync('sh', [IOS_SIM, 'location/test', '1', 'blocked', 'medium'], {
    encoding: 'utf8',
    env: { ...baseEnv, SIM_WAIT: '1' },
  });
  assert.equal(blocked.status, 2);
  const stopLive = spawnSync('sh', [IOS_SIM, '--stop'], { encoding: 'utf8', env: baseEnv });
  assert.equal(stopLive.status, 0);
  assert.match(stopLive.stdout, /left running/);
  assert.equal(fs.readFileSync(quiet, 'utf8').trim(), holderPid);

  // Kill the holder with -9 (leaving both turn and quiet-here behind on disk).
  holder.kill('SIGKILL');
  await waitExit(holder);
  try {
    process.kill(-holder.pid, 'SIGKILL');
  } catch {}
  assert.ok(fs.existsSync(quiet) && fs.existsSync(turn));

  // Speed up sleep for the recovery run so ios-sim.sh completes cleanly within 5 s.
  stub('sleep', '#!/bin/sh\n/bin/sleep 0.02\n');
  const started = Date.now();
  const next = spawnSync('sh', [IOS_SIM, 'location/test', '1', 'second', 'medium'], {
    encoding: 'utf8',
    env: { ...baseEnv, SIM_WAIT: '5' },
  });
  assert.equal(next.status, 0, next.stderr + next.stdout);
  assert.ok(Date.now() - started < 5000, 'next ios-sim.sh acquired and ran within 5 s');
  assert.match(next.stderr, new RegExp(`removed a stale .* left by pid ${holderPid}`));
  assert.ok(!fs.existsSync(quiet) && !fs.existsSync(turn));
});

test('remote-runner.sh: local run_here breaks a stale quiet file after kill -9 within 5 s and blocks while live', async t => {
  const root = sandbox(t, 'rw-stale-runner-');
  const bin = path.join(root, 'bin');
  const gameTools = path.join(root, 'game-tools');
  const quiet = path.join(root, 'quiet-here');
  const turn = path.join(root, 'turn-here');
  const fakeShell = path.join(bin, 'chrome-headless-shell');
  fs.mkdirSync(bin, { recursive: true });
  fs.mkdirSync(gameTools, { recursive: true });
  fs.writeFileSync(path.join(root, 'index.html'), '');
  fs.writeFileSync(path.join(gameTools, 'probe.cjs'), '');
  fs.symlinkSync(path.resolve(TOOLS, '..'), path.join(root, 'roamwright'), 'dir');

  const stub = (name, text) => fs.writeFileSync(path.join(bin, name), text, { mode: 0o755 });
  stub('chrome-headless-shell', '#!/bin/sh\nexit 0\n');
  stub('python3', '#!/bin/sh\n[ "$1" = "-c" ] && { echo 45678; exit 0; }\n[ "$1" = "-" ] && exit 0\nexec /bin/sleep 60\n');
  stub('node', '#!/bin/sh\necho ran-probe\nexit 0\n');
  stub('sleep', '#!/bin/sh\n/bin/sleep 0.05\n');

  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    TMPDIR: root,
    TURN_POLL: '0.05',
    RUNNER_TOOLS_DIR: gameTools,
    RUNNER_REPO: root,
    RUNNER_MAIN_CHECKOUT: root,
    RUNNER_SLOT: 'test',
    RUNNER_OUT: path.join(root, 'out'),
    RUNNER_QUIET_FILE: quiet,
    RUNNER_TURN_HERE: turn,
    RUNNER_KIND: 'look',
    RUNNER_HERE: '1',
    RUNNER_THERE: '',
    ROAMWRIGHT_SHELL: fakeShell,
  };

  // Hold quiet-here in a child process and kill it with -9.
  const holder = spawn('sh', ['-c', `. ${JSON.stringify(QUEUE)}; quiet_take ${JSON.stringify(quiet)} && exec /bin/sleep 30`], {
    env: process.env,
    stdio: 'ignore',
  });
  t.after(() => holder.kill('SIGKILL'));
  await waitFor(() => fs.existsSync(quiet) && fs.readFileSync(quiet, 'utf8').trim() !== '');
  const holderPid = fs.readFileSync(quiet, 'utf8').trim();

  // Live holder blocks quiet_here (runner declines local fallback when remote is unreachable? With RUNNER_HERE=1 it waits).
  const waiting = spawn('sh', [RUNNER, 'probe.cjs'], { env });
  t.after(() => waiting.kill('SIGKILL'));
  await sleep(250);
  assert.equal(waiting.exitCode, null, 'runner is still blocked while quiet holder is alive');

  // Kill the quiet holder with -9: the already-waiting runner breaks the stale lock and finishes within 5 s.
  const started = Date.now();
  holder.kill('SIGKILL');
  await waitExit(holder);
  const done = await waitExit(waiting);
  assert.equal(done.status, 0, done.stderr + done.stdout);
  assert.ok(Date.now() - started < 5000);
  assert.match(done.stderr, new RegExp(`removed a stale .* left by pid ${holderPid}`));
  assert.match(done.stdout, /ran-probe/);
});

test('turns.sh: remote turns record "<pid> <host>", block while live, and sweep a kill -9 holder mid-wait within 5 s', async t => {
  const home = sandbox(t, 'rw-stale-remote-');
  const work = path.join(home, 'w');
  fs.mkdirSync(work);
  const env = {
    ...process.env,
    HOME: home,
    RUNNER_WORK_DIR: 'w',
    RUNNER_TURN_POLL: '0.1',
    RUNNER_TURN_TRIES: '50',
    RUNNER_HOLD_WAIT: '10',
  };

  // Child takes turn-held and all 3 turns via HOLD_TURNS, staying alive as a runner shell.
  const holder = spawn('sh', ['-c', `. ${JSON.stringify(TURNS)}; eval "$HOLD_TURNS"; sleep 30; true`], {
    env,
    detached: true,
    stdio: 'ignore',
  });
  t.after(() => {
    try {
      process.kill(-holder.pid, 'SIGKILL');
    } catch {}
  });
  await waitFor(() => fs.existsSync(path.join(work, 'turn-3.pid')) && fs.readFileSync(path.join(work, 'turn-3.pid'), 'utf8').trim() !== '');

  // Verify each remote pid file holds "<pid> <host>".
  const heldLine = fs.readFileSync(path.join(work, 'turn-held.pid'), 'utf8').trim();
  const parts = heldLine.split(/\s+/);
  assert.equal(parts[0], String(holder.pid));
  assert.ok(parts.length >= 2 && parts[1].length > 0, `expected "<pid> <host>", got: ${heldLine}`);

  // Start a waiter calling TAKE_TURN while the holder is alive; confirm it stays blocked.
  const waiter = spawn('sh', ['-c', `. ${JSON.stringify(TURNS)}; eval "$TAKE_TURN"; echo got=$TURN; eval "$RELEASE_TURN"`], { env });
  t.after(() => waiter.kill('SIGKILL'));
  await sleep(300);
  assert.equal(waiter.exitCode, null, 'waiter stays blocked while remote holder is alive');

  // Kill the holder with -9 mid-wait; waiter must sweep the stale remote locks and acquire a turn within 5 s.
  const started = Date.now();
  process.kill(-holder.pid, 'SIGKILL');
  await waitExit(holder);
  const done = await waitExit(waiter);
  assert.equal(done.status, 0, done.stderr + done.stdout);
  assert.ok(Date.now() - started < 5000, 'waiter acquired turn within 5 s of holder kill -9');
  assert.match(done.stdout, /got=[123]/);
  assert.match(done.stderr, new RegExp(`removed a stale .*turn-held left by pid ${holder.pid}`));
});

test('remote-runner.sh: checks and sweeps stale remote turns over its ssh connection within 5 s', async t => {
  const root = sandbox(t, 'rw-stale-ssh-');
  const home = path.join(root, 'remote-home');
  const work = path.join(home, 'rw-work');
  const bin = path.join(root, 'bin');
  const gameTools = path.join(root, 'game-tools');
  fs.mkdirSync(path.join(work, 'test', 'serve'), { recursive: true });
  fs.mkdirSync(path.join(work, 'test', 'tools'), { recursive: true });
  fs.writeFileSync(path.join(work, 'test', 'tools', 'probe.cjs'), "console.log('ran-remote-probe');\n");
  fs.copyFileSync(path.join(TOOLS, 'servers.sh'), path.join(work, 'servers.sh'));
  fs.mkdirSync(bin, { recursive: true });
  fs.mkdirSync(gameTools, { recursive: true });
  fs.writeFileSync(path.join(root, 'index.html'), '');
  fs.writeFileSync(path.join(gameTools, 'probe.cjs'), '');
  fs.symlinkSync(path.resolve(TOOLS, '..'), path.join(root, 'roamwright'), 'dir');

  const quote = value => JSON.stringify(value);
  const stub = (name, text) => fs.writeFileSync(path.join(bin, name), text, { mode: 0o755 });
  // Fake ssh executes the remote command against the isolated remote-home directory.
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
host=$1
shift
HOME=${quote(home)} exec sh -c "$*"
`,
  );
  stub('rsync', '#!/bin/sh\nexit 0\n');
  stub('lsof', '#!/bin/sh\nexit 1\n');
  stub('python3', '#!/bin/sh\nexit 0\n');
  stub('node', '#!/bin/sh\necho ran-remote-probe\nexit 0\n');

  // Leave a stale turn-held on the remote host from a child killed with -9.
  const holder = spawn('sh', ['-c', `. ${JSON.stringify(TURNS)}; eval "$HOLD_TURNS"; /bin/sleep 30; true`], {
    env: { ...process.env, HOME: home, RUNNER_WORK_DIR: 'rw-work', RUNNER_TURN_POLL: '0.1' },
    detached: true,
    stdio: 'ignore',
  });
  t.after(() => {
    try {
      process.kill(-holder.pid, 'SIGKILL');
    } catch {}
  });
  await waitFor(() => fs.existsSync(path.join(work, 'turn-3.pid')) && fs.readFileSync(path.join(work, 'turn-3.pid'), 'utf8').trim() !== '');
  process.kill(-holder.pid, 'SIGKILL');
  await waitExit(holder);

  const started = Date.now();
  const run = spawnSync('sh', [RUNNER, 'probe.cjs'], {
    encoding: 'utf8',
    env: {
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
      RUNNER_KIND: 'look',
      RUNNER_THERE: '1',
      RUNNER_TURN_POLL: '0.1',
    },
  });
  assert.equal(run.status, 0, run.stderr + run.stdout);
  assert.ok(Date.now() - started < 5000, 'remote runner swept stale turn-held over ssh and ran within 5 s');
  assert.match(run.stderr, new RegExp(`removed a stale .*turn-held left by pid ${holder.pid}`));
  assert.match(run.stdout, /ran-remote-probe/);
});

test('turns.sh: SWEEP takes back turns and turn-held whose "<pid> <host>" names a dead pid or a live non-runner process', async t => {
  const home = sandbox(t, 'rw-stale-reused-');
  const work = path.join(home, 'w');
  fs.mkdirSync(work);
  const env = { ...process.env, HOME: home, RUNNER_WORK_DIR: 'w', RUNNER_TURN_POLL: '0.1', RUNNER_TURN_TRIES: '20' };

  // Live non-shell process (PID reuse by sleep), live unrelated shell (not a runner), and a real live runner shell.
  const sleeper = spawn('/bin/sleep', ['30'], { stdio: 'ignore' });
  const unrelatedSh = spawn('sh', ['-c', '/bin/sleep 30; true'], { detached: true, stdio: 'ignore' });
  const realRunner = spawn('sh', ['-c', '/bin/sleep 30; true # /w/ turn-3'], { detached: true, stdio: 'ignore' });
  t.after(() => {
    sleeper.kill('SIGKILL');
    for (const p of [unrelatedSh, realRunner]) {
      try {
        process.kill(-p.pid, 'SIGKILL');
      } catch {}
    }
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

test('remote-runner.sh: killing the local side ends the remote run and frees turn-held and turns within 5 s', async t => {
  const root = sandbox(t, 'rw-orphan-runner-');
  const home = path.join(root, 'remote-home');
  const work = path.join(home, 'rw-work');
  const bin = path.join(root, 'bin');
  const gameTools = path.join(root, 'game-tools');
  const sshPidFile = path.join(root, 'ssh.pid');
  const nodePidFile = path.join(root, 'node.pid');
  fs.mkdirSync(path.join(work, 'test', 'serve'), { recursive: true });
  fs.mkdirSync(path.join(work, 'test', 'tools'), { recursive: true });
  fs.copyFileSync(path.join(TOOLS, 'servers.sh'), path.join(work, 'servers.sh'));
  fs.mkdirSync(bin, { recursive: true });
  fs.mkdirSync(gameTools, { recursive: true });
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

  const runnerEnv = {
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
    RUNNER_KIND: 'measure',
    RUNNER_THERE: '1',
    RUNNER_TURN_POLL: '0.1',
    RUNNER_WATCH_POLL: '0.2',
  };

  // Case 1: SIGKILL kills local runner and fake ssh without signaling the remote process group at all.
  const run = spawn('sh', [RUNNER, 'probe.cjs'], { env: runnerEnv, stdio: 'ignore' });
  t.after(() => run.kill('SIGKILL'));
  await waitFor(() => fs.existsSync(nodePidFile) && fs.existsSync(path.join(work, 'turn-3.pid')));
  const remotePid = Number(fs.readFileSync(path.join(work, 'turn-held.pid'), 'utf8').trim().split(/\s+/)[0]);
  const nodePid = Number(fs.readFileSync(nodePidFile, 'utf8').trim());
  const fakeSshPid = Number(fs.readFileSync(sshPidFile, 'utf8').trim());
  t.after(() => {
    for (const p of [remotePid, nodePid, fakeSshPid]) {
      try {
        process.kill(-p, 'SIGKILL');
      } catch {}
      try {
        process.kill(p, 'SIGKILL');
      } catch {}
    }
  });

  const started = Date.now();
  run.kill('SIGKILL');
  try {
    process.kill(fakeSshPid, 'SIGKILL');
  } catch {}
  await waitExit(run);

  const isAlive = pid => {
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  };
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
  const look = spawn('sh', [RUNNER, 'probe.cjs'], { env: { ...runnerEnv, RUNNER_KIND: 'look' }, stdio: 'ignore' });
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
  t.after(() => {
    try {
      process.kill(-blocker.pid, 'SIGKILL');
    } catch {}
  });
  fs.mkdirSync(path.join(work, 'turn-held'));
  fs.writeFileSync(path.join(work, 'turn-held.pid'), `${blocker.pid} remote-box\n`);
  fs.rmSync(sshPidFile, { force: true });
  const prioDir = path.join(work, 'turn-priority');
  const waiter = spawn('sh', [RUNNER, 'probe.cjs'], {
    env: { ...runnerEnv, RUNNER_KIND: 'look', RUNNER_PRIORITY: '1', RUNNER_TURN_POLL: '2' },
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
