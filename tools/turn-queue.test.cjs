'use strict';
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const QUEUE = path.join(__dirname, 'turn-queue.sh');
const { waitFor } = require('../test/turn-waits.cjs');
// a caller's own place in the line (a ship's) is not the tests'
const env = { ...process.env, TURN_POLL: '0.1', TURN_PRIORITY: '', TURN_SINCE: '' };
const sh = (script, more) =>
  spawnSync('sh', ['-c', `. ${JSON.stringify(QUEUE)}; ${script}`], { encoding: 'utf8', env: { ...env, ...more } });
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const deadPid = () => {
  const child = spawnSync('sh', ['-c', 'echo $$']);
  return Number(String(child.stdout).trim()); // that shell has exited by now
};
function place(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-turn-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return { root, turn: path.join(root, 'turn') };
}

test('waiters take the turn in the order they asked for it, however their looks fall', async t => {
  const { root, turn } = place(t);
  const log = path.join(root, 'order');
  fs.mkdirSync(turn);
  const holder = spawn('sleep', ['240']);
  t.after(() => holder.kill());
  fs.writeFileSync(path.join(turn, 'pid'), String(holder.pid));
  const queueDir = turn + '.queue';
  const waiters = [];
  for (const name of ['first', 'second', 'third', 'fourth']) {
    const script = `. ${JSON.stringify(QUEUE)}; turn_take ${JSON.stringify(turn)} 30 && { echo ${name} >>${JSON.stringify(log)}; sleep 0.3; turn_give ${JSON.stringify(turn)}; }`;
    const waiter = spawn('sh', ['-c', script], { env });
    // each asks after the one before it has its ticket, whatever a busy Mac makes of the time between the two
    waiters.push(new Promise(resolve => waiter.on('exit', resolve)));
    await waitFor(
      () => fs.existsSync(queueDir) && fs.readdirSync(queueDir).some(ticket => ticket.endsWith(`-${waiter.pid}`)),
      waiter,
      `${name} to queue`,
    );
  }
  holder.kill();
  assert.deepEqual(await Promise.all(waiters), [0, 0, 0, 0]);
  assert.deepEqual(fs.readFileSync(log, 'utf8').trim().split('\n'), ['first', 'second', 'third', 'fourth']);
  assert.ok(!fs.existsSync(turn), 'the last waiter gave the turn back');
  assert.deepEqual(fs.readdirSync(turn + '.queue'), [], 'no ticket is left in the queue');
});

test('a waiter that hangs is passed once the turn has stood free for thirty looks; one that lives keeps its place', async t => {
  const { root, turn } = place(t);
  const queue = `${turn}.queue`;
  fs.mkdirSync(queue);
  const hangs = spawn('sleep', ['240']);
  t.after(() => hangs.kill());
  const ticket = path.join(queue, `1700000000.000000-${hangs.pid}`);
  fs.writeFileSync(ticket, `${root}\n`);
  assert.equal(sh(`turn_take ${JSON.stringify(turn)} 0; echo $?`).stdout.trim(), '2', 'not at the first look');
  assert.ok(fs.existsSync(ticket));
  const busy = sh(`TURN_STANDS=3; turn_take ${JSON.stringify(turn)} 1 true; echo $?`);
  assert.equal(busy.stdout.trim(), '2');
  assert.ok(fs.existsSync(ticket), 'a Mac at other work is not free: nobody is passed');
  // one that lives stands between the two, and looks: it writes its ticket again and goes first
  const log = path.join(root, 'order');
  const waiter = (name, since) =>
    new Promise(resolve =>
      spawn(
        'sh',
        [
          '-c',
          `. ${JSON.stringify(QUEUE)}; TURN_STANDS=${name === 'last' ? 60 : 40} TURN_SINCE=${since}; turn_take ${JSON.stringify(turn)} 60 && { echo ${name} >>${JSON.stringify(log)}; turn_give ${JSON.stringify(turn)}; }`,
        ],
        { env: { ...env, TURN_POLL: name === 'last' ? '0.4' : '0.05' } },
      ).on('exit', resolve),
    );
  assert.deepEqual(await Promise.all([waiter('lives', 1700000100), waiter('last', 1700000200)]), [0, 0]);
  assert.deepEqual(fs.readFileSync(log, 'utf8').trim().split('\n'), ['lives', 'last']);
  assert.ok(!fs.existsSync(ticket));
});

