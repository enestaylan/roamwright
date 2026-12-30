'use strict';
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const { waitFor } = require('../test/turn-waits.cjs'); // no place in the line comes from whoever runs these
const TOOLS_DIR = __dirname;

test('turns.sh exports parameterized SWEEP, COUNT and TAKE_TURN snippets for the configured work directory', () => {
  const run = spawnSync(
    'sh',
    [
      '-c',
      'RUNNER_WORK_DIR=sample-work RUNNER_TURN_TRIES=30 . "$1/turns.sh"; printf "%s\\n---\\n%s\\n---\\n%s\\n" "$SWEEP" "$COUNT" "$TAKE_TURN"',
      '--',
      TOOLS_DIR,
    ],
    { encoding: 'utf8' },
  );
  assert.equal(run.status, 0);
  const [sweep, count, take] = run.stdout.split('\n---\n');
  assert.match(sweep, /~\/sample-work/);
  assert.match(count, /~\/sample-work/);
  assert.match(take, /mkdir ~\/sample-work\/turn-1 .*-gt 30 .*no turn came free: the second Mac/);
  assert.doesNotMatch(run.stdout, /roamwright-work/);
});

test('TAKE_TURN takes a free turn with its pid and fails when none comes free', t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-take-turn-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  fs.mkdirSync(path.join(home, 'w'));
  const take = tries =>
    spawnSync(
      'sh',
      ['-c', `RUNNER_WORK_DIR=w RUNNER_TURN_TRIES=${tries} . "$1/turns.sh"; sh -c "$TAKE_TURN; echo turn=\\$TURN"`, '--', TOOLS_DIR],
      {
        encoding: 'utf8',
        env: { ...process.env, HOME: home },
      },
    );
  assert.match(take(1).stdout, /turn=1/);
  assert.ok(fs.existsSync(path.join(home, 'w', 'turn-1.pid')));
  // turn-1's shell above exited, so replace its pid with a live runner shell (turn-2/3 are fresh unowned locks)
  const live1 = spawn('sh', ['-c', 'sleep 30; true # /w/ turn-1'], { detached: true, stdio: 'ignore' });
  t.after(() => {
    try {
      process.kill(-live1.pid, 'SIGKILL');
    } catch {}
  });
  fs.writeFileSync(path.join(home, 'w', 'turn-1.pid'), `${live1.pid} test\n`);
  fs.mkdirSync(path.join(home, 'w', 'turn-2'));
  fs.mkdirSync(path.join(home, 'w', 'turn-3'));
  const none = take(0);
  assert.equal(none.status, 1);
  assert.match(none.stdout, /no turn came free/);
});

test('a measurement holds the Mac: looks go elsewhere or wait uncounted, the hold takes each turn as it frees, and frees only its own', t => {
  // The gate's flights once failed after ten minutes because new looks kept taking each freed turn before a measurement could
  // have all three at once; holding the Mac first lets the running looks end and no new one start.
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-hold-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const w = path.join(home, 'w');
  fs.mkdirSync(w);
  const sh = (script, extra = {}) =>
    spawnSync('sh', ['-c', `RUNNER_WORK_DIR=w ${extra.vars || ''} . "$1/turns.sh"; ${script}`, '--', TOOLS_DIR], {
      encoding: 'utf8',
      env: { ...process.env, HOME: home, RUNNER_TURN_POLL: '0.2' },
      timeout: extra.timeout || 20000,
    });
  // A running look holds turn 2 (its pid is a live runner shell).
  const lookHolder = spawn('sh', ['-c', 'sleep 600; true # /w/ turn-2'], { detached: true, stdio: 'ignore' });
  t.after(() => {
    try {
      process.kill(-lookHolder.pid, 'SIGKILL');
    } catch {}
  });
  fs.mkdirSync(path.join(w, 'turn-2'));
  fs.writeFileSync(path.join(w, 'turn-2.pid'), `${lookHolder.pid} test\n`);
  assert.equal(sh('sh -c "$COUNT"').stdout.trim(), '1');
  // While a measurement holds the Mac, COUNT says all three are taken so a look that may run on either Mac goes to the other.
  const measHolder = spawn('sh', ['-c', 'sleep 600; true # /w/ turn-held'], { detached: true, stdio: 'ignore' });
  t.after(() => {
    try {
      process.kill(-measHolder.pid, 'SIGKILL');
    } catch {}
  });
  fs.mkdirSync(path.join(w, 'turn-held'));
  fs.writeFileSync(path.join(w, 'turn-held.pid'), `${measHolder.pid} test\n`);
  assert.equal(sh('sh -c "$COUNT"').stdout.trim(), '3');
  // A look that must run here waits through the hold without spending its tries (none here): it does not fail early.
  const waiting = sh('exec sh -c "$TAKE_TURN; echo turn=\\$TURN"', { vars: 'RUNNER_TURN_TRIES=0', timeout: 2000 });
  assert.equal(waiting.status, null, 'TAKE_TURN kept waiting while the Mac was held');
  // Another measurement waits its hold's time for it, or keeps its place in the line for as long as it is given.
  const hold = 'trap "$RELEASE_HOLD" EXIT; eval "$HOLD_TURNS"';
  assert.match(sh(hold, { vars: 'RUNNER_HOLD_WAIT=2' }).stdout, /another measurement held the second Mac for the whole wait/);
  assert.equal(sh(hold, { vars: 'RUNNER_HOLD_WAIT=2 RUNNER_LINE_WAIT=600', timeout: 3000 }).status, null, 'the place was lost');
  try {
    process.kill(-measHolder.pid, 'SIGKILL');
  } catch {}
  fs.rmSync(path.join(w, 'turn-held'), { recursive: true });
  fs.rmSync(path.join(w, 'turn-held.pid'));
  // A measurement whose wait runs out frees the hold and the turns it took, never the running look's turn 2.
  const out = sh('trap "$RELEASE_HOLD" EXIT; eval "$HOLD_TURNS"; echo measured', {
    vars: 'RUNNER_HOLD_WAIT=2 RUNNER_LINE_WAIT=60',
    timeout: 120000, // Let the shell finish its wait and release the turns even on a busy Mac.
  });
  assert.equal(out.status, 1);
  assert.match(out.stdout, /did not fall quiet for a measurement .*running looks: +2/);
  assert.ok(!fs.existsSync(path.join(w, 'turn-held')) && !fs.existsSync(path.join(w, 'turn-1')) && !fs.existsSync(path.join(w, 'turn-3')));
  assert.ok(fs.existsSync(path.join(w, 'turn-2')), 'the running look keeps its turn');
  // Once the look ends, the measurement holds the Mac and all three turns with its pid, and lets go of them at its end.
  try {
    process.kill(-lookHolder.pid, 'SIGKILL');
  } catch {}
  fs.rmSync(path.join(w, 'turn-2'), { recursive: true });
  fs.rmSync(path.join(w, 'turn-2.pid'));
  const held = sh('trap "$RELEASE_HOLD" EXIT; eval "$HOLD_TURNS"; ls ~/w | tr "\\n" " "', { vars: 'RUNNER_HOLD_WAIT=2' });
  assert.equal(held.status, 0, held.stdout + held.stderr);
  assert.match(held.stdout, /turn-1 turn-1\.pid turn-2 turn-2\.pid turn-3 turn-3\.pid turn-batch turn-held turn-held\.pid/);
  assert.deepEqual(
    fs.readdirSync(w).filter(name => name !== 'booted'),
    ['turn-batch'],
  );
  // A hold whose measurement died is swept, so it never blocks the Mac.
  fs.mkdirSync(path.join(w, 'turn-held'));
  fs.writeFileSync(path.join(w, 'turn-held.pid'), '999999');
  sh('sh -c "$SWEEP"');
  assert.ok(!fs.existsSync(path.join(w, 'turn-held')));
});

// A work folder whose Mac says what it is told, and shells that hold turns there.
function busyMac(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-suite-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const w = path.join(home, 'w');
  const bin = path.join(home, 'bin');
  for (const folder of [w, bin]) fs.mkdirSync(folder);
  const says = (name, script) => fs.writeFileSync(path.join(bin, name), `#!/bin/sh\n${script}\n`, { mode: 0o755 });
  // a Mac of 24 GB and 10 cores: its idle cores and free memory in %, the MB swapped out, the memory pressure, its load and when it started
  const mac = (idle, free = 60, swapped = 0, pressure = 1, load = 2, booted = 1000) => {
    says('top', `echo "CPU usage: 1.0% user, 1.0% sys, ${idle}.5% idle"`);
    says(
      'sysctl',
      `case "$*" in *level) case "$*" in *pressure*) echo ${pressure} ;; *) echo ${free} ;; esac ;; *memsize) echo ${24 * 2 ** 30} ;;
*swapusage) echo "total = 9216.00M  used = ${swapped}.00M  free = 1.00M" ;; *loadavg) echo "{ ${load}.00 2.00 2.00 }" ;;
*boottime) echo "{ sec = ${booted}, usec = 5 } then" ;; *bootsessionuuid) echo boot-${booted} ;; *) echo 10 ;; esac`,
    );
  };
  mac(60);
  const sh = (script, vars = '', timeout = 120000) =>
    spawnSync('sh', ['-c', `RUNNER_WORK_DIR=w ${vars} . "$1/turns.sh"; ${script}`, '--', TOOLS_DIR], {
      encoding: 'utf8',
      env: { ...process.env, HOME: home, PATH: `${bin}:${process.env.PATH}`, RUNNER_TURN_POLL: '0.2' },
      timeout,
    });
  const holder = name => {
    const run = spawn('sh', ['-c', `sleep 600; true # /w/ turn-${name}`], { detached: true, stdio: 'ignore' });
    t.after(() => {
      try {
        process.kill(-run.pid, 'SIGKILL');
      } catch {}
    });
    fs.mkdirSync(path.join(w, `turn-${name}`));
    fs.writeFileSync(path.join(w, `turn-${name}.pid`), `${run.pid} test normal lane\n`);
    return run.pid;
  };
  const frees = name => {
    fs.rmdirSync(path.join(w, `turn-${name}`));
    fs.rmSync(path.join(w, `turn-${name}.pid`), { force: true });
  };
  return { home, w, mac, says, sh, holder, frees };
}

