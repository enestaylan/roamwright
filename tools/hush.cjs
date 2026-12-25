// Holds the other runs' work on a shared Mac for the seconds a gate's flight measures, and the lanes' while the pages of a
// flight that is short of time load: every process the runners started there (remote-runner.sh, remote-make.sh) is stopped
// (SIGSTOP) but the flight's own, and goes on where it stopped (SIGCONT). A keeper apart from the run lets them go on when
// it dies or after MOST_S, whatever ends the run. Work lowered instead (nice, or macOS's background class) still takes the
// clock speed, the memory and the GPU a flight needs.
'use strict';
const { execFileSync, spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const MOST_S = 20; // the longest one hush lasts: a browser's own timeouts are 30 s
const LOOK_MS = 1000;
const KEEPER = 'hush-keeper';
const FOLDER = 'hush'; // in the runners' work folder

/** @returns {{ pid: number, parent: number, args: string }[]} Every process of this Mac. */
function processes() {
  const table = execFileSync('ps', ['-Awwo', 'pid=,ppid=,args='], { encoding: 'utf8', maxBuffer: 1 << 26 });
  return [...table.matchAll(/^ *(\d+) +(\d+) (.*)$/gm)].map(([, pid, parent, args]) => ({ pid: +pid, parent: +parent, args }));
}

/**
 * The processes to hold: the whole tree of every run, known by the work folder in the command at its top (what ssh, or a
 * keeper of the run that outlives its link, started). The flight's own tree is left alone, and so are the keeper of a hush
 * and what `heldApart` names.
 *
 * @param {{ pid: number, parent: number, args: string }[]} all
 * @param {string} work The runners' work folder.
 * @param {number[]} spared A process of each tree to leave alone.
 * @returns {number[]}
 */
function othersWork(all, work, spared) {
  const byId = new Map(all.map(each => [each.pid, each]));
  const top = pid => {
    let at = byId.get(pid);
    for (let n = 0; at && n < 99; n++) {
      const above = byId.get(at.parent);
      if (!above || above.pid === 1 || /^\S*sshd/.test(above.args)) break;
      at = above;
    }
    return at;
  };
  const left = new Set(spared.map(pid => top(pid)?.pid));
  const name = path.basename(work);
  const ours = ({ args }) => (args.includes(`${name}/`) || args.includes(`${name}"`)) && !args.includes(KEEPER);
  return all.map(({ pid }) => pid).filter(pid => pid !== 1 && !left.has(top(pid).pid) && ours(top(pid)));
}

/**
 * What no flight may stop (turn-gate/): the hold of a gate's place (remote-gate.sh), which is heard from by the second, and a
 * gate's run that times what it sees. Its other runs (run-<pid>, turns.sh) are held as everyone's are, but for `gates`.
 *
 * @param {string} work The runners' work folder.
 * @param {boolean} [gates] Leave every run of a gate alone.
 * @returns {number[]}
 */
function heldApart(work, gates = false) {
  const folder = path.join(work, 'turn-gate');
  const pids = [];
  for (const name of fs.existsSync(folder) ? fs.readdirSync(folder) : [])
    try {
      const [pid, , timed] = fs.readFileSync(path.join(folder, name), 'utf8').trim().split(' ');
      if (+pid && (gates || timed || !name.startsWith('run-'))) pids.push(+pid);
    } catch {
      // it ended just now
    }
  return pids;
}

const signal = (pids, name) => {
  for (const pid of pids)
    try {
      process.kill(pid, name);
    } catch {
      // it has ended
    }
};

/** Lets what is held go on, and gives up the place. */
function endHush(folder, held) {
  signal(held, 'SIGCONT');
  fs.rmSync(folder, { recursive: true, force: true });
}

/**
 * Holds the other work until the returned function is called. A hush waits for the one before it to end.
 *
 * @param {string} work The runners' work folder.
 * @param {object} [options]
 * @param {number} [options.mostS=MOST_S]
 * @param {boolean} [options.gates] Leave every run of a gate alone: only the lanes' are held.
 * @param {Function} [options.list=processes]
 * @returns {Promise<() => { processes: number, seconds: number }>} Lets the work go on, and says what was held and how long.
 */
async function hush(work, { mostS = MOST_S, gates = false, list = processes } = {}) {
  const folder = path.join(work, FOLDER);
  const pidFile = path.join(folder, 'pids');
  for (;;) {
    try {
      fs.mkdirSync(folder);
      break;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
    }
    const age = Date.now() - (fs.statSync(folder, { throwIfNoEntry: false })?.mtimeMs ?? Date.now());
    if (age < (mostS + 5) * 1000) await new Promise(resolve => setTimeout(resolve, 200));
    // older than any hush lasts: its keeper was ended too
    else endHush(folder, fs.existsSync(pidFile) ? fs.readFileSync(pidFile, 'utf8').split('\n').filter(Boolean).map(Number) : []);
  }
  const from = Date.now();
  const mine = path.join(folder, `${process.pid}-${from}`); // the place may be another hush's by the time this one ends
  fs.writeFileSync(pidFile, '');
  fs.writeFileSync(mine, '');
  // started before anything is held, in a session of its own and with no parent that ends with the run
  const keeper = `n=0; while [ -e "$2" ] && kill -0 "$3" 2>/dev/null && [ $n -lt ${mostS * 2} ]; do sleep 0.5; n=$((n + 1)); done
    [ -e "$2" ] || exit 0; for p in $(cat "$1/pids"); do kill -CONT "$p"; done; rm -rf "$1"`;
  const started = ['-c', `sh -c "$0" ${KEEPER} "$@" &`, keeper, folder, mine, String(process.pid)];
  spawn('sh', started, { detached: true, stdio: 'ignore' }).unref();
  const held = new Set();
  const look = () => {
    if (!fs.existsSync(mine)) return; // its longest time is over
    const found = othersWork(list(), work, [process.pid, ...heldApart(work, gates)]).filter(pid => !held.has(pid));
    try {
      fs.appendFileSync(pidFile, found.map(pid => `${pid}\n`).join(''));
    } catch {
      return; // the keeper ended it while the processes were read
    }
    signal(found, 'SIGSTOP');
    if (!fs.existsSync(mine)) signal(found, 'SIGCONT'); // or just now, and did not see these stopped
    for (const pid of found) held.add(pid);
  };
  look();
  look(); // what a process started before it was held itself
  const again = setInterval(look, LOOK_MS); // and the runs that begin meanwhile
  again.unref();
  return () => {
    clearInterval(again);
    if (fs.existsSync(mine)) endHush(folder, held);
    return { processes: held.size, seconds: (Date.now() - from) / 1000 };
  };
}

module.exports = { MOST_S, heldApart, hush, othersWork, processes };
