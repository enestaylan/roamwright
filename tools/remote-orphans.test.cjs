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
const { countedSleep, waitFor } = require('../test/turn-waits.cjs');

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

test('turns.sh: SWEEP takes back, before a taker\'s one look, turns and turn-held whose "<pid> <host>" names a dead pid or a live non-runner process', t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-stale-reused-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const work = path.join(home, 'w');
  fs.mkdirSync(work);
  // RUNNER_TURN_TRIES 0: the taker looks once, so it takes a turn only if the stale ones are swept before that look
  const env = { ...process.env, HOME: home, RUNNER_WORK_DIR: 'w', RUNNER_TURN_POLL: '0.1', RUNNER_TURN_TRIES: '0' };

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

  const res = spawnSync('sh', ['-c', `. ${JSON.stringify(TURNS)}; eval "$TAKE_TURN"; echo got=$TURN; eval "$RELEASE_TURN"`], {
    encoding: 'utf8',
    env,
  });
  assert.equal(res.status, 0, res.stderr + res.stdout);
  assert.match(res.stdout, /got=[12]/);
  assert.match(res.stderr, new RegExp(`removed a stale .*turn-held left by pid ${sleeper.pid}`));
  assert.match(res.stderr, new RegExp(`removed a stale .*turn-1 left by pid ${dead}`));
  assert.match(res.stderr, new RegExp(`removed a stale .*turn-2 left by pid ${unrelatedSh.pid}`));
  assert.ok(!fs.existsSync(path.join(work, 'turn-held')), 'turn-held taken back');
  assert.ok(fs.existsSync(path.join(work, 'turn-3')), 'real live runner shell kept turn-3');
});

// What the 5 s once allowed to the remote watcher is in its own polls (RUNNER_WATCH_POLL, 0.2 s): every process of a test
// goes through a `sleep` that notes each call, so the polls between a kill and its effect are counted where a wall-clock
// bound would only stretch with the Mac's load.
const WATCH_POLLS = 25;

