// How busy the host of a flight is, and the wait of a slow route's retry for it to fall quiet. The host is shared with other
// runs, which slow every build flown beside them: a retry beside the work that slowed the first flight fails the same way.
// Busy is what the processors did over a few seconds (os.cpus), never the load average: that keeps minutes of what has ended,
// and counts processes that only wait.
'use strict';
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const os = require('node:os');
const path = require('node:path');

const QUIET_SHARE = 0.5; // a host is quiet while fewer than this share of its cores are busy
const QUIET_WAIT_S = 30; // FLIGHT_QUIET_WAIT_S: the most seconds all retries of a run wait for a quiet host, together
const QUIET_POLL_MS = 3000; // each reading is the mean of this long, so one short burst is not taken for work

/**
 * The most seconds the retries of one run wait for the host to fall quiet: `FLIGHT_QUIET_WAIT_S` in the environment of the
 * Mac that flies, 30 s unless set; 0 flies each retry at once.
 *
 * @param {object} [env=process.env]
 * @returns {number} Seconds.
 */
function quietWaitSeconds(env = process.env) {
  const raw = env.FLIGHT_QUIET_WAIT_S;
  if (raw === undefined || raw === '') return QUIET_WAIT_S;
  const seconds = Number(raw);
  assert.ok(Number.isFinite(seconds) && seconds >= 0, 'Give FLIGHT_QUIET_WAIT_S a number of seconds, 0 or more');
  return seconds;
}

/**
 * Starts to measure how many of the host's cores are busy.
 *
 * @param {Function} [cpus=os.cpus]
 * @returns {() => { busy: number, cores: number }} The mean since it was last asked, or since the start.
 */
function cpuMeter(cpus = os.cpus) {
  const read = () => {
    const all = cpus();
    let total = 0;
    for (const { times } of all) for (const ms of Object.values(times)) total += ms;
    return { total, idle: all.reduce((sum, { times }) => sum + times.idle, 0), cores: all.length };
  };
  let last = read();
  return () => {
    const next = read();
    const total = next.total - last.total;
    const busy = total > 0 ? next.cores * (1 - (next.idle - last.idle) / total) : 0;
    last = next;
    return { busy, cores: next.cores };
  };
}

/** Each process's parent, name and processor seconds used so far, by pid: `ps` as it stands. */
function processTimes() {
  const { stdout } = spawnSync('ps', ['-Ao', 'pid=,ppid=,time=,comm='], { encoding: 'utf8' });
  return new Map(
    stdout
      .trim()
      .split('\n')
      .map(line => {
        const [, pid, parent, time, name] = line.match(/^ *(\d+) +(\d+) +(\S+) +(.*)$/);
        return [
          Number(pid),
          {
            parent: Number(parent),
            name: path.basename(name),
            seconds: time.split(/[-:]/).reduce((sum, part) => sum * 60 + Number(part), 0),
          },
        ];
      }),
  );
}

/**
 * Starts to measure how many cores a process and all it started keep busy, a flight's own browser, apart from the host's other work.
 *
 * @param {{ pid?: number, read?: Function, now?: Function }} [options]
 * @returns {() => { own: number, others: number, beside: string }} The mean since the start, what all other programs kept busy,
 *   and the three of them that used most, with theirs: `mds_stores 0.8, WindowServer 0.4`.
 */
function ownMeter({ pid = process.pid, read = processTimes, now = Date.now } = {}) {
  const first = read(),
    startedAt = now();
  return () => {
    const last = read();
    const cores = seconds => (seconds * 1000) / Math.max(1, now() - startedAt);
    let own = 0;
    const others = {};
    for (const [one, { name, seconds }] of last) {
      let up = one;
      while (up > 1 && up !== pid) up = last.get(up)?.parent;
      const used = seconds - (first.get(one)?.seconds ?? (up === pid ? 0 : seconds));
      if (up === pid) own += used;
      else others[name] = (others[name] ?? 0) + used;
    }
    const most = Object.entries(others)
      .map(([name, seconds]) => [name, cores(seconds)])
      .filter(([, each]) => each >= 0.1)
      .sort((x, y) => y[1] - x[1]);
    const beside = most
      .slice(0, 3)
      .map(([name, each]) => `${name} ${each.toFixed(1)}`)
      .join(', ');
    return { own: cores(own), others: most.reduce((sum, [, each]) => sum + each, 0), beside };
  };
}

/**
 * Starts to measure how fast the host's graphics card runs (`gpu-clock.py`): a hot Mac slows it, and a flight with it, while its
 * cores are quiet.
 *
 * @param {string[]} [command] What reads it: it ends its input's wait with one line of JSON.
 * @returns {() => Promise<{ mhz: number | null, most: number, share: number, heat: number } | null>} Its mean clock while it
 *   worked since the start, the highest it has, the share of the time it worked and the system's thermal pressure (0 to 3); null where they cannot be read.
 */
function cardMeter(command = ['python3', path.join(__dirname, 'gpu-clock.py')]) {
  const reader = spawn(command[0], command.slice(1), { stdio: ['pipe', 'pipe', 'ignore'] });
  let said = '';
  reader.stdout.on('data', text => (said += text));
  reader.stdin.on('error', () => {}); // it may have ended already
  const ended = new Promise(resolve => reader.on('error', resolve).on('close', resolve));
  return async () => {
    reader.stdin.end();
    await ended;
    try {
      return JSON.parse(said);
    } catch {
      return null;
    }
  };
}