test('a waiter waits for as long as the line moves, and gives up once that has stood for its time', async t => {
  const { turn } = place(t);
  const holders = Array.from({ length: 6 }, () => spawn('sleep', ['240']));
  t.after(() => holders.forEach(holder => holder.kill()));
  const holds = holder => fs.writeFileSync(path.join(turn, 'pid'), `${holder.pid}\n`);
  fs.mkdirSync(turn);
  holds(holders[0]);
  const waits = () =>
    new Promise(resolve =>
      spawn('sh', ['-c', `. ${JSON.stringify(QUEUE)}; turn_take ${JSON.stringify(turn)} 3`], { env }).on('exit', resolve),
    );
  const waiter = waits();
  // six runs of a second: twice its time
  for (const holder of holders) {
    holds(holder);
    await sleep(1000);
  }
  fs.rmSync(turn, { recursive: true });
  assert.equal(await waiter, 0);
  holds(holders[0]);
  assert.equal(await waits(), 2, 'the line stands');
  // one whose work may go elsewhere waits while the line there moves (on a full Mac one look takes many seconds)
  const elsewhere = sh(
    `until=$(($(date +%s) + 30)); TURN_ELSEWHERE='TURN_ELSEWHERE_SEEN=$(date +%s); [ $TURN_ELSEWHERE_SEEN -ge $until ]'; turn_take ${JSON.stringify(turn)} 25; echo $?`,
  );
  assert.equal(elsewhere.stdout.trim(), '3', 'it went there in the end');
});

test('job_try: one that hangs is passed too, for the places it waits for', t => {
  const jobs = path.join(place(t).root, 'suites');
  const hangs = [1, 2].map(() => spawn('sleep', ['240']));
  t.after(() => hangs.forEach(child => child.kill()));
  fs.mkdirSync(`${jobs}.queue`);
  const [any, there] = hangs.map(({ pid }, at) => path.join(`${jobs}.queue`, `170000000${at}.000000-${pid}`));
  fs.writeFileSync(any, '/lanes/a\n');
  fs.writeFileSync(there, '/lanes/b\nthere\n');
  // a world's own rule of who is first (m5-make.sh): those that wait for the other place are not in the way
  const first = `job_first() { [ "$(grep -L '^there$' "$JOBS.queue"/* | sort | head -1)" = "$_job_mine" ]; }`;
  const asks = looks =>
    sh(`${first}; TURN_STANDS=4; n=0; until job_try "$JOBS" 1 here; do n=$((n + 1)); [ $n -lt ${looks} ] || break; done; echo $n`, {
      JOBS: jobs,
    });
  assert.equal(asks(3).stdout.trim(), '3');
  assert.ok(fs.existsSync(any));
  assert.equal(asks(9).stdout.trim(), '4', asks.stderr);
  assert.ok(!fs.existsSync(any) && fs.existsSync(there));
});

test('a holder whose process ended is swept at the next look; a live one keeps the turn past 20 minutes', t => {
  const { turn } = place(t);
  fs.mkdirSync(turn);
  fs.writeFileSync(path.join(turn, 'pid'), String(deadPid()));
  // a wait of 0 s is one look: the turn is taken only if the dead holder is swept as the taker looks
  assert.equal(sh(`turn_take ${JSON.stringify(turn)} 0`).status, 0, 'the dead holder was swept on the first look');
  assert.equal(fs.readFileSync(path.join(turn, 'pid'), 'utf8').trim().length > 0, true);
  sh(`turn_give ${JSON.stringify(turn)}`);

  fs.mkdirSync(turn);
  const live = spawn('sleep', ['240']); // alive, and not a parent of the waiter (a parent would let it in, nested)
  t.after(() => live.kill());
  fs.writeFileSync(path.join(turn, 'pid'), String(live.pid));
  const old = new Date(Date.now() - 3600 * 1000);
  fs.utimesSync(turn, old, old);
  const waited = sh(`turn_take ${JSON.stringify(turn)} 1; echo $?`);
  assert.equal(waited.stdout.trim(), '2', "the waiter timed out rather than take a live holder's turn");
  assert.equal(fs.readFileSync(path.join(turn, 'pid'), 'utf8').trim(), String(live.pid));
  assert.deepEqual(fs.readdirSync(turn + '.queue'), [], 'a waiter that gave up left the queue');
});

test('a waiter whose process ended does not hold up the queue', t => {
  const { turn } = place(t);
  fs.mkdirSync(turn + '.queue');
  fs.writeFileSync(path.join(turn + '.queue', `0000000001.000000-${deadPid()}`), '');
  // one look: the turn is taken only if the dead ticket is swept as the taker looks
  assert.equal(sh(`turn_take ${JSON.stringify(turn)} 0`).status, 0);
  assert.deepEqual(fs.readdirSync(turn + '.queue'), []);
});

test('a busy command keeps the first waiter from taking the turn until it is false', t => {
  const { root, turn } = place(t);
  const busy = path.join(root, 'busy');
  fs.writeFileSync(busy, '');
  const started = Date.now();
  // cleared from the shell: spawnSync holds this process's own timers until it returns
  assert.equal(sh(`(sleep 0.5; rm -f ${busy}) & turn_take ${JSON.stringify(turn)} 10 '[ -e ${busy} ]'`).status, 0);
  assert.ok(Date.now() - started >= 400, 'it waited for the busy command');
});