test("remote-runner.sh: killing the local side ends the remote run and frees turn-held, turns and waiters within a few of the watcher's polls", async t => {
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
  const sleeps = countedSleep(bin);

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
  await waitFor(() => fs.existsSync(nodePidFile) && fs.existsSync(path.join(work, 'turn-3.pid')), run, 'the remote measurement to start');
  const remotePid = Number(fs.readFileSync(path.join(work, 'turn-held.pid'), 'utf8').trim().split(/\s+/)[0]);
  const nodePid = Number(fs.readFileSync(nodePidFile, 'utf8').trim());
  const fakeSshPid = Number(fs.readFileSync(sshPidFile, 'utf8').trim());
  t.after(() => {
    for (const p of [remotePid, nodePid, fakeSshPid]) killGroup(p);
  });

  const polls = sleeps.taken().length;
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
    [],
    'the remote measurement to end and give its turns back',
  );
  const slept = sleeps.taken().length - polls;
  assert.ok(
    slept <= WATCH_POLLS,
    `remote measurement ended and freed turn-held + turns within ${WATCH_POLLS} sleeps of SIGKILL, not ${slept}`,
  );

  // Case 2: SIGTERM on remote-runner.sh forwards to ssh and frees a look turn within 5 s.
  fs.rmSync(nodePidFile, { force: true });
  const look = spawn('sh', [RUNNER, 'probe.cjs'], { ...runnerOptions, env: { ...baseEnv, RUNNER_KIND: 'look' } });
  t.after(() => look.kill('SIGKILL'));
  await waitFor(() => fs.existsSync(nodePidFile) && fs.existsSync(path.join(work, 'turn-1.pid')), look, 'the remote look to start');
  const lookRemotePid = Number(fs.readFileSync(path.join(work, 'turn-1.pid'), 'utf8').trim().split(/\s+/)[0]);
  const lookNodePid = Number(fs.readFileSync(nodePidFile, 'utf8').trim());
  const pollsTerm = sleeps.taken().length;
  look.kill('SIGTERM');
  await waitExit(look);
  await waitFor(
    () => !isAlive(lookRemotePid) && !isAlive(lookNodePid) && !fs.existsSync(path.join(work, 'turn-1')),
    [],
    'the remote look to end and give its turn back',
  );
  const sleptTerm = sleeps.taken().length - pollsTerm;
  assert.ok(sleptTerm <= WATCH_POLLS, `remote look ended and freed turn-1 within ${WATCH_POLLS} sleeps of SIGTERM, not ${sleptTerm}`);

  // Case 3: a priority measurement blocked waiting for the Mac exits and clears its priority ticket within 5 s when local ssh dies.
  const blocker = spawn('sh', ['-c', '/bin/sleep 30; true # /rw-work/ turn-held'], { detached: true, stdio: 'ignore' });
  t.after(() => killGroup(blocker.pid));
  fs.mkdirSync(path.join(work, 'turn-held'));
  fs.writeFileSync(path.join(work, 'turn-held.pid'), `${blocker.pid} remote-box\n`);
  fs.rmSync(sshPidFile, { force: true });
  const prioDir = path.join(work, 'turn-priority');
  const waiter = spawn('sh', [RUNNER, 'probe.cjs'], {
    ...runnerOptions,
    env: { ...baseEnv, RUNNER_KIND: 'measure', RUNNER_PRIORITY: '1', RUNNER_TURN_POLL: '2' },
  });
  t.after(() => waiter.kill('SIGKILL'));
  await waitFor(
    () => fs.existsSync(prioDir) && fs.readdirSync(prioDir).length === 1 && fs.existsSync(sshPidFile),
    waiter,
    'the remote waiter to queue',
  );
  const waiterRemotePid = Number(fs.readdirSync(prioDir)[0]);
  const waiterSshPid = Number(fs.readFileSync(sshPidFile, 'utf8').trim());
  const pollsWait = sleeps.taken().length;
  waiter.kill('SIGKILL');
  try {
    process.kill(waiterSshPid, 'SIGKILL');
  } catch {}
  await waitExit(waiter);
  await waitFor(
    () => !isAlive(waiterRemotePid) && !fs.existsSync(path.join(prioDir, String(waiterRemotePid))),
    [],
    'the remote waiter to end and clear its ticket',
  );
  const sleptWait = sleeps.taken().length - pollsWait;
  assert.ok(
    sleptWait <= WATCH_POLLS,
    `remote waiter ended and cleared turn-priority within ${WATCH_POLLS} sleeps of SIGKILL, not ${sleptWait}`,
  );
});