/** What `cardMeter` read, in words: `1182 of 1620 MHz, heat 2`. */
const cardWords = (clocks, { most, heat }) => `${clocks} of ${most} MHz, heat ${heat}`;

/**
 * One run's wait for a quiet host. Every call waits until fewer than half of the host's cores are busy, and all calls together
 * at most `maxWaitMs`: a host the first retry found busy to the end does not hold up the next one as long again.
 *
 * @param {object} [options]
 * @param {number} [options.maxWaitMs=QUIET_WAIT_S * 1000] The most milliseconds to wait, over all calls.
 * @param {Function} [options.meter=cpuMeter] Starts a measurement, as cpuMeter does.
 * @param {number} [options.pollMs=QUIET_POLL_MS] Milliseconds of one reading.
 * @param {Function} [options.sleep] Resolves once the milliseconds it is given have passed.
 * @param {Function} [options.now=Date.now]
 * @returns {() => Promise<{ waitedMs: number, busy?: number, cores?: number, limit?: number, quiet?: boolean }>} What the wait
 *   ended on; `waitedMs` alone once no wait is left.
 */
function quietWait({
  maxWaitMs = QUIET_WAIT_S * 1000,
  meter = cpuMeter,
  pollMs = QUIET_POLL_MS,
  sleep = ms => new Promise(resolve => setTimeout(resolve, ms)),
  now = Date.now,
} = {}) {
  let left = maxWaitMs;
  return async () => {
    if (left <= 0) return { waitedMs: 0 };
    const read = meter();
    const startedAt = now();
    const allowed = left;
    let host, limit, waitedMs;
    do {
      await sleep(Math.min(pollMs, left));
      waitedMs = now() - startedAt;
      left = allowed - waitedMs;
      host = read();
      limit = host.cores * QUIET_SHARE;
    } while (host.busy >= limit && left > 0);
    return { ...host, limit, quiet: host.busy < limit, waitedMs };
  };
}

/**
 * What a retry says before it flies: `guard: harbour waited 6 s for fewer than 7.5 busy cores: flown once more with 3.1 of 15
 * busy`, with `, and gave up` when the wait ran out on a busy host.
 *
 * @param {string} mode `guard` or `smoke`.
 * @param {string} city Route slug.
 * @param {{ waitedMs: number, busy?: number, cores?: number, limit?: number, quiet?: boolean }} host The wait's result.
 * @returns {string}
 */
function retryLine(mode, city, { busy, cores, limit, quiet, waitedMs }) {
  if (!waitedMs) return `${mode}: ${city} flown once more at once: no wait for a quiet host is left`;
  const wait = `waited ${Math.round(waitedMs / 1000)} s for fewer than ${limit.toFixed(1)} busy cores${quiet ? '' : ', and gave up'}`;
  return `${mode}: ${city} ${wait}: flown once more with ${busy.toFixed(1)} of ${cores} busy`;
}

/**
 * How many of the host's cores were busy in each flight over the named routes, the flight's own browser among them, for the
 * line beside a slow leg and for a failure: with flights of two builds (a guard) `busy cores in each flight: harbour lane
 * 14.9, 6.2 / main 5.1, 5.3 of 15`, with one build `busy cores in each flight: harbour 14.9, 6.2 of 15`. Where it could be read,
 * the cores the run's own browser kept busy follow (`; its own: harbour 3.1, 3.0`), then the graphics card's clock in the same order,
 * with the share of the flight it worked: `; GPU harbour 1182 (97%), 1240 (98%) of 1620 MHz, heat 2`, the hottest of them.
 *
 * @param {string[]} cities Route slugs.
 * @param {object} flights `{ candidate, reference }`: each build's flights per route, each with its `host` reading.
 * @returns {string}
 */
function describeFlightHosts(cities, { candidate, reference = {} }) {
  const each = value => {
    const runs = flown => flown.map(run => value(run.host)).join(', ');
    return cities
      .map(city => `${city} ${reference[city] ? `lane ${runs(candidate[city])} / main ${runs(reference[city])}` : runs(candidate[city])}`)
      .join('; ');
  };
  const hosts = cities.flatMap(city => [...candidate[city], ...(reference[city] ?? [])]).map(run => run.host);
  const cards = hosts.map(host => host.card).filter(Boolean);
  const card = cards.length && { most: cards[0].most, heat: Math.max(...cards.map(one => one.heat)) };
  return (
    `busy cores in each flight: ${each(host => host.busy.toFixed(1))} of ${hosts[0].cores}` +
    (hosts.every(host => Number.isFinite(host.own)) ? `; its own: ${each(host => host.own.toFixed(1))}` : '') +
    (card
      ? `; GPU ${cardWords(
          each(({ card }) => (card?.mhz ? card.mhz + (card.share ? ` (${Math.round(card.share * 100)}%)` : '') : '?')),
          card,
        )}`
      : '')
  );
}

module.exports = { QUIET_WAIT_S, cardMeter, cardWords, cpuMeter, describeFlightHosts, ownMeter, quietWait, quietWaitSeconds, retryLine };
