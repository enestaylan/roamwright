// The moving-flight acceptance comparator: a candidate build's flights against a reference build's, route by route and leg by
// leg (flight-guard.cjs flies them and re-exports it). Each build may fly a route several times (passes): on a shared machine
// one pass varies by tens of missed refreshes on either build, so a leg fails only when every candidate pass is worse than
// every reference pass.
'use strict';
const assert = require('node:assert/strict');

/** The presented FPS a flight leg must hold. */
const FPS_FLOOR = 55;
/** The two legs of every flight, in the order they are flown. */
const DIRECTIONS = ['outbound', 'return'];

// Each relative rule says whether a candidate leg is worse than a reference leg. They are monotonic in the candidate's and the
// reference's figures, so "every candidate pass worse than every reference pass" is the candidate's best pass against the
// reference's worst. A slack, where one is given, replaces a rule's own allowance by a fixed one (`slackOption`).
const RELATIVE_RULES = [
  { name: 'presented FPS fell by more than 10%', key: 'fps', higherIsBetter: true, worse: (b, a) => b < a * 0.9 },
  {
    name: 'p99 display interval regressed',
    key: 'p99',
    higherIsBetter: false,
    slackOption: 'p99SlackMs',
    worse: (b, a, slack) => b > (slack === undefined ? a * 1.1 + 0.4 : a + slack),
  },
  {
    name: 'missed refreshes regressed',
    key: 'missed',
    higherIsBetter: false,
    slackOption: 'missedSlack',
    worse: (b, a, slack) => b > (slack === undefined ? a * 1.1 + 1 : a + slack),
  },
];

const SPREAD_FPS = [2, 4]; // what two equal builds' flights may differ by, at least and at most, whatever their own spread says
const SPREAD_P99_MS = 12; // ...and their p99 intervals at most: one flight's varies by 11 to 14 ms (standard deviation), so a refresh more, 16.7, is a loss