test('turns.sh: a gate holds normal measurements without timing out while normal looks and gate turns start at once', async t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-turn-gate-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const work = path.join(home, 'w');
  const gateDir = path.join(work, 'turn-gate');
  fs.mkdirSync(gateDir, { recursive: true });
  const baseEnv = { ...process.env, HOME: home, RUNNER_WORK_DIR: 'w', RUNNER_TURN_POLL: '0.1', RUNNER_TURN_TRIES: '3' };
  const sh = (script, env = baseEnv) => spawnSync('sh', ['-c', `. ${JSON.stringify(TURNS)}; ${script}`], { encoding: 'utf8', env });
  // four browsers at once for a gate, the lanes' running looks counted in
  const prioEnv = { ...baseEnv, RUNNER_PRIORITY: '1', RUNNER_GATE_TURNS: '4' };

  // Stale gate marker and stale gate turn are swept immediately.
  const dead = Number(spawnSync('sh', ['-c', 'echo $$'], { encoding: 'utf8' }).stdout.trim());
  fs.writeFileSync(path.join(gateDir, 'stale'), `${dead} remote-box\n`);
  fs.mkdirSync(path.join(work, 'turn-g2'));
  fs.writeFileSync(path.join(work, 'turn-g2.pid'), `${dead} remote-box priority\n`);

  // A live gate, and the lanes' looks holding turns 1 and 2 (one already reniced as priority work never is).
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

  // GATE_RENICE renices the running normal turn but leaves the priority turn untouched.
  const niceOf = pid => Number(spawnSync('ps', ['-o', 'nice=', '-p', String(pid)], { encoding: 'utf8' }).stdout.trim());
  const prioNiceBefore = niceOf(runningPrio.pid);
  const reniceRes = sh('eval "$SWEEP"; eval "$GATE_RENICE"', prioEnv);
  assert.equal(reniceRes.status, 0, reniceRes.stderr);
  assert.ok(!fs.existsSync(path.join(gateDir, 'stale')), 'stale gate file swept');
  assert.ok(!fs.existsSync(path.join(work, 'turn-g2')), 'stale gate turn swept');
  assert.ok(niceOf(runningNormal.pid) >= 15, `expected normal turn nice >= 15, got ${niceOf(runningNormal.pid)}`);
  assert.equal(niceOf(runningPrio.pid), prioNiceBefore, 'priority turn must not be reniced');

  // COUNT: a normal caller sees the lanes' two turns (a gate no longer fills the Mac for looks); a priority caller sees
  // two of its four browsers free beside the lanes' two looks (3 - 2).
  assert.equal(sh('eval "$COUNT"').stdout.trim(), '2');
  assert.equal(sh('eval "$COUNT"', prioEnv).stdout.trim(), '1');

  // A normal look takes turn 3 at once though the gate runs; once it ends, a priority caller takes a gate turn at once beside
  // the lanes' two running looks, and the next priority caller the other one; the four browsers full, COUNT says 3 and a
  // third priority caller waits for one of them.
  const look = sh('eval "$TAKE_TURN"; echo got=$TURN');
  assert.equal(look.status, 0, look.stderr + look.stdout);
  assert.match(look.stdout, /got=3/);
  assert.doesNotMatch(look.stderr, /waiting for a running gate/);
  const holdG = spawn('sh', ['-c', `. ${JSON.stringify(TURNS)}; eval "$TAKE_TURN"; echo got=$TURN; sleep 30`], {
    env: prioEnv,
    detached: true,
  });
  t.after(() => killGroup(holdG.pid));
  let gOut = '';
  holdG.stdout.on('data', d => {
    gOut += d.toString();
  });
  await waitFor(() => /got=g1/.test(gOut), holdG, 'a priority look to take a gate turn');
  const prioTake = sh('eval "$TAKE_TURN"; echo got=$TURN; eval "$RELEASE_TURN"', prioEnv);
  assert.equal(prioTake.status, 0, prioTake.stderr + prioTake.stdout);
  assert.match(prioTake.stdout, /got=g2/);
  assert.match(fs.readFileSync(path.join(work, 'turn-g1.pid'), 'utf8'), / priority$/m);
  fs.mkdirSync(path.join(work, 'turn-g2'));
  fs.writeFileSync(path.join(work, 'turn-g2.pid'), `${holdG.pid} remote-box priority\n`);
  assert.equal(sh('eval "$COUNT"', prioEnv).stdout.trim(), '3');
  const capped = sh('eval "$TAKE_TURN"; echo got=$TURN', prioEnv);
  assert.notEqual(capped.status, 0, capped.stdout);
  assert.match(capped.stdout, /no turn came free/);
  fs.rmSync(path.join(work, 'turn-g2'), { recursive: true });
  fs.rmSync(path.join(work, 'turn-g2.pid'));

  // A normal measurement waits for the gate past its tries (0.3 s) without failing, then for the lanes' looks and the gate
  // turns to end, then holds the Mac.
  // (the look's shell has ended, so its turn 3 was already swept as stale)
  assert.ok(!fs.existsSync(path.join(work, 'turn-3')));
  const heldAt = path.join(home, 'held-at');
  let measureErr = '';
  const measure = spawn(
    'sh',
    ['-c', `. ${JSON.stringify(TURNS)}; eval "$HOLD_TURNS"; date +%s >${JSON.stringify(heldAt)}; eval "$RELEASE_HOLD"`],
    { env: { ...baseEnv, RUNNER_NAME: 'm5' } },
  );
  measure.stderr.on('data', d => {
    measureErr += d.toString();
  });
  t.after(() => measure.kill('SIGKILL'));
  await new Promise(resolve => setTimeout(resolve, 700));
  assert.ok(!fs.existsSync(heldAt), 'a normal measurement stays held while turn-gate is live');
  assert.ok(!fs.existsSync(path.join(work, 'turn-held')), 'it holds nothing while it waits for the gate');
  killGroup(gateShell.pid);
  await waitFor(() => fs.existsSync(path.join(work, 'turn-held')), measure, 'the measurement to hold the Mac');
  await new Promise(resolve => setTimeout(resolve, 300));
  assert.ok(!fs.existsSync(heldAt), 'then it waits for the running looks and gate turn');
  killGroup(runningNormal.pid);
  killGroup(runningPrio.pid);
  killGroup(holdG.pid);
  assert.equal(await waitExit(measure), 0, measureErr);
  assert.ok(fs.existsSync(heldAt));
  assert.match(measureErr, /m5: waiting for a running gate to finish on the second Mac/);
  assert.match(measureErr, /m5: waited \d+ s for a running gate; resuming/);
});