test('a caller inside the holder goes on in its turn, and its give leaves the turn held', t => {
  const { turn } = place(t);
  // the holder takes the turn, then a child of it takes and gives it: the child must not queue behind its own parent
  // the nested take is allowed one look (a wait of 0 s): inside the holder it goes in at once, and a take that had to
  // wait would fail there (exit 3)
  const script = `turn_take ${JSON.stringify(turn)} 5 || exit 9
    sh -c '. ${QUEUE}; turn_take ${turn} 0 || exit 3; [ "$TURN_NESTED" = 1 ] || exit 4; turn_give ${turn}' || exit $?
    [ "$(cat ${JSON.stringify(turn)}/pid)" = "$$" ] || exit 5
    turn_give ${JSON.stringify(turn)}; [ ! -d ${JSON.stringify(turn)} ] || exit 6`;
  assert.equal(sh(script).status, 0, 'the nested take waited nothing');
});

test('an unrelated caller still waits while the turn is held', t => {
  const { turn } = place(t);
  fs.mkdirSync(turn);
  const live = spawn('sleep', ['240']);
  t.after(() => live.kill());
  fs.writeFileSync(path.join(turn, 'pid'), String(live.pid));
  const waited = sh(`turn_take ${JSON.stringify(turn)} 1; echo $? $TURN_NESTED`);
  assert.equal(waited.stdout.trim(), '2', 'not nested: it timed out');
});

test("a turn named by a relative name lives under TMPDIR, not in the caller's folder", t => {
  const { root } = place(t);
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'rw-cwd-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  const r = spawnSync(
    'sh',
    [
      '-c',
      `. ${JSON.stringify(QUEUE)}; turn_take sim 5 && [ -f ${JSON.stringify(root)}/sim/pid ] && turn_give sim && [ ! -d ${JSON.stringify(root)}/sim ]`,
    ],
    {
      cwd,
      encoding: 'utf8',
      env: { ...env, TMPDIR: root },
    },
  );
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(fs.readdirSync(cwd), [], "nothing was written in the caller's folder");
});

test('a priority waiter takes the next turn ahead of queued normal waiters without interrupting the holder', async t => {
  const { root, turn } = place(t);
  const log = path.join(root, 'order');
  const queueDir = turn + '.queue';
  fs.mkdirSync(turn);
  const holder = spawn('sleep', ['240']);
  t.after(() => holder.kill());
  fs.writeFileSync(path.join(turn, 'pid'), String(holder.pid));
  const waitForCount = (count, waiter) =>
    waitFor(() => fs.existsSync(queueDir) && fs.readdirSync(queueDir).length >= count, waiter, `${count} queued tickets in ${queueDir}`);
  const waiters = [];
  const startWaiter = (name, extraEnv = {}) => {
    const script = `. ${JSON.stringify(QUEUE)}; turn_take ${JSON.stringify(turn)} 30 && { echo ${name} >>${JSON.stringify(log)}; sleep 0.2; turn_give ${JSON.stringify(turn)}; }`;
    const waiter = spawn('sh', ['-c', script], { env: { ...env, ...extraEnv } });
    waiters.push(new Promise(resolve => waiter.on('exit', resolve)));
    return waiter;
  };
  await waitForCount(1, startWaiter('normal-1'));
  await waitForCount(2, startWaiter('normal-2'));
  // Priority waiters arrive after both normal waiters, yet must run first (FIFO among themselves) once the live holder ends.
  await waitForCount(3, startWaiter('prio-1', { TURN_PRIORITY: '1' }));
  await waitForCount(4, startWaiter('prio-2', { TURN_PRIORITY: '1' }));
  // While the holder is alive, turn_ahead for a priority caller counts only priority tickets (2), not normal ones (4).
  const aheadPrio = spawnSync('sh', ['-c', `. ${JSON.stringify(QUEUE)}; turn_ahead ${JSON.stringify(turn)}`], {
    encoding: 'utf8',
    env: { ...env, TURN_PRIORITY: '1' },
  });
  assert.equal(aheadPrio.stdout.trim(), '2');
  assert.ok(!fs.existsSync(log), 'the live holder was not interrupted');
  holder.kill();
  assert.deepEqual(await Promise.all(waiters), [0, 0, 0, 0]);
  assert.deepEqual(fs.readFileSync(log, 'utf8').trim().split('\n'), ['prio-1', 'prio-2', 'normal-1', 'normal-2']);
  assert.deepEqual(fs.readdirSync(queueDir), []);
});

test('a dead priority waiter is swept and does not block normal waiters', t => {
  const { turn } = place(t);
  fs.mkdirSync(turn + '.queue');
  fs.writeFileSync(path.join(turn + '.queue', `0-0000000001.000000-${deadPid()}`), '');
  assert.equal(sh(`turn_take ${JSON.stringify(turn)} 10 && turn_give ${JSON.stringify(turn)}`).status, 0);
  assert.deepEqual(fs.readdirSync(turn + '.queue'), []);
});