test("a lane's suite has a place beside the three turns, another beside it while cores are free, and no measurement beside it", t => {
  const { w, mac, sh, holder, frees } = busyMac(t);
  const count = () => sh('sh -c "$SUITE_COUNT"').stdout.trim();
  const take = 'trap "$RELEASE_TURN" EXIT; eval "$TAKE_SUITE"; echo turn=$TURN';
  // the lanes' looks hold all three turns: the suite takes its own place, and gives it back
  for (const turn of [1, 2, 3]) holder(turn);
  assert.equal(count(), '0');
  assert.match(sh(take).stdout, /turn=1s/);
  assert.ok(!fs.existsSync(path.join(w, 'turn-1s')) && !fs.existsSync(path.join(w, 'turn-1s.pid')));
  for (const turn of [1, 2, 3]) frees(turn);
  // beside one at work: not in its first twenty seconds, nor with too few cores free, nor beside a gate
  holder('1s');
  assert.equal(count(), '3');
  const before = new Date(Date.now() - 60_000);
  fs.utimesSync(path.join(w, 'turn-1s.pid'), before, before);
  assert.equal(count(), '1');
  assert.match(sh(take).stdout, /turn=2s/);
  mac(30);
  assert.equal(count(), '3');
  mac(60);
  fs.mkdirSync(path.join(w, 'turn-gate'));
  fs.writeFileSync(path.join(w, 'turn-gate/one'), `${process.pid} test\n`);
  assert.equal(count(), '3');
  fs.rmSync(path.join(w, 'turn-gate'), { recursive: true });
  // a look goes on beside it and takes none of its room; a measurement, a lane's or a gate's, does not begin
  assert.equal(sh('sh -c "$COUNT"').stdout.trim(), '0');
  const hold = 'trap "$RELEASE_HOLD" EXIT; eval "$HOLD_TURNS"; echo measured';
  assert.doesNotMatch(sh(hold, 'RUNNER_LINE_WAIT=4').stdout, /measured/);
  assert.match(sh(hold, 'RUNNER_PRIORITY=1 RUNNER_HOLD_WAIT=4').stdout, /did not fall quiet/);
  assert.ok(!fs.existsSync(path.join(w, 'turn-held')) && fs.existsSync(path.join(w, 'turn-1s')), 'the suite keeps its place');
  frees('1s');
  assert.match(sh(hold).stdout, /measured/);
  // no suite begins while a measurement holds the Mac
  fs.rmSync(path.join(w, 'turn-batch'), { force: true });
  holder('held');
  assert.equal(count(), '3');
  assert.equal(sh(take, '', 2000).status, null, 'it waits');
  frees('held');
  // one that died is swept
  fs.mkdirSync(path.join(w, 'turn-2s'));
  fs.writeFileSync(path.join(w, 'turn-2s.pid'), '999999 test normal lane\n');
  sh('sh -c "$SWEEP"');
  assert.ok(!fs.existsSync(path.join(w, 'turn-2s')));
});

test('a fourth and a fifth look start while cores are free, none beside a gate, and a measurement waits for them', t => {
  const { w, mac, sh, holder, frees } = busyMac(t);
  const vars = 'RUNNER_LOOKS_MOST=5';
  const count = () => sh('sh -c "$COUNT"', vars).stdout.trim();
  const take = 'trap "$RELEASE_TURN" EXIT; eval "$TAKE_TURN"; echo turn=$TURN';
  for (const turn of [1, 2, 3]) holder(turn);
  for (const look of [4, 5]) {
    assert.equal(count(), '2');
    assert.match(sh(take, vars).stdout, new RegExp(`turn=${look}`));
    assert.ok(!fs.existsSync(path.join(w, `turn-${look}`)), 'it gives its turn back');
    assert.equal(sh('sh -c "$COUNT"').stdout.trim(), '3', 'three where no more is asked for');
    mac(19);
    assert.equal(count(), '3');
    mac(60);
    holder('g1');
    assert.equal(count(), '3', 'a gate has a run there');
    frees('g1');
    holder(look);
  }
  assert.equal(count(), '3', 'a sixth');
  const hold = 'trap "$RELEASE_HOLD" EXIT; eval "$HOLD_TURNS"; echo measured';
  for (const turn of [1, 2, 3, 4]) frees(turn);
  assert.match(sh(hold, `${vars} RUNNER_HOLD_WAIT=4`).stdout, /did not fall quiet/);
  frees(5);
  assert.match(sh(hold, vars).stdout, /measured/);
  assert.deepEqual(
    fs.readdirSync(w).filter(name => /^turn-\d/.test(name)),
    [],
  );
});

test('nothing starts without room in memory: what comes first on that Mac, what is swapped out and what has just begun are counted, and the wait is no fault', async t => {
  const { home, w, mac, says, sh, holder } = busyMac(t);
  const vars = `RUNNER_FLOOR_KEEP=3072 RUNNER_FLOOR_NEEDS="look=4096 small=1024" RUNNER_FLOOR_RESPECT=guest RUNNER_FLOOR_MOST="cat ${home}/most"`;
  const kind = (name, more = '') => `${vars} RUNNER_FLOOR_KIND=${name} ${more}`;
  const count = (name = 'look', more = '') => sh('sh -c "$COUNT"', kind(name, more)).stdout.trim();
  const holds = (guest, most) => {
    says('ps', `case "$*" in *rss=,comm=*) echo "${guest * 1024} /x/guest" ;; *) exec /bin/ps "$@" ;; esac`);
    fs.writeFileSync(path.join(home, 'most'), String(most));
  };
  // 12 GB free, 3 never given out, 6 of the guest's own of which it holds 4: 7 are left, and 3 once it is given 10, the next time asked
  holds(4096, 6144);
  mac(60, 50);
  assert.equal(count(), '0');
  holds(4096, 10240);
  assert.deepEqual([count(), count('small'), count('look', 'RUNNER_PRIORITY=1')], ['4', '0', '4'], 'a gate asks too');
  assert.match(sh('sh -c "$FLOOR_SAYS"', kind('look')).stdout, /^no room: 12\.0 GB free, 6\.0 of them owed/);
  // what is swapped out comes back too, and is most of what the guest does not hold: the greater counts, not both
  holds(4096, 6144);
  mac(60, 50, 5120);
  assert.equal(count(), '0');
  mac(60, 50, 5130);
  assert.equal(count(), '4');
  mac(60, 90, 0, 2);
  assert.equal(count('small'), '4', 'under pressure nothing starts');
  // two at once with room for one: the other waits past its tries, says why once, and then goes on
  mac(60, 50);
  const take = 'trap "$RELEASE_TURN" EXIT; eval "$TAKE_TURN; $FLOOR_TAKE"; echo began; until [ -e ~/ends ]; do sleep 0.1; done';
  const runs = [1, 2].map(() => {
    const run = { said: '' };
    run.child = spawn(
      'sh',
      ['-c', `RUNNER_WORK_DIR=w ${kind('look', 'RUNNER_TURN_TRIES=2')} . "$1/turns.sh"; ${take} # /w/`, '--', TOOLS_DIR],
      {
        env: { ...process.env, HOME: home, PATH: `${path.join(home, 'bin')}:${process.env.PATH}`, RUNNER_TURN_POLL: '0.2' },
      },
    );
    for (const stream of ['stdout', 'stderr']) run.child[stream].on('data', text => (run.said += text));
    t.after(() => run.child.kill('SIGKILL'));
    return run;
  });
  const began = () => runs.filter(({ said }) => /began/.test(said)).length;
  await waitFor(() => began() === 1 && runs.some(({ said }) => /waiting for room/.test(said)), 'one of the two runs to begin');
  await new Promise(resolve => setTimeout(resolve, 1500));
  assert.equal(began(), 1);
  assert.equal(count('small'), '4', 'one that asks later does not pass it');
  const elsewhere = sh('trap "$RELEASE_TURN" EXIT; eval "$FLOOR_TAKE"', kind('look', 'RUNNER_FLOOR_WAIT=1'));
  assert.equal(elsewhere.status, 75, 'one that may go elsewhere does');
  fs.writeFileSync(path.join(home, 'ends'), '');
  await waitFor(() => began() === 2, 'the other to begin');
  await waitFor(() => runs.every(({ child }) => child.exitCode === 0), 'both to end');
  assert.equal(
    runs
      .map(({ said }) => said)
      .join('')
      .split('waiting for room').length,
    2,
    'said once',
  );
  assert.deepEqual(
    [...fs.readdirSync(path.join(w, 'turn-floor')), ...fs.readdirSync(path.join(w, 'turn-short'))],
    [],
    'nothing is left of them',
  );
  // one at work for half a minute shows in what is free
  const at = path.join(w, 'turn-floor', String(holder(1)));
  fs.writeFileSync(at, `${path.basename(at)} test normal 4096 look lane\n`);
  assert.equal(count(), '4');
  const before = new Date(Date.now() - 31_000);
  fs.utimesSync(at, before, before);
  assert.equal(count(), '1');
});

test('after a start of that Mac what was left there is swept, and runs begin one at a time then and under a load above twice its cores', t => {
  const { w, mac, sh, holder } = busyMac(t);
  const vars = 'RUNNER_FLOOR_KEEP=3072 RUNNER_FLOOR_NEEDS="look=1024" RUNNER_FLOOR_KIND=look';
  const says = () => sh('sh -c "$FLOOR_SAYS"', vars).stdout;
  const now = Math.floor(Date.now() / 1000); // Whole seconds, like date +%s in the shell.
  // two turns of before the start, whose numbers living processes have now, and one of after it
  for (const name of [1, 2, 'g1']) holder(name);
  const before = new Date((now - 900) * 1000);
  for (const name of ['turn-1', 'turn-1.pid', 'turn-g1', 'turn-g1.pid']) fs.utimesSync(path.join(w, name), before, before);
  const turns = () => fs.readdirSync(w).filter(name => name.startsWith('turn-'));
  mac(60, 60, 0, 1, 2, now - 300);
  sh('eval "$SWEEP"', vars);
  assert.deepEqual(turns(), ['turn-2', 'turn-2.pid']);
  fs.utimesSync(path.join(w, 'turn-2.pid'), before, before);
  sh('eval "$SWEEP"', vars);
  assert.deepEqual(turns(), ['turn-2', 'turn-2.pid'], 'once for each start');
  // nobody began just now: there is room; with one that did there is none, small as it is, until the Mac has settled
  assert.match(says(), /^room: restarted 5 min ago, .*one at a time \(it has just started\)$/m);
  fs.mkdirSync(path.join(w, 'turn-floor'));
  const claim = path.join(w, 'turn-floor/77');
  fs.writeFileSync(claim, '77 test normal 10 small lane\nbegun\n');
  assert.match(says(), /^no room: /);
  mac(60, 60, 0, 1, 2, now - 3600);
  assert.match(says(), /^room: \d/);
  mac(60, 60, 0, 1, 21, now - 3600);
  assert.match(says(), /^no room: .*load 21 on 10 cores/);
  const older = new Date(Date.now() - 31_000);
  fs.utimesSync(claim, older, older);
  assert.match(says(), /^room: /);
});