test('turns.sh: a normal measurement waiting for the Mac to fall quiet gives back what it took when a gate begins', async t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-turn-retreat-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const work = path.join(home, 'w');
  fs.mkdirSync(work, { recursive: true });
  const env = { ...process.env, HOME: home, RUNNER_WORK_DIR: 'w', RUNNER_TURN_POLL: '0.1', RUNNER_NAME: 'm5' };
  // A lane's look holds turn 2, so the measurement holds turn-held and turn 1 and waits.
  const look = spawn('sh', ['-c', '/bin/sleep 30; true # /w/ turn-2'], { detached: true, stdio: 'ignore' });
  const gate = spawn('sh', ['-c', '/bin/sleep 30; true # /w/ turn-gate'], { detached: true, stdio: 'ignore' });
  t.after(() => {
    killGroup(look.pid);
    killGroup(gate.pid);
  });
  fs.mkdirSync(path.join(work, 'turn-2'));
  fs.writeFileSync(path.join(work, 'turn-2.pid'), `${look.pid} remote-box normal\n`);
  const heldAt = path.join(home, 'held-at');
  let err = '';
  const measure = spawn(
    'sh',
    ['-c', `. ${JSON.stringify(TURNS)}; eval "$HOLD_TURNS"; date +%s >${JSON.stringify(heldAt)}; eval "$RELEASE_HOLD"`],
    { env },
  );
  measure.stderr.on('data', d => {
    err += d.toString();
  });
  t.after(() => measure.kill('SIGKILL'));
  await waitFor(
    () => fs.existsSync(path.join(work, 'turn-held')) && fs.existsSync(path.join(work, 'turn-1')),
    measure,
    'the measurement to hold the Mac',
  );

  // A gate begins: the measurement gives back turn-held and turn 1 at once, so the gate's work never waits on it.
  fs.mkdirSync(path.join(work, 'turn-gate'), { recursive: true });
  fs.writeFileSync(path.join(work, 'turn-gate', 'g'), `${gate.pid} remote-box\n`);
  await waitFor(
    () => !fs.existsSync(path.join(work, 'turn-held')) && !fs.existsSync(path.join(work, 'turn-1')),
    measure,
    'the measurement to give the Mac back',
  );
  assert.match(err, /a gate began while the measurement waited for the second Mac to fall quiet/);
  assert.ok(fs.existsSync(path.join(work, 'turn-2')), "the lane's look keeps its turn");

  // Once the gate and the look end, it holds the Mac.
  killGroup(gate.pid);
  killGroup(look.pid);
  assert.equal(await waitExit(measure), 0, err);
  assert.ok(fs.existsSync(heldAt));
});

