// Cooperative remote-turn yielding for headless browser tools running under remote-runner.sh.
// When a priority gate (turn-gate/) or priority waiter (turn-priority/) arrives on the remote host while a
// non-priority browser tool holds a turn, the tool navigates its active page to about:blank (freeing the GPU),
// releases its remote turn, waits without timing out until the gate finishes, and re-acquires a free turn before
// resuming. Priority runs never receive ROAMWRIGHT_TURN_WORK and never yield.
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
 * Reports whether a live priority gate (`turn-gate/`) or priority waiter (`turn-priority/`) is active on the remote host.
 *
 * @param {string} workDir Absolute path to the remote runner work directory.
 * @returns {boolean} True when a live gate or priority waiter is present.
 */
function hasLiveGateOrPriority(workDir) {
  if (!workDir) return false;
  return dirHasLiveMarker(path.join(workDir, 'turn-gate')) || dirHasLiveMarker(path.join(workDir, 'turn-priority'));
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
 * Releases the remote turn(s) currently held by the parent remote shell so a priority gate can use all turns immediately.
 *
 * @param {string} workDir Absolute path to the remote runner work directory.
 * @param {object} options Ownership details for the held turn.
 * @param {number|string} options.pid Remote shell PID recorded in `turn-*.pid`.
 * @param {string} [options.turnFile] Path to the file holding the current turn key (`1`..`3` or `held`).
 * @param {string} [options.kind='look'] Turn kind (`look` or `measure`).
 */
function releaseRemoteTurn(workDir, { pid, turnFile = '', kind = 'look' } = {}) {
  const ownerPid = Number(pid);
  if (!workDir || !ownerPid) return;
  if (kind === 'measure') {
    for (const k of ['1', '2', '3', 'held']) releaseOneTurn(workDir, k, ownerPid);
  } else {
    let cur = '';
    if (turnFile) {
      try {
        cur = fs.readFileSync(turnFile, 'utf8').trim();
      } catch {}
    }
    const keys = cur ? [cur] : ['1', '2', '3'];
    for (const k of keys) releaseOneTurn(workDir, k, ownerPid);
  }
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
 * Waits until no live gate or priority waiter holds the remote host, then re-acquires a free turn for the parent shell.
 *
 * @param {string} workDir Absolute path to the remote runner work directory.
 * @param {object} options Ownership and polling details.
 * @param {number|string} options.pid Remote shell PID recorded in `turn-*.pid`.
 * @param {string} [options.turnFile] Path to the file updated with the acquired turn key so shell cleanup frees it.
 * @param {string} [options.kind='look'] Turn kind (`look` or `measure`).
 * @param {number} [options.pollMs=2000] Milliseconds between polls while waiting.
 * @returns {Promise<string>} Acquired turn key (`1`, `2`, `3`, or `held`).
 */
async function acquireRemoteTurn(workDir, { pid, turnFile = '', kind = 'look', pollMs = 2000 } = {}) {
  const ownerPid = Number(pid);
  const host = os.hostname().split('.')[0] || 'remote';
  const stepMs = Math.max(25, Number(pollMs) || 2000);
  if (kind === 'measure') {
    for (;;) {
      if (!hasLiveGateOrPriority(workDir) && tryClaimTurn(workDir, 'held', ownerPid, host)) break;
      await sleep(stepMs);
    }
    for (const k of ['1', '2', '3']) {
      while (!tryClaimTurn(workDir, k, ownerPid, host)) await sleep(stepMs);
    }
    if (turnFile) {
      try {
        fs.writeFileSync(turnFile, 'held\n');
      } catch {}
    }
    return 'held';
  }
  for (;;) {
    if (!hasLiveGateOrPriority(workDir) && !fs.existsSync(path.join(workDir, 'turn-held'))) {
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
 * Yields the current remote turn when a priority gate or priority waiter is active, freeing the GPU and waiting until
 * the gate ends before re-acquiring a free turn. No-op for priority runs or when no gate is active.
 *
 * @param {object} [options]
 * @param {object} [options.page] Active Playwright page navigated to `about:blank` before releasing the turn.
 * @param {Function} [options.onYield] Optional async callback run before releasing the turn (replaces `about:blank` navigation).
 * @param {Function} [options.onResume] Optional async callback run after re-acquiring a turn.
 * @param {string} [options.workDir] Override for `ROAMWRIGHT_TURN_WORK`.
 * @param {number|string} [options.pid] Override for `ROAMWRIGHT_TURN_PID`.
 * @param {string} [options.turnFile] Override for `ROAMWRIGHT_TURN_FILE`.
 * @param {string} [options.kind] Override for `ROAMWRIGHT_TURN_KIND`.
 * @param {string} [options.name] Override for `ROAMWRIGHT_TURN_NAME`.
 * @param {number} [options.pollMs] Override for `ROAMWRIGHT_TURN_POLL` (in milliseconds).
 * @param {Function} [options.log] Logger for wait/resume lines (defaults to `process.stderr.write`).
 * @returns {Promise<{ yielded: boolean, waitedMs: number, turn: string }>}
 */
async function yieldRemoteTurn(options = {}) {
  const workDir = options.workDir ?? process.env.ROAMWRIGHT_TURN_WORK ?? '';
  const pid = options.pid ?? process.env.ROAMWRIGHT_TURN_PID ?? '';
  if (!workDir || !pid || !hasLiveGateOrPriority(workDir)) {
    return { yielded: false, waitedMs: 0, turn: '' };
  }
  const turnFile = options.turnFile ?? process.env.ROAMWRIGHT_TURN_FILE ?? '';
  const kind = options.kind ?? process.env.ROAMWRIGHT_TURN_KIND ?? 'look';
  const name = options.name ?? process.env.ROAMWRIGHT_TURN_NAME ?? 'runner';
  const envPoll = Number(process.env.ROAMWRIGHT_TURN_POLL);
  const pollMs = options.pollMs ?? (Number.isFinite(envPoll) && envPoll > 0 ? Math.round(envPoll * 1000) : 2000);
  const log = options.log ?? (line => process.stderr.write(`${line}\n`));

  if (options.onYield) {
    await options.onYield();
  } else if (options.page && typeof options.page.goto === 'function' && !options.page.isClosed?.()) {
    await options.page.goto('about:blank').catch(() => {});
  }

  releaseRemoteTurn(workDir, { pid, turnFile, kind });
  log(`${name}: yielding remote turn to a running gate`);
  const began = Date.now();
  const turn = await acquireRemoteTurn(workDir, { pid, turnFile, kind, pollMs });
  const waitedMs = Date.now() - began;
  log(`${name}: waited ${Math.round(waitedMs / 1000)} s for a running gate; resuming`);
  if (options.onResume) await options.onResume();
  return { yielded: true, waitedMs, turn };
}

module.exports = {
  hasLiveGateOrPriority,
  releaseRemoteTurn,
  acquireRemoteTurn,
  yieldRemoteTurn,
};