test('a 3-run batch yields to a priority waiter after run 1 and finishes ahead of later normal waiters', async t => {
  const { root, turn } = place(t);
  const quiet = path.join(root, 'quiet');
  const log = path.join(root, 'order');
  const run1Started = path.join(root, 'run1-started');
  const releaseRun1 = path.join(root, 'release-run1');
  const queueDir = turn + '.queue';

  const batchScript = `
    set -eu
    . ${JSON.stringify(QUEUE)}
    busy() { quiet_held ${JSON.stringify(quiet)}; }
    turn_take ${JSON.stringify(turn)} 20 busy
    quiet_take ${JSON.stringify(quiet)}
    trap 'quiet_give ${JSON.stringify(quiet)}; turn_give ${JSON.stringify(turn)}' EXIT
    for i in 1 2 3; do
      if [ "$i" -gt 1 ] && turn_priority_waiting ${JSON.stringify(turn)}; then
        echo batch-yield >>${JSON.stringify(log)}
        turn_yield ${JSON.stringify(turn)} 20 busy ${JSON.stringify(quiet)}
      fi
      echo "batch-$i" >>${JSON.stringify(log)}
      if [ "$i" = 1 ]; then
        : >${JSON.stringify(run1Started)}
        until [ -f ${JSON.stringify(releaseRun1)} ]; do sleep 0.02; done
      else
        sleep 0.05
      fi
    done
  `;
  const batch = spawn('sh', ['-c', batchScript], { env });
  const batchProc = new Promise(resolve => batch.on('exit', resolve));
  await waitFor(() => fs.existsSync(run1Started), batch, 'batch run 1 start');

  // A normal waiter queues first during run 1, followed by a priority waiter.
  const procs = new Map(); // name -> its process
  const waiterScript = (name, extraEnv = {}) => {
    const script = `
      set -eu
      . ${JSON.stringify(QUEUE)}
      busy() { quiet_held ${JSON.stringify(quiet)}; }
      turn_take ${JSON.stringify(turn)} 20 busy
      quiet_take ${JSON.stringify(quiet)}
      echo ${name} >>${JSON.stringify(log)}
      sleep 0.15
      quiet_give ${JSON.stringify(quiet)}
      turn_give ${JSON.stringify(turn)}
    `;
    const waiter = spawn('sh', ['-c', script], { env: { ...env, ...extraEnv } });
    procs.set(name, waiter);
    return new Promise(resolve => waiter.on('exit', resolve));
  };

  const normalProc = waiterScript('normal-after');
  await waitFor(
    () => fs.existsSync(queueDir) && fs.readdirSync(queueDir).length >= 1,
    procs.get('normal-after'),
    'the normal waiter ticket',
  );
  const prioProc = waiterScript('prio-gate', { TURN_PRIORITY: '1' });
  await waitFor(
    () => fs.existsSync(queueDir) && fs.readdirSync(queueDir).length >= 2,
    procs.get('prio-gate'),
    'the priority waiter ticket',
  );
  fs.writeFileSync(releaseRun1, '');

  assert.deepEqual(await Promise.all([batchProc, normalProc, prioProc]), [0, 0, 0]);
  assert.deepEqual(fs.readFileSync(log, 'utf8').trim().split('\n'), [
    'batch-1',
    'batch-yield',
    'prio-gate',
    'batch-2',
    'batch-3',
    'normal-after',
  ]);
  assert.ok(!fs.existsSync(turn), 'turn released at end');
  assert.ok(!fs.existsSync(quiet), 'quiet lock released at end');
  assert.deepEqual(fs.readdirSync(queueDir), [], 'queue empty at end');
});

