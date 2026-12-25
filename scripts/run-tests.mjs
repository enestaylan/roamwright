// Runs test files side by side, those that took longest last time first, so the run never ends waiting on one long file that
// was started late (`node --test` starts them by name). Prints as `node --test --test-reporter=dot` does, then the longest
// files with their seconds, and exits 1 when a test failed. A file that failed beside others runs once more, alone: a test with
// a clock fails on a busy host with nothing wrong. One that passes then is named in a warning; a real failure fails twice.
// A file that hangs is ended and run once more the same way: one that uses no processor for 20 s with everything it started, or
// runs for four minutes and for four times as long as it usually does. The times are kept by path in test-times.json, beside the passes scripts/once.sh
// records (the git folder's passed/, or ONCE_PASSED_DIR in a copy with no git).
//
//   node scripts/run-tests.mjs [--mocks] [--without=<list>] <test files...>   # --mocks: with --experimental-test-module-mocks;
//                                                  # --without: the whole suite, all but the files a list names, one a line
// A world that holds an engine checkout in its folder may keep the whole suite off a busy machine: when its scripts/engine-tests.sh
// passes, the files it prints, one a line, run in place of the suite. WHOLE_TESTS=1 runs them all.
// The world a run starts in, or the one that holds its folder, may also send a run to another computer: its
// scripts/run-elsewhere.sh gets this folder and the command, and exits with its result, or with 75 to have it run here.
//   TEST_CONCURRENCY=<files at once>                         # by default the cores the host's load leaves (files-at-once.mjs)
//   TEST_STILL=<seconds>                                     # how long a file may use no processor (20)
//   TEST_PASSES=<file>                                       # each file that passes is written into it at once, and one that is in it
//                                                            # is not run again: a run that was stopped goes on where it was. The
//                                                            # caller names it after the source it tests (scripts/once.sh)
//   TEST_URGENT=1                                            # somebody waits for this run: it keeps two cores in three
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { run } from 'node:test';
import { dot } from 'node:test/reporters';
import { filesAtOnce } from './files-at-once.mjs';