test('while runs are at work a watch ends the youngest when memory runs short, a gate’s last, and nothing else', async t => {
  const { home, w, mac } = busyMac(t);
  const run = (name, more = '') => {
    const at = { said: '' };
    at.child = spawn(
      'sh',
      [
        '-c',
        `RUNNER_WORK_DIR=w RUNNER_FLOOR_KEEP=3072 RUNNER_FLOOR_NEEDS="look=100" RUNNER_FLOOR_KIND=look RUNNER_FLOOR_WATCH=0.2 RUNNER_WATCH_POLL=0.2 ${more} . "$1/turns.sh"
        export WATCH_PARENT FLOOR_TAKE FLOOR_ENDED RELEASE_TURN STOP_WATCH
        exec "$2" -c 'trap "trap \\"\\" HUP INT TERM; $STOP_WATCH; $RELEASE_TURN; $FLOOR_ENDED" EXIT; trap "exit 143" TERM; eval "$WATCH_PARENT"; eval "$FLOOR_TAKE"; echo began; sleep 300; exit 1 # /w/ ${name}'`,
        '--',
        TOOLS_DIR,
        fs.existsSync('/bin/zsh') ? '/bin/zsh' : 'sh', // a Mac's own shell, which runs what is sent there
      ],
      {
        env: { ...process.env, HOME: home, PATH: `${path.join(home, 'bin')}:${process.env.PATH}`, RUNNER_TURN_POLL: '0.2' },
        detached: true,
      },
    );
    for (const stream of ['stdout', 'stderr']) at.child[stream].on('data', text => (at.said += text));
    t.after(() => {
      try {
        process.kill(-at.child.pid, 'SIGKILL');
      } catch {}
    });
    return waitFor(() => /began/.test(at.said), `${name} to begin`).then(() => at);
  };
  const watch = () => (fs.existsSync(path.join(w, 'turn-watch')) ? +fs.readFileSync(path.join(w, 'turn-watch'), 'utf8') : 0);
  const older = await run('older');
  await new Promise(resolve => setTimeout(resolve, 1100)); // begun in another second
  const younger = await run('younger');
  await new Promise(resolve => setTimeout(resolve, 1100));
  const gate = await run('gate', 'RUNNER_PRIORITY=1');
  await waitFor(watch, 'the watch');
  const pid = watch();
  const over = () => [older, younger, gate].map(({ child }) => child.exitCode);
  await new Promise(resolve => setTimeout(resolve, 1000));
  assert.deepEqual(over(), [null, null, null], 'nobody is ended while there is room');
  mac(60, 10);
  await waitFor(() => younger.child.exitCode !== null, 'the youngest of a lane to end');
  mac(60, 60);
  assert.deepEqual(over(), [null, 75, null]);
  assert.match(younger.said, /memory ran short \(2\.4 GB free\) on the second Mac: this run, the last begun, is ended/);
  assert.equal(watch(), pid, 'one watch for all');
  mac(60, 60, 0, 4);
  await waitFor(() => over().every(code => code === 75), 'the others to end under critical pressure');
  await waitFor(() => !watch(), 'the watch to end with the last');
  await waitFor(() => spawnSync('ps', ['-p', String(pid)]).status !== 0, 'its process to end');
});

test('RUNNER_PRIORITY takes a gate turn at once though the lanes hold all three, a priority measurement goes ahead of waiting normal callers, and dead priority tickets are swept', async t => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-prio-turn-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const w = path.join(home, 'w');
  const log = path.join(home, 'order');
  fs.mkdirSync(w);
  // Fill the lanes' three turns with live runner-shell holders.
  const holders = [1, 2, 3].map(n => {
    const p = spawn('sh', ['-c', `sleep 30; true # /w/ turn-${n}`], { detached: true, stdio: 'ignore' });
    t.after(() => {
      try {
        process.kill(-p.pid, 'SIGKILL');
      } catch {}
    });
    fs.mkdirSync(path.join(w, `turn-${n}`));
    fs.writeFileSync(path.join(w, `turn-${n}.pid`), `${p.pid} test\n`);
    return p;
  });
  const baseEnv = { ...process.env, HOME: home, RUNNER_WORK_DIR: 'w', RUNNER_TURN_POLL: '0.1', RUNNER_TURN_TRIES: '50' };
  // A priority look takes gate turn g1 at once.
  const look = spawnSync('sh', ['-c', '. "$1/turns.sh"; eval "$TAKE_TURN"; echo got=$TURN; eval "$RELEASE_TURN"', '--', TOOLS_DIR], {
    encoding: 'utf8',
    env: { ...baseEnv, RUNNER_PRIORITY: '1' },
  });
  assert.equal(look.status, 0, look.stdout + look.stderr);
  assert.match(look.stdout, /got=g1/);
  assert.ok(!fs.existsSync(path.join(w, 'turn-g1')), 'RELEASE_TURN frees the gate turn');
  // while a gate's build or tests run there, one look of a lane's at a time: the Mac is full for the next
  const beside = (what, held) => {
    const said = spawnSync(
      'sh',
      [
        '-c',
        `. "$1/turns.sh"; eval "$TAKE_TURN"; RUNNER_PRIORITY= RUNNER_TURN_WHAT= . "$1/turns.sh"; mkdir ~/two; for t in ${held}; do mv ~/w/turn-$t* ~/two; done; eval "$COUNT"; mv ~/two/* ~/w; rmdir ~/two; rm -r ~/w/turn-$TURN*`,
        '--',
        TOOLS_DIR,
      ],
      { encoding: 'utf8', env: { ...baseEnv, RUNNER_PRIORITY: '1', RUNNER_TURN_WHAT: what } },
    );
    return said.stdout.trim();
  };
  assert.equal(beside('', '2 3'), '1');
  assert.equal(beside('make', '2 3'), '3');
  assert.equal(beside('make', '1 2 3'), '0');

  const start = (label, script, extraEnv = {}) =>
    new Promise(resolve => {
      const child = spawn(
        'sh',
        ['-c', `. "$1/turns.sh"; ${script}; echo ${label} >> ${JSON.stringify(log)}; sleep 0.35`, '--', TOOLS_DIR],
        {
          env: { ...baseEnv, ...extraEnv },
        },
      );
      child.on('exit', resolve);
    });
  // A normal look waits for a turn; then a priority measurement registers its ticket and waits for the Mac to fall quiet.
  const normal = start('normal', 'trap "$RELEASE_TURN" EXIT INT TERM; eval "$TAKE_TURN"');
  await new Promise(r => setTimeout(r, 150));
  const prio = start('priority', 'trap "$RELEASE_HOLD" EXIT INT TERM; eval "$HOLD_TURNS"', { RUNNER_PRIORITY: '1' });
  const prioDir = path.join(w, 'turn-priority');
  // Wait for the hold itself, not its ticket: under load the ticket comes well before the hold.
  for (let i = 0; i < 400 && !fs.existsSync(path.join(w, 'turn-held')); i++) {
    await new Promise(r => setTimeout(r, 50));
  }
  assert.ok(fs.existsSync(path.join(w, 'turn-held')), 'the priority measurement holds the Mac');
  // The look may have found the Mac free just before: once it sleeps again, its next try sees the hold.
  const line = path.join(w, 'turn-wait');
  const asked = () => fs.existsSync(line) && fs.readdirSync(line).find(name => name.endsWith('-l'));
  for (let i = 0; i < 400 && !asked(); i++) await new Promise(r => setTimeout(r, 50));
  const [, looks] = asked().split('-');
  const sleeps = () => spawnSync('pgrep', ['-P', looks, '-x', 'sleep']).status === 0;
  for (let i = 0; i < 400 && !sleeps(); i++) await new Promise(r => setTimeout(r, 10));
  // Free the turns: the measurement takes them all and runs before the normal look gets one.
  for (const h of holders) process.kill(-h.pid, 'SIGKILL');
  assert.deepEqual(await Promise.all([normal, prio]), [0, 0]);
  assert.deepEqual(fs.readFileSync(log, 'utf8').trim().split('\n'), ['priority', 'normal']);

  // A dead priority ticket is swept by SWEEP so it never stalls normal callers.
  fs.mkdirSync(path.join(w, 'turn-priority'), { recursive: true });
  fs.writeFileSync(path.join(w, 'turn-priority', '999999'), '999999 test\n');
  const swept = spawnSync('sh', ['-c', '. "$1/turns.sh"; eval "$SWEEP"', '--', TOOLS_DIR], {
    encoding: 'utf8',
    env: baseEnv,
  });
  assert.equal(swept.status, 0);
  assert.match(swept.stderr, /removed a stale .*turn-priority\/999999 left by pid 999999/);
  assert.ok(!fs.existsSync(path.join(w, 'turn-priority', '999999')));
});