test('priority holders, nested holders, and dead priority tickets do not cause a yield', t => {
  const { root, turn } = place(t);
  const quiet = path.join(root, 'quiet');
  const queueDir = turn + '.queue';

  // 1. A dead priority ticket is swept and turn_priority_waiting returns 1.
  fs.mkdirSync(queueDir, { recursive: true });
  fs.writeFileSync(path.join(queueDir, `0-0000000001.000000-${deadPid()}`), '');
  const deadCheck = sh(`turn_priority_waiting ${JSON.stringify(turn)}; echo $?`);
  assert.equal(deadCheck.stdout.trim(), '1');
  assert.deepEqual(fs.readdirSync(queueDir), []);

  // 2. A priority holder (TURN_PRIORITY=1) never yields even when a live priority waiter is queued.
  const live = spawn('sleep', ['240']);
  t.after(() => live.kill());
  const prioDirect = spawnSync(
    'sh',
    [
      '-c',
      `set -eu
       . ${JSON.stringify(QUEUE)}
       turn_take ${JSON.stringify(turn)} 5
       quiet_take ${JSON.stringify(quiet)}
       : >${JSON.stringify(queueDir)}/0-0000000003.000000-${live.pid}
       turn_yield ${JSON.stringify(turn)} 1 '' ${JSON.stringify(quiet)}
       [ "$(cat ${JSON.stringify(turn)}/pid)" = "$$" ]
       [ -f ${JSON.stringify(quiet)} ]
       quiet_give ${JSON.stringify(quiet)}
       turn_give ${JSON.stringify(turn)}
       rm -f ${JSON.stringify(queueDir)}/0-0000000003.000000-${live.pid}`,
    ],
    { encoding: 'utf8', env: { ...env, TURN_PRIORITY: '1' } },
  );
  assert.equal(prioDirect.status, 0, prioDirect.stderr);

  // 3. A nested holder (TURN_NESTED=1) never yields.
  const nestedDirect = sh(
    `set -eu
     turn_take ${JSON.stringify(turn)} 5
     quiet_take ${JSON.stringify(quiet)}
     : >${JSON.stringify(queueDir)}/0-0000000004.000000-${live.pid}
     sh -c '. ${JSON.stringify(QUEUE)}; turn_take ${JSON.stringify(turn)} 2; [ "$TURN_NESTED" = 1 ]; turn_yield ${JSON.stringify(turn)} 1 "" ${JSON.stringify(quiet)}'
     [ "$(cat ${JSON.stringify(turn)}/pid)" = "$$" ]
     [ -f ${JSON.stringify(quiet)} ]
     quiet_give ${JSON.stringify(quiet)}
     turn_give ${JSON.stringify(turn)}`,
  );
  assert.equal(nestedDirect.status, 0, nestedDirect.stderr);
  live.kill();
});

test('gate_wait and turn_take hold non-priority callers without timing out while a gate runs, log wait/resume, and let priority callers through', async t => {
  const { root, turn } = place(t);
  const gates = path.join(root, 'gates');
  fs.mkdirSync(gates);
  const gateHolder = spawn('sleep', ['240']);
  t.after(() => gateHolder.kill());
  fs.writeFileSync(path.join(gates, 'active-gate'), `${gateHolder.pid}\n`);
  // Stale gate marker must be swept without holding.
  fs.writeFileSync(path.join(gates, 'stale-gate'), `${deadPid()}\n`);

  // Priority caller passes straight through even while the gate is live.
  const prio = spawnSync(
    'sh',
    [
      '-c',
      `. ${JSON.stringify(QUEUE)}; gate_wait ${JSON.stringify(gates)} gate; turn_take ${JSON.stringify(turn)} 1 && turn_give ${JSON.stringify(turn)}`,
    ],
    { encoding: 'utf8', env: { ...env, TURN_PRIORITY: '1', TURN_GATE_DIR: gates } },
  );
  assert.equal(prio.status, 0, prio.stderr);

  // Non-priority turn_take with a tiny 1 s timeout waits past 1.3 s while the gate lives, never times out, and resumes cleanly.
  const log = path.join(root, 'resumed');
  let stderr = '';
  const normal = new Promise(resolve => {
    const child = spawn(
      'sh',
      [
        '-c',
        `. ${JSON.stringify(QUEUE)}; turn_take ${JSON.stringify(turn)} 1 && { echo resumed >${JSON.stringify(log)}; turn_give ${JSON.stringify(turn)}; }`,
      ],
      { env: { ...env, TURN_GATE_DIR: gates, TURN_LABEL: 'lane-job' } },
    );
    child.stderr.on('data', d => {
      stderr += d.toString();
    });
    child.on('exit', resolve);
  });

  await sleep(1300);
  assert.ok(!fs.existsSync(log), 'non-priority caller must stay held while gate is live');
  gateHolder.kill();
  assert.equal(await normal, 0, stderr);
  assert.equal(fs.readFileSync(log, 'utf8').trim(), 'resumed');
  assert.match(stderr, /lane-job: waiting for a running gate to finish/);
  assert.match(stderr, /lane-job: waited \d+ s for a running gate; resuming/);
  assert.ok(!fs.existsSync(path.join(gates, 'stale-gate')), 'stale gate marker swept');
});