const files = process.argv.slice(2);
const mocks = files[0] === '--mocks' && files.shift();
if (files[0]?.startsWith('--without=')) {
  const left = fs.readFileSync(files.shift().slice('--without='.length), 'utf8').split('\n');
  files.splice(0, files.length, ...files.filter(file => !left.includes(file)));
  const pick = path.resolve('..', 'scripts', 'engine-tests.sh');
  if (!process.env.WHOLE_TESTS && fs.existsSync(pick)) {
    const { status, stdout } = spawnSync('sh', [pick, process.cwd()], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
    if (status === 0) {
      const picked = stdout.split('\n').filter(Boolean);
      console.log(`test: ${picked.length} of ${files.length} files, those the change here reaches (${pick}); WHOLE_TESTS=1 runs them all`);
      files.splice(0, files.length, ...picked);
      if (!picked.length) process.exit(0);
    }
  }
}
if (!files.length) {
  console.error('usage: node scripts/run-tests.mjs [--mocks] [--without=<list>] <test files...>');
  process.exit(2);
}

const own = file => (path.isAbsolute(file) ? path.relative('', file) : file); // a path both computers know
for (const elsewhere of ['scripts/run-elsewhere.sh', '../scripts/run-elsewhere.sh'].filter(at => fs.existsSync(at))) {
  const command = ['node', own(process.argv[1]), ...(mocks ? ['--mocks'] : []), ...files.map(own)];
  const { status } = spawnSync('sh', [elsewhere, process.cwd(), ...command], { stdio: 'inherit' });
  if (status !== 75) process.exit(status ?? 1);
}

let timesFile = '',
  times = {};
try {
  const passed =
    process.env.ONCE_PASSED_DIR ||
    path.join(
      execFileSync('git', ['rev-parse', '--git-common-dir'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(),
      'passed',
    );
  timesFile = path.join(passed, 'test-times.json');
  times = JSON.parse(fs.readFileSync(timesFile, 'utf8'));
} catch {}
// a file never timed starts with the longest: it may be one of them
const expected = file => times[path.relative('', file)] ?? Infinity;
const ordered = [...new Set(files.map(file => path.resolve(file)))].sort((a, b) => expected(b) - expected(a) || (a < b ? -1 : 1));

const passes = process.env.TEST_PASSES;
delete process.env.TEST_PASSES; // this run's alone, not of the runs its tests start
if (passes && fs.existsSync(passes)) {
  const before = new Set(fs.readFileSync(passes, 'utf8').split('\n'));
  const left = ordered.filter(file => !before.has(path.relative('', file)));
  console.log(`test: ${ordered.length - left.length} of ${ordered.length} files passed on this source in a run that was stopped`);
  ordered.splice(0, ordered.length, ...left);
  if (!left.length) process.exit(0);
}

const took = {};
const partly = new Set(); // files that skipped a test: no measure of what they take whole
const failed = new Map(); // file: its failed tests
const RERUN_MOST = 5; // more failing files than this are no busy host's
delete process.env.NODE_TEST_CONTEXT; // a run started by a test is a run of its own
const stream = run({
  files: ordered,
  concurrency:
    Number(process.env.TEST_CONCURRENCY) || filesAtOnce(os.availableParallelism(), os.loadavg()[0], Boolean(process.env.TEST_URGENT)),
  // Node 26.13 can leave the module mocks' own message port open, and a file whose tests have all passed then never ends
  execArgv: mocks ? ['--experimental-test-module-mocks', '--test-force-exit'] : [],
});
stream.on('test:summary', ({ file, duration_ms, success, counts }) => {
  if (file) took[path.relative('', file)] = Math.round(duration_ms) / 1000;
  if (file && counts.skipped) partly.add(path.relative('', file));
  if (!success) {
    process.exitCode = 1;
    if (file && !failed.has(file)) failed.set(file, []);
  } else if (file && passes) keepPass(file);
});
stream.on('test:fail', ({ todo, file, name, details }) => {
  if (todo !== undefined && todo !== false) return;
  process.exitCode = 1;
  if (!failed.has(file)) failed.set(file, []);
  // the test is named, not the suite around it
  if (details?.error?.failureType !== 'subtestsFailed') failed.get(file).push(name);
});
const watching = watch();
stream.compose(dot).pipe(process.stdout);
stream.on('end', () => {
  clearInterval(watching);
  const longest = Object.entries(took).sort((a, b) => b[1] - a[1]);
  const named = longest.slice(0, 3).map(([file, seconds]) => `${file} ${seconds.toFixed(0)} s`);
  process.on('exit', () => {
    if (process.exitCode) runAlone();
    console.log(`\ntest: the longest of ${longest.length} files: ${named.join(', ')}`);
  });
  for (const file of partly) if (!(took[file] > times[file])) delete took[file];
  if (!timesFile) return;
  try {
    fs.mkdirSync(path.dirname(timesFile), { recursive: true });
    fs.writeFileSync(`${timesFile}.${process.pid}`, JSON.stringify({ ...times, ...took }));
    fs.renameSync(`${timesFile}.${process.pid}`, timesFile);
  } catch (err) {
    console.error(`run-tests: the files' times were not kept: ${err.message}`);
  }
});

function keepPass(file) {
  try {
    fs.mkdirSync(path.dirname(passes), { recursive: true });
    fs.appendFileSync(passes, `${path.relative('', file)}\n`);
  } catch {} // only a time saver
}

// Runs again, one at a time, each file that failed beside others; the run passes when all of them do.
function runAlone() {
  if (ordered.length < 2 || !failed.size || failed.size > RERUN_MOST || failed.has(undefined)) return;
  const passed = [];
  for (const [file, names] of failed) {
    const own = path.relative('', file);
    console.log(`\ntest: ${own} failed beside the others: once more, alone`);
    const again = spawnSync(process.execPath, [process.argv[1], ...(mocks ? ['--mocks'] : []), file], { stdio: 'inherit' });
    if (again.status !== 0) return;
    passed.push(`test: passed alone, after it failed beside the others: ${own}: ${[...new Set(names)].join('; ') || 'the file'}`);
  }
  console.log(`\n${passed.join('\n')}`);
  process.exitCode = 0;
}

// Every process: { pid, parent, used (its processor time), args }.
function processes() {
  const { stdout } = spawnSync('ps', ['-ww', '-Ao', 'pid=,ppid=,time=,args='], { encoding: 'utf8', maxBuffer: 64 << 20 });
  return [...(stdout ?? '').matchAll(/^ *(\d+) +(\d+) +(\S+) (.*)$/gm)].map(([, pid, parent, used, args]) => ({ pid, parent, used, args }));
}

// Ends a file that hangs, with everything it started: it then fails like any other, and has its second run alone.
function watch() {
  const still = Number(process.env.TEST_STILL) || 20;
  const every = Math.min(5, still / 4);
  const seen = new Map(); // file: when it was first seen, what its processes had used, and since when
  let last = Date.now();
  return setInterval(() => {
    const now = Date.now();
    if (now - last > (every + 5) * 1000) seen.clear(); // the host slept or stood: no file is to blame
    last = now;
    const all = processes();
    for (const root of all.filter(p => p.parent === String(process.pid))) {
      const file = ordered.find(f => root.args.endsWith(f));
      if (!file) continue;
      const own = [root];
      for (const p of own) own.push(...all.filter(q => q.parent === p.pid));
      const used = own.map(p => p.pid + p.used).join(' ');
      const at = seen.get(file) ?? { began: now, used: '', since: now };
      if (at.used !== used) Object.assign(at, { used, since: now });
      seen.set(file, at);
      // a kept time may be of a run that skipped the file's tests, or of a quiet host: it only ever gives a file longer
      const most = Math.max(240, 4 * (times[path.relative('', file)] ?? 0));
      const why =
        now - at.since >= still * 1000
          ? `used no processor for ${still} s`
          : now - at.began >= most * 1000
            ? `was still running after ${Math.round(most)} s`
            : '';
      if (!why) continue;
      console.log(`\ntest: ${path.relative('', file)} ${why}: ended`);
      for (const p of own)
        try {
          process.kill(Number(p.pid), 'SIGKILL');
        } catch {} // it has ended by itself
    }
  }, every * 1000);
}