test('remote-gate.sh acquires turn-gate, prints READY, renices normal turns, and releases when owner exits or on SIGTERM', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-remote-gate-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const home = path.join(root, 'remote-home');
  const work = path.join(home, 'rw-work');
  const bin = path.join(root, 'bin');
  fs.mkdirSync(work, { recursive: true });
  fs.mkdirSync(bin, { recursive: true });
  const sleeps = countedSleep(bin);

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

  await waitFor(() => out.includes('READY') && fs.existsSync(gateFile), keeper, 'the gate hold to be taken');
  const nice = Number(spawnSync('ps', ['-o', 'nice=', '-p', String(runningNormal.pid)], { encoding: 'utf8' }).stdout.trim());
  assert.ok(nice >= 15, `expected remote-gate to renice normal turn >= 15, got ${nice}`);

  // When the owner PID exits (even abruptly), remote-gate releases turn-gate/lane-1 within a few of its polls: the keeper
  // looks every RUNNER_GATE_POLL (0.1 s), so the 5 s once allowed is 50 of its sleeps.
  const GATE_POLLS = 50;
  const polls = sleeps.taken().length;
  owner.kill('SIGKILL');
  assert.equal(await waitExit(keeper), 0);
  await waitFor(() => !fs.existsSync(gateFile), [], 'the gate hold to be given back');
  const slept = sleeps.taken().length - polls;
  assert.ok(slept <= GATE_POLLS, `turn-gate released within ${GATE_POLLS} of the keeper's sleeps of owner exit, not ${slept}`);
});

// A fake M5 for the runner tests below: a temporary home with game tools and a built page, its env for remote-runner.sh.
const fakeM5 = (t, prefix) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const home = path.join(root, 'remote-home');
  const work = path.join(home, 'rw-work');
  const bin = path.join(root, 'bin');
  const gameTools = path.join(root, 'game-tools');
  for (const dir of [work, bin, gameTools, path.join(root, 'vendor')]) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(root, 'index.html'), '<html></html>\n');
  fs.symlinkSync(path.resolve(TOOLS, '..'), path.join(root, 'roamwright'), 'dir');
  fakeRemote(bin, home);
  const env = {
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
    RUNNER_TURN_POLL: '0.05',
    RUNNER_PRIORITY: '',
    TURN_PRIORITY: '',
    RUNNER_GATE_DIR: path.join(root, 'local-gates'),
  };
  // run([tool, ...args], env): the runner on the fake M5, its output kept as it comes
  const run = (args, extra = {}) => {
    const child = spawn('sh', [RUNNER, ...args], { env: { ...env, ...extra } });
    child.out = '';
    child.err = '';
    child.stdout.on('data', d => {
      child.out += d.toString();
    });
    child.stderr.on('data', d => {
      child.err += d.toString();
    });
    t.after(() => child.kill('SIGKILL'));
    return child;
  };
  // gate(): a live gate hold in turn-gate/, as remote-gate.sh keeps one; its end() lets it go
  const gate = name => {
    const holder = spawn('sh', ['-c', 'sleep 30; true # /rw-work/ turn-gate'], { detached: true, stdio: 'ignore' });
    t.after(() => killGroup(holder.pid));
    fs.mkdirSync(path.join(work, 'turn-gate'), { recursive: true });
    fs.writeFileSync(path.join(work, 'turn-gate', name), `${holder.pid} fake-box\n`);
    return {
      end() {
        killGroup(holder.pid);
        fs.rmSync(path.join(work, 'turn-gate', name), { force: true });
      },
    };
  };
  return { root, work, gameTools, run, gate };
};

