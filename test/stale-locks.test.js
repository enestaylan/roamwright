import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { countedSleep, waitFor } from './turn-waits.cjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TOOLS = path.resolve(HERE, '..', 'tools');
const QUEUE = path.join(TOOLS, 'turn-queue.sh');
const TURNS = path.join(TOOLS, 'turns.sh');
const IOS_SIM = path.join(TOOLS, 'ios-sim.sh');
const RUNNER = path.join(TOOLS, 'remote-runner.sh');

function sandbox(t, prefix) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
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

test("turn-queue.sh: a kill -9 holder's turn is swept at the next taker's one look, with a stderr notice, while a live holder blocks", async t => {
  const root = sandbox(t, 'rw-stale-turn-');
  const turn = path.join(root, 'turn');
  const env = { ...process.env, TURN_POLL: '0.1' };

  const holder = spawn('sh', ['-c', `. ${JSON.stringify(QUEUE)}; turn_take ${JSON.stringify(turn)} 10 && exec sleep 30`], {
    env,
    stdio: 'ignore',
  });
  t.after(() => holder.kill('SIGKILL'));
  await waitFor(
    () => fs.existsSync(path.join(turn, 'pid')) && fs.readFileSync(path.join(turn, 'pid'), 'utf8').trim() !== '',
    holder,
    'the holder to take the turn',
  );
  const holderPid = fs.readFileSync(path.join(turn, 'pid'), 'utf8').trim();
  assert.equal(holderPid, String(holder.pid));

  // While the holder is alive, a waiter must block and time out without touching the lock.
  const blocked = spawnSync('sh', ['-c', `. ${JSON.stringify(QUEUE)}; turn_take ${JSON.stringify(turn)} 1`], {
    encoding: 'utf8',
    env,
  });
  assert.equal(blocked.status, 2);
  assert.equal(fs.readFileSync(path.join(turn, 'pid'), 'utf8').trim(), holderPid);

  // Kill the holder with -9; the next taker is allowed one look only (a wait of 0 s), so it takes the turn only if the
  // stale lock is swept as it looks, and prints a notice.
  holder.kill('SIGKILL');
  await waitExit(holder);
  const next = spawnSync(
    'sh',
    [
      '-c',
      `. ${JSON.stringify(QUEUE)}; turn_take ${JSON.stringify(turn)} 0 && cat ${JSON.stringify(turn)}/pid && turn_give ${JSON.stringify(turn)}`,
    ],
    { encoding: 'utf8', env },
  );
  assert.equal(next.status, 0, next.stderr);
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
    holder,
    'the holder to take the turn',
  );

  const deadWaiter = spawn(
    'sh',
    ['-c', `. ${JSON.stringify(QUEUE)}; turn_take ${JSON.stringify(turn)} 30 && turn_give ${JSON.stringify(turn)}`],
    { env, stdio: 'ignore' },
  );
  t.after(() => deadWaiter.kill('SIGKILL'));
  await waitFor(
    () => fs.existsSync(turn + '.queue') && fs.readdirSync(turn + '.queue').some(f => f.endsWith(`-${deadWaiter.pid}`)),
    deadWaiter,
    'the waiter to queue',
  );

  deadWaiter.kill('SIGKILL');
  await waitExit(deadWaiter);
  holder.kill('SIGKILL');
  await waitExit(holder);

  // the next taker is allowed one look only: both stale entries are swept as it looks
  const next = spawnSync(
    'sh',
    ['-c', `. ${JSON.stringify(QUEUE)}; turn_take ${JSON.stringify(turn)} 0 && turn_give ${JSON.stringify(turn)}`],
    {
      encoding: 'utf8',
      env,
    },
  );
  assert.equal(next.status, 0, next.stderr);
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
  await waitFor(() => fs.existsSync(quiet) && fs.readFileSync(quiet, 'utf8').trim() !== '', holder, 'the holder to take the quiet lock');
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
  const swept = spawnSync(
    'sh',
    [
      '-c',
      `. ${JSON.stringify(QUEUE)}; ! quiet_held ${JSON.stringify(quiet)} && quiet_take ${JSON.stringify(quiet)} && cat ${JSON.stringify(quiet)} && quiet_give ${JSON.stringify(quiet)}`,
    ],
    { encoding: 'utf8', env },
  );
  assert.equal(swept.status, 0, swept.stderr);
  assert.match(swept.stderr, new RegExp(`removed a stale .* left by pid ${holder.pid}`));
  assert.ok(!fs.existsSync(quiet));
});

