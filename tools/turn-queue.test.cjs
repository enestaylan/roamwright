'use strict';
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const QUEUE = path.join(__dirname, 'turn-queue.sh');
const env = { ...process.env, TURN_POLL: '0.1', TURN_PRIORITY: '' };
const sh = script => spawnSync('sh', ['-c', `. ${JSON.stringify(QUEUE)}; ${script}`], { encoding: 'utf8', env });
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
  const holder = spawn('sleep', ['30']);
  t.after(() => holder.kill());
  fs.writeFileSync(path.join(turn, 'pid'), String(holder.pid));
  const waiters = [];
  for (const name of ['first', 'second', 'third', 'fourth']) {
    const script = `. ${JSON.stringify(QUEUE)}; turn_take ${JSON.stringify(turn)} 30 && { echo ${name} >>${JSON.stringify(log)}; sleep 0.3; turn_give ${JSON.stringify(turn)}; }`;
    waiters.push(new Promise(resolve => spawn('sh', ['-c', script], { env }).on('exit', resolve)));
    await sleep(150); // each asks after the one before it
  }
  holder.kill();
  assert.deepEqual(await Promise.all(waiters), [0, 0, 0, 0]);
  assert.deepEqual(fs.readFileSync(log, 'utf8').trim().split('\n'), ['first', 'second', 'third', 'fourth']);
  assert.ok(!fs.existsSync(turn), 'the last waiter gave the turn back');
  assert.deepEqual(fs.readdirSync(turn + '.queue'), [], 'no ticket is left in the queue');
});

test('a holder whose process ended is freed at once; a live one keeps the turn past 20 minutes', t => {
  const { turn } = place(t);
  fs.mkdirSync(turn);
  fs.writeFileSync(path.join(turn, 'pid'), String(deadPid()));
  const started = Date.now();
  assert.equal(sh(`turn_take ${JSON.stringify(turn)} 10`).status, 0);
  assert.ok(Date.now() - started < 3000, 'the dead holder was swept on the first look');
  assert.equal(fs.readFileSync(path.join(turn, 'pid'), 'utf8').trim().length > 0, true);
  sh(`turn_give ${JSON.stringify(turn)}`);

  fs.mkdirSync(turn);
  const live = spawn('sleep', ['30']); // alive, and not a parent of the waiter (a parent would let it in, nested)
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
  assert.equal(sh(`turn_take ${JSON.stringify(turn)} 10`).status, 0);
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
  const script = `turn_take ${JSON.stringify(turn)} 5 || exit 9
    sh -c '. ${QUEUE}; turn_take ${turn} 2 || exit 3; [ "$TURN_NESTED" = 1 ] || exit 4; turn_give ${turn}' || exit $?
    [ "$(cat ${JSON.stringify(turn)}/pid)" = "$$" ] || exit 5
    turn_give ${JSON.stringify(turn)}; [ ! -d ${JSON.stringify(turn)} ] || exit 6`;
  const started = Date.now();
  assert.equal(sh(script).status, 0);
  assert.ok(Date.now() - started < 1500, 'the nested take did not wait');
});

test('an unrelated caller still waits while the turn is held', t => {
  const { turn } = place(t);
  fs.mkdirSync(turn);
  const live = spawn('sleep', ['30']);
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
  const holder = spawn('sleep', ['30']);
  t.after(() => holder.kill());
  fs.writeFileSync(path.join(turn, 'pid'), String(holder.pid));
  const waitForCount = async count => {
    const deadline = Date.now() + 10000;
    while (Date.now() < deadline) {
      if (fs.existsSync(queueDir) && fs.readdirSync(queueDir).length >= count) return;
      await sleep(30);
    }
    throw new Error(`expected ${count} queued tickets in ${queueDir}`);
  };
  const waiters = [];
  const startWaiter = (name, extraEnv = {}) => {
    const script = `. ${JSON.stringify(QUEUE)}; turn_take ${JSON.stringify(turn)} 30 && { echo ${name} >>${JSON.stringify(log)}; sleep 0.2; turn_give ${JSON.stringify(turn)}; }`;
    waiters.push(new Promise(resolve => spawn('sh', ['-c', script], { env: { ...env, ...extraEnv } }).on('exit', resolve)));
  };
  startWaiter('normal-1');
  await waitForCount(1);
  await sleep(20); // ensure distinct microsecond timestamp ordering
  startWaiter('normal-2');
  await waitForCount(2);
  await sleep(20);
  // Priority waiters arrive after both normal waiters, yet must run first (FIFO among themselves) once the live holder ends.
  startWaiter('prio-1', { TURN_PRIORITY: '1' });
  await waitForCount(3);
  await sleep(20);
  startWaiter('prio-2', { TURN_PRIORITY: '1' });
  await waitForCount(4);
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

  const waitFor = async (check, label) => {
    const deadline = Date.now() + 10000;
    while (Date.now() < deadline) {
      if (check()) return;
      await sleep(25);
    }
    throw new Error(`timed out waiting for ${label}`);
  };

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
  const batchProc = new Promise(resolve => spawn('sh', ['-c', batchScript], { env }).on('exit', resolve));
  await waitFor(() => fs.existsSync(run1Started), 'batch run 1 start');

  // A normal waiter queues first during run 1, followed by a priority waiter.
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
    return new Promise(resolve => spawn('sh', ['-c', script], { env: { ...env, ...extraEnv } }).on('exit', resolve));
  };

  const normalProc = waiterScript('normal-after');
  await waitFor(() => fs.existsSync(queueDir) && fs.readdirSync(queueDir).length >= 1, 'normal waiter ticket');
  await sleep(20);
  const prioProc = waiterScript('prio-gate', { TURN_PRIORITY: '1' });
  await waitFor(() => fs.existsSync(queueDir) && fs.readdirSync(queueDir).length >= 2, 'priority waiter ticket');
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
  const live = spawn('sleep', ['30']);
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