test('remote-runner.sh: a lane look keeps running through a gate and yields only to a waiting priority measurement; priority runs never yield', async t => {
  const { root, work, gameTools, run, gate } = fakeM5(t, 'rw-remote-yield-');
  const eventsLog = path.join(root, 'events.log');
  const step1Done = path.join(root, 'step1-done');
  const allowStep2 = path.join(root, 'allow-step2');
  // A 2-step browser look that offers to yield between its steps (remote-yield.cjs).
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
  const events = () => fs.readFileSync(eventsLog, 'utf8').trim().split('\n');
  const fresh = () => {
    fs.writeFileSync(eventsLog, '');
    fs.rmSync(step1Done, { force: true });
    fs.rmSync(allowStep2, { force: true });
  };

  // 1. A look started while a gate runs starts at once, and the gate alone never makes it yield.
  fresh();
  const g = gate('g1');
  const early = run(['multi.cjs'], { RUNNER_KIND: 'look' });
  await waitFor(() => fs.existsSync(step1Done), early, 'the look to reach its first step');
  fs.writeFileSync(allowStep2, '1');
  assert.equal(await waitExit(early), 0, early.err);
  assert.deepEqual(events(), ['step1:work=yes', 'step2:yielded=false:turn=']);
  assert.doesNotMatch(early.err, /waiting for a running gate/);
  g.end();

  // 2. A priority measurement waiting for the Mac (its ticket in turn-priority/): the look frees the GPU and its turn at its
  // next step, and resumes on a free turn once the measurement is done.
  fresh();
  const lane = run(['multi.cjs'], { RUNNER_KIND: 'look' });
  await waitFor(
    () => fs.existsSync(step1Done) && fs.existsSync(path.join(work, 'turn-1')),
    lane,
    'the look to take a turn and reach its first step',
  );
  const waiter = spawn('sh', ['-c', 'sleep 30; true # /rw-work/ turn-held'], { detached: true, stdio: 'ignore' });
  t.after(() => killGroup(waiter.pid));
  fs.mkdirSync(path.join(work, 'turn-priority'), { recursive: true });
  fs.writeFileSync(path.join(work, 'turn-priority', String(waiter.pid)), `${waiter.pid} fake-box\n`);
  fs.writeFileSync(allowStep2, '1');
  await waitFor(
    () => !fs.existsSync(path.join(work, 'turn-1')) && lane.err.includes('yielding remote turn to a waiting priority measurement'),
    lane,
    'the look to give its turn to the waiting measurement',
  );
  // Another holder takes turn 1, so the resumed look must take turn 2 (RELEASE_TURN follows the new turn).
  const occupy1 = spawn('sh', ['-c', 'sleep 30; true # /rw-work/ turn-1'], { detached: true, stdio: 'ignore' });
  t.after(() => killGroup(occupy1.pid));
  fs.mkdirSync(path.join(work, 'turn-1'));
  fs.writeFileSync(path.join(work, 'turn-1.pid'), `${occupy1.pid} fake-box priority\n`);
  killGroup(waiter.pid);
  fs.rmSync(path.join(work, 'turn-priority', String(waiter.pid)), { force: true });
  assert.equal(await waitExit(lane), 0, lane.err);
  assert.deepEqual(events(), ['step1:work=yes', 'goto:about:blank', 'step2:yielded=true:turn=2']);
  assert.match(lane.err, /waited \d+ s for a priority measurement; resuming/);
  assert.ok(!fs.existsSync(path.join(work, 'turn-2')), 'RELEASE_TURN cleaned up the re-acquired turn-2 on exit');
  assert.ok(fs.existsSync(path.join(work, 'turn-1')), 'other holder turn-1 left untouched');

  // 3. A priority run never gets ROAMWRIGHT_TURN_WORK and never yields, a waiter or not.
  fresh();
  fs.writeFileSync(allowStep2, '1');
  const prio = run(['multi.cjs'], {
    RUNNER_KIND: 'look',
    RUNNER_SLOT: 'gate1',
    RUNNER_PORT: '9102',
    RUNNER_PRIORITY: '1',
    TURN_PRIORITY: '1',
  });
  assert.equal(await waitExit(prio), 0, prio.out + prio.err);
  assert.deepEqual(events(), ['step1:work=no', 'step2:yielded=false:turn=']);
  assert.match(prio.out, /queued \d+ s for turn g1 there/);
});