test('ios-sim.sh: records pid in SIM_QUIET_FILE, breaks stale quiet+turn locks after kill -9 before its wait runs out, and respects live holders', async t => {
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
    `#!/bin/sh\n[ "$1" = "-" ] && exit 0\nprintf 'GET /?r=location/test&mute&quality=medium \\nGET /app/main.js?x" 200\\n'\n/bin/sleep 60\n`,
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
  await waitFor(() => fs.existsSync(quiet) && fs.readFileSync(quiet, 'utf8').trim() !== '', holder, 'the holder to take its locks');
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

  // Speed up sleep for the recovery run. It is allowed 5 s for the turn: a stale lock left standing would have it wait
  // that out and fail, so its clean end and the notices prove both locks were broken without that wait, whatever a
  // loaded Mac made of the time.
  stub('sleep', '#!/bin/sh\n/bin/sleep 0.02\n');
  const next = spawnSync('sh', [IOS_SIM, 'location/test', '1', 'second', 'medium'], {
    encoding: 'utf8',
    env: { ...baseEnv, SIM_WAIT: '5' },
  });
  assert.equal(next.status, 0, next.stderr + next.stdout);
  assert.match(next.stderr, new RegExp(`removed a stale .* left by pid ${holderPid}`));
  assert.ok(!fs.existsSync(quiet) && !fs.existsSync(turn));
});

test('remote-runner.sh: local run_here breaks a stale quiet file after kill -9 at its next looks and blocks while live', async t => {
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
  stub('curl', '#!/bin/sh\n'); // the stand-in for the page's server answers
  stub('python3', '#!/bin/sh\n[ "$1" = "-c" ] && { echo 45678; exit 0; }\n[ "$1" = "-" ] && exit 0\nexec /bin/sleep 60\n');
  stub('node', '#!/bin/sh\necho ran-probe\nexit 0\n');
  // every sleep of the runner lasts 0.05 s and is noted: it looks at the quiet lock after each
  const sleeps = countedSleep(bin, '0.05');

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
  await waitFor(() => fs.existsSync(quiet) && fs.readFileSync(quiet, 'utf8').trim() !== '', holder, 'the holder to take the quiet lock');
  const holderPid = fs.readFileSync(quiet, 'utf8').trim();

  // Live holder blocks quiet_here (runner declines local fallback when remote is unreachable? With RUNNER_HERE=1 it waits):
  // the runner is seen polling the lock (its first sleep of TURN_POLL) while the holder lives.
  const waiting = spawn('sh', [RUNNER, 'probe.cjs'], { env });
  t.after(() => waiting.kill('SIGKILL'));
  const LOOK = '0.05'; // TURN_POLL: the runner's sleep between two looks at the quiet lock
  await waitFor(() => sleeps.taken().includes(LOOK), waiting, 'the runner to wait for the quiet lock');
  assert.equal(waiting.exitCode, null, 'runner is still blocked while quiet holder is alive');

  // Kill the quiet holder with -9: the already-waiting runner breaks the stale lock and finishes within a few of its looks
  // (the 5 s once allowed is 100 of them), counted where a wall-clock bound would only stretch with the load.
  const LOOKS = 100;
  const polls = sleeps.taken().length;
  holder.kill('SIGKILL');
  await waitExit(holder);
  const done = await waitExit(waiting);
  assert.equal(done.status, 0, done.stderr + done.stdout);
  const slept = sleeps.taken().length - polls;
  assert.ok(slept <= LOOKS, `the runner broke the stale lock and finished within ${LOOKS} of its sleeps, not ${slept}`);
  assert.match(done.stderr, new RegExp(`removed a stale .* left by pid ${holderPid}`));
  assert.match(done.stdout, /ran-probe/);
});