test('turn_priority_waiting triggers turn_yield when a gate starts, and gate_renice_local renices non-priority running jobs', async t => {
  const { root, turn } = place(t);
  const gates = path.join(root, 'gates');
  const jobs = path.join(root, 'jobs');
  fs.mkdirSync(gates);
  fs.mkdirSync(jobs);

  // 1. turn_priority_waiting sees a live gate even with no 0-* ticket queued.
  const gateHolder = spawn('sleep', ['240']);
  t.after(() => gateHolder.kill());
  fs.writeFileSync(path.join(gates, 'g1'), `${gateHolder.pid}\n`);
  const waiting = spawnSync('sh', ['-c', `. ${JSON.stringify(QUEUE)}; turn_priority_waiting ${JSON.stringify(turn)}; echo $?`], {
    encoding: 'utf8',
    env: { ...env, TURN_GATE_DIR: gates },
  });
  assert.equal(waiting.stdout.trim(), '0', 'active gate makes turn_priority_waiting return 0');
  gateHolder.kill();

  // 2. gate_renice_local raises niceness on a normal local turn holder and a registered job, but skips priority turns.
  const normalJob = spawn('sleep', ['240']);
  const normalTurnProc = spawn('sleep', ['240']);
  const prioTurnProc = spawn('sleep', ['240']);
  t.after(() => {
    normalJob.kill();
    normalTurnProc.kill();
    prioTurnProc.kill();
  });
  fs.writeFileSync(path.join(jobs, 'make-1'), `${normalJob.pid}\n`);
  fs.writeFileSync(path.join(jobs, 'make-dead'), `${deadPid()}\n`);
  fs.mkdirSync(turn);
  fs.writeFileSync(path.join(turn, 'pid'), `${normalTurnProc.pid}\n`);
  fs.writeFileSync(path.join(turn, 'kind'), 'normal\n');

  const rn = sh(`gate_renice_local ${JSON.stringify(turn)} ${JSON.stringify(jobs)} 15`);
  assert.equal(rn.status, 0, rn.stderr);
  const niceOf = pid => Number(spawnSync('ps', ['-o', 'nice=', '-p', String(pid)], { encoding: 'utf8' }).stdout.trim());
  assert.ok(niceOf(normalJob.pid) >= 15, `expected normal job nice >= 15, got ${niceOf(normalJob.pid)}`);
  assert.ok(niceOf(normalTurnProc.pid) >= 15, `expected normal turn nice >= 15, got ${niceOf(normalTurnProc.pid)}`);
  assert.ok(!fs.existsSync(path.join(jobs, 'make-dead')), 'dead job file swept');

  // Priority turn must not be reniced.
  const prioTurn = path.join(root, 'prio-turn');
  fs.mkdirSync(prioTurn);
  fs.writeFileSync(path.join(prioTurn, 'pid'), `${prioTurnProc.pid}\n`);
  fs.writeFileSync(path.join(prioTurn, 'kind'), 'priority\n');
  const beforeNice = niceOf(prioTurnProc.pid);
  sh(`gate_renice_local ${JSON.stringify(prioTurn)} '' 15`);
  assert.equal(niceOf(prioTurnProc.pid), beforeNice, 'priority turn must not be reniced');
});

test('turn_run_yielding stops its command the moment a priority waiter asks, lets it run, and runs the command again whole', async t => {
  const { root, turn } = place(t);
  const log = path.join(root, 'order');
  const tries = path.join(root, 'tries');
  const queueDir = turn + '.queue';
  // The command: its first try waits (a long simulator page), and is ended only by the waiter's arrival; its second runs
  // through. Each try prints a line, and only the finished one's should reach the holder's output.
  const command = path.join(root, 'page.sh');
  fs.writeFileSync(
    command,
    `n=$(( $(cat ${JSON.stringify(tries)} 2>/dev/null || echo 0) + 1 ))\necho $n >${JSON.stringify(tries)}\necho try-$n\necho try-$n >>${JSON.stringify(log)}\n[ $n -gt 1 ] || sleep 30\n`,
  );
  let out = '',
    err = '';
  const holder = spawn(
    'sh',
    [
      '-c',
      `. ${JSON.stringify(QUEUE)}; turn_take ${JSON.stringify(turn)} 30 && { turn_run_yielding ${JSON.stringify(turn)} 30 '' '' sh ${JSON.stringify(command)}; rc=$?; turn_give ${JSON.stringify(turn)}; exit $rc; }`,
    ],
    { env: { ...env, TURN_LABEL: 'holder' } },
  );
  holder.stdout.on('data', chunk => (out += chunk));
  holder.stderr.on('data', chunk => (err += chunk));
  const holderDone = new Promise(resolve => holder.on('exit', resolve));
  t.after(() => holder.kill());
  await waitFor(() => fs.existsSync(tries), holder, "the holder's command to start");
  const priority = new Promise(resolve =>
    spawn(
      'sh',
      [
        '-c',
        `. ${JSON.stringify(QUEUE)}; turn_take ${JSON.stringify(turn)} 30 && { echo priority >>${JSON.stringify(log)}; turn_give ${JSON.stringify(turn)}; }`,
      ],
      { env: { ...env, TURN_PRIORITY: '1' } },
    ).on('exit', resolve),
  );
  assert.deepEqual(await Promise.all([holderDone, priority]), [0, 0], err);
  assert.deepEqual(fs.readFileSync(log, 'utf8').trim().split('\n'), ['try-1', 'priority', 'try-2']);
  assert.equal(out, 'try-2\n', 'only the finished try printed its output');
  assert.match(err, /^holder: a gate or a priority run asked for this Mac \d+ s into the run: it stopped and gave the turn/m);
  assert.ok(!fs.existsSync(turn), 'the turn was given back');
  assert.deepEqual(fs.readdirSync(queueDir), []);
});

