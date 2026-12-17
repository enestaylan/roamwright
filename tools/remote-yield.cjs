// Cooperative remote-turn yielding for headless browser looks running under remote-runner.sh.
// When a priority measurement waits for the remote host to fall quiet (its ticket in turn-priority/) while a non-priority
// look holds a turn, the look navigates its active page to about:blank (freeing the GPU), releases its remote turn, waits
// without timing out until the measurement has the Mac and is done, and re-acquires a free turn before resuming. A gate's
// own looks take gate turns and never ask a look to yield, so a running gate alone never stops one. Priority runs and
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

function tryClaimTurn(workDir, turnKey, ownerPid, host) {
  const dir = path.join(workDir, `turn-${turnKey}`);
  try {
    fs.mkdirSync(dir);
  } catch {
    return false;
  }
  try {
    fs.writeFileSync(`${dir}.pid`, `${ownerPid} ${host} normal\n`);
    return true;
  } catch {
    try {
      fs.rmdirSync(dir);
    } catch {}
    return false;
  }
}

/**
 * Waits until no priority measurement waits for or holds the remote host, then re-acquires a free turn for the parent shell.
 *
 * @param {string} workDir Absolute path to the remote runner work directory.
 * @param {object} options Ownership and polling details.
 * @param {number|string} options.pid Remote shell PID recorded in `turn-*.pid`.
 * @param {string} [options.turnFile] Path to the file updated with the acquired turn key so shell cleanup frees it.
 * @param {number} [options.pollMs=2000] Milliseconds between polls while waiting.
 * @returns {Promise<string>} Acquired turn key (`1`, `2` or `3`).
 */
async function acquireRemoteTurn(workDir, { pid, turnFile = '', pollMs = 2000 } = {}) {
  const ownerPid = Number(pid);
  const host = os.hostname().split('.')[0] || 'remote';
  const stepMs = Math.max(25, Number(pollMs) || 2000);
  for (;;) {
    if (!hasPriorityWaiter(workDir) && !fs.existsSync(path.join(workDir, 'turn-held'))) {
      for (const k of ['1', '2', '3']) {
        if (tryClaimTurn(workDir, k, ownerPid, host)) {
          if (turnFile) {
            try {
              fs.writeFileSync(turnFile, `${k}\n`);
            } catch {}
          }
          return k;
        }
      }
    }
    await sleep(stepMs);
  }
}

/**
 * Yields the current remote turn while a priority measurement waits for the Mac, freeing the GPU and waiting until it is
 * done before re-acquiring a free turn. No-op for priority runs and measurements, or when no priority measurement waits.
 *
 * @param {object} [options]
 * @param {object} [options.page] Active Playwright page navigated to `about:blank` before releasing the turn.
 * @param {Function} [options.onYield] Optional async callback run before releasing the turn (replaces `about:blank` navigation).
 * @param {Function} [options.onResume] Optional async callback run after re-acquiring a turn.
 * @param {string} [options.workDir] Override for `ROAMWRIGHT_TURN_WORK`.
 * @param {number|string} [options.pid] Override for `ROAMWRIGHT_TURN_PID`.
 * @param {string} [options.turnFile] Override for `ROAMWRIGHT_TURN_FILE`.
 * @param {string} [options.name] Override for `ROAMWRIGHT_TURN_NAME`.
 * @param {number} [options.pollMs] Override for `ROAMWRIGHT_TURN_POLL` (in milliseconds).
 * @param {Function} [options.log] Logger for wait/resume lines (defaults to `process.stderr.write`).
 * @returns {Promise<{ yielded: boolean, waitedMs: number, turn: string }>}
 */
async function yieldRemoteTurn(options = {}) {
  const workDir = options.workDir ?? process.env.ROAMWRIGHT_TURN_WORK ?? '';
  const pid = options.pid ?? process.env.ROAMWRIGHT_TURN_PID ?? '';
  if (!workDir || !pid || !hasPriorityWaiter(workDir)) {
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

  releaseRemoteTurn(workDir, { pid, turnFile });
  log(`${name}: yielding remote turn to a waiting priority measurement`);
  const began = Date.now();
  const turn = await acquireRemoteTurn(workDir, { pid, turnFile, pollMs });
  const waitedMs = Date.now() - began;
  log(`${name}: waited ${Math.round(waitedMs / 1000)} s for a priority measurement; resuming`);
  if (options.onResume) await options.onResume();
  return { yielded: true, waitedMs, turn };
}

module.exports = {
  hasPriorityWaiter,
  releaseRemoteTurn,
  acquireRemoteTurn,
  yieldRemoteTurn,
};
