// The moving-flight acceptance comparator: a candidate build's flights against a reference build's, route by route and leg by
// leg (flight-guard.cjs flies them and re-exports it).
'use strict';
const assert = require('node:assert/strict');

/** The presented FPS a flight leg must hold. */
const FPS_FLOOR = 55;
/** The two legs of every flight, in the order they are flown. */
const DIRECTIONS = ['outbound', 'return'];

/**
 * Compares candidate moving flights against reference flights across named routes, checking the FPS floor and
 * relative regressions in FPS, p99 presentation interval, and missed refreshes.
 *
 * @param {Record<string, object>} reference
 * @param {Record<string, object>} candidate
 * @param {object} [options]
 * @param {string[]} [options.routes] Route keys to compare (defaults to keys of `reference`).
 * @param {string[]} [options.directions=DIRECTIONS]
 * @param {number} [options.fpsFloor=FPS_FLOOR]
 * @param {RegExp|null} [options.gpuPattern=null] Optional required GPU renderer pattern.
 * @param {string} [options.gpuLabel='expected GPU']
 * @param {string} [options.sharedFloor=''] Where a leg under the floor on both builds is only a warning (`'the M5'`): the floor
 *   was set for another machine, so there the candidate is judged against the reference alone. Empty: it fails, as everywhere.
 * @param {string[]} [options.warnings] Receives those warnings, "<route> <direction>: both builds under <floor> on <where>:
 *   lane <fps> / main <fps>".
 * @returns {string[]} List of failure messages (empty when passing).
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
    const before = reference[route],
      now = candidate[route];
    assert.ok(before && now, 'Missing flight over ' + route);
    for (const run of [before, now]) {
      if (gpuPattern) assert.match(run.gpu, gpuPattern, route + ': ' + gpuLabel);
      assert.ok(run.centre?.length === 2 && run.centre.every(Number.isFinite), route + ': missing route centre');
      assert.equal(run.legs.length, directions.length, route + ': expected both legs');
    }
    assert.deepEqual(now.centre, before.centre, route + ': different flight routes');
    for (const [i, direction] of directions.entries()) {
      const label = route + ' ' + direction,
        a = before.legs[i],
        b = now.legs[i];
      for (const leg of [a, b]) {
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
      if (b.fps < fpsFloor && sharedFloor && a.fps < fpsFloor)
        warnings.push(label + `: both builds under ${fpsFloor} on ${sharedFloor}: lane ${b.fps} / main ${a.fps}`);
      else if (b.fps < fpsFloor) failures.push(label + `: below ${fpsFloor} presented FPS`);
      if (b.fps < a.fps * 0.9) failures.push(label + ': presented FPS fell by more than 10%');
      if (b.p99 > a.p99 * 1.1 + 0.4) failures.push(label + ': p99 display interval regressed');
      if (b.missed > a.missed * 1.1 + 1) failures.push(label + ': missed refreshes regressed');
    }
  }
  return failures;
}

module.exports = { DIRECTIONS, FPS_FLOOR, compareFlights };