const best = (values, higherIsBetter) => (higherIsBetter ? Math.max(...values) : Math.min(...values));
const worst = (values, higherIsBetter) => (higherIsBetter ? Math.min(...values) : Math.max(...values));
const median = values => {
  const sorted = [...values].sort((a, b) => a - b);
  return (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2;
};
/** How far a build's median may fall behind the other's: the wider spread of the two, within the range; the most with
 * one flight, the least with three, whose median a single bad flight does not move. */
function spreadAllowed([least, most], ...builds) {
  if (builds.some(values => values.length < 2)) return most;
  if (least && builds.every(values => values.length > 2)) return least;
  return Math.min(most, Math.max(least, ...builds.map(values => Math.max(...values) - Math.min(...values))));
}
const DISPLAY_FPS = 60;
const HELD_FPS = 59; // under it a leg is held by the card or the processors, not by the display
const UNLIKE_CORES = 1; // how many cores more than main's the lane's own page may keep busy with its flights still scaled to one clock
const UNLIKE_SHARE = 0.05; // how much less of its flights than of main's the card may work with the lane's still held by it
const FREE_SHARE = 0.97; // a build whose flights kept the card this busy was held by it alone; under it the display held part of them
const known = values => values.every(Number.isFinite);

/**
 * The legs of both builds as the card would have flown them at one clock, main's median: a hot Mac slows the card by turns, and a
 * frame held by the card takes as many of its cycles at any clock, so frame times scale by <clock flown at> / <one clock>. A
 * frame that costs more cycles is as much slower as before. The time the card rested counts for main, which could have flown so
 * much faster, and for the lane only in a leg at the display's rate. A lane that lets the card rest more than main is held by
 * something else, and one whose own page keeps the processors busier slows the card by that, which is its own cost: then, as
 * wherever a clock is not known, the figures stand as flown. A card with time to spare lowers its clock by itself and works longer at
 * each frame, so where the display held part of both builds' flights that rule makes the faster clock's flights too slow: the build
 * is then no further behind than it was as flown.
 *
 * @returns {{ mhz?: number, legs: object[][], why?: string }} `[reference legs, candidate legs]`; why they stand as flown.
 */
function atOneClock([before, now], [mainLegs, laneLegs]) {
  const flown = why => ({ legs: [mainLegs, laneLegs], why });
  const runs = [...before, ...now];
  const read = (build, value) => build.map(run => value(run.host));
  if (!known(runs.map(run => run.host?.card?.mhz))) return flown();
  const apart = value => {
    const [main, lane] = [before, now].map(build => read(build, value));
    return known([...main, ...lane]) ? median(lane) - median(main) : 0;
  };
  const cores = apart(host => host.own),
    share = apart(host => host.card.share);
  if (cores > UNLIKE_CORES) return flown(`the lane's own page keeps ${cores.toFixed(1)} more cores busy`);
  if (share < -UNLIKE_SHARE && laneLegs.every(leg => leg.fps < HELD_FPS))
    return flown(`the card worked ${(-share * 100).toFixed(0)}% less of the lane's flights`);
  const mhz = Math.round(median(read(before, host => host.card.mhz)));
  const shares = runs.map(run => run.host.card.share),
    most = known(shares) ? Math.max(...shares) : 0;
  // a leg misses a refresh for each frame it stays under the display's rate: its seconds, from the leg that missed most
  const worstLeg = [...mainLegs, ...laneLegs].sort((one, other) => other.missed - one.missed)[0];
  const seconds = worstLeg.fps < HELD_FPS ? worstLeg.missed / (DISPLAY_FPS - worstLeg.fps) : 0;
  const scaled = (legs, build) =>
    legs.map((leg, i) => {
      const { card } = build[i].host,
        slower = card.mhz / mhz,
        rested = most && (build === before || leg.fps >= HELD_FPS) ? most / card.share : 1;
      const fps = Math.min(DISPLAY_FPS, (leg.fps / slower) * rested);
      return { ...leg, fps, p99: leg.p99 * slower, missed: Math.max(0, Math.round(leg.missed + (leg.fps - fps) * seconds)) };
    });
  const legs = [scaled(mainLegs, before), scaled(laneLegs, now)];
  const behind = ([main, lane]) => median(main.map(leg => leg.fps)) - median(lane.map(leg => leg.fps));
  const spare = [before, now].every(build => median(read(build, host => host.card.share ?? 1)) < FREE_SHARE);
  if (spare && behind([mainLegs, laneLegs]) < behind(legs)) return flown("the display held part of both builds' flights");
  return { mhz, legs };
}

const figure = (key, value) => (key === 'missed' ? String(value) : value.toFixed(1));
const passes = (key, legs) => legs.map(leg => figure(key, leg[key])).join(', ');

/**
 * Every pass's figure of one leg on both builds, as the guard prints it: `lane 30, 25 / main 3, 17`.
 *
 * @param {'fps'|'p99'|'missed'} key
 * @param {object[]} referenceLegs The reference build's passes of the leg.
 * @param {object[]} candidateLegs The candidate build's passes of the leg.
 * @returns {string}
 */
function describePasses(key, referenceLegs, candidateLegs) {
  return `lane ${passes(key, candidateLegs)} / main ${passes(key, referenceLegs)}`;
}

/** All three figures of one leg: `FPS lane 48, 50 / main 51, 52; p99 ms lane ...; missed lane ...`. */
const describeLeg = (referenceLegs, candidateLegs) =>
  [
    ['FPS', 'fps'],
    ['p99 ms', 'p99'],
    ['missed', 'missed'],
  ]
    .map(([name, key]) => `${name} ${describePasses(key, referenceLegs, candidateLegs)}`)
    .join('; ');

/**
 * Compares candidate moving flights against reference flights across named routes, checking the FPS floor and
 * relative regressions in FPS, p99 presentation interval, and missed refreshes.
 *
 * A route's value on either side is one flight or a list of flights of the same route (passes). A relative rule fails a leg
 * only when every candidate pass is worse than every reference pass by it; the candidate is under the floor only when every
 * candidate pass is. With one pass a side this is the single comparison of each rule.
 *
 * @param {Record<string, object|object[]>} reference
 * @param {Record<string, object|object[]>} candidate
 * @param {object} [options]
 * @param {string[]} [options.routes] Route keys to compare (defaults to keys of `reference`).
 * @param {string[]} [options.directions=DIRECTIONS]
 * @param {number} [options.fpsFloor=FPS_FLOOR]
 * @param {RegExp|null} [options.gpuPattern=null] Optional required GPU renderer pattern.
 * @param {string} [options.gpuLabel='expected GPU']
 * @param {string} [options.sharedFloor=''] Where a leg under the floor on both builds may pass (`'the M5'`): the floor was set
 *   for another machine, or this one is hot, so there the candidate is judged against the reference alone. Both builds are under
 *   it when every candidate pass is and at least one reference pass is. The candidate then fails when its median falls behind
 *   the reference's by more than the flights' own spread (spreadAllowed), and only warns when it does not. The p99 interval
 *   and the missed refreshes of one flight say little there, so each regresses when it does in every pair of flights (a
 *   build's first beside the other's first), the interval of two pairs also by more than the flights' own spread, up to
 *   SPREAD_P99_MS; each warns when it is worse in some pair and does not fail. Empty: the candidate under it fails, as everywhere.
 *   All three are judged at one clock of the card (atOneClock) where the flights read it.
 * @param {string[]} [options.clocked] Receives, for each leg so judged, its figures at that clock, or why they stand as flown.
 * @param {boolean} [options.pairCut=false] The flights are all there will be: over a route flown in one, those two only warn
 *   where the leg's FPS did not fail.
 * @param {number} [options.missedSlack] Where given, missed refreshes regress only when the candidate's best pass misses more
 *   than this many above the reference's worst, in place of the default ×1.1 + 1: for a machine whose own passes vary by far
 *   more than that.
 * @param {number} [options.p99SlackMs] Where given, the p99 interval regresses only when the candidate's best pass exceeds the
 *   reference's worst by more than this many milliseconds, in place of the default ×1.1 + 0.4 ms.
 * @param {string[]} [options.warnings] Receives those warnings, "<route> <direction>: no slower than main, both builds under
 *   <floor> on <where>, heat <0 to 3>: lane <fps>, ... / main <fps>, ...", the heat where the flights read it.
 * @returns {string[]} List of failure messages (empty when passing), each naming every pass's figure.
 */
function compareFlights(
  reference,
  candidate,
  {
    routes,
    directions = DIRECTIONS,
    fpsFloor = FPS_FLOOR,
    gpuPattern = null,
    gpuLabel = 'expected GPU',
    sharedFloor = '',
    pairCut = false,
    clocked = [],
    missedSlack,
    p99SlackMs,
    warnings = [],
  } = {},
) {
  const keys = routes || Object.keys(reference);
  const slacks = { missedSlack, p99SlackMs };
  for (const [option, slack] of Object.entries(slacks))
    assert.ok(slack === undefined || (Number.isFinite(slack) && slack >= 0), option + ' must be a number of 0 or more');
  const failures = [];
  for (const route of keys) {
    const before = [reference[route] ?? []].flat(),
      now = [candidate[route] ?? []].flat();
    assert.ok(before.length && now.length, 'Missing flight over ' + route);
    for (const run of [...before, ...now]) {
      if (gpuPattern) assert.match(run.gpu, gpuPattern, route + ': ' + gpuLabel);
      assert.ok(run.centre?.length === 2 && run.centre.every(Number.isFinite), route + ': missing route centre');
      assert.equal(run.legs.length, directions.length, route + ': expected both legs');
      assert.deepEqual(run.centre, before[0].centre, route + ': different flight routes');
    }
    for (const [i, direction] of directions.entries()) {
      const label = route + ' ' + direction;
      let mainLegs = before.map(run => run.legs[i]),
        laneLegs = now.map(run => run.legs[i]),
        at = ''; // the one clock the figures below stand for
      for (const leg of [...mainLegs, ...laneLegs]) {
        assert.equal(leg.direction, direction, label + ': missing or repeated leg');
        assert.ok(
          Number.isFinite(leg.fps) &&
            leg.fps > 0 &&
            Number.isFinite(leg.p99) &&
            leg.p99 > 0 &&
            Number.isSafeInteger(leg.missed) &&
            leg.missed >= 0,
          label + ': invalid flight metrics',
        );
      }
      if (sharedFloor) {
        const { mhz, legs, why } = atOneClock([before, now], [mainLegs, laneLegs]);
        [mainLegs, laneLegs] = legs;
        if (mhz) at = ` at ${mhz} MHz`;
        if (mhz) clocked.push(`${label}:${at}: ${describeLeg(mainLegs, laneLegs)}`);
        else if (why) clocked.push(`${label}: judged as flown: ${why}`);
      }
      const fps = describePasses('fps', mainLegs, laneLegs) + at;
      const failedBefore = failures.length;
      const under = laneLegs.every(leg => leg.fps < fpsFloor),
        bothUnder = Boolean(under && sharedFloor && mainLegs.some(leg => leg.fps < fpsFloor));
      if (bothUnder) {
        const [lane, main] = [laneLegs, mainLegs].map(legs => legs.map(leg => leg.fps));
        const behind = median(main) - median(lane),
          allowed = spreadAllowed(SPREAD_FPS, lane, main);
        const heat = [...before, ...now].map(run => run.host?.card?.heat).filter(Number.isFinite);
        const where = `both builds under ${fpsFloor} on ${sharedFloor}${heat.length ? `, heat ${Math.max(...heat)}` : ''}`;
        if (behind > allowed)
          failures.push(
            `${label}: ${behind.toFixed(1)} FPS slower than main, more than the flights' ${allowed.toFixed(1)}, ${where} (${fps})`,
          );
        else warnings.push(`${label}: no slower than main, ${where}: ${fps}`);
      } else if (under) failures.push(label + `: below ${fpsFloor} presented FPS (${fps})`);
      let slower = failures.length > failedBefore;
      for (const { name, key, higherIsBetter, slackOption, worse } of RELATIVE_RULES) {
        const laneFigures = laneLegs.map(leg => leg[key]),
          mainFigures = mainLegs.map(leg => leg[key]);
        const lane = best(laneFigures, higherIsBetter),
          main = worst(mainFigures, higherIsBetter);
        if (sharedFloor && key !== 'fps') {
          const pairs = laneFigures.slice(0, mainFigures.length).map((figure, k) => worse(figure, mainFigures[k], slacks[slackOption]));
          const told = `(${describePasses(key, mainLegs, laneLegs)}${at})`;
          const alone = pairs.length === 1 && pairCut && !slower;
          const spread =
            key === 'p99' &&
            pairs.length > 1 &&
            median(laneFigures) - median(mainFigures) <= spreadAllowed([0, SPREAD_P99_MS], laneFigures, mainFigures);
          if (pairs.every(Boolean) && spread) warnings.push(`${label}: ${name} by no more than one build's own flights differ ${told}`);
          else if (pairs.every(Boolean) && !alone) failures.push(`${label}: ${name} ${told}`);
          else if (pairs.some(Boolean)) warnings.push(`${label}: ${name} in one pair of flights only ${told}`);
        } else if (worse(lane, main, slacks[slackOption])) {
          failures.push(`${label}: ${name} (${describePasses(key, mainLegs, laneLegs)}${at})`);
          slower ||= key === 'fps';
        }
      }
    }
  }
  return failures;
}

module.exports = { DIRECTIONS, FPS_FLOOR, compareFlights, describeLeg, describePasses };