test('remote-runner.sh holds the Mac for a measurement with HOLD_TURNS and frees it with RELEASE_HOLD', () => {
  const text = fs.readFileSync(path.join(TOOLS_DIR, 'remote-runner.sh'), 'utf8');
  assert.match(text, /\[ -z "\$HOLDS" \] \|\| \{ TAKE=\$HOLD_TURNS && GIVE=\$RELEASE_HOLD/);
  assert.ok(text.indexOf('$LET_GO $GIVE') < text.indexOf('\n  $TAKE\n'), 'trap set before the wait');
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

test('remote-runner.sh says which step failed before its tool starts, so no check log is ever empty', () => {
  const text = fs.readFileSync(path.join(TOOLS_DIR, 'remote-runner.sh'), 'utf8');
  const start = text.indexOf('send_build "$REPO" "$WORK"');
  const started = text.indexOf('load \\$(sysctl -n vm.loadavg)');
  assert.ok(start > 0 && started > start, 'the steps before the host line are where they were');
  const before = text.slice(start, started);
  assert.doesNotMatch(before, /\|\| exit 1/, 'a step there exits only through step_failed, which names it');
  assert.match(before, /writing the site here/);
  assert.doesNotMatch(
    before,
    /SITE_SCRIPT" "\$REPO\/index\.html" "\$SITE\/\$SITE_SUBDIR" >\/dev\/null 2>&1/,
    "the site writer's error is kept",
  );
});

test('remote-runner.sh sends a site already written as it is, its sidecars left out, and writes none itself', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-site-dir-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const calls = path.join(root, 'calls');
  const put = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text, { mode: 0o755 });
  };
  put('bin/ssh', '#!/bin/sh\nexit 0\n');
  put('bin/rsync', `#!/bin/sh\necho "$*" >>"${calls}"\n`);
  put('world/index.html', 'page');
  put('world/scripts/site.mjs', `import fs from 'node:fs';\nfs.appendFileSync(${JSON.stringify(calls)}, 'site written\\n');\n`);
  for (const file of ['scripts/serve.py', 'tools/turns.sh', 'tools/servers.sh']) put(`world/node_modules/roamwright/${file}`, '');
  put('world/vendor/three/three.js', '');
  put('site/world/index.html', 'page');
  put('tools/look.cjs', '');
  const run = extra =>
    spawnSync('sh', [path.join(TOOLS_DIR, 'remote-runner.sh'), '--site', 'look.cjs'], {
      encoding: 'utf8',
      timeout: 30000,
      env: {
        ...process.env,
        PATH: `${path.join(root, 'bin')}:${process.env.PATH}`,
        RUNNER_TOOLS_DIR: path.join(root, 'tools'),
        RUNNER_REPO: path.join(root, 'world'),
        RUNNER_HOST: 'other-mac',
        RUNNER_SLOT: 'demo',
        RUNNER_THERE: '1',
        ...extra,
      },
    });
  const said = run({ RUNNER_SITE_DIR: path.join(root, 'site') });
  const sent = fs.readFileSync(calls, 'utf8');
  assert.match(
    sent,
    /--exclude=\*\.br --exclude=\*\.gz \S+\/site\/world\/ other-mac:\S*demo\/serve\/world\/$/m,
    said.stdout + said.stderr + sent,
  );
  assert.doesNotMatch(sent, /site written/);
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

test('remote-runner serves both local builds on their own ports and reports a server that exits before listening', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-local-servers-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const tools = path.join(root, 'tools'),
    second = path.join(root, 'second');
  fs.mkdirSync(tools);
  for (const [folder, page] of [
    [root, 'candidate'],
    [second, 'control'],
  ]) {
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, 'index.html'), page);
    fs.symlinkSync(path.resolve(TOOLS_DIR, '..'), path.join(folder, 'roamwright'), 'dir');
  }
  fs.writeFileSync(
    path.join(tools, 'probe.cjs'),
    `const read = async url => (await fetch(url)).text();
     Promise.all([process.env.ROAMWRIGHT_BASE, process.env.ROAMWRIGHT_BASE2].map(read)).then(pages => console.log(pages.join('/')));`,
  );
  const run = () =>
    spawnSync('sh', [path.join(TOOLS_DIR, 'remote-runner.sh'), 'probe.cjs'], {
      encoding: 'utf8',
      env: {
        ...process.env,
        TMPDIR: root,
        RUNNER_TOOLS_DIR: tools,
        RUNNER_REPO: root,
        RUNNER_REPO2: second,
        RUNNER_MAIN_CHECKOUT: root,
        RUNNER_TURN_HERE: 'test-turn',
        RUNNER_KIND: 'look',
        RUNNER_HERE: '1',
        RUNNER_THERE: '',
        RUNNER_HOST: '',
        ROAMWRIGHT_SHELL: process.execPath,
        SERVE_CERTIFICATE: 'missing.crt',
        SERVE_ALIAS: '/=second',
      },
    });
  const served = run();
  assert.equal(served.status, 0, served.stderr);
  assert.match(served.stdout, /candidate\/control/);
  fs.mkdirSync(path.join(second, 'scripts'));
  fs.writeFileSync(path.join(second, 'scripts', 'serve.py'), 'raise SystemExit("cannot start control")\n');
  const failed = run();
  assert.equal(failed.status, 2);
  assert.match(failed.stderr, /did not answer because it exited before it was ready[\s\S]*cannot start control/);
  assert.doesNotMatch(failed.stdout, /candidate\/control/);
  assert.ok(!fs.existsSync(path.join(root, 'test-turn')));
});

test('remote-runner waits for the quiet file inside its turn and ignores idle browser PIDs', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-local-runner-'));
  const quiet = path.join(root, 'quiet');
  const turn = path.join(root, 'turn');
  const log = path.join(root, 'calls');
  const bin = path.join(root, 'bin');
  const gameTools = path.join(root, 'game-tools');
  const out = path.join(root, 'out');
  const shell = path.join(root, 'chrome');
  const quote = value => JSON.stringify(value);
  fs.mkdirSync(bin, { recursive: true });
  fs.mkdirSync(gameTools, { recursive: true });
  fs.writeFileSync(path.join(root, 'index.html'), '');
  fs.writeFileSync(path.join(gameTools, 'probe.cjs'), '');
  fs.writeFileSync(shell, '', { mode: 0o755 });
  fs.writeFileSync(quiet, '');
  fs.symlinkSync(path.resolve(TOOLS_DIR, '..'), path.join(root, 'roamwright'), 'dir');
  const stub = (name, text) => fs.writeFileSync(path.join(bin, name), text, { mode: 0o755 });
  stub('curl', '#!/bin/sh\n'); // the stand-in for the page's server answers
  stub('python3', '#!/bin/sh\n[ "$1" = "-" ] && exit 0\necho "Serving Roamwright on port 45678"\nexec /bin/sleep 60\n');
  stub('node', `#!/bin/sh\n[ -d ${quote(turn)} ] && [ ! -e ${quote(quiet)} ] && echo node-ok >>${quote(log)}\nexit 0\n`);
  stub(
    'top',
    `#!/bin/sh\n[ ! -e ${quote(quiet)} ] && echo top-ok >>${quote(log)}\nprintf 'CPU usage: 1.0%% user, 1.0%% sys, 98.0%% idle\\nCPU usage: 1.0%% user, 1.0%% sys, 98.0%% idle\\nCPU usage: 1.0%% user, 1.0%% sys, 98.0%% idle\\n'\n`,
  );
  stub(
    'xcrun',
    `#!/bin/sh\n[ "$4" = "booted" ] && { echo Booted; exit 0; }\n[ "$2" = "shutdown" ] && [ -d ${quote(turn)} ] && [ ! -e ${quote(quiet)} ] && echo shutdown-ok >>${quote(log)}\nexit 0\n`,
  );
  stub('pgrep', '#!/bin/sh\nexit 0\n');
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    TMPDIR: root,
    RUNNER_TOOLS_DIR: gameTools,
    RUNNER_REPO: root,
    RUNNER_MAIN_CHECKOUT: root,
    RUNNER_SLOT: 'test',
    RUNNER_OUT: out,
    RUNNER_QUIET_FILE: quiet,
    RUNNER_TURN_HERE: 'turn',
    ROAMWRIGHT_SHELL: shell,
    RUNNER_KIND: 'measure',
    RUNNER_HERE: '1',
    RUNNER_THERE: '',
  };
  // Run the clearing in parallel with the runner, which must still be waiting for the file.
  const background = spawn('sh', ['-c', `/bin/sleep 0.2; rm -f ${quote(quiet)}`]);
  t.after(() => {
    background.kill();
    fs.rmSync(root, { recursive: true, force: true });
  });
  const run = spawnSync('sh', [path.join(TOOLS_DIR, 'remote-runner.sh'), 'probe.cjs'], { encoding: 'utf8', env });
  assert.equal(run.status, 0, run.stderr);
  assert.match(fs.readFileSync(log, 'utf8'), /shutdown-ok/);
  assert.match(fs.readFileSync(log, 'utf8'), /top-ok/);
  assert.match(fs.readFileSync(log, 'utf8'), /node-ok/);
  assert.ok(!fs.existsSync(turn));
});

test('ios-sim holds the shared turn through capture and backgrounding, then releases it', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-sim-turn-'));
  const repo = path.join(root, 'repo');
  const quiet = path.join(root, 'quiet');
  const turn = path.join(root, 'turn');
  const log = path.join(root, 'calls');
  const bin = path.join(root, 'bin');
  fs.mkdirSync(path.join(repo, 'scripts'), { recursive: true });
  fs.mkdirSync(bin, { recursive: true });
  fs.writeFileSync(path.join(repo, 'index.html'), '');
  fs.writeFileSync(path.join(repo, 'scripts', 'serve.py'), '');
  const quote = value => JSON.stringify(value);
  const stub = (name, text) => fs.writeFileSync(path.join(bin, name), text, { mode: 0o755 });
  stub('sleep', '#!/bin/sh\n/bin/sleep 0.02\n');
  stub('pgrep', '#!/bin/sh\nexit 1\n');
  stub('lsof', '#!/bin/sh\nexit 1\n');
  stub(
    'python3',
    `#!/bin/sh\n[ "$1" = "-" ] && exit 0\nprintf 'GET /?r=location/test&mute&quality=medium \\nGET /app/main.js?x" 200\\n' | tee -a ${quote(log)}\n/bin/sleep 60\n`,
  );
  stub(
    'xcrun',
    `#!/bin/sh\ncase "$*" in
  *"list devices available"*) echo 'iPhone 14 Pro Max (AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA)'; exit 0 ;;
  *"list devices booted"*) echo 'iPhone 14 Pro Max (AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA) Booted'; exit 0 ;;
  *"simctl io"*screenshot*) [ -d ${quote(turn)} ] && [ -e ${quote(quiet)} ] && echo screenshot-locked >>${quote(log)} ;;
  *"com.apple.Preferences"*) [ -d ${quote(turn)} ] && [ -e ${quote(quiet)} ] && echo preferences-locked >>${quote(log)} ;;
esac\nexit 0\n`,
  );
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const run = spawnSync('sh', [path.join(TOOLS_DIR, 'ios-sim.sh'), 'location/test', '1', 'phone', 'medium'], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      TMPDIR: root,
      SIM_REPO: repo,
      SIM_OUT: path.join(root, 'out'),
      SIM_QUIET_FILE: quiet,
      SIM_TURN_HERE: 'turn',
      SIM_PORT: '9876',
      SIM_WAIT: '1',
      SIM_ARRIVE: '5',
    },
  });
  assert.equal(run.status, 0, run.stderr + (fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : 'no call log'));
  const calls = fs.readFileSync(log, 'utf8');
  assert.match(calls, /screenshot-locked/);
  assert.match(calls, /preferences-locked/);
  assert.ok(!fs.existsSync(turn));
  assert.ok(!fs.existsSync(quiet));
});