test('turn_run_yielding runs a priority holder’s command once, as is, whoever waits', t => {
  const { turn } = place(t);
  const r = spawnSync(
    'sh',
    [
      '-c',
      `. ${JSON.stringify(QUEUE)}; turn_take ${JSON.stringify(turn)} 5 && turn_run_yielding ${JSON.stringify(turn)} 5 '' '' sh -c 'echo out; echo err >&2; exit 3'`,
    ],
    { encoding: 'utf8', env: { ...env, TURN_PRIORITY: '1' } },
  );
  assert.equal(r.status, 3);
  assert.equal(r.stdout, 'out\n');
  assert.equal(r.stderr, 'err\n');
});

// A process's state letter from ps: T while stopped.
const stateOf = pid =>
  String(spawnSync('ps', ['-o', 'stat=', '-p', String(pid)]).stdout)
    .trim()
    .charAt(0);
test('quiet_pause stops exactly the processes named, never its own shell, and quiet_resume lets them all go on', async t => {
  const { root } = place(t);
  const state = path.join(root, 'paused');
  const a = spawn('sleep', ['240']),
    b = spawn('sleep', ['240']),
    other = spawn('sleep', ['240']);
  t.after(() => [a, b, other].forEach(p => p.kill('SIGKILL')));
  // the second call names its own guard and the guard's children too, as a caller picking processes by folder can
  const run = sh(
    `quiet_pause ${JSON.stringify(state)} 60 $$ ${a.pid} ${b.pid} $$ notapid; g=$(cat ${JSON.stringify(state)}/guard/pid); quiet_pause ${JSON.stringify(state)} 60 $$ ${a.pid} $g $(pgrep -P $g); echo "$g"`,
  );
  assert.equal(run.status, 0, run.stderr);
  const [first, second, guard] = run.stdout.trim().split('\n');
  assert.deepEqual([first, second], ['2', '0'], 'the second call adds none twice, stops not its guard, and the caller is never stopped');
  assert.notEqual(stateOf(Number(guard)), 'T', 'the guard runs on');
  assert.equal(stateOf(a.pid), 'T');
  assert.equal(stateOf(b.pid), 'T');
  assert.notEqual(stateOf(other.pid), 'T', 'a process not named runs on');
  assert.equal(sh(`quiet_resume ${JSON.stringify(state)}`).status, 0);
  await waitFor(() => stateOf(a.pid) !== 'T' && stateOf(b.pid) !== 'T', [a, b], 'both stopped processes to run again');
  assert.ok(!fs.existsSync(state), 'the record goes with the resume');
});

test('a quiet holder that dies, or outstays its most seconds, never leaves the processes it stopped stopped', async t => {
  const { root } = place(t);
  const victim = spawn('sleep', ['240']),
    late = spawn('sleep', ['240']);
  t.after(() => [victim, late].forEach(p => p.kill('SIGKILL')));
  // the holder: a shell that pauses the victim and dies without resuming it
  const held = path.join(root, 'held');
  const holder = sh(`sh -c '. ${QUEUE}; quiet_pause ${held} 60 $$ ${victim.pid} >/dev/null' `);
  assert.equal(holder.status, 0, holder.stderr);
  await waitFor(() => stateOf(victim.pid) !== 'T', victim, 'the guard to resume the stopped process once its holder has ended');
  await waitFor(() => !fs.existsSync(held), 'the record of the pause to go with the resume');
  // a live holder that outstays its most seconds
  const capped = path.join(root, 'capped');
  const keeper = spawn('sleep', ['240']);
  t.after(() => keeper.kill('SIGKILL'));
  assert.equal(sh(`quiet_pause ${capped} 1 ${keeper.pid} ${late.pid}`).stdout.trim(), '1');
  assert.equal(stateOf(late.pid), 'T');
  await waitFor(
    () => stateOf(late.pid) !== 'T',
    [late, keeper],
    'the guard to resume the stopped process after its most seconds, though the holder lives',
  );
});