test('turns.sh: remote turns record "<pid> <host>", block while live, and sweep a kill -9 holder mid-wait within a few of the waiter\'s polls', async t => {
  const home = sandbox(t, 'rw-stale-remote-');
  const work = path.join(home, 'w');
  fs.mkdirSync(work);
  // a sleep that notes each call: the waiter's polls (RUNNER_TURN_POLL, 0.1 s) are counted, never timed
  const bin = path.join(home, 'bin');
  fs.mkdirSync(bin);
  const sleeps = countedSleep(bin);
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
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
  await waitFor(
    () => fs.existsSync(path.join(work, 'turn-3.pid')) && fs.readFileSync(path.join(work, 'turn-3.pid'), 'utf8').trim() !== '',
    holder,
    'the holder to take the Mac',
  );

  // Verify each remote pid file holds "<pid> <host>".
  const heldLine = fs.readFileSync(path.join(work, 'turn-held.pid'), 'utf8').trim();
  const parts = heldLine.split(/\s+/);
  assert.equal(parts[0], String(holder.pid));
  assert.ok(parts.length >= 2 && parts[1].length > 0, `expected "<pid> <host>", got: ${heldLine}`);

  // Start a waiter calling TAKE_TURN while the holder is alive; confirm it stays blocked.
  const waiter = spawn('sh', ['-c', `. ${JSON.stringify(TURNS)}; eval "$TAKE_TURN"; echo got=$TURN; eval "$RELEASE_TURN"`], { env });
  t.after(() => waiter.kill('SIGKILL'));
  // seen waiting: the waiter's first poll of RUNNER_TURN_POLL while the holder lives
  await waitFor(() => sleeps.taken().includes('0.1'), waiter, 'the waiter to wait for a turn');
  assert.equal(waiter.exitCode, null, 'waiter stays blocked while remote holder is alive');

  // Kill the holder with -9 mid-wait; the waiter sweeps the stale remote locks and takes a turn within a few of its polls
  // (the 5 s once allowed is 50 of them, 0.1 s apart), counted where a wall-clock bound would only stretch with the load.
  const POLLS = 50;
  const polls = sleeps.taken().length;
  process.kill(-holder.pid, 'SIGKILL');
  await waitExit(holder);
  const done = await waitExit(waiter);
  assert.equal(done.status, 0, done.stderr + done.stdout);
  const slept = sleeps.taken().length - polls;
  assert.ok(slept <= POLLS, `waiter swept the stale remote locks and took a turn within ${POLLS} of its polls, not ${slept}`);
  assert.match(done.stdout, /got=[123]/);
  assert.match(done.stderr, new RegExp(`removed a stale .*turn-held left by pid ${holder.pid}`));
});

test('remote-runner.sh: checks and sweeps stale remote turns over its ssh connection without polling for a turn', async t => {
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
  // a sleep that notes each call, on the PATH of the runner and of the remote side its fake ssh runs here
  const sleeps = countedSleep(bin);
  const POLL = '0.1';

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
  await waitFor(
    () => fs.existsSync(path.join(work, 'turn-3.pid')) && fs.readFileSync(path.join(work, 'turn-3.pid'), 'utf8').trim() !== '',
    holder,
    'the holder to take the remote Mac',
  );
  process.kill(-holder.pid, 'SIGKILL');
  await waitExit(holder);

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
      RUNNER_TURN_POLL: POLL,
    },
  });
  assert.equal(run.status, 0, run.stderr + run.stdout);
  // neither the runner nor its remote side slept one poll of the turn (its own fixed waits of staging aside): the stale
  // turns were swept over the ssh as the runner took its own
  assert.deepEqual(
    sleeps.taken().filter(seconds => seconds === POLL),
    [],
    'the polls for a turn the runner and its side slept',
  );
  assert.match(run.stderr, new RegExp(`removed a stale .*turn-held left by pid ${holder.pid}`));
  assert.match(run.stdout, /ran-remote-probe/);
});
