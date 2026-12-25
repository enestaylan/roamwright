'use strict';
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const TOOLS = __dirname;
const TURNS = path.join(TOOLS, 'turns.sh');
const RUNNER = path.join(TOOLS, 'remote-runner.sh');
const REMOTE_GATE = path.join(TOOLS, 'remote-gate.sh');
const { testsBeside, countedSleep, ran, waitFor, written } = require('../test/turn-waits.cjs');
const test = testsBeside('the runs on the second Mac');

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

// Fakes the M5 for remote-runner.sh: ssh runs each command in sh (or the shell named) with HOME at home, rsync copies its sources under home
// (afterCopy is shell run after each copy, $rel naming the destination under home), and lsof and python3 find nothing.
const fakeRemote = (bin, home, afterCopy = '', shell = 'sh') => {
  const stub = (name, text) => fs.writeFileSync(path.join(bin, name), text, { mode: 0o755 });
  stub(
    'ssh',
    `#!/bin/sh
while [ $# -gt 0 ]; do
  case "$1" in -o) shift 2 ;; -*) shift ;; *) shift; break ;; esac
done
HOME=${JSON.stringify(home)} exec ${shell} -c "$*"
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

test('turns.sh: SWEEP takes back, before a taker\'s single look, the turns and turn-held whose "<pid> <host>" names a dead pid or a live non-runner process', async t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-stale-reused-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const work = path.join(home, 'w');
  fs.mkdirSync(work);
  // RUNNER_TURN_TRIES 0: the taker looks once, so it takes a turn only if the stale ones are swept before that look
  const env = { ...process.env, HOME: home, RUNNER_WORK_DIR: 'w', RUNNER_TURN_POLL: '0.1', RUNNER_TURN_TRIES: '0' };

  // Live non-shell process (PID reuse by sleep), live unrelated shell (not a runner), and a real live runner shell.
  const sleeper = spawn('/bin/sleep', ['30'], { stdio: 'ignore' });
  const unrelatedSh = spawn('sh', ['-c', '/bin/sleep 240; true'], { detached: true, stdio: 'ignore' });
  const realRunner = spawn('sh', ['-c', '/bin/sleep 240; true # /w/ turn-3'], { detached: true, stdio: 'ignore' });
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

  const res = await ran('sh', ['-c', `. ${JSON.stringify(TURNS)}; eval "$TAKE_TURN"; echo got=$TURN; eval "$RELEASE_TURN"`], {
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
  await waitFor(
    () => written(nodePidFile) && written(sshPidFile) && ['turn-held.pid', 'turn-3.pid'].every(pid => written(path.join(work, pid))),
    run,
    'the remote measurement to start',
  );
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
  await waitFor(() => written(nodePidFile) && written(path.join(work, 'turn-1.pid')), look, 'the remote look to start');
  const lookRemotePid = Number(fs.readFileSync(path.join(work, 'turn-1.pid'), 'utf8').trim().split(/\s+/)[0]);
  const lookNodePid = Number(fs.readFileSync(nodePidFile, 'utf8').trim());
  const pollsTerm = sleeps.taken().length;
  look.kill('SIGTERM');
  await waitExit(look);
  await waitFor(
    () => !isAlive(lookRemotePid) && !isAlive(lookNodePid) && !fs.existsSync(path.join(work, 'turn-1')),
    'the remote look to end and give its turn back',
  );
  const sleptTerm = sleeps.taken().length - pollsTerm;
  assert.ok(sleptTerm <= WATCH_POLLS, `remote look ended and freed turn-1 within ${WATCH_POLLS} sleeps of SIGTERM, not ${sleptTerm}`);

  // Case 3: a priority measurement blocked waiting for the Mac exits and clears its priority ticket within 5 s when local ssh dies.
  const blocker = spawn('sh', ['-c', '/bin/sleep 240; true # /rw-work/ turn-held'], { detached: true, stdio: 'ignore' });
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
    () => fs.existsSync(prioDir) && fs.readdirSync(prioDir).length === 1 && written(sshPidFile),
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
  const sh = (script, env = baseEnv, shell = 'sh') =>
    ran(shell, ['-c', `. ${JSON.stringify(TURNS)}; ${script}`], { encoding: 'utf8', env });
  // four browsers at once for a gate, the lanes' running looks counted in
  const prioEnv = { ...baseEnv, RUNNER_PRIORITY: '1', RUNNER_GATE_TURNS: '4' };

  // Stale gate marker and stale gate turn are swept immediately.
  const dead = Number(spawnSync('sh', ['-c', 'echo $$'], { encoding: 'utf8' }).stdout.trim());
  fs.writeFileSync(path.join(gateDir, 'stale'), `${dead} remote-box\n`);
  fs.mkdirSync(path.join(work, 'turn-g2'));
  fs.writeFileSync(path.join(work, 'turn-g2.pid'), `${dead} remote-box priority\n`);

  // A live gate, and the lanes' looks holding turns 1 and 2 (one already reniced as priority work never is).
  const gateShell = spawn('sh', ['-c', '/bin/sleep 240; true # /w/ turn-gate'], { detached: true, stdio: 'ignore' });
  const runningNormal = spawn('sh', ['-c', '/bin/sleep 240; true # /w/ turn-1'], { detached: true, stdio: 'ignore' });
  const runningPrio = spawn('sh', ['-c', '/bin/sleep 240; true # /w/ turn-2'], { detached: true, stdio: 'ignore' });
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

  // GATE_RENICE renices the running normal turn, with all below it, but leaves the priority turn untouched, in the zsh a Mac
  // answers ssh with as in sh.
  const niceOf = pid => Number(spawnSync('ps', ['-o', 'nice=', '-p', String(pid)], { encoding: 'utf8' }).stdout.trim());
  const prioNiceBefore = niceOf(runningPrio.pid);
  const reniceRes = await sh('eval "$SWEEP"; eval "$GATE_RENICE"', prioEnv, fs.existsSync('/bin/zsh') ? '/bin/zsh' : 'sh');
  assert.equal(reniceRes.status, 0, reniceRes.stderr);
  assert.ok(!fs.existsSync(path.join(gateDir, 'stale')), 'stale gate file swept');
  assert.ok(!fs.existsSync(path.join(work, 'turn-g2')), 'stale gate turn swept');
  assert.ok(niceOf(runningNormal.pid) >= 15, `expected normal turn nice >= 15, got ${niceOf(runningNormal.pid)}`);
  const below = Number(spawnSync('pgrep', ['-P', String(runningNormal.pid)], { encoding: 'utf8' }).stdout);
  assert.ok(below && niceOf(below) >= 15, 'what the normal turn started is reniced with it');
  assert.equal(niceOf(runningPrio.pid), prioNiceBefore, 'priority turn must not be reniced');
  if (process.platform === 'darwin') {
    // ... and in macOS's background class for as long as a gate turn is held
    const low = pid => Number(spawnSync('ps', ['-o', 'pri=', '-p', String(pid)], { encoding: 'utf8' }).stdout) <= 4;
    // a run of these tests that is itself a lane's beside a real gate has all it starts in that class
    // or has them taken out of it as that gate ends: then it is done and asked again
    const background = async (expected, says, shell = '/bin/zsh') => {
      const seen = () => [runningNormal.pid, below, runningPrio.pid].map(low);
      for (let tries = 0; tries < 5 && !low(process.pid) && String(seen()) !== String(expected); tries++)
        await sh('eval "$GATE_RENICE"', prioEnv, shell);
      if (!low(process.pid)) assert.deepEqual(seen(), expected, says);
    };
    await background([false, false, false]);
    fs.mkdirSync(path.join(work, 'turn-g1'));
    for (const shell of ['/bin/zsh', 'sh']) {
      await sh('eval "$GATE_RENICE"', prioEnv, shell);
      await background([true, true, false], `${shell}: a gate's run is at work`, shell);
    }
    fs.rmdirSync(path.join(work, 'turn-g1'));
    await sh('eval "$GATE_RENICE"', prioEnv, '/bin/zsh');
    await background([false, false, false], 'it has ended');
    // a make that takes no turn gives way too
    fs.mkdirSync(path.join(work, 'turn-g1'));
    fs.mkdirSync(path.join(work, 'turn-small'));
    fs.writeFileSync(path.join(work, 'turn-small', String(runningPrio.pid)), `${runningPrio.pid} remote-box normal\n`);
    await sh('eval "$GATE_RENICE"', prioEnv, '/bin/zsh');
    await background([true, true, true], 'a make of seconds beside a gate');
    fs.rmSync(path.join(work, 'turn-small'), { recursive: true });
    fs.rmdirSync(path.join(work, 'turn-g1'));
    await sh('eval "$GATE_RENICE"', prioEnv, '/bin/zsh');
  }

  // COUNT: a normal caller sees the lanes' two turns (a gate no longer fills the Mac for looks); a priority caller sees
  // its gate turns free, whatever the lanes run.
  assert.equal((await sh('eval "$COUNT"')).stdout.trim(), '2');
  assert.equal((await sh('eval "$COUNT"', prioEnv)).stdout.trim(), '0');

  // A normal look takes turn 3 at once though the gate runs; once it ends, priority callers take gate turns at once beside the
  // lanes' two running looks. Those fill the four browsers, so a look goes to the other Mac or waits, uncounted, until a gate
  // turn is free; a priority caller still takes the third and fourth, and waits only for another gate's run.
  const look = await sh('eval "$TAKE_TURN"; echo got=$TURN');
  assert.equal(look.status, 0, look.stderr + look.stdout);
  assert.match(look.stdout, /got=3/);
  assert.doesNotMatch(look.stderr, /waiting for a running gate/);
  const holdG = spawn('sh', ['-c', `. ${JSON.stringify(TURNS)}; eval "$TAKE_TURN"; echo got=$TURN; sleep 240`], {
    env: prioEnv,
    detached: true,
  });
  t.after(() => killGroup(holdG.pid));
  let gOut = '';
  holdG.stdout.on('data', d => {
    gOut += d.toString();
  });
  await waitFor(() => /got=g1/.test(gOut), holdG, 'a priority look to take a gate turn');
  const prioTake = await sh('eval "$TAKE_TURN"; echo got=$TURN; eval "$RELEASE_TURN"', prioEnv);
  assert.equal(prioTake.status, 0, prioTake.stderr + prioTake.stdout);
  assert.match(prioTake.stdout, /got=g2/);
  assert.match(fs.readFileSync(path.join(work, 'turn-g1.pid'), 'utf8'), / priority$/m);
  const gateTurn = n => path.join(work, `turn-g${n}`);
  const holdGate = n => {
    fs.mkdirSync(gateTurn(n));
    fs.writeFileSync(gateTurn(n) + '.pid', `${holdG.pid} remote-box priority\n`);
  };
  const freeGate = n => {
    fs.rmSync(gateTurn(n), { recursive: true });
    fs.rmSync(gateTurn(n) + '.pid');
  };
  // with a share of the memory asked for, a look comes beside another only with that much free, and 12 for each whose own does not show yet
  const memory = async (free, first = '') => {
    const reads = `sysctl() { case "$*" in *memorystatus*) echo ${free} ;; *) command sysctl "$@" ;; esac; }`;
    return (await sh(`${reads}; ${first} eval "$COUNT"`, { ...baseEnv, RUNNER_ROOM_MEMORY: '35' })).stdout.trim();
  };
  const taken = seconds => {
    const at = new Date(Date.now() - seconds * 1000);
    for (const n of [1, 2]) fs.utimesSync(path.join(work, `turn-${n}.pid`), at, at);
  };
  taken(60);
  assert.deepEqual([await memory(36), await memory(34)], ['2', '3']);
  taken(5);
  assert.deepEqual([await memory(59), await memory(58)], ['2', '3']);
  assert.equal(await memory(10, `mv ${work}/turn-1 ${work}/turn-2 ${home};`), '0', 'one look goes on whatever is free');
  for (const n of [1, 2]) fs.renameSync(path.join(home, `turn-${n}`), path.join(work, `turn-${n}`));
  holdGate(2);
  assert.equal((await sh('eval "$COUNT"')).stdout.trim(), '3', 'no room for a third look beside two gate runs');
  const waiting = spawn('sh', ['-c', `. ${JSON.stringify(TURNS)}; eval "$TAKE_TURN"; echo got=$TURN`], { env: baseEnv });
  let waitOut = '';
  waiting.stdout.on('data', d => {
    waitOut += d.toString();
  });
  t.after(() => waiting.kill('SIGKILL'));
  await new Promise(resolve => setTimeout(resolve, 800));
  assert.equal(waitOut, '', 'the look waits past its three tries for the gate, and does not fail');
  const third = await sh('eval "$TAKE_TURN"; echo got=$TURN; eval "$RELEASE_TURN"', prioEnv);
  assert.match(third.stdout, /got=g3/, 'a gate run never waits for a look');
  freeGate(2);
  await waitFor(() => /got=3/.test(waitOut), waiting, 'the look to start in the room the gate left');
  for (const n of [2, 3, 4]) holdGate(n);
  assert.equal((await sh('eval "$COUNT"', prioEnv)).stdout.trim(), '3');
  const capped = await sh('eval "$TAKE_TURN"; echo got=$TURN', prioEnv);
  assert.notEqual(capped.status, 0, capped.stdout);
  assert.match(capped.stdout, /no turn came free/);
  for (const n of [2, 3, 4]) freeGate(n);
  await sh('eval "$SWEEP"');

  // A Mac too busy for ps to answer ends no live holder's turn: only one that kill -0 does not find is swept.
  const mute = path.join(home, 'mute');
  fs.mkdirSync(mute);
  fs.writeFileSync(path.join(mute, 'ps'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  fs.writeFileSync(path.join(gateDir, 'stale'), `${dead} remote-box\n`);
  await sh('eval "$SWEEP"', { ...baseEnv, PATH: `${mute}:${process.env.PATH}` });
  for (const kept of ['turn-1', 'turn-1.pid', 'turn-2', 'turn-g1', 'turn-gate/live-gate'])
    assert.ok(fs.existsSync(path.join(work, kept)), kept);
  assert.ok(!fs.existsSync(path.join(gateDir, 'stale')));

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
  await waitFor(() => /waiting for a running gate/.test(measureErr), measure, 'the measurement to wait for the gate');
  await new Promise(resolve => setTimeout(resolve, 700));
  assert.ok(!fs.existsSync(heldAt), 'a normal measurement stays held while turn-gate is live');
  assert.ok(!fs.existsSync(path.join(work, 'turn-held')), 'it holds nothing while it waits for the gate');
  // a priority run holds the Mac as its gate does, for as long as it has its turn
  killGroup(gateShell.pid);
  killGroup(holdG.pid);
  await waitFor(() => fs.existsSync(path.join(work, 'turn-held')), measure, 'the measurement to hold the Mac');
  await new Promise(resolve => setTimeout(resolve, 300));
  assert.ok(!fs.existsSync(heldAt), 'then it waits for the running looks');
  killGroup(runningNormal.pid);
  killGroup(runningPrio.pid);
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
  const look = spawn('sh', ['-c', '/bin/sleep 240; true # /w/ turn-2'], { detached: true, stdio: 'ignore' });
  const gate = spawn('sh', ['-c', '/bin/sleep 240; true # /w/ turn-gate'], { detached: true, stdio: 'ignore' });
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
  assert.ok(fs.existsSync(path.join(work, 'turn-2')), "the lane's look keeps its turn");

  // Once the gate and the look end, it holds the Mac.
  killGroup(gate.pid);
  killGroup(look.pid);
  // The shell releases the turns before writing the message. Wait for stderr to drain.
  assert.equal(await new Promise(resolve => measure.once('close', resolve)), 0, err);
  assert.match(err, /a gate began while the measurement waited for the second Mac to fall quiet/);
  assert.doesNotMatch(err, /turn-3\.pid/, 'a partial hold has no third turn to release');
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

  const runningNormal = spawn('sh', ['-c', '/bin/sleep 240; true # /rw-work/ turn-1'], { detached: true, stdio: 'ignore' });
  const owner = spawn('sleep', ['240']);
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

test('remote-gate.sh lets go once the Mac that holds falls silent, though nothing closed the link, and never while it speaks', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-silent-gate-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const home = path.join(root, 'remote-home');
  const work = path.join(home, 'rw-work');
  const bin = path.join(root, 'bin');
  for (const dir of [work, bin]) fs.mkdirSync(dir, { recursive: true });
  const held = token => path.join(work, 'turn-gate', token);
  const SILENCE = 10;
  // hold(shell, token): a hold in the login shell of a remote Mac, of an owner that lives on
  const hold = async (shell, token) => {
    const shellBin = path.join(bin, shell);
    fs.mkdirSync(shellBin, { recursive: true });
    fakeRemote(shellBin, home, '', shell);
    const owner = spawn('/bin/sleep', ['240']);
    const keeper = spawn('sh', [REMOTE_GATE, String(owner.pid), token], {
      detached: true,
      stdio: 'ignore',
      env: {
        ...process.env,
        PATH: `${shellBin}:${process.env.PATH}`,
        RUNNER_HOST: 'fake-mac',
        RUNNER_WORK_DIR: 'rw-work',
        RUNNER_GATE_POLL: '0.2',
        RUNNER_GATE_SILENCE: String(SILENCE),
      },
    });
    t.after(() => {
      killGroup(keeper.pid);
      owner.kill('SIGKILL');
    });
    await waitFor(() => fs.existsSync(held(token)), keeper, `the hold of ${token}`);
    return keeper;
  };
  const inShell = async shell => {
    const keeper = await hold(shell, `silent-${shell}`);
    const live = await hold(shell, `live-${shell}`);
    await new Promise(resolve => setTimeout(resolve, (SILENCE + 2) * 1000));
    assert.ok(fs.existsSync(held(`silent-${shell}`)), `${shell}: a hold that hears its Mac stands past the limit`);
    // the feeder is the keeper's child with no program of its own: stopped, it says nothing and keeps the pipe open
    const kids = spawnSync('pgrep', ['-P', String(keeper.pid)], { encoding: 'utf8' })
      .stdout.trim()
      .split('\n')
      .map(Number);
    const feeder = kids.find(pid =>
      /remote-gate\.sh/.test(spawnSync('ps', ['-ww', '-o', 'args=', '-p', String(pid)], { encoding: 'utf8' }).stdout),
    );
    assert.ok(feeder, `${shell}: the feeder is found`);
    process.kill(feeder, 'SIGSTOP');
    const stopped = Date.now();
    await waitFor(() => !fs.existsSync(held(`silent-${shell}`)), [], 'the silent hold to be let go');
    assert.ok(Date.now() - stopped > (SILENCE - 1) * 1000, `${shell}: not before its limit`);
    process.kill(feeder, 'SIGCONT');
    assert.equal(await waitExit(keeper), 255, `${shell}: said as a lost link`);
    assert.ok(fs.existsSync(held(`live-${shell}`)), `${shell}: the live hold is left alone`);
    assert.ok(isAlive(live.pid));
  };
  await Promise.all(['sh', ...(fs.existsSync('/bin/zsh') ? ['zsh'] : [])].map(inShell));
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
  fakeRemote(bin, home, '', fs.existsSync('/bin/zsh') ? '/bin/zsh' : 'sh'); // a Mac's login shell, as ssh starts it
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
    const child = spawn('sh', [RUNNER, ...args], { detached: true, env: { ...env, ...extra } });
    child.out = '';
    child.err = '';
    child.stdout.on('data', d => {
      child.out += d.toString();
    });
    child.stderr.on('data', d => {
      child.err += d.toString();
    });
    t.after(() => killGroup(child.pid)); // and all it started, on the fake M5 too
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

test('remote-runner.sh: a lane look keeps running through a gate and yields only to a measurement that waits; priority runs never yield', async t => {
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

  // 4. A lane's measurement that has emptied the Mac for a while waits for this look alone: the look steps aside at its next
  // step, and goes on once it is over, before a look that asked after it had begun.
  killGroup(occupy1.pid);
  fresh();
  const aside = run(['multi.cjs'], { RUNNER_KIND: 'look', ROAMWRIGHT_HOLD_WAITS: '1' });
  await waitFor(() => fs.existsSync(step1Done), aside, 'the look to reach its first step');
  const shell = (take, release, name) => {
    const script = `. ${JSON.stringify(TURNS)}; trap "$${release}" EXIT; eval "$${take}"; echo ${name} >>${JSON.stringify(eventsLog)}; sleep 1`;
    const child = spawn('sh', ['-c', script], {
      env: { ...process.env, HOME: path.dirname(work), RUNNER_WORK_DIR: 'rw-work', RUNNER_TURN_POLL: '0.1', RUNNER_LANE: name },
      stdio: 'ignore',
    });
    t.after(() => child.kill('SIGKILL'));
    return waitExit(child);
  };
  const measures = shell('HOLD_TURNS', 'RELEASE_HOLD', 'measures');
  await waitFor(() => fs.existsSync(path.join(work, 'turn-held')), aside, 'the measurement to hold the Mac');
  await new Promise(resolve => setTimeout(resolve, 1200)); // as long as it lets one wait
  const next = shell('TAKE_TURN', 'RELEASE_TURN', 'next');
  fs.writeFileSync(allowStep2, '1');
  assert.deepEqual([await waitExit(aside), await measures, await next], [0, 0, 0], aside.err);
  assert.match(aside.err, /yielding remote turn to a lane's measurement that waits/);
  assert.deepEqual(events().slice(0, 3), ['step1:work=yes', 'goto:about:blank', 'measures']);
  assert.match(events().slice(3).join(' '), /step2:yielded=true:turn=\d/);
});

test('remote-runner.sh: a tool it runs there finds no git and no gh', async t => {
  const { gameTools, run } = fakeM5(t, 'rw-remote-no-git-');
  fs.writeFileSync(
    path.join(gameTools, 'asks.cjs'),
    `for (const name of ['git', 'gh']) {
      const { status, stderr } = require('node:child_process').spawnSync(name, ['status'], { encoding: 'utf8' });
      console.log(status + ' ' + stderr.trim());
    }`,
  );
  for (const kind of ['look', 'measure']) {
    const lane = run(['asks.cjs'], { RUNNER_KIND: kind, RUNNER_SLOT: 'lane1' });
    assert.equal(await waitExit(lane), 0, lane.out + lane.err);
    assert.match(lane.out + lane.err, /128 git: not run on this Mac[^\n]*\n128 gh: not run on this Mac/);
  }
});

test("remote-runner.sh: a build whose port another's server holds is served at a free one, and the tool is told its address", async t => {
  const { root, gameTools, run } = fakeM5(t, 'rw-remote-port-');
  fs.writeFileSync(
    path.join(gameTools, 'told.cjs'),
    "for (const name of ['BASE', 'BASE2']) console.log(name + ' ' + process.env[Object.keys(process.env).find(key => key.endsWith('_' + name))]);\n",
  );
  // the second build's port, and the first that is tried instead, are held by a server of another slot
  fs.writeFileSync(
    path.join(root, 'bin', 'lsof'),
    `#!/bin/sh
case "$*" in
  *TCP:9201* | *TCP:19201*) echo 77 ;;
  *cwd*) printf 'p77\\nn/elsewhere/serve\\n' ;;
  *) exit 1 ;;
esac
`,
  );
  const second = { RUNNER_KIND: 'look', RUNNER_REPO2: root, RUNNER_BASE: 'http://localhost:9101/page/' };
  const free = run(['told.cjs'], second);
  assert.equal(await waitExit(free), 0, free.out + free.err);
  assert.match(free.out, /port 9201 is taken \(\/elsewhere\/serve\): slot lane1main goes to the next free one/);
  assert.match(free.out, /^BASE http:\/\/localhost:9101\/page\/\nBASE2 http:\/\/localhost:19202\/$/m);
  // a tool that names the port in its own words can go to no other
  const named = run(['told.cjs', 'http://localhost:9201/'], second);
  assert.notEqual(await waitExit(named), 0);
  assert.match(named.out, /port 9201 is held by a server of \/elsewhere\/serve, not slot lane1main's/);
});

test('remote-runner.sh: a measurement that stands still, or never ends, is ended with what it said, and gives the Mac back', async t => {
  const { work, gameTools, run } = fakeM5(t, 'rw-remote-still-');
  fs.writeFileSync(path.join(gameTools, 'still.cjs'), "console.error('the page went');\nsetInterval(() => {}, 1e6);\n");
  fs.writeFileSync(path.join(gameTools, 'busy.cjs'), "console.log('a row');\nfor (;;);\n");
  const measured = async (tool, more) => {
    const lane = run([tool], { RUNNER_KIND: 'measure', RUNNER_SLOT: 'lane1', ...more });
    assert.equal(await waitExit(lane), 124, lane.out + lane.err);
    assert.ok(!fs.existsSync(path.join(work, 'turn-held')) && !fs.existsSync(path.join(work, 'turn-1')));
    return lane.out + lane.err;
  };
  assert.match(
    await measured('still.cjs', { RUNNER_MEASURE_STILL: '3' }),
    /the page went\n[^]*the measurement stood still for 3 s: it is ended/,
  );
  // one at work is no still one
  const busy = await measured('busy.cjs', { RUNNER_MEASURE_STILL: '8', RUNNER_MEASURE_MOST: '12' });
  assert.match(
    busy,
    /a row\n[^]*the measurement had not ended after 12 s \(split it into parts[^\n]*: it is ended|the measurement had not ended after 12 s \(split[^]*a row\n/,
  );
});

test('remote-runner.sh: a measurement that has worked long enough when a gate begins ends first, until the gate times what it sees', async t => {
  const { root, work, gameTools, run, gate } = fakeM5(t, 'rw-remote-late-');
  const at = name => path.join(root, name);
  fs.writeFileSync(
    path.join(gameTools, 'measure.cjs'),
    `const fs = require('node:fs');
const [begun, end] = process.argv.slice(2);
fs.appendFileSync(begun, 'run\\n');
(async () => {
  while (!fs.existsSync(end)) await new Promise(r => setTimeout(r, 25));
})();
`,
  );
  const runs = name => (fs.existsSync(at(name)) ? fs.readFileSync(at(name), 'utf8').match(/run/g).length : 0);
  const measured = async name => {
    const lane = run(['measure.cjs', at(name), at(`${name}-end`)], { RUNNER_KIND: 'measure', RUNNER_SLOT: name, RUNNER_MEASURE_LATE: '3' });
    await waitFor(() => runs(name) === 1, lane, 'the measurement to begin');
    await new Promise(resolve => setTimeout(resolve, 4200));
    return { lane, g: gate(`g-${name}`) };
  };
  const first = await measured('ends');
  await new Promise(resolve => setTimeout(resolve, 500));
  fs.writeFileSync(at('ends-end'), '');
  assert.equal(await waitExit(first.lane), 0, first.lane.err);
  assert.equal(runs('ends'), 1);
  assert.match(first.lane.err, /a gate began \d+ s into the measurement: it ended first/);
  first.g.end();

  const second = await measured('stops');
  fs.writeFileSync(path.join(work, 'turn-gate', `run-${process.pid}`), `${process.pid} fake-box timed\n`);
  await waitFor(() => /into the measurement: it stopped/.test(second.lane.err), second.lane, 'the measurement to stop for the timed run');
  fs.rmSync(path.join(work, 'turn-gate', `run-${process.pid}`));
  fs.writeFileSync(at('stops-end'), '');
  second.g.end();
  assert.equal(await waitExit(second.lane), 0, second.lane.err);
  assert.equal(runs('stops'), 2);
});

test('remote-runner.sh: a measurement that holds the others only while it counts runs beside looks, and stops for a gate as any does', async t => {
  const { root, work, gameTools, run, gate } = fakeM5(t, 'rw-remote-counts-');
  const at = name => path.join(root, name);
  fs.writeFileSync(
    path.join(gameTools, 'waits.cjs'),
    `const fs = require('node:fs');
const [name] = process.argv.slice(2);
fs.appendFileSync(name, [process.env.ROAMWRIGHT_COUNTS, fs.readFileSync(process.env.ROAMWRIGHT_TURN_FILE, 'utf8').trim()].join(' ') + '\\n');
(async () => {
  while (!fs.existsSync(name + '-end')) await new Promise(r => setTimeout(r, 25));
})();
`,
  );
  const said = name => (fs.existsSync(at(name)) ? fs.readFileSync(at(name), 'utf8').trim().split('\n') : []);
  const look = run(['waits.cjs', at('look')], { RUNNER_KIND: 'look', RUNNER_SLOT: 'lane1' });
  await waitFor(() => said('look').length, look, 'the look to begin');
  const counts = run(['waits.cjs', at('counts')], {
    RUNNER_KIND: 'measure',
    RUNNER_COUNTS: '1',
    RUNNER_THERE: '1',
    RUNNER_SLOT: 'lane2',
    RUNNER_PORT: '9103',
  });
  await waitFor(() => said('counts').length === 1, counts, 'the measurement to begin beside the look');
  assert.ok(!fs.existsSync(path.join(work, 'turn-held')));
  const g = gate('g1');
  await waitFor(() => /into the measurement: it stopped/.test(counts.err), counts, 'the measurement to stop for the gate');
  await waitFor(() => !fs.existsSync(path.join(work, 'turn-2')), counts, 'its turn to be given back');
  await waitFor(() => (counts.err.match(/waiting for a running gate/g) || []).length, counts, 'it to wait for the gate');
  assert.equal(said('counts').length, 1, 'it does not begin again while the gate runs');
  g.end();
  await waitFor(() => said('counts').length === 2, counts, 'the measurement to run again');
  for (const name of ['look', 'counts']) fs.writeFileSync(at(`${name}-end`), '');
  assert.deepEqual(await Promise.all([waitExit(counts), waitExit(look)]), [0, 0], counts.err);
  assert.deepEqual([said('look'), said('counts')], [[' 1'.trim()], [`${work} 2`, `${work} 2`]]);
  assert.equal(counts.err.match(/it stopped/g).length, 1);
  assert.match(counts.err, /counting: it asked no page/);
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

test('remote-runner.sh protects staged slots from concurrent clean, validates rsync sources, and reports missing tools cleanly', async t => {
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
  const noBuild = await ran('sh', [path.join(TOOLS, 'remote-runner.sh'), 'probe.cjs'], { env: baseEnv });
  assert.equal(noBuild.status, 1);
  assert.match(noBuild.stderr, /index\.html missing/);

  // 2. Empty tools folder fails immediately via step_failed.
  fs.writeFileSync(path.join(root, 'index.html'), '<html></html>\n');
  fs.mkdirSync(path.join(root, 'vendor'), { recursive: true });
  const noTools = await ran('sh', [path.join(TOOLS, 'remote-runner.sh'), 'probe.cjs'], { env: baseEnv });
  assert.equal(noTools.status, 1);
  assert.match(noTools.stderr, /no \*\.cjs files/);

  // 3. Concurrent `servers.sh clean 94sw2` during staging must NOT delete the staged slot; tool runs cleanly.
  fs.writeFileSync(path.join(gameTools, 'probe.cjs'), 'console.log("PROBE_OK:" + process.cwd());\n');
  const raced = await ran('sh', [path.join(TOOLS, 'remote-runner.sh'), 'probe.cjs'], {
    encoding: 'utf8',
    env: { ...baseEnv, TEST_RACE_CLEAN: '1' },
  });
  assert.equal(raced.status, 0, raced.stdout + raced.stderr);
  assert.match(raced.stdout, /PROBE_OK:.*94sw2\/tools/);

  // 4. If tools/ is externally wiped before tool start, remote-runner exits cleanly with a clear message (never uv_cwd ENOENT).
  const wiped = await ran('sh', [path.join(TOOLS, 'remote-runner.sh'), 'probe.cjs'], {
    encoding: 'utf8',
    env: { ...baseEnv, TEST_WIPE_TOOLS: '1' },
  });
  assert.equal(wiped.status, 1);
  assert.match(wiped.stderr, /slot folder .*tools.*missing/);
  assert.doesNotMatch(wiped.stdout + wiped.stderr, /uv_cwd/);
});

test("turns.sh: a lane's measurement holding the Mac never holds up a live gate's runs; a priority one does", async t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-turn-held-gate-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const work = path.join(home, 'w');
  fs.mkdirSync(path.join(work, 'turn-gate'), { recursive: true });
  const env = { ...process.env, HOME: home, RUNNER_WORK_DIR: 'w', RUNNER_TURN_POLL: '0.1', RUNNER_TURN_TRIES: '3', RUNNER_PRIORITY: '1' };
  const sh = script => ran('sh', ['-c', `. ${JSON.stringify(TURNS)}; ${script}`], { encoding: 'utf8', env });
  // A lane's measurement waiting for the Mac: it holds turn-held and the lanes' three turns, and runs no browser.
  const measurement = spawn('sh', ['-c', '/bin/sleep 240; true # /w/ turn-held'], { detached: true, stdio: 'ignore' });
  const gate = spawn('sh', ['-c', '/bin/sleep 240; true # /w/ turn-gate'], { detached: true, stdio: 'ignore' });
  t.after(() => {
    killGroup(measurement.pid);
    killGroup(gate.pid);
  });
  for (const turn of ['held', '1', '2', '3']) {
    fs.mkdirSync(path.join(work, `turn-${turn}`));
    fs.writeFileSync(path.join(work, `turn-${turn}.pid`), `${measurement.pid} remote-box normal\n`);
  }
  const blocks = async () => (await sh('eval "if $_turns_held_block; then echo blocks; else echo free; fi"')).stdout.trim();
  const runs = async () => {
    assert.equal(await blocks(), 'free');
    assert.equal((await sh('eval "$COUNT"')).stdout.trim(), '0', "the measurement's three held turns count as no browser");
    const take = await sh('eval "$TAKE_TURN"; echo got=$TURN; eval "$GATE_LIVE" && echo stops; ls ~/w/turn-gate; eval "$RELEASE_TURN"');
    assert.equal(take.status, 0, take.stderr + take.stdout);
    assert.match(take.stdout, /got=g1/);
    return take.stdout;
  };
  // A run whose caller holds no gate there holds the Mac itself, which stops the measurement, and lets go with its turn.
  assert.match(await runs(), /stops\nrun-\d+/);
  const mark = timed =>
    sh(`RUNNER_TIMED=${timed}; . ${JSON.stringify(TURNS)}; eval "$_turns_urgent"; cat ~/w/turn-gate/run-$$; eval "$_turns_calm"`);
  assert.match((await mark('')).stdout, /^\d+ \S+$/m);
  assert.match((await mark('1')).stdout, /^\d+ \S+ timed$/m, 'a run that times what it sees says so: no flight holds it (hush.cjs)');
  assert.ok(!fs.existsSync(path.join(work, 'turn-gate')) && !fs.existsSync(path.join(work, 'turn-wait')));
  fs.mkdirSync(path.join(work, 'turn-gate'));
  fs.writeFileSync(path.join(work, 'turn-gate', 'live'), `${gate.pid} remote-box\n`);
  await runs();
  // A priority measurement's hold (a gate's own) still stops the gate's other runs.
  fs.writeFileSync(path.join(work, 'turn-held.pid'), `${measurement.pid} remote-box priority\n`);
  assert.equal(await blocks(), 'blocks');
  assert.equal((await sh('eval "$COUNT"')).stdout.trim(), '3');
});

test('turns.sh: a run that hangs in the line is passed: by a look, a measurement and a gate’s run', async t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-hangs-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const line = path.join(home, 'w', 'turn-wait');
  const hangs = spawn('sh', ['-c', '/bin/sleep 240; true # /w/ turn-1'], { detached: true, stdio: 'ignore' });
  t.after(() => process.kill(-hangs.pid, 'SIGKILL'));
  for (const [kind, take, release, priority] of [
    ['l', 'TAKE_TURN', 'RELEASE_TURN', ''],
    ['m', 'HOLD_TURNS', 'RELEASE_HOLD', ''],
    ['g', 'TAKE_TURN', 'RELEASE_TURN', '1'],
  ]) {
    const ticket = path.join(line, `0000000001-${hangs.pid}-${kind}`);
    fs.mkdirSync(line, { recursive: true });
    fs.writeFileSync(ticket, `${hangs.pid} here normal a\n`);
    const ask = looks =>
      ran('sh', ['-c', `. ${JSON.stringify(TURNS)}; trap "$${release}" EXIT; eval "$${take}"`], {
        encoding: 'utf8',
        env: {
          ...process.env,
          HOME: home,
          RUNNER_WORK_DIR: 'w',
          RUNNER_REPO: '/lanes/b',
          RUNNER_PRIORITY: priority,
          RUNNER_TURN_POLL: '0.05',
          RUNNER_TURN_STANDS: '4',
          RUNNER_TURN_TRIES: String(looks),
          RUNNER_LINE_WAIT: String(2 * looks),
        },
      });
    assert.equal((await ask(2)).status, 1, `${kind}: not at its first looks`);
    assert.ok(fs.existsSync(ticket));
    const standing = `. ${JSON.stringify(TURNS)}; eval "$STANDING"`;
    const free = await ran('sh', ['-c', standing], { encoding: 'utf8', env: { ...process.env, HOME: home, RUNNER_WORK_DIR: 'w' } });
    assert.match(free.stdout, new RegExp(`^${path.basename(ticket)}( a)?\n$`), 'STANDING names it: a turn is free for it');
    const { status, stdout, stderr } = await ask(40);
    assert.equal(status, 0, `${kind}: ${stdout}${stderr}`);
    assert.ok(!fs.existsSync(ticket));
  }
});

test('turns.sh: a lane’s run waits for as long as the line moves; one that stands is given up by name, and told', async t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-moves-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const work = path.join(home, 'w');
  fs.mkdirSync(work);
  const holders = Array.from({ length: 12 }, () =>
    spawn('sh', ['-c', '/bin/sleep 240; true # /w/ turn-1'], { detached: true, stdio: 'ignore' }),
  );
  t.after(() => holders.forEach(holder => killGroup(holder.pid)));
  const env = { ...process.env, HOME: home, RUNNER_WORK_DIR: 'w', RUNNER_LANE: 'waits', RUNNER_TURN_POLL: '0.1' };
  const asks = (script, more = {}) => ran('sh', ['-c', `. ${JSON.stringify(TURNS)}; ${script}`], { env: { ...env, ...more } });
  const looks = { RUNNER_TURN_TRIES: '12', RUNNER_LINE_WAIT: '24' };
  for (const [turns, take, release] of [
    [['turn-1', 'turn-2', 'turn-3'], 'TAKE_TURN', 'RELEASE_TURN'],
    [['turn-held'], 'HOLD_TURNS', 'RELEASE_HOLD'],
  ]) {
    const held = (holder, name) =>
      turns.forEach(turn => {
        fs.mkdirSync(path.join(work, turn), { recursive: true });
        fs.writeFileSync(path.join(work, `${turn}.pid`), `${holder.pid} here normal ${name}\n`);
      });
    const free = () =>
      turns.forEach(turn => {
        fs.rmSync(path.join(work, `${turn}.pid`));
        fs.rmdirSync(path.join(work, turn));
      });
    held(holders[0], 'lane-0');
    const run = asks(`trap "$${release}" EXIT; eval "$${take}"; echo got`, looks);
    // for many more looks than a line may stand
    for (const [i, holder] of holders.entries()) {
      held(holder, `lane-${i}`);
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    free();
    const moved = await run;
    assert.match(moved.stdout, /got/, `${take}: ${moved.stdout}${moved.stderr}`);
    held(holders[0], 'stands-there');
    const stood = await asks(`trap "$${release}" EXIT; eval "$${take}"; echo got`, looks);
    assert.equal(stood.status, 1);
    assert.match(stood.stdout, /the second Mac's line has stood for twenty minutes, with stands-there/);
    // what the host says of it, while a run waits
    assert.equal((await asks('eval "$STOOD"')).stdout, '');
    fs.mkdirSync(path.join(work, 'turn-wait'), { recursive: true });
    const ticket = path.join(work, 'turn-wait', `0000000001-${holders[1].pid}-l`);
    fs.writeFileSync(ticket, `${holders[1].pid} here normal b\n`);
    const old = Date.now() / 1000 - 1500;
    for (const turn of turns) fs.utimesSync(path.join(work, `${turn}.pid`), old, old);
    assert.match((await asks('eval "$STOOD"')).stdout, /^150\d stands-there\n$/);
    fs.rmSync(ticket);
    free();
    fs.rmSync(path.join(work, 'turn-batch'), { force: true });
  }
});

test('turns.sh: the looks’ time after a row is theirs, those that wait on another Mac too, and no more come than there are turns', async t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-looks-time-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const work = path.join(home, 'w'),
    waits = path.join(work, 'turn-wait'),
    comes = path.join(work, 'turn-comes');
  fs.mkdirSync(waits, { recursive: true });
  const waiting = Array.from({ length: 3 }, () =>
    spawn('sh', ['-c', '/bin/sleep 240; true # /w/ turn-1'], { detached: true, stdio: 'ignore' }),
  );
  t.after(() => waiting.forEach(child => killGroup(child.pid)));
  for (const { pid } of waiting) fs.writeFileSync(path.join(waits, `0000000001-${pid}-m`), `${pid} here normal m\n`);
  const env = { ...process.env, HOME: home, RUNNER_WORK_DIR: 'w', RUNNER_TURN_POLL: '0.1', RUNNER_TURN_TRIES: '20', RUNNER_LINE_WAIT: '4' };
  const asks = script => ran('sh', ['-c', `. ${JSON.stringify(TURNS)}; ${script}`], { env });
  const room = async () => (await asks('eval "$ASK_ROOM"')).stdout.trim();
  const now = Math.floor(Date.now() / 1000);
  const batch = (from, to) => fs.writeFileSync(path.join(work, 'turn-batch'), `${now - 900} 3 ${from} ${to}\n`);
  batch(0, 0);
  assert.equal(await room(), '3', 'measurements that wait fill the Mac for a look that may run on either');
  batch(now - 1, now + 600);
  assert.deepEqual([await room(), await room(), await room(), await room()], ['0', '1', '2', '3']);
  assert.equal(fs.readdirSync(comes).length, 3, 'a fourth is not let come');
  // one that has come stands in the line, and is on its way no longer
  assert.match((await asks('eval "$ASK_ROOM"; eval "$TAKE_TURN"; echo "turn $TURN"')).stdout, /^3\nturn 1$/m);
  for (const name of fs.readdirSync(comes)) fs.rmSync(path.join(comes, name));
  const came = await asks('eval "$ASK_ROOM"; ls ~/w/turn-comes; eval "$TAKE_TURN"; echo "left $(ls ~/w/turn-comes)"');
  assert.match(came.stdout, /^0\n\S+-l\nleft $/m);
  // no measurement takes the Mac in that time while looks ask from elsewhere; once none does, the next one may
  for (const name of fs.readdirSync(waits)) fs.rmSync(path.join(waits, name));
  const hold = () => asks('trap "$RELEASE_HOLD" EXIT; eval "$HOLD_TURNS"; echo held');
  await room();
  for (const name of fs.readdirSync(comes)) fs.rmSync(path.join(comes, name));
  assert.equal((await hold()).status, 1);
  const old = Date.now() / 1000 - 300;
  fs.utimesSync(path.join(work, 'turn-asks'), old, old);
  assert.match((await hold()).stdout, /^held$/m);
  // the longest wait of the next measurement: until the looks' time is over, though earlier looks wait and others go on asking
  const look = path.join(waits, `0000000001-${waiting[0].pid}-l`);
  fs.mkdirSync(waits, { recursive: true });
  fs.writeFileSync(look, `${waiting[0].pid} here normal a\n`);
  const until = Math.floor(Date.now() / 1000) + 5;
  batch(until - 10, until);
  await room();
  env.RUNNER_LINE_WAIT = '60';
  const [held, , , ends] = await hold().then(({ stdout }) => {
    assert.match(stdout, /^held$/m);
    return [Date.now() / 1000, ...fs.readFileSync(path.join(work, 'turn-batch'), 'utf8').split(' ')];
  });
  assert.ok(held >= until, 'not in the looks’ time');
  assert.ok(fs.existsSync(look), 'and before the look that waits');
  // the longest wait of the next look: the row, here the one that measured, may be followed by another for twenty seconds
  assert.ok(+ends > 0 && +ends <= Math.ceil(held) + 20, 'the row has an end');
});

test('turns.sh: runs of a kind go in the order they asked: a look that waits runs between two measurements, an older gate first', async t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-turn-order-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const work = path.join(home, 'w'),
    log = path.join(home, 'order');
  fs.mkdirSync(work);
  const env = { ...process.env, HOME: home, RUNNER_WORK_DIR: 'w', RUNNER_TURN_POLL: '0.1', RUNNER_GATE_TURNS: '1' };
  // each run notes its name once it has its turn, and keeps the turn until a file of that name is there
  const run = (label, take, release, since, more = {}) => {
    const script = `. ${JSON.stringify(TURNS)}; trap "$${release}" EXIT; eval "$${take}"; echo ${label} >>"${log}"; until [ -e "${home}/${label}" ]; do sleep 0.05; done`;
    const child = spawn('sh', ['-c', script], { env: { ...env, RUNNER_SINCE: String(since), ...more }, stdio: 'ignore' });
    t.after(() => child.kill('SIGKILL'));
    return waitExit(child);
  };
  const order = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n') : []);
  const waiting = () => (fs.existsSync(path.join(work, 'turn-wait')) ? fs.readdirSync(path.join(work, 'turn-wait')).length : 0);
  const finish = label => fs.writeFileSync(path.join(home, label), '');
  const ran = n => waitFor(() => order().length === n, `run ${n}`);
  env.RUNNER_BATCH_SECONDS = '0'; // no measurement right behind another: a row has a test of its own, below
  const measures = [run('measure-1', 'HOLD_TURNS', 'RELEASE_HOLD', 1)];
  await ran(1);
  measures.push(run('measure-2', 'HOLD_TURNS', 'RELEASE_HOLD', 3), run('look', 'TAKE_TURN', 'RELEASE_TURN', 2));
  await waitFor(() => waiting() === 2, 'a look and a measurement waiting');
  finish('measure-1');
  await ran(2);
  finish('look');
  await ran(3);
  finish('measure-2');
  await Promise.all(measures);
  // two gates' runs behind a third: the one handed back first goes first
  const gate = { RUNNER_PRIORITY: '1' };
  const gates = [run('gate-1', 'TAKE_TURN', 'RELEASE_TURN', 1, gate)];
  await ran(4);
  gates.push(run('gate-3', 'TAKE_TURN', 'RELEASE_TURN', 3, gate), run('gate-2', 'TAKE_TURN', 'RELEASE_TURN', 2, gate));
  await waitFor(() => waiting() === 2, 'two gates waiting');
  finish('gate-1');
  await ran(5);
  finish('gate-2');
  await ran(6);
  finish('gate-3');
  await Promise.all(gates);
  // a measurement that keeps its place behind another holds up no gate's run, and takes the Mac only once the gate has ended
  const kept = [run('measure-3', 'HOLD_TURNS', 'RELEASE_HOLD', 2)];
  await ran(7);
  kept.push(run('measure-4', 'HOLD_TURNS', 'RELEASE_HOLD', 1, { RUNNER_HOLD_WAIT: '2', RUNNER_LINE_WAIT: '600' }));
  await waitFor(() => waiting() === 1, 'the second measurement waiting');
  kept.push(run('gate-4', 'TAKE_TURN', 'RELEASE_TURN', 3, gate));
  await ran(8);
  finish('measure-3');
  await waitFor(() => !fs.existsSync(path.join(work, 'turn-held')), 'the first measurement to end');
  await new Promise(resolve => setTimeout(resolve, 3000)); // longer than it may hold
  assert.ok(!fs.existsSync(path.join(work, 'turn-held')), 'it holds nothing beside a gate');
  assert.equal(waiting(), 1, 'and keeps its place');
  finish('gate-4');
  await ran(9);
  finish('measure-4');
  await Promise.all(kept);
  assert.deepEqual(order(), ['measure-1', 'look', 'measure-2', 'gate-1', 'gate-2', 'gate-3', 'measure-3', 'gate-4', 'measure-4']);
  assert.deepEqual(fs.readdirSync(work), ['turn-batch']);
});

test('turns.sh: measurements that wait follow one at work in a row, then the looks have the Mac for as long', async t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-turn-row-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const work = path.join(home, 'w');
  fs.mkdirSync(work);
  const env = { ...process.env, HOME: home, RUNNER_WORK_DIR: 'w', RUNNER_TURN_POLL: '0.1', RUNNER_PRIORITY: '', RUNNER_TURN_TRIES: '9999' };
  // each says when it has the Mac; the first of a list keeps it until all the others wait, and each a second longer
  const order = async (runs, more = {}) => {
    const [log, all] = ['log', 'all'].map(name => path.join(home, `${name}-${runs[0]}`));
    const line = path.join(work, 'turn-wait');
    const waiting = () => (fs.existsSync(line) ? fs.readdirSync(line).length : 0);
    const said = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n') : []);
    const started = [];
    for (const [at, name] of runs.entries()) {
      const [take, release] = name.startsWith('look') ? ['TAKE_TURN', 'RELEASE_TURN'] : ['HOLD_TURNS', 'RELEASE_HOLD'];
      const script = `. ${JSON.stringify(TURNS)}; trap "$${release}" EXIT; eval "$${take}"; echo ${name} >>"${log}"; until [ -e "${all}" ]; do sleep 0.1; done; sleep 1`;
      const child = spawn('sh', ['-c', script], {
        env: { ...env, RUNNER_LANE: name, RUNNER_SINCE: String(at + 1), ...more },
        stdio: 'ignore',
      });
      t.after(() => child.kill('SIGKILL'));
      started.push(waitExit(child));
      await waitFor(() => (at ? waiting() === at : said().length === 1), `${name} has asked`);
    }
    fs.writeFileSync(all, '');
    await Promise.all(started);
    return said();
  };
  const row = await order(['first', 'look-1', 'look-2', 'second', 'third', 'fourth'], { RUNNER_BATCH_SECONDS: '120' });
  assert.deepEqual(row.slice(0, 4), ['first', 'second', 'third', 'fourth'], 'in a row, before looks that asked earlier');
  assert.deepEqual(row.slice(4).sort(), ['look-1', 'look-2']);
  // one that ends when the row's time is over is its last
  assert.deepEqual(await order(['sixth', 'look-4', 'seventh'], { RUNNER_BATCH_SECONDS: '0' }), ['sixth', 'look-4', 'seventh']);
  // a look has the time to see that it may go, however short the row was, and whether one could still have joined it
  const batch = () => fs.readFileSync(path.join(work, 'turn-batch'), 'utf8').split(' ').map(Number);
  for (const [seconds, joins] of Object.entries({ 0: 0, 120: 20 })) {
    await order([`alone-${seconds}`], { RUNNER_BATCH_SECONDS: seconds });
    const [, , row, looks] = batch();
    assert.equal(looks - row, 60);
    assert.ok(Math.abs(Date.now() / 1000 + joins - row) < 10);
  }
});

test('turns.sh: a lane with a look at work is passed by one with none, and leaves the last turn to the others', async t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-turn-lanes-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const work = path.join(home, 'w'),
    log = path.join(home, 'order');
  fs.mkdirSync(work);
  let asked = 0;
  const looks = [];
  // a look notes its name once it has its turn, and keeps the turn until a file of that name is there
  const look = name => {
    const script = `. ${JSON.stringify(TURNS)}; trap "$RELEASE_TURN" EXIT; eval "$TAKE_TURN"; echo ${name} >>"${log}"; until [ -e "${home}/${name}" ]; do sleep 0.05; done`;
    const env = {
      ...process.env,
      HOME: home,
      RUNNER_WORK_DIR: 'w',
      RUNNER_TURN_POLL: '0.1',
      RUNNER_LANE: name[0],
      RUNNER_SINCE: `${++asked}`,
    };
    const child = spawn(fs.existsSync('/bin/zsh') && name[1] !== '1' ? '/bin/zsh' : 'sh', ['-c', script], { env, stdio: 'ignore' });
    t.after(() => child.kill('SIGKILL'));
    looks.push(waitExit(child));
  };
  const order = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n') : []);
  const finish = name => fs.writeFileSync(path.join(home, name), '');
  const ran = names => waitFor(() => order().join() === names, [], names);
  look('a1');
  await ran('a1');
  look('a2');
  await ran('a1,a2');
  look('a3');
  await waitFor(() => fs.existsSync(path.join(work, 'turn-wait')), [], 'a3 waits');
  await new Promise(resolve => setTimeout(resolve, 500));
  assert.deepEqual(order(), ['a1', 'a2'], 'the last turn is left free');
  look('b1');
  await ran('a1,a2,b1');
  for (const name of ['a1', 'a2', 'a3', 'b1']) finish(name);
  await Promise.all(looks);
  assert.deepEqual(order(), ['a1', 'a2', 'b1', 'a3']);
});

test("remote-yield.cjs: a look that has held its turn for long gives it to another lane's that waits, and asks again behind it", async t => {
  const { root, work, gameTools, run } = fakeM5(t, 'rw-remote-share-');
  const log = path.join(root, 'events.log');
  fs.writeFileSync(log, '');
  const events = () => fs.readFileSync(log, 'utf8').trim().split('\n').join();
  // a run of many views: it offers its turn between two of them until a file named after it is there
  fs.writeFileSync(
    path.join(gameTools, 'views.cjs'),
    `const fs = require('node:fs');
const { yieldRemoteTurn } = require('roamwright/tools/remote-yield.cjs');
const name = process.argv[2];
const say = word => fs.appendFileSync(${JSON.stringify(log)}, name + ':' + word + '\\n');
(async () => {
  say('starts');
  for (const from = Date.now(); !fs.existsSync(${JSON.stringify(root)} + '/' + name) && Date.now() - from < 60_000; ) {
    await new Promise(r => setTimeout(r, 50));
    if ((await yieldRemoteTurn({})).yielded) say('goes on');
  }
})();
`,
  );
  // two turns are held by runs of other lanes that never end here
  for (const key of ['2', '3']) {
    const holder = spawn('sh', ['-c', `sleep 60; true # /rw-work/ turn-${key}`], { detached: true, stdio: 'ignore' });
    t.after(() => killGroup(holder.pid));
    fs.mkdirSync(path.join(work, `turn-${key}`));
    fs.writeFileSync(path.join(work, `turn-${key}.pid`), `${holder.pid} fake-box normal other${key}\n`);
  }
  const look = (name, slot, more = {}) => run(['views.cjs', name], { RUNNER_KIND: 'look', RUNNER_LANE: name, RUNNER_SLOT: slot, ...more });
  const long = look('long', 'lane1', { RUNNER_TURN_LONG: '0.4' });
  await waitFor(() => events() === 'long:starts', long, 'the long look at work');
  const other = look('other', 'lane2', { RUNNER_PORT: '9102' });
  await waitFor(() => events() === 'long:starts,other:starts', other, 'the other look in its place');
  await new Promise(resolve => setTimeout(resolve, 600));
  assert.equal(events(), 'long:starts,other:starts', 'the long one waits for a turn');
  fs.writeFileSync(path.join(root, 'other'), '');
  await waitFor(() => events() === 'long:starts,other:starts,long:goes on', long, 'the long look to go on');
  fs.writeFileSync(path.join(root, 'long'), '');
  assert.equal(await waitExit(long), 0, long.err);
  assert.match(long.err, /yielding remote turn to another lane's look that waits/);
  assert.match(long.err, /waited \d+ s for another lane's look; resuming/);
  assert.ok(!fs.existsSync(path.join(work, 'turn-1')) && !fs.existsSync(path.join(work, 'turn-wait')));
});