test('job_try: heavy work starts by the count, a gate before a lane and the older gate first; a job inside one goes on in its place', async t => {
  const dir = place(t).root,
    jobs = path.join(dir, 'heavy');
  // each caller is a live process of its own, named to job_try as the holder
  const callers = Object.fromEntries(
    ['lane-1', 'lane-2', 'lane-3', 'gate-old', 'gate-new', 'gate-last'].map(name => [
      name,
      spawn('/bin/sleep', ['60'], { stdio: 'ignore' }),
    ]),
  );
  t.after(() => Object.values(callers).forEach(child => child.kill('SIGKILL')));
  const asked = {};
  const job = (name, extra = {}) => {
    const run = sh(
      `_job_mine=${JSON.stringify(asked[name] ?? '')}; job_try ${JSON.stringify(jobs)} 2; rc=$?; echo "$_job_mine"; exit $rc`,
      { TURN_HOLDER: String(callers[name].pid), ...extra },
    );
    asked[name] = run.stdout.trim();
    return run.status === 0;
  };
  const gate = since => ({ TURN_PRIORITY: '1', TURN_SINCE: String(since) });
  const ends = name => sh(`job_give ${JSON.stringify(jobs)}`, { TURN_HOLDER: String(callers[name].pid) });
  assert.ok(job('lane-1'));
  assert.ok(job('lane-2'));
  assert.ok(!job('lane-3'), 'two at once');
  assert.ok(job('gate-old', gate(100)), 'a gate never waits for a lane');
  assert.ok(job('gate-last', gate(300)));
  assert.ok(!job('gate-new', gate(400)), 'gates are counted too');
  ends('lane-1');
  ends('lane-2');
  assert.ok(!job('lane-3'), 'a lane waits while the gates fill the Mac');
  ends('gate-last');
  assert.ok(!job('lane-3'), 'and behind a gate that waits');
  assert.ok(!job('gate-last', gate(500)), 'the gate that waits longer goes first');
  assert.ok(job('gate-new', gate(400)));
  await Promise.all(
    ['gate-last', 'gate-old', 'gate-new'].map(name => {
      callers[name].kill('SIGKILL');
      return new Promise(resolve => callers[name].once('exit', resolve));
    }),
  );
  assert.ok(job('lane-3'), 'the dead leave the line and their places');
  // a job started by one at work
  const inside = sh(`job_try ${JSON.stringify(jobs)} 1`);
  assert.equal(inside.status, 1, 'the one place is held');
  ends('lane-3');
  const nested = sh(`job_try ${JSON.stringify(jobs)} 1 && job_try ${JSON.stringify(jobs)} 1; echo nested=$JOB_NESTED`);
  assert.match(nested.stdout, /nested=1/, nested.stderr);
});

test('job_try: one line for two places: the first of it takes the one that is free, by rank and then in the order asked', t => {
  const jobs = path.join(place(t).root, 'suites');
  const names = ['one', 'two', 'lane-old', 'lane-new', 'handed-back'];
  const callers = Object.fromEntries(names.map(name => [name, spawn('/bin/sleep', ['60'], { stdio: 'ignore' })]));
  t.after(() => Object.values(callers).forEach(child => child.kill('SIGKILL')));
  const call = (name, what, extra = {}) =>
    sh(`${what}`, { TURN_HOLDER: String(callers[name].pid), JOBS: jobs, TURN_FOR: `/lanes/${name}`, ...extra }).stdout.trim();
  const either = 'job_try "$JOBS" 1 here && echo here || { job_try "$JOBS" 1 there && echo there; } || echo waits';
  assert.equal(call('one', either), 'here');
  assert.equal(call('two', either), 'there');
  assert.equal(call('lane-new', either, { TURN_SINCE: '1700000200' }), 'waits', 'one at a time in each');
  assert.equal(call('lane-old', either, { TURN_SINCE: '1700000100' }), 'waits');
  assert.equal(call('handed-back', either, { TURN_SINCE: '1700000300', JOB_RANK: '1' }), 'waits');
  assert.equal(fs.readdirSync(`${jobs}.queue`).length, 3);
  call('two', 'job_give "$JOBS"');
  // a waiter keeps its ticket in _job_mine: these ask again with it
  const again = (name, since, rank = '') =>
    call(name, `_job_mine="$JOBS.queue/${rank}$(printf '%017.6f' ${since})-$TURN_HOLDER"; ${either}`);
  assert.equal(again('lane-old', 1700000100), 'waits', 'behind the one with a rank');
  assert.equal(again('handed-back', 1700000300, '1-'), 'there');
  call('one', 'job_give "$JOBS"');
  assert.equal(again('lane-new', 1700000200), 'waits', 'behind the one that asked before it');
  assert.equal(again('lane-old', 1700000100), 'here');
});

test('a turn taken elsewhere leaves the line; a gate marker may be in any of several folders, and a lock is left to its owner', t => {
  const dir = place(t).root,
    turn = path.join(dir, 'turn');
  fs.mkdirSync(turn);
  const holder = spawn('/bin/sleep', ['60'], { stdio: 'ignore' });
  t.after(() => holder.kill('SIGKILL'));
  fs.writeFileSync(path.join(turn, 'pid'), String(holder.pid));
  const went = sh(`TURN_ELSEWHERE=true; turn_take ${JSON.stringify(turn)} 60; echo rc=$?`);
  assert.match(went.stdout, /rc=3/);
  assert.deepEqual(fs.readdirSync(`${turn}.queue`), []);
  const [gates, lock] = ['gates', 'publish.lock'].map(name => path.join(dir, name));
  fs.mkdirSync(gates);
  fs.mkdirSync(lock);
  const held = () => sh(`gate_held "${gates}:${lock}"`).status === 0;
  assert.ok(!held());
  fs.writeFileSync(path.join(lock, 'pid'), String(process.pid));
  assert.ok(held());
  fs.writeFileSync(path.join(lock, 'pid'), '999999');
  assert.ok(!held());
  assert.ok(fs.existsSync(path.join(lock, 'pid')));
});