test('browser waits match process names in ios-sim.sh and phone-guard.py delegates busy waits to the turn queue', () => {
  const simText = fs.readFileSync(path.join(TOOLS_DIR, 'ios-sim.sh'), 'utf8');
  assert.doesNotMatch(simText, /pgrep\s+-\w*f\w*\s+['"]?Google Chrome for Testing/, 'ios-sim.sh');
  assert.match(simText, /pgrep -x 'Google Chrome for Testing'/, 'ios-sim.sh');
  const guardText = fs.readFileSync(path.join(TOOLS_DIR, 'phone-guard.py'), 'utf8');
  assert.doesNotMatch(guardText, /pgrep\s/, 'phone-guard.py must not poll browsers outside turn-queue.sh');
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
  const routes = spawnSync('sh', [guard, 'm1', 'http://localhost:8765/'], {
    encoding: 'utf8',
    env: { ...env, GUARD_ROUTES: 'ridge,delta' },
  });
  assert.equal(routes.stdout.trim(), `1 measure ${root} city-flight.cjs --chrome --guard --routes=ridge,delta http://localhost:8765/`);
  assert.equal(spawnSync('sh', [guard, 'm1', 'https://example.com/'], { env }).status, 2);
  // a gate's flight holds the others itself (hush.cjs) and needs no quiet Mac; anyone else's waits for one
  const smoke = extra => spawnSync('sh', [guard, 'smoke'], { encoding: 'utf8', env: { ...env, TEST_HERE: '1', ...extra } }).stdout.trim();
  assert.equal(smoke({ TURN_PRIORITY: '1' }), `look ${root} city-flight.cjs --chrome --smoke`);
  assert.equal(smoke({ TURN_PRIORITY: '' }), `1 measure ${root} city-flight.cjs --chrome --smoke`);
  // with a reference checkout both builds are served, and the run itself flies a slow route again beside the reference
  const main = path.join(root, 'main');
  fs.mkdirSync(main);
  fs.writeFileSync(path.join(main, 'index.html'), '');
  fs.writeFileSync(fakeRunner, '#!/bin/sh\necho "$TEST_REPO2: $*"\nexit 3\n', { mode: 0o755 });
  const beside = spawnSync('sh', [guard, 'smoke', main], { encoding: 'utf8', env: { ...env, GUARD_ROUTES: 'cove,harbour' } });
  assert.equal(beside.status, 3);
  assert.equal(beside.stdout.trim(), `${main}: city-flight.cjs --chrome --smoke --missed-slack=10 --p99-slack-ms=4 --routes=cove,harbour`);
  assert.equal(spawnSync('sh', [guard, 'bogus'], { env }).status, 2);
});

test('look-guard.sh parses filters and gives what the runner measured to the verdict', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-look-guard-sh-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const tools = path.join(root, 'tools');
  fs.mkdirSync(tools, { recursive: true });
  const fakeRunner = path.join(tools, 'runner.sh');
  fs.writeFileSync(fakeRunner, '#!/bin/sh\necho "RUN:$TEST_KIND:$TEST_BASE2:$*"\n', { mode: 0o755 });
  fs.mkdirSync(path.join(root, 'out'));
  fs.writeFileSync(path.join(root, 'out', 'look.yaml'), 'when: today\nviews:\n  harbour:\n    luma: 0.4\n');
  const look = path.join(TOOLS_DIR, 'look-guard.sh');
  const env = {
    ...process.env,
    LOOK_TOOLS_DIR: tools,
    LOOK_ROOT: root,
    LOOK_OUT: path.join(root, 'out'),
    LOOK_RUNNER: fakeRunner,
    LOOK_RUNNER_PREFIX: 'TEST',
    LOOK_BASELINE: path.join(tools, 'base.yaml'),
  };
  const res = spawnSync('sh', [look, 'compare', 'http://localhost:8788/', '--land=north', '--strict'], { encoding: 'utf8', env });
  assert.equal(res.status, 0, res.stderr);
  const lines = res.stdout.trim().split('\n');
  assert.match(lines[0], /^RUN:look:http:\/\/localhost:8788\/:look-guard\.cjs .* --land=north$/);
  assert.match(lines.at(-1), /^look-guard: baseline kept \(working tree, today\): 1 views/); // there was none yet
  assert.match(fs.readFileSync(path.join(tools, 'base.yaml'), 'utf8'), /updated via `look-guard\.sh keep`/);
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
    '  "added": mod.with_new_places(["location/harbour", "location/cove"], {"location/harbour": 55, "location/fort": 50}, {"location/harbour": {"least": 48, "over100": 1, "over50": 2}, "location/fort": {"least": 52, "over100": 0, "over50": 3}}),',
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
  const [standingAsked, flownAsked, added] = parsed.added;
  assert.deepEqual(added, ['location/cove']);
  assert.equal(standingAsked['location/cove'], 50);
  assert.equal(standingAsked['location/harbour'], 55);
  assert.deepEqual(flownAsked['location/cove'], { least: 48, over100: 1, over50: 3 });
});

test('phone-guard.py --only scopes to named places, --smoke skips flown, and a slow place retries once alone (but not None)', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-phone-guard-retry-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const baseline = path.join(tmp, 'phone-baseline.yaml');
  fs.writeFileSync(
    baseline,
    '# header\npreset: medium\nstanding:\n  location/harbour: 55\n  location/citadel: 55\nflown:\n  location/harbour: { least: 48, over100: 1, over50: 2 }\n  location/citadel: { least: 48, over100: 1, over50: 2 }\n',
  );
  const callsLog = path.join(tmp, 'calls.log');
  const sim = path.join(tmp, 'sim.sh');
  // Mock simulator: first standing call for harbour is slow (40 fps), second standing call is fast (58 fps).
  fs.writeFileSync(
    sim,
    `#!/bin/sh
if [ "$1" = --stop ]; then
  echo "STOP" >> ${JSON.stringify(callsLog)}
  exit 0
fi
printf '%s %s %s %s\\n' "$1" "$2" "$5" "\${SIM_NO_STILLS:-0}" >> ${JSON.stringify(callsLog)}
n=$(grep -c "^$1 .* $5 " ${JSON.stringify(callsLog)} || echo 0)
if [ "$5" = "probe=count" ]; then
  if [ "$n" = 1 ]; then
    echo "LOG note probe at harbour, medium: 40 40 40 frames shown"
  else
    echo "LOG note probe at harbour, medium: 58 58 58 frames shown"
  fi
else
  echo "LOG note probe route"
  echo "LOG note flown leg1: 54 frames a second, 1 stood over 25 ms, 0 over 50, 0 over 100"
fi
`,
    { mode: 0o755 },
  );
  const run = spawnSync(
    'python3',
    [
      path.join(TOOLS_DIR, 'phone-guard.py'),
      '--baseline',
      baseline,
      '--sim',
      sim,
      '--port',
      '18764',
      '--places',
      'location/harbour',
      '--only',
      '--smoke',
      '--no-stop',
    ],
    { encoding: 'utf8' },
  );
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /retrying once alone/);
  assert.match(run.stdout, /every place holds its baseline/);
  const calls = fs.readFileSync(callsLog, 'utf8').trim().split('\n');
  assert.ok(
    calls.every(line => line.startsWith('location/harbour ')),
    'only harbour was measured, not citadel, and --no-stop skipped --stop',
  );
  assert.deepEqual(calls, ['location/harbour 45 probe=count 1', 'location/harbour 45 probe=count 1']);

  // Without --smoke, full mode runs standing (45 s) AND flown (95 s) and calls --stop.
  fs.writeFileSync(callsLog, '');
  const full = spawnSync(
    'python3',
    [path.join(TOOLS_DIR, 'phone-guard.py'), '--baseline', baseline, '--sim', sim, '--places', 'location/harbour', '--only'],
    { encoding: 'utf8' },
  );
  assert.equal(full.status, 0, full.stdout + full.stderr);
  assert.deepEqual(fs.readFileSync(callsLog, 'utf8').trim().split('\n'), [
    'location/harbour 45 probe=count 1',
    'location/harbour 45 probe=count 1',
    'location/harbour 95 probe=route 1',
    'STOP',
  ]);

  // A visit that logs no measure fails after its smoke retries (2) without triggering another solo retry loop.
  fs.writeFileSync(callsLog, '');
  const emptySim = path.join(tmp, 'empty-sim.sh');
  fs.writeFileSync(
    emptySim,
    `#!/bin/sh
[ "$1" = --stop ] && exit 0
printf '%s %s\\n' "$1" "$5" >> ${JSON.stringify(callsLog)}
echo "LOG: 0 errors, 0 warnings, 0 performance problems in this run"
`,
    { mode: 0o755 },
  );
  const emptyRun = spawnSync(
    'python3',
    [
      path.join(TOOLS_DIR, 'phone-guard.py'),
      '--baseline',
      baseline,
      '--sim',
      emptySim,
      '--places',
      'location/harbour',
      '--only',
      '--smoke',
    ],
    { encoding: 'utf8' },
  );
  assert.equal(emptyRun.status, 1, 'missing measure must fail');
  assert.doesNotMatch(emptyRun.stdout, /retrying once alone/, 'None must not trigger solo retry');
  assert.equal(fs.readFileSync(callsLog, 'utf8').trim().split('\n').length, 2, 'smoke retries at most twice when no measure is logged');

  // Verify --budget stops after elapsed time instead of running remaining places.
  fs.writeFileSync(callsLog, '');
  const slowSim = path.join(tmp, 'slow-sim.sh');
  fs.writeFileSync(
    slowSim,
    `#!/bin/sh
[ "$1" = --stop ] && exit 0
printf '%s %s\\n' "$1" "$5" >> ${JSON.stringify(callsLog)}
sleep 1.1
echo "LOG note probe at harbour, medium: 58 58 58 frames shown"
`,
    { mode: 0o755 },
  );
  const budgeted = spawnSync(
    'python3',
    [
      path.join(TOOLS_DIR, 'phone-guard.py'),
      '--baseline',
      baseline,
      '--sim',
      slowSim,
      '--port',
      '18764',
      '--places',
      'location/harbour,location/citadel',
      '--only',
      '--smoke',
      '--budget',
      '1',
    ],
    { encoding: 'utf8' },
  );
  assert.equal(budgeted.status, 0, budgeted.stdout + budgeted.stderr);
  assert.match(budgeted.stdout, /reached 1 s budget/);
  assert.deepEqual(fs.readFileSync(callsLog, 'utf8').trim().split('\n'), ['location/harbour probe=count']);

  // A host still busy after one visit came back inconclusive for it is not visited again: one quiet wait, not one a place.
  fs.writeFileSync(callsLog, '');
  const loudSim = path.join(tmp, 'loud-sim.sh');
  fs.writeFileSync(
    loudSim,
    `#!/bin/sh
[ "$1" = --stop ] && exit 0
printf '%s %s\\n' "$1" "$5" >> ${JSON.stringify(callsLog)}
echo "sim: inconclusive: only 20% of the host's CPU free, under the quiet floor 75% (not failed; rerun when the host is quiet)"
`,
    { mode: 0o755 },
  );
  const loudRun = spawnSync(
    'python3',
    [
      path.join(TOOLS_DIR, 'phone-guard.py'),
      '--baseline',
      baseline,
      '--sim',
      loudSim,
      '--places',
      'location/harbour,location/citadel',
      '--only',
      '--min-free-cpu',
      '75',
      '--no-stop',
    ],
    { encoding: 'utf8', env: { ...process.env, HOST_CPU_FREE: '20' } },
  );
  assert.equal(loudRun.status, 0, loudRun.stdout + loudRun.stderr);
  assert.deepEqual(fs.readFileSync(callsLog, 'utf8').trim().split('\n'), ['location/harbour probe=count']);
  assert.equal((loudRun.stdout.match(/not visited: the host stayed loud/g) || []).length, 3);
  assert.match(loudRun.stdout, /inconclusive at location\/harbour, location\/citadel/);
});

