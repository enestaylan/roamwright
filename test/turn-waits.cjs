'use strict';
// Waiting and counting for the tests of the runner and turn scripts (turn-queue.sh, turns.sh, remote-runner.sh,
// remote-gate.sh, remote-make.sh), which start real processes. Nothing a test asserts reads how long the Mac took: a Mac
// busy with other work slows every step of a script and adds none, so a test counts the steps, or watches for a process
// to end.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { suite, test } = require('node:test');

// A gate, a ship and the lead's own runs keep their place in the line in the environment. A test's processes are nobody's: they
// stand where the test puts them.
for (const name of Object.keys(process.env)) if (/^(TURN|RUNNER|M5)_(PRIORITY|SINCE|HELD)$/.test(name)) delete process.env[name];

// None of them works on a repository, so they run on a Mac that has none too: what they start finds a git and a gh that refuse,
// unless the test lays its own before them.
const noGit = fs.mkdtempSync(path.join(os.tmpdir(), 'no-git-'));
for (const name of ['git', 'gh']) fs.writeFileSync(path.join(noGit, name), '#!/bin/sh\nexit 128\n', { mode: 0o755 });
process.env.PATH = `${noGit}:${process.env.PATH}`;
process.on('exit', () => fs.rmSync(noGit, { recursive: true, force: true }));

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
  for (; !check(); await sleep(40)) {
    const ended = children.find(child => child.exitCode !== null || child.signalCode !== null);
    if (ended) throw new Error(`${ended.spawnfile} ${ended.pid} ended (${ended.exitCode ?? ended.signalCode}) before ${state}`);
    if (Date.now() > deadline) throw new Error(`${state} was not reached in ${HANG_MS / 1000} s: a script hung`);
  }
  // what a script said before it reached the state is read too, however long another test beside this one held the thread
  await new Promise(resolve => setTimeout(() => setImmediate(resolve)));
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

/**
 * Whether a process has written its pid (or any words) to a file. The file is there before its words are: a pid read in between
 * is 0, and process 0 always lives.
 *
 * @param {string} file
 * @returns {boolean}
 */
const written = file => fs.existsSync(file) && fs.readFileSync(file, 'utf8').trim() !== '';

/**
 * As spawnSync, with its output as text, but the tests beside this one go on meanwhile.
 *
 * @param {string} command
 * @param {string[]} args
 * @param {import('node:child_process').SpawnOptions} [options]
 * @returns {Promise<{ status: number|null, signal: string|null, stdout: string, stderr: string }>}
 */
function ran(command, args, options = {}) {
  const child = spawn(command, args, { ...options, stdio: ['ignore', 'pipe', 'pipe'] });
  const said = { stdout: '', stderr: '' };
  for (const stream of ['stdout', 'stderr']) child[stream].setEncoding('utf8').on('data', text => (said[stream] += text));
  return new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (status, signal) => resolve({ status, signal, ...said }));
  });
}

/**
 * node:test's `test` for a file whose tests spend their time in waits for processes of their own: several run at once. Each has
 * its own folders and processes, none reads how long anything took, and none runs a script with spawnSync (`ran`): it would hold
 * the thread, and the tests beside it would come too late to what they watch.
 *
 * @param {string} name What the file is about.
 * @param {number} [most] How many at once.
 * @returns {typeof test}
 */
function testsBeside(name, most = 4) {
  const kept = [];
  return (...words) => {
    if (kept.push(words) === 1) queueMicrotask(() => suite(name, { concurrency: most }, () => kept.forEach(each => test(...each))));
  };
}

module.exports = { countedSleep, ran, testsBeside, waitFor, written };
