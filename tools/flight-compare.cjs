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
// reference's worst.
const RELATIVE_RULES = [
  { name: 'presented FPS fell by more than 10%', key: 'fps', higherIsBetter: true, worse: (b, a) => b < a * 0.9 },
  { name: 'p99 display interval regressed', key: 'p99', higherIsBetter: false, worse: (b, a) => b > a * 1.1 + 0.4 },
  { name: 'missed refreshes regressed', key: 'missed', higherIsBetter: false, worse: (b, a) => b > a * 1.1 + 1 },
];

const best = (values, higherIsBetter) => (higherIsBetter ? Math.max(...values) : Math.min(...values));
const worst = (values, higherIsBetter) => (higherIsBetter ? Math.min(...values) : Math.max(...values));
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
 * @param {string} [options.sharedFloor=''] Where a leg under the floor on both builds is only a warning (`'the M5'`): the floor
 *   was set for another machine, so there the candidate is judged against the reference alone. Both builds are under it when
 *   every candidate pass is and at least one reference pass is. Empty: the candidate under it fails, as everywhere.
 * @param {string[]} [options.warnings] Receives those warnings, "<route> <direction>: both builds under <floor> on <where>:
 *   lane <fps>, ... / main <fps>, ...".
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
    warnings = [],
  } = {},
) {
  const keys = routes || Object.keys(reference);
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
      const label = route + ' ' + direction,
        a = before.map(run => run.legs[i]),
        b = now.map(run => run.legs[i]);
      for (const leg of [...a, ...b]) {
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
      const fps = describePasses('fps', a, b);
      if (b.every(leg => leg.fps < fpsFloor)) {
        if (sharedFloor && a.some(leg => leg.fps < fpsFloor))
          warnings.push(label + `: both builds under ${fpsFloor} on ${sharedFloor}: ${fps}`);
        else failures.push(label + `: below ${fpsFloor} presented FPS (${fps})`);
      }
      for (const { name, key, higherIsBetter, worse } of RELATIVE_RULES) {
        const lane = best(
            b.map(leg => leg[key]),
            higherIsBetter,
          ),
          main = worst(
            a.map(leg => leg[key]),
            higherIsBetter,
          );
        if (worse(lane, main)) failures.push(`${label}: ${name} (${describePasses(key, a, b)})`);
      }
    }
  }
  return failures;
}

module.exports = { DIRECTIONS, FPS_FLOOR, compareFlights, describePasses };