test('ios-sim.sh --with-turn holds one turn with SIM_TURN_HELD=1 and TURN_PRIORITY=1 jumps ahead of normal waiters', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-sim-with-turn-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const bin = path.join(tmp, 'bin');
  fs.mkdirSync(bin, { recursive: true });
  fs.writeFileSync(path.join(bin, 'pgrep'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  const quiet = path.join(tmp, 'quiet-here');
  const turn = path.join(tmp, 'turn-here');
  const orderLog = path.join(tmp, 'order.log');
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    SIM_REPO: tmp,
    SIM_OUT: path.join(tmp, 'out'),
    SIM_QUIET_FILE: quiet,
    SIM_TURN_HERE: turn,
    SIM_WAIT: '10',
    TURN_POLL: '0.05',
    TURN_PRIORITY: '',
  };
  const iosSim = path.join(TOOLS_DIR, 'ios-sim.sh');

  // 1. Holds turn + quiet lock across inner command, preserves exit code, and releases both on exit.
  const holdRes = spawnSync(
    'sh',
    [iosSim, '--with-turn', 'sh', '-c', 'test "$SIM_TURN_HELD" = 1 && test -d "$SIM_TURN_HERE" && test -f "$SIM_QUIET_FILE" && exit 7'],
    { encoding: 'utf8', env },
  );
  assert.equal(holdRes.status, 7, holdRes.stderr);
  assert.ok(!fs.existsSync(turn), 'turn directory released on exit');
  assert.ok(!fs.existsSync(quiet), 'quiet lock released on exit');

  // 2. While a holder runs (a lane's Chrome) until both waiters have queued (a fixed wait failed under load), a priority --with-turn run takes the next turn ahead of an earlier normal waiter.
  // Each contender runs in its own `sh -c` process so each has its own PID (POSIX subshells share $$).
  const script = `
    set -eu
    sh -c '. ${JSON.stringify(path.join(TOOLS_DIR, 'turn-queue.sh'))}; turn_take ${JSON.stringify(turn)} 10; quiet_take ${JSON.stringify(quiet)}; echo "holder-start" >> ${JSON.stringify(orderLog)}; i=0; until [ "$(ls ${JSON.stringify(turn + '.queue')} 2>/dev/null | grep -c .)" -ge 2 ] && ls ${JSON.stringify(turn + '.queue')} | grep -q "^0-" || [ $i -ge 1000 ]; do sleep 0.02; i=$((i + 1)); done; echo "holder-end" >> ${JSON.stringify(orderLog)}; quiet_give ${JSON.stringify(quiet)}; turn_give ${JSON.stringify(turn)}' &
    h=$!
    until [ -f ${JSON.stringify(quiet)} ]; do sleep 0.02; done
    TURN_PRIORITY= sh ${JSON.stringify(iosSim)} --with-turn sh -c 'echo normal >> ${orderLog}' &
    n=$!
    sleep 0.15
    TURN_PRIORITY=1 sh ${JSON.stringify(iosSim)} --with-turn sh -c 'echo priority >> ${orderLog}' &
    p=$!
    wait "$h" "$n" "$p"
  `;
  const prioRes = spawnSync('sh', ['-c', script], { encoding: 'utf8', env });
  assert.equal(prioRes.status, 0, prioRes.stdout + prioRes.stderr);
  const order = fs.readFileSync(orderLog, 'utf8').trim().split('\n');
  assert.deepEqual(order, ['holder-start', 'holder-end', 'priority', 'normal']);
  assert.ok(!fs.existsSync(turn), 'turn directory clean after priority test');
  assert.ok(!fs.existsSync(quiet), 'quiet lock clean after priority test');

  // 3. A gate holding the turn with --with-turn never yields between its steps when another priority waiter arrives.
  const gateLog = path.join(tmp, 'gate.log');
  const gateStep1 = path.join(tmp, 'gate-step1');
  const gateScript = `
    set -eu
    TURN_PRIORITY=1 sh ${JSON.stringify(iosSim)} --with-turn sh -c '
      echo gate-1 >> ${JSON.stringify(gateLog)}
      : > ${JSON.stringify(gateStep1)}
      sleep 0.5
      echo gate-2 >> ${JSON.stringify(gateLog)}
      sleep 0.2
      echo gate-3 >> ${JSON.stringify(gateLog)}
    ' &
    g=$!
    until [ -f ${JSON.stringify(gateStep1)} ]; do sleep 0.02; done
    TURN_PRIORITY=1 sh ${JSON.stringify(iosSim)} --with-turn sh -c 'echo prio-2 >> ${JSON.stringify(gateLog)}' &
    p=$!
    wait "$g" "$p"
  `;
  const gateRes = spawnSync('sh', ['-c', gateScript], { encoding: 'utf8', env });
  assert.equal(gateRes.status, 0, gateRes.stdout + gateRes.stderr);
  assert.deepEqual(fs.readFileSync(gateLog, 'utf8').trim().split('\n'), ['gate-1', 'gate-2', 'gate-3', 'prio-2']);
  assert.ok(!fs.existsSync(turn), 'turn directory clean after --with-turn non-yield test');
  assert.ok(!fs.existsSync(quiet), 'quiet lock clean after --with-turn non-yield test');
});

test('ios-sim.sh checks its port only after it holds the turn, so a queued run waits instead of failing on the run before', () => {
  const text = fs.readFileSync(path.join(TOOLS_DIR, 'ios-sim.sh'), 'utf8');
  const held = text.indexOf('held=1');
  const portCheck = text.indexOf('lsof -tiTCP:"$port"');
  assert.ok(held > 0 && portCheck > held, 'the port check sits after the turn and the quiet file are taken');
});

