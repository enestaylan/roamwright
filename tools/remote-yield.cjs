// Cooperative remote-turn yielding for headless browser looks running under remote-runner.sh.
// When a priority measurement waits for the remote host to fall quiet (its ticket in turn-priority/) while a non-priority
// look holds a turn, the look navigates its active page to about:blank (freeing the GPU), releases its remote turn, waits
// without timing out until the measurement has the Mac and is done, and re-acquires a free turn before resuming. It does the
// same for a lane's measurement that has emptied the Mac for half a minute (turn-held: no look may start beside this one), and
// then goes on before the looks that asked after it had begun; and for another lane's look that waits, once it has held its turn for ROAMWRIGHT_TURN_LONG seconds (300) or when its own
// lane holds a second turn, and asks again in the line the waiting looks stand in (turn-wait/, turns.sh). A gate's own looks take gate turns and never ask a look to yield, so a running gate alone never stops one. Priority runs and
// measurements never receive ROAMWRIGHT_TURN_WORK and never yield (the runner stops and reruns a measurement a gate meets).
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const STALE_UNOWNED_MS = 20 * 60 * 1000;

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err && err.code === 'EPERM';
  }
}

function readMarkerPid(filePath) {
  try {
    const raw = fs.readFileSync(filePath, 'utf8').trim();
    const first = raw.split(/\s+/)[0];
    if (/^\d+$/.test(first)) return Number(first);
  } catch {}
  return 0;
}

function dirHasLiveMarker(dirPath) {
  let entries;
  try {
    entries = fs.readdirSync(dirPath);
  } catch {
    return false;
  }
  const now = Date.now();
  for (const name of entries) {
    const full = path.join(dirPath, name);
    let stat;
    try {
      stat = fs.statSync(full);
    } catch {
      continue;
    }
    if (!stat.isFile()) continue;
    const pid = readMarkerPid(full);
    if (pid > 0) {
      if (isPidAlive(pid)) return true;
    } else if (now - stat.mtimeMs < STALE_UNOWNED_MS) {
      return true;
    }
  }
  return false;
}

/**
 * Reports whether a live priority measurement waits for the remote host (a ticket in `turn-priority/`).
 *
 * @param {string} workDir Absolute path to the remote runner work directory.
 * @returns {boolean} True when a live priority waiter is present.
 */
function hasPriorityWaiter(workDir) {
  if (!workDir) return false;
  return dirHasLiveMarker(path.join(workDir, 'turn-priority'));
}

// Whether a lane's measurement has held the Mac for `waitedMs` and waits for the looks at work to end.
function holdWaits(workDir, waitedMs = 30_000) {
  const hold = path.join(workDir, 'turn-held');
  try {
    const [pid, , kind] = fs.readFileSync(`${hold}.pid`, 'utf8').trim().split(/\s+/);
    return kind === 'normal' && isPidAlive(Number(pid)) && Date.now() - fs.statSync(hold).mtimeMs >= waitedMs;
  } catch {
    return false;
  }
}

// The lanes' turns held: [{ pid, lane, since }]; the fourth word of a turn's file is its lane (turns.sh).
function turnsHeld(workDir) {
  return ['1', '2', '3'].flatMap(key => {
    const file = path.join(workDir, `turn-${key}.pid`);
    try {
      const [pid, , , lane = ''] = fs.readFileSync(file, 'utf8').trim().split(/\s+/);
      return [{ pid: Number(pid), lane, since: fs.statSync(file).mtimeMs }];
    } catch {
      return [];
    }
  });
}

// The runs that wait for a lane's turn, in the order they asked: [{ name, lane, since }].
function turnsWaiting(workDir) {
  const dir = path.join(workDir, 'turn-wait');
  let names = [];
  try {
    names = fs.readdirSync(dir).filter(name => /-[lm]$/.test(name));
  } catch {}
  return names.sort().flatMap(name => {
    try {
      const file = path.join(dir, name);
      const [pid, , , lane = ''] = fs.readFileSync(file, 'utf8').trim().split(/\s+/);
      return isPidAlive(Number(pid)) ? [{ name, lane, since: fs.statSync(file).mtimeMs }] : [];
    } catch {
      return [];
    }
  });
}

/**
 * Reports whether a look should give its turn up to another lane's look: one has waited ten seconds or more, and this run has
 * held its turn for long, or its lane took another turn before it.
 *
 * @param {string} workDir Absolute path to the remote runner work directory.
 * @param {object} options The run.
 * @param {number|string} options.pid Remote shell PID recorded in `turn-*.pid`.
 * @param {string} options.lane The lane it runs for.
 * @param {number} [options.longMs=300000] How long is long.
 * @param {number} [options.waitedMs=10000] How long the other must have waited.
 * @returns {boolean} True when it should yield.
 */