test("remote-runner.sh: a lane's measurement waits while a gate's job runs and starts after; one already running stops and runs again", async t => {
  const { root, work, gameTools, run, gate } = fakeM5(t, 'rw-remote-measure-');
  const eventsLog = path.join(root, 'events.log');
  const gateDone = path.join(root, 'gate-done');
  const allowFinish = path.join(root, 'allow-finish');
  fs.writeFileSync(eventsLog, '');
  const events = () => fs.readFileSync(eventsLog, 'utf8').trim().split('\n');
  // A lane's measurement: names its start (and run number) in the log, prints a row, and ends when allowed.
  fs.writeFileSync(
    path.join(gameTools, 'measure.cjs'),
    `const fs = require('node:fs');
const log = ${JSON.stringify(eventsLog)};
const run = fs.readFileSync(log, 'utf8').split('\\n').filter(l => l.startsWith(process.argv[2] + ' start')).length + 1;
fs.appendFileSync(log, process.argv[2] + ' start ' + run + ' ' + process.pid + '\\n');
console.log('row of run ' + run);
(async () => {
  while (!fs.existsSync(${JSON.stringify(allowFinish)})) await new Promise(r => setTimeout(r, 25));
  console.log('done');
})();
`,
  );
  // The gate's job: a look that runs until the gate lets it end.
  fs.writeFileSync(
    path.join(gameTools, 'gatejob.cjs'),
    `const fs = require('node:fs');
fs.appendFileSync(${JSON.stringify(eventsLog)}, 'gate start\\n');
(async () => {
  while (!fs.existsSync(${JSON.stringify(gateDone)})) await new Promise(r => setTimeout(r, 25));
  fs.appendFileSync(${JSON.stringify(eventsLog)}, 'gate end\\n');
})();
`,
  );

  const started = who => events().filter(l => l.startsWith(`${who} start`));
  const pidOf = line => Number(line.split(' ').pop());

  // 1. lane1's measurement holds the Mac and runs.
  const lane1 = run(['measure.cjs', 'lane1'], { RUNNER_KIND: 'measure', RUNNER_SLOT: 'lane1' });
  await waitFor(
    () => fs.existsSync(path.join(work, 'turn-held')) && started('lane1').length === 1,
    lane1,
    'the measurement to hold the Mac',
  );
  const firstPid = pidOf(started('lane1')[0]);

  // 2. A gate begins: lane1's measurement stops (its tool ended) and gives back the Mac.
  const g = gate('g1');
  await waitFor(() => !isAlive(firstPid) && !fs.existsSync(path.join(work, 'turn-held')), lane1, 'the measurement to give the Mac back');
  await waitFor(() => /a gate began \d+ s into the measurement/.test(lane1.err), lane1, 'the measurement to say the gate began');

  // 3. lane2's measurement, asked for while the gate runs, waits; the gate's job starts at once on a gate turn.
  const lane2 = run(['measure.cjs', 'lane2'], { RUNNER_KIND: 'measure', RUNNER_SLOT: 'lane2', RUNNER_PORT: '9103' });
  await waitFor(() => /waiting for a running gate to finish/.test(lane2.err), lane2, 'the second measurement to wait for the gate');
  const job = run(['gatejob.cjs'], {
    RUNNER_KIND: 'look',
    RUNNER_SLOT: 'gate1',
    RUNNER_PORT: '9102',
    RUNNER_PRIORITY: '1',
    TURN_PRIORITY: '1',
  });
  await waitFor(() => events().includes('gate start'), job, "the gate's job to start");
  assert.match(job.out, /queued \d+ s for turn g1 there/);
  await new Promise(resolve => setTimeout(resolve, 400));
  assert.equal(started('lane1').length, 1, "lane1's measurement does not run again while the gate runs");
  assert.equal(started('lane2').length, 0, "lane2's measurement does not start while the gate runs");

  // 4. The gate's job and the gate end: both measurements run (one after the other, each holding the Mac) and finish.
  fs.writeFileSync(gateDone, '1');
  assert.equal(await waitExit(job), 0, job.out + job.err);
  g.end();
  await waitFor(() => started('lane1').length === 2 || started('lane2').length === 1, [lane1, lane2], 'a measurement to run again');
  fs.writeFileSync(allowFinish, '1');
  assert.equal(await waitExit(lane1), 0, lane1.out + lane1.err);
  assert.equal(await waitExit(lane2), 0, lane2.out + lane2.err);
  const order = events().map(l => l.split(' ').slice(0, 3).join(' '));
  assert.deepEqual(order.slice(0, 3), ['lane1 start 1', 'gate start', 'gate end']);
  assert.deepEqual(order.slice(3).sort(), ['lane1 start 2', 'lane2 start 1']);
  // Only the run that finished is shown: lane1's output holds its second run's row, never its first.
  assert.match(lane1.out, /row of run 2\ndone/);
  assert.doesNotMatch(lane1.out, /row of run 1/);
  assert.match(lane2.err, /waited \d+ s for a running gate; resuming/);
  assert.ok(!fs.existsSync(path.join(work, 'turn-held')), 'every hold given back');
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

test("turns.sh: a lane's measurement holding the Mac never holds up a live gate's runs; a priority one does", t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-turn-held-gate-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const work = path.join(home, 'w');
  fs.mkdirSync(path.join(work, 'turn-gate'), { recursive: true });
  const env = { ...process.env, HOME: home, RUNNER_WORK_DIR: 'w', RUNNER_TURN_POLL: '0.1', RUNNER_TURN_TRIES: '3', RUNNER_PRIORITY: '1' };
  const sh = script => spawnSync('sh', ['-c', `. ${JSON.stringify(TURNS)}; ${script}`], { encoding: 'utf8', env });
  // A lane's measurement waiting for the Mac: it holds turn-held and the lanes' three turns, and runs no browser.
  const measurement = spawn('sh', ['-c', '/bin/sleep 30; true # /w/ turn-held'], { detached: true, stdio: 'ignore' });
  const gate = spawn('sh', ['-c', '/bin/sleep 30; true # /w/ turn-gate'], { detached: true, stdio: 'ignore' });
  t.after(() => {
    killGroup(measurement.pid);
    killGroup(gate.pid);
  });
  for (const turn of ['held', '1', '2', '3']) {
    fs.mkdirSync(path.join(work, `turn-${turn}`));
    fs.writeFileSync(path.join(work, `turn-${turn}.pid`), `${measurement.pid} remote-box normal\n`);
  }
  // No gate live: the hold stops a priority run as before (a priority TAKE_TURN waits uncounted while it is held).
  const blocks = () => sh('eval "if $_turns_held_block; then echo blocks; else echo free; fi"').stdout.trim();
  assert.equal(blocks(), 'blocks');
  assert.equal(sh('eval "$COUNT"').stdout.trim(), '3');
  // A live gate: its runs take gate turns at once, and the measurement's three held turns count as no browser.
  fs.writeFileSync(path.join(work, 'turn-gate', 'live'), `${gate.pid} remote-box\n`);
  assert.equal(sh('eval "$COUNT"').stdout.trim(), '0');
  assert.equal(blocks(), 'free');
  const take = sh('eval "$TAKE_TURN"; echo got=$TURN; eval "$RELEASE_TURN"');
  assert.equal(take.status, 0, take.stderr + take.stdout);
  assert.match(take.stdout, /got=g1/);
  // A priority measurement's hold (a gate's own) still stops the gate's other runs.
  fs.writeFileSync(path.join(work, 'turn-held.pid'), `${measurement.pid} remote-box priority\n`);
  assert.equal(blocks(), 'blocks');
  assert.equal(sh('eval "$COUNT"').stdout.trim(), '3');
});