test('ios-sim-tabs.py counts and prunes stale error and duplicate port tabs while keeping one live tab and unrelated tabs', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-sim-tabs-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const script = path.join(TOOLS_DIR, 'ios-sim-tabs.py');
  const setup = `
import os, sys, json
sys.path.insert(0, os.path.dirname(sys.argv[1]))
import importlib.util
spec = importlib.util.spec_from_file_location("tabs", sys.argv[1])
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)

def field_varint(fn, val):
    return mod.encode_varint((fn << 3) | 0) + mod.encode_varint(val)

def field_bytes(fn, data):
    return mod.encode_varint((fn << 3) | 2) + mod.encode_varint(len(data)) + data

def make_item(tab_id, last_active, title, url):
    page = field_bytes(1, title.encode()) + field_bytes(2, url.encode())
    ts = field_varint(1, last_active)
    meta = field_bytes(2, ts) + field_bytes(3, page)
    return field_bytes(1, field_varint(1, tab_id) + field_bytes(3, meta))

root = sys.argv[2]
profile = os.path.join(root, "app1", "Library", "Application Support", "Chromium", "prof1")
session = os.path.join(profile, "SessionStorage", "{SyntheticIdentifier}")
snaps = os.path.join(profile, "Snapshots", "{SyntheticIdentifier}")
os.makedirs(session, exist_ok=True)
os.makedirs(snaps, exist_ok=True)

tabs = [
    (0x10000001, 10, "Docs", "https://example.com/guide"),
    (0x10000002, 20, "Old", "http://localhost:8764/?r=location/old&mute"),
    (0x10000003, 30, "localhost", "file:///App/Chromium.app/error_page_loaded.html?url=http://localhost:8764/?r%3Dlocation/old&dontLoad=true"),
    (0x10000005, 35, "OtherPort", "http://localhost:8769/?r=location/other&mute"),
    (0x10000004, 40, "Live", "http://localhost:8764/?r=location/live&mute"),
]
for tid, _, _, _ in tabs:
    tdir = os.path.join(session, f"{tid:08x}")
    os.makedirs(tdir, exist_ok=True)
    open(os.path.join(tdir, "data.pb"), "wb").write(b"x")
    open(os.path.join(snaps, f"{tid}@2x.jpg"), "wb").write(b"jpg")

extra_field = field_varint(99, 777)
meta_bytes = b"".join(make_item(*row) for row in tabs) + field_varint(2, 4) + extra_field
meta_path = os.path.join(session, "session_metadata.pb")
open(meta_path, "wb").write(meta_bytes)
`;
  const mk = spawnSync('python3', ['-c', setup, script, root], { encoding: 'utf8' });
  assert.equal(mk.status, 0, mk.stderr);

  const before = spawnSync('python3', [script, 'count', '--data', root, '--port', '8764', '--json'], { encoding: 'utf8' });
  assert.equal(before.status, 0, before.stderr);
  const beforeData = JSON.parse(before.stdout);
  assert.equal(beforeData.total, 5);
  assert.equal(beforeData.sessions[0].port_live, 2);
  assert.equal(beforeData.sessions[0].port_error, 1);

  const pruned = spawnSync('python3', [script, 'prune', '--data', root, '--port', '8764'], { encoding: 'utf8' });
  assert.equal(pruned.status, 0, pruned.stderr);
  assert.match(pruned.stdout, /pruned 3 stale tab\(s\) \(5 -> 2\)/);

  const after = spawnSync('python3', [script, 'count', '--data', root, '--port', '8764', '--json'], { encoding: 'utf8' });
  assert.equal(after.status, 0, after.stderr);
  const afterData = JSON.parse(after.stdout);
  assert.equal(afterData.total, 2);
  assert.equal(afterData.sessions[0].port_live, 1);
  assert.equal(afterData.sessions[0].port_error, 0);
  assert.equal(afterData.sessions[0].active_index, 1);
  assert.equal(afterData.sessions[0].active_url, 'http://localhost:8764/?r=location/live&mute');

  const profile = path.join(root, 'app1', 'Library', 'Application Support', 'Chromium', 'prof1');
  const session = path.join(profile, 'SessionStorage', '{SyntheticIdentifier}');
  const snaps = path.join(profile, 'Snapshots', '{SyntheticIdentifier}');
  assert.ok(fs.existsSync(path.join(session, '10000001')));
  assert.ok(!fs.existsSync(path.join(session, '10000002')));
  assert.ok(!fs.existsSync(path.join(session, '10000003')));
  assert.ok(!fs.existsSync(path.join(session, '10000005')));
  assert.ok(fs.existsSync(path.join(session, '10000004')));
  assert.ok(!fs.existsSync(path.join(snaps, `${0x10000002}@2x.jpg`)));
  assert.ok(!fs.existsSync(path.join(snaps, `${0x10000003}@2x.jpg`)));
  assert.ok(!fs.existsSync(path.join(snaps, `${0x10000005}@2x.jpg`)));
  assert.ok(fs.existsSync(path.join(snaps, `${0x10000004}@2x.jpg`)));

  // Unknown top-level field (99 -> 777) must survive pruning untouched.
  const verifyExtra = spawnSync(
    'python3',
    [
      '-c',
      'import importlib.util, sys; s=importlib.util.spec_from_file_location("t", sys.argv[1]); m=importlib.util.module_from_spec(s); s.loader.exec_module(m); _, _, extra = m.parse_session_metadata(open(sys.argv[2], "rb").read()); assert len(extra) == 1',
      script,
      path.join(session, 'session_metadata.pb'),
    ],
    { encoding: 'utf8' },
  );
  assert.equal(verifyExtra.status, 0, verifyExtra.stderr);
});

test('ios-sim.sh retries with openurl while the server stays up, then terminates and prunes stale tabs', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-sim-retry-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const repo = path.join(root, 'repo');
  const quiet = path.join(root, 'quiet');
  const bin = path.join(root, 'bin');
  const data = path.join(root, 'data');
  const trigger = path.join(root, 'opened');
  const log = path.join(root, 'calls');
  fs.mkdirSync(path.join(repo, 'scripts'), { recursive: true });
  fs.mkdirSync(bin, { recursive: true });
  fs.mkdirSync(data, { recursive: true });
  fs.writeFileSync(path.join(repo, 'index.html'), '');
  fs.writeFileSync(path.join(repo, 'scripts', 'serve.py'), '');

  const quote = value => JSON.stringify(value);
  const stub = (name, text) => fs.writeFileSync(path.join(bin, name), text, { mode: 0o755 });
  const realPython = spawnSync('which', ['python3'], { encoding: 'utf8' }).stdout.trim();
  stub('sleep', '#!/bin/sh\n/bin/sleep 0.02\n');
  stub('pgrep', '#!/bin/sh\nexit 1\n');
  stub('lsof', '#!/bin/sh\nexit 1\n');
  // Fake server prints the request only after openurl touches the trigger file, proving the server stayed up for the retry.
  stub(
    'python3',
    `#!/bin/sh
case "$1" in
  -) exit 0 ;;
  *ios-sim-tabs.py) echo "prune:$*" >>${quote(log)}; exec ${quote(realPython)} "$@" ;;
  *)
    while [ ! -e ${quote(trigger)} ]; do /bin/sleep 0.01; done
    printf 'GET /?r=location/test&mute&quality=medium \\nGET /app/main.js?x" 200\\n'
    echo server-served-after-openurl >>${quote(log)}
    /bin/sleep 60
    ;;
esac
`,
  );
  stub(
    'xcrun',
    `#!/bin/sh
case "$*" in
  *"list devices available"*) echo 'iPhone 14 Pro Max (AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA)'; exit 0 ;;
  *"list devices booted"*) echo 'iPhone 14 Pro Max (AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA) Booted'; exit 0 ;;
  *"openurl"*) echo "openurl:$*" >>${quote(log)}; : >${quote(trigger)} ;;
  *"terminate"*) echo "terminate" >>${quote(log)} ;;
esac
exit 0
`,
  );
  const run = spawnSync('sh', [path.join(TOOLS_DIR, 'ios-sim.sh'), 'location/test', '1', 'phone', 'medium'], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      TMPDIR: root,
      SIM_REPO: repo,
      SIM_OUT: path.join(root, 'out'),
      SIM_QUIET_FILE: quiet,
      SIM_TURN_HERE: 'turn',
      SIM_DATA_DIR: data,
      SIM_PORT: '9876',
      SIM_WAIT: '1',
      // a page run now runs inside its turn's yielding watcher, which polls beside it: the stub sleep makes each
      // second 20 ms, so give the fake server's reply more of them
      SIM_ARRIVE: '25',
    },
  });
  assert.equal(run.status, 0, run.stderr + run.stdout);
  const calls = fs.readFileSync(log, 'utf8');
  assert.match(calls, /openurl:.*chromium:\/\/localhost:9876\//);
  assert.match(calls, /server-served-after-openurl/);
  assert.match(calls, /prune:.*prune --data .* --port 9876/);
  assert.equal((calls.match(/^terminate$/gm) || []).length, 2, 'Chrome is terminated before launch and again at run end');
  assert.match(run.stderr, /opening chromium:\/\/localhost:9876\/ in a fresh tab/);
  assert.doesNotMatch(run.stderr, /tap Open there once/, 'a recovered retry must not trigger verify.sh Open-tap detection');
});

test('ios-sim.sh reports a plain Open-tap failure after the second SIM_ARRIVE wait and leaves Chrome up', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-sim-timeout-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const repo = path.join(root, 'repo');
  const quiet = path.join(root, 'quiet');
  const bin = path.join(root, 'bin');
  const log = path.join(root, 'calls');
  fs.mkdirSync(path.join(repo, 'scripts'), { recursive: true });
  fs.mkdirSync(bin, { recursive: true });
  fs.writeFileSync(path.join(repo, 'index.html'), '');
  fs.writeFileSync(path.join(repo, 'scripts', 'serve.py'), '');

  const quote = value => JSON.stringify(value);
  const stub = (name, text) => fs.writeFileSync(path.join(bin, name), text, { mode: 0o755 });
  stub('sleep', '#!/bin/sh\n/bin/sleep 0.02\n');
  stub('pgrep', '#!/bin/sh\nexit 1\n');
  stub('lsof', '#!/bin/sh\nexit 1\n');
  stub('python3', '#!/bin/sh\n/bin/sleep 60\n');
  stub(
    'xcrun',
    `#!/bin/sh
case "$*" in
  *"list devices available"*) echo 'iPhone 14 Pro Max (AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA)'; exit 0 ;;
  *"list devices booted"*) echo 'iPhone 14 Pro Max (AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA) Booted'; exit 0 ;;
  *"openurl"*) echo "openurl:$*" >>${quote(log)} ;;
  *"terminate"*) echo "terminate" >>${quote(log)} ;;
esac
exit 0
`,
  );
  const run = spawnSync('sh', [path.join(TOOLS_DIR, 'ios-sim.sh'), 'location/test', '1', 'phone', 'medium'], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      TMPDIR: root,
      SIM_REPO: repo,
      SIM_OUT: path.join(root, 'out'),
      SIM_QUIET_FILE: quiet,
      SIM_TURN_HERE: 'turn',
      SIM_PORT: '9876',
      SIM_WAIT: '1',
      SIM_ARRIVE: '2',
    },
  });
  assert.equal(run.status, 2);
  const calls = fs.readFileSync(log, 'utf8');
  assert.match(calls, /openurl:.*chromium:\/\/localhost:9876\//);
  assert.equal((calls.match(/^terminate$/gm) || []).length, 1, 'Chrome stays up after Open-tap timeout so the prompt stays visible');
  assert.match(run.stderr, /no script can tap it/);
  assert.match(run.stderr, /tap Open there once/);
});