function hasLaneWaiter(workDir, { pid, lane, longMs = 300_000, waitedMs = 10_000 } = {}) {
  if (!workDir || !lane) return false;
  const held = turnsHeld(workDir);
  const own = held.find(turn => turn.pid === Number(pid));
  const second = own && held.some(turn => turn !== own && turn.lane === lane && turn.since <= own.since);
  if (!own || (!second && Date.now() - own.since < longMs)) return false;
  return turnsWaiting(workDir).some(
    run => run.name.endsWith('-l') && !held.some(turn => turn.lane && turn.lane === run.lane) && Date.now() - run.since >= waitedMs,
  );
}

function releaseOneTurn(workDir, turnKey, ownerPid) {
  const dir = path.join(workDir, `turn-${turnKey}`);
  const pidFile = `${dir}.pid`;
  const cur = readMarkerPid(pidFile);
  if (cur && cur !== ownerPid) return;
  try {
    fs.unlinkSync(pidFile);
  } catch {}
  try {
    fs.rmdirSync(dir);
  } catch {}
}

/**
 * Releases the remote turn currently held by the parent remote shell so a waiting priority measurement can take the Mac.
 *
 * @param {string} workDir Absolute path to the remote runner work directory.
 * @param {object} options Ownership details for the held turn.
 * @param {number|string} options.pid Remote shell PID recorded in `turn-*.pid`.
 * @param {string} [options.turnFile] Path to the file holding the current turn key (`1`..`3`).
 */
function releaseRemoteTurn(workDir, { pid, turnFile = '' } = {}) {
  const ownerPid = Number(pid);
  if (!workDir || !ownerPid) return;
  let cur = '';
  if (turnFile) {
    try {
      cur = fs.readFileSync(turnFile, 'utf8').trim();
    } catch {}
  }
  const keys = cur ? [cur] : ['1', '2', '3'];
  for (const k of keys) releaseOneTurn(workDir, k, ownerPid);
  if (turnFile) {
    try {
      fs.writeFileSync(turnFile, '');
    } catch {}
  }
}

function tryClaimTurn(workDir, turnKey, ownerPid, host, lane) {
  const dir = path.join(workDir, `turn-${turnKey}`);
  try {
    fs.mkdirSync(dir);
  } catch {
    return false;
  }
  try {
    fs.writeFileSync(`${dir}.pid`, `${ownerPid} ${host} normal ${lane}\n`);
    return true;
  } catch {
    try {
      fs.rmdirSync(dir);
    } catch {}
    return false;
  }
}

// The line for a look, by turn-batch (turns.sh): nobody's while the next measurement of a row may go, and without the
// measurements while it is the looks' time.
function lineOfLooks(workDir) {
  const line = turnsWaiting(workDir);
  let until = [];
  try {
    until = fs.readFileSync(path.join(workDir, 'turn-batch'), 'utf8').trim().split(' ').slice(2).map(Number);
  } catch {}
  const [row = 0, theirs = 0] = until;
  const now = Math.floor(Date.now() / 1000);
  if (now < row && line.some(run => run.name.endsWith('-m'))) return [];
  return now < theirs ? line.filter(run => run.name.endsWith('-l')) : line;
}

// Whether the run of `ticket` may take a lane's turn now, by the rules of turns.sh's TAKE_TURN: nothing measures or is about to,
// it is the first in line of the lanes that hold none, the gate's runs leave room, and its lane leaves the last turn free.
function mayTake(workDir, ticket, lane, gateTurns) {
  if (hasPriorityWaiter(workDir) || fs.existsSync(path.join(workDir, 'turn-held'))) return false;
  const held = turnsHeld(workDir);
  const holds = who => Boolean(who) && held.some(turn => turn.lane === who);
  const waiting = lineOfLooks(workDir);
  if ((waiting.find(run => !holds(run.lane)) ?? waiting[0])?.name !== ticket) return false;
  if (holds(lane) && held.length >= 2) return false;
  const gates = fs.readdirSync(workDir).filter(name => /^turn-g\d+$/.test(name)).length;
  return !held.length || held.length + gates < gateTurns;
}

/**
 * Re-acquires a free turn for the parent shell, in the line of the runs that wait for one (`turn-wait/`).
 *
 * @param {string} workDir Absolute path to the remote runner work directory.
 * @param {object} options Ownership and polling details.
 * @param {number|string} options.pid Remote shell PID recorded in `turn-*.pid`.
 * @param {string} [options.turnFile] Path to the file updated with the acquired turn key so shell cleanup frees it.
 * @param {string} [options.lane] The lane it runs for.
 * @param {number} [options.gateTurns=4] How many browsers the Mac runs at once (RUNNER_GATE_TURNS).
 * @param {number} [options.pollMs=2000] Milliseconds between polls while waiting.
 * @param {number} [options.since] When it asked, in milliseconds: by default a second from now, behind whoever it gives way to,
 *   who may have asked in this one.
 * @returns {Promise<string>} Acquired turn key (`1`, `2` or `3`).
 */
