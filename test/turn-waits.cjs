'use strict';
// Waiting and counting for the tests of the runner and turn scripts (turn-queue.sh, turns.sh, remote-runner.sh,
// remote-gate.sh, remote-make.sh), which start real processes. Nothing a test asserts reads how long the Mac took: a Mac
// busy with other work slows every step of a script and adds none, so a test counts the steps, or watches for a process
// to end.
const fs = require('node:fs');
const path = require('node:path');

// How long a test looks for a state its processes should reach at once. Only a hung script gets there: the wait fails at
// once when a process it watches ends first, and a loaded Mac only lengthens each look.
const HANG_MS = 120_000;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Looks every few milliseconds until `check()` is true. Fails at once when a process of `watched` ends first: a script that
 * ended before the state was reached is the finding, whatever a busy Mac made of the time.
 *
 * @param {() => boolean} check True once the state is reached.
 * @param {import('node:child_process').ChildProcess|import('node:child_process').ChildProcess[]|string} [watched] The
 *   processes that must still be running while the state is waited for, or the state's name when none is watched.
 * @param {string} [state] Names the state in a failure.
 */
async function waitFor(check, watched = [], state) {
  const named = typeof watched === 'string';
  const children = (Array.isArray(watched) ? watched : named ? [] : [watched]).filter(Boolean);
  state ??= named ? watched : 'the state waited for';
  const deadline = Date.now() + HANG_MS;
  while (!check()) {
    const ended = children.find(child => child.exitCode !== null || child.signalCode !== null);
    if (ended) throw new Error(`${ended.spawnfile} ${ended.pid} ended (${ended.exitCode ?? ended.signalCode}) before ${state}`);
    if (Date.now() > deadline) throw new Error(`${state} was not reached in ${HANG_MS / 1000} s: a script hung`);
    await sleep(40);
  }
}

/**
 * A `sleep` first on the PATH of the processes a test starts: it notes every call in a log and then sleeps as `/bin/sleep`
 * does (or for `as` seconds, to keep a script's own fixed waits short). The scripts under test wait with `sleep`, so what
 * they waited for is counted from the log where a wall-clock bound would only stretch with the Mac's load.
 *
 * @param {string} dir A folder the test already puts first on its processes' PATH.
 * @param {string} [as] Every sleep lasts this long instead of what was asked.
 * @returns {{ taken: () => string[] }} `taken()`: every sleep so far, as it was asked.
 */
function countedSleep(dir, as = undefined) {
  const log = path.join(dir, 'sleeps');
  fs.writeFileSync(path.join(dir, 'sleep'), `#!/bin/sh\nprintf '%s\\n' "$*" >>${JSON.stringify(log)}\nexec /bin/sleep ${as ?? '"$@"'}\n`, {
    mode: 0o755,
  });
  return {
    taken: () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').split('\n').filter(Boolean) : []),
  };
}

module.exports = { countedSleep, waitFor };