test('a measurement asked for here goes to the second Mac when this one is busy and its turns are all free', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-busy-here-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const bin = path.join(root, 'bin');
  const gameTools = path.join(root, 'game-tools');
  const log = path.join(root, 'calls');
  const quote = value => JSON.stringify(value);
  fs.mkdirSync(bin, { recursive: true });
  fs.mkdirSync(gameTools, { recursive: true });
  fs.writeFileSync(path.join(root, 'index.html'), '');
  fs.writeFileSync(path.join(gameTools, 'probe.cjs'), '');
  fs.symlinkSync(path.resolve(TOOLS_DIR, '..'), path.join(root, 'roamwright'), 'dir');
  const stub = (name, text) => fs.writeFileSync(path.join(bin, name), text, { mode: 0o755 });
  stub('curl', '#!/bin/sh\n'); // the stand-in for the page's server answers
  stub('top', "#!/bin/sh\nfor i in 1 2 3; do printf 'CPU usage: 60.0%% user, 30.0%% sys, 10.0%% idle\\n'; done\n");
  stub('node', `#!/bin/sh\necho node-here >>${quote(log)}\nexit 0\n`);
  stub('rsync', `#!/bin/sh\necho rsync >>${quote(log)}\nexit 1\n`);
  const run = taken => {
    stub('ssh', `#!/bin/sh\ncase "$*" in *turn-held*) echo ${taken} ;; *) exit 0 ;; esac\n`);
    fs.rmSync(log, { force: true });
    return spawnSync('sh', [path.join(TOOLS_DIR, 'remote-runner.sh'), 'probe.cjs'], {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${bin}:${process.env.PATH}`,
        TMPDIR: root,
        RUNNER_TOOLS_DIR: gameTools,
        RUNNER_REPO: root,
        RUNNER_MAIN_CHECKOUT: root,
        RUNNER_SLOT: 'test',
        RUNNER_OUT: path.join(root, 'out'),
        RUNNER_QUIET_FILE: path.join(root, 'quiet'),
        RUNNER_TURN_HERE: 'turn',
        RUNNER_HOST: 'second-mac',
        RUNNER_KIND: 'measure',
        RUNNER_HERE: '1',
        RUNNER_THERE: '',
      },
    });
  };
  const free = run(0);
  assert.match(free.stdout, /this Mac is busy and the second Mac's turns are free: measuring there instead/);
  assert.doesNotMatch(fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '', /node-here/, 'nothing was measured on the busy Mac');
  const taken = run(2);
  assert.doesNotMatch(taken.stdout, /measuring there instead/);
  assert.equal(taken.status, 2, 'with the second Mac taken, the busy Mac still refuses as before');
});

test('ios-sim.sh marks a measurement inconclusive instead of failing when less CPU is free than SIM_MIN_FREE_CPU', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-sim-load-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const bin = path.join(root, 'bin');
  const repo = path.join(root, 'repo');
  const log = path.join(root, 'calls');
  const turn = path.join(root, 'turn');
  const quiet = path.join(root, 'quiet');
  fs.mkdirSync(bin, { recursive: true });
  fs.mkdirSync(repo, { recursive: true });
  fs.writeFileSync(path.join(repo, 'index.html'), '');
  const stub = (name, text) => fs.writeFileSync(path.join(bin, name), text, { mode: 0o755 });
  // A headless browser elsewhere on this Mac (a gate's browser checks, another lane) must not hold this test's turn.
  stub('pgrep', '#!/bin/sh\nexit 1\n');
  stub(
    'xcrun',
    `#!/bin/sh
if [ "$1" = simctl ] && [ "$2" = list ] && [ "$3" = devices ] && [ "$4" = available ]; then
  echo "    iPhone 14 Pro Max (11111111-2222-3333-4444-555555555555) (Booted)"
  exit 0
fi
echo "xcrun:$*" >>${JSON.stringify(log)}
exit 0
`,
  );
  const run = spawnSync('sh', [path.join(TOOLS_DIR, 'ios-sim.sh'), 'location/test', '1', 'phone', 'medium', 'probe=count'], {
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      TMPDIR: root,
      SIM_REPO: repo,
      SIM_OUT: path.join(root, 'out'),
      SIM_QUIET_FILE: quiet,
      SIM_TURN_HERE: 'turn',
      SIM_PORT: '9877',
      SIM_WAIT: '5',
      SIM_MIN_FREE_CPU: '75',
      SIM_QUIET_WAIT: '0',
      HOST_CPU_FREE: '40',
    },
  });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /sim: inconclusive: only 40% of the host's CPU free, under the quiet floor 75%/);
  assert.ok(!fs.existsSync(log), 'simulator must not be launched when the CPU is already too busy');
  assert.ok(!fs.existsSync(turn), 'turn lock must be released after inconclusive exit');
  assert.ok(!fs.existsSync(quiet), 'quiet lock must be released after inconclusive exit');
});

test('phone-guard.py marks noisy runs inconclusive on a busy host without failing or rewriting baselines', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-phone-guard-load-'));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const baseline = path.join(tmp, 'phone-baseline.yaml');
  const orig =
    '# header\npreset: medium\nstanding:\n  location/harbour: 55\nflown:\n  location/harbour: { least: 48, over100: 1, over50: 2 }\n';
  fs.writeFileSync(baseline, orig);
  const sim = path.join(tmp, 'sim.sh');
  fs.writeFileSync(
    sim,
    `#!/bin/sh
if [ "$1" = --stop ]; then exit 0; fi
if [ "\${SIM_MODE:-}" = inconclusive ]; then
  echo "sim: inconclusive: only 30% of the host's CPU free, under the quiet floor \${SIM_MIN_FREE_CPU:-75}% (not failed)"
  exit 0
fi
echo "LOG note probe at harbour, medium: 40 41 42 frames shown"
`,
    { mode: 0o755 },
  );
  // 1. Simulator reports inconclusive: exit 0, logged INCONCLUSIVE, baseline untouched even in keep mode.
  const inc = spawnSync(
    'python3',
    [path.join(TOOLS_DIR, 'phone-guard.py'), '--baseline', baseline, '--sim', sim, '--smoke', '--min-free-cpu', '75', '--mode', 'keep'],
    { encoding: 'utf8', env: { ...process.env, SIM_MODE: 'inconclusive' } },
  );
  assert.equal(inc.status, 0, inc.stdout + inc.stderr);
  assert.match(inc.stdout, /INCONCLUSIVE standing at location\/harbour/);
  assert.match(inc.stdout, /phone-guard: inconclusive at location\/harbour/);
  assert.equal(fs.readFileSync(baseline, 'utf8'), orig, 'keep mode must not overwrite baseline from inconclusive run');

  // 2. Low FPS with less CPU free than --min-free-cpu: marked INCONCLUSIVE, exit 0.
  const loaded = spawnSync(
    'python3',
    [path.join(TOOLS_DIR, 'phone-guard.py'), '--baseline', baseline, '--sim', sim, '--smoke', '--min-free-cpu', '75'],
    { encoding: 'utf8', env: { ...process.env, SIM_MODE: 'slow', HOST_CPU_FREE: '55' } },
  );
  assert.equal(loaded.status, 0, loaded.stdout + loaded.stderr);
  assert.match(loaded.stdout, /INCONCLUSIVE standing at location\/harbour.*only 55% of the host's CPU free, under the quiet floor 75%/);

  // 3. Low FPS on a quiet host: real FAIL, exit 1.
  const quietFail = spawnSync(
    'python3',
    [path.join(TOOLS_DIR, 'phone-guard.py'), '--baseline', baseline, '--sim', sim, '--smoke', '--min-free-cpu', '75'],
    { encoding: 'utf8', env: { ...process.env, SIM_MODE: 'slow', HOST_CPU_FREE: '92' } },
  );
  assert.equal(quietFail.status, 1, quietFail.stdout + quietFail.stderr);
  assert.match(quietFail.stdout, /FAIL standing at location\/harbour: 41/);
});

test('servers.sh staging leases block concurrent clean until unstaged or expired, and protect build', t => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-servers-stage-'));
  t.after(() => fs.rmSync(work, { recursive: true, force: true }));
  const servers = path.join(TOOLS_DIR, 'servers.sh');
  const env = { ...process.env, RUNNER_WORK_DIR: work, RUNNER_STAGE_TTL: '60' };

  fs.mkdirSync(path.join(work, '94sw2', 'tools'), { recursive: true });
  assert.equal(spawnSync('sh', [servers, 'stage', '94sw2', 'tok-1'], { env }).status, 0);
  // Concurrent clean must NOT purge a slot held by an active staging lease.
  assert.equal(spawnSync('sh', [servers, 'clean', '94sw2'], { env }).status, 0);
  assert.ok(fs.existsSync(path.join(work, '94sw2', 'tools')), 'staging lease keeps slot alive against concurrent clean');

  // Once unstaged, clean removes the idle slot.
  assert.equal(spawnSync('sh', [servers, 'unstage', '94sw2', 'tok-1'], { env }).status, 0);
  assert.equal(spawnSync('sh', [servers, 'clean', '94sw2'], { env }).status, 0);
  assert.ok(!fs.existsSync(path.join(work, '94sw2')), 'unstaged idle slot is purged by clean');

  // Expired staging lease is swept and does not wedge clean forever.
  fs.mkdirSync(path.join(work, '94sw2', 'tools'), { recursive: true });
  assert.equal(spawnSync('sh', [servers, 'stage', '94sw2', 'tok-stale'], { env }).status, 0);
  const old = new Date(Date.now() - 120 * 1000);
  fs.utimesSync(path.join(work, '94sw2', 'staging', 'tok-stale'), old, old);
  assert.equal(spawnSync('sh', [servers, 'clean', '94sw2'], { env }).status, 0);
  assert.ok(!fs.existsSync(path.join(work, '94sw2')), 'expired staging lease is swept');

  // Reserved 'build' directory is never deleted by stop or clean.
  fs.mkdirSync(path.join(work, 'build', 'cache'), { recursive: true });
  assert.equal(spawnSync('sh', [servers, 'stop', 'build'], { env }).status, 0);
  assert.ok(fs.existsSync(path.join(work, 'build', 'cache')));
});

test('turns.sh RELEASE_TURN frees the turn a run holds, unyielded or after a yield, and prints nothing in sh or zsh', t => {
  const shells = ['sh', 'zsh'].filter(sh => spawnSync(sh, ['-c', 'true']).status === 0);
  for (const shell of shells) {
    for (const yielded of [false, true]) {
      const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-release-'));
      t.after(() => fs.rmSync(home, { recursive: true, force: true }));
      const w = path.join(home, 'w');
      // the run took turn 2; a yield gave turn 2 up (another run's now, or gone) and resumed on turn 3 (tmp/run-<pid>/turn)
      const script = [
        `. "$1/turns.sh"; TURN=2; mkdir -p ~/w/turn-2 ~/w/turn-3 ~/w/tmp/run-$$`,
        yielded ? 'echo "$$ here" >~/w/turn-3.pid; echo 3 >~/w/tmp/run-$$/turn' : 'echo "$$ here" >~/w/turn-2.pid',
        'eval "$RELEASE_TURN"',
      ].join('; ');
      const run = spawnSync(shell, ['-c', script, '--', TOOLS_DIR], {
        encoding: 'utf8',
        env: { ...process.env, HOME: home, RUNNER_WORK_DIR: 'w' },
      });
      assert.equal(run.status, 0, run.stderr);
      assert.equal(run.stderr, '', `${shell}${yielded ? ' after a yield' : ''}: nothing on stderr`);
      const freed = yielded ? 'turn-3' : 'turn-2';
      assert.ok(!fs.existsSync(path.join(w, freed)) && !fs.existsSync(path.join(w, `${freed}.pid`)), `${shell}: ${freed} freed`);
    }
  }
});