async function acquireRemoteTurn(workDir, { pid, turnFile = '', lane = '', gateTurns = 4, pollMs = 2000, since } = {}) {
  const ownerPid = Number(pid);
  const host = os.hostname().split('.')[0] || 'remote';
  const stepMs = Math.max(25, Number(pollMs) || 2000);
  const line = path.join(workDir, 'turn-wait');
  const ticket = `${String(Math.floor((since ?? Date.now() + 1000) / 1000)).padStart(10, '0')}-${ownerPid}-l`;
  try {
    for (;;) {
      if (!fs.existsSync(path.join(line, ticket))) {
        fs.mkdirSync(line, { recursive: true });
        fs.writeFileSync(path.join(line, ticket), `${ownerPid} ${host} normal ${lane}\n`);
      }
      if (mayTake(workDir, ticket, lane, gateTurns))
        for (const k of ['1', '2', '3'])
          if (tryClaimTurn(workDir, k, ownerPid, host, lane)) {
            if (turnFile) {
              try {
                fs.writeFileSync(turnFile, `${k}\n`);
              } catch {}
            }
            return k;
          }
      await sleep(stepMs);
    }
  } finally {
    fs.rmSync(path.join(line, ticket), { force: true });
    try {
      fs.rmdirSync(line);
    } catch {}
  }
}

/**
 * Yields the current remote turn to a priority measurement that waits for the Mac, or to another lane's look (hasLaneWaiter),
 * freeing the GPU, and re-acquires a free turn. No-op for priority runs and measurements, or when nobody waits.
 *
 * @param {object} [options]
 * @param {object} [options.page] Active Playwright page navigated to `about:blank` before releasing the turn.
 * @param {Function} [options.onYield] Optional async callback run before releasing the turn (replaces `about:blank` navigation).
 * @param {Function} [options.onResume] Optional async callback run after re-acquiring a turn.
 * @param {string} [options.workDir] Override for `ROAMWRIGHT_TURN_WORK`.
 * @param {number|string} [options.pid] Override for `ROAMWRIGHT_TURN_PID`.
 * @param {string} [options.turnFile] Override for `ROAMWRIGHT_TURN_FILE`.
 * @param {string} [options.name] Override for `ROAMWRIGHT_TURN_NAME`.
 * @param {string} [options.lane] Override for `ROAMWRIGHT_TURN_LANE`.
 * @param {number} [options.pollMs] Override for `ROAMWRIGHT_TURN_POLL` (in milliseconds).
 * @param {Function} [options.log] Logger for wait/resume lines (defaults to `process.stderr.write`).
 * @returns {Promise<{ yielded: boolean, waitedMs: number, turn: string }>}
 */
async function yieldRemoteTurn(options = {}) {
  const workDir = options.workDir ?? process.env.ROAMWRIGHT_TURN_WORK ?? '';
  const pid = options.pid ?? process.env.ROAMWRIGHT_TURN_PID ?? '';
  const lane = options.lane ?? process.env.ROAMWRIGHT_TURN_LANE ?? '';
  const longMs = (Number(process.env.ROAMWRIGHT_TURN_LONG) || 300) * 1000;
  const emptied = Boolean(workDir && pid) && holdWaits(workDir, (Number(process.env.ROAMWRIGHT_HOLD_WAITS) || 30) * 1000);
  const measured = emptied || (Boolean(workDir && pid) && hasPriorityWaiter(workDir));
  if (!measured && !(workDir && pid && hasLaneWaiter(workDir, { pid, lane, longMs, waitedMs: Math.min(10_000, longMs) }))) {
    return { yielded: false, waitedMs: 0, turn: '' };
  }
  const turnFile = options.turnFile ?? process.env.ROAMWRIGHT_TURN_FILE ?? '';
  const name = options.name ?? process.env.ROAMWRIGHT_TURN_NAME ?? 'runner';
  const envPoll = Number(process.env.ROAMWRIGHT_TURN_POLL);
  const pollMs = options.pollMs ?? (Number.isFinite(envPoll) && envPoll > 0 ? Math.round(envPoll * 1000) : 2000);
  const log = options.log ?? (line => process.stderr.write(`${line}\n`));

  if (options.onYield) {
    await options.onYield();
  } else if (options.page && typeof options.page.goto === 'function' && !options.page.isClosed?.()) {
    await options.page.goto('about:blank').catch(() => {});
  }

  const since = emptied ? turnsHeld(workDir).find(turn => turn.pid === Number(pid))?.since : undefined;
  releaseRemoteTurn(workDir, { pid, turnFile });
  const whom = emptied ? "a lane's measurement" : measured ? 'a priority measurement' : "another lane's look";
  log(`${name}: yielding remote turn to ${measured && !emptied ? 'a waiting priority measurement' : `${whom} that waits`}`);
  const began = Date.now();
  const turn = await acquireRemoteTurn(workDir, {
    pid,
    turnFile,
    lane,
    gateTurns: Number(process.env.ROAMWRIGHT_TURN_GATES) || 4,
    pollMs,
    since,
  });
  const waitedMs = Date.now() - began;
  log(`${name}: waited ${Math.round(waitedMs / 1000)} s for ${whom}; resuming`);
  if (options.onResume) await options.onResume();
  return { yielded: true, waitedMs, turn };
}

module.exports = {
  hasPriorityWaiter,
  hasLaneWaiter,
  releaseRemoteTurn,
  acquireRemoteTurn,
  yieldRemoteTurn,
};
