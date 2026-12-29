/**
 * A ferry's run between two landings by the clock: she lies at one, crosses in a bow that brings her alongside, lies at the other and comes
 * back. Where she is is read off the time, so nothing has to be kept.
 *
 * ```js
 * const run = createFerryRun({ from: { x: 0, z: 0 }, to: { x: 40, z: 300 }, stream: [1, 0] });
 * const now = run.at(seconds, {}); // where she is, the way she faces and how fast she goes
 * ```
 *
 * @level place
 * @need a ferry that keeps to its timetable between two landings
 * @module
 */

import { lerp, sstep } from '../../math/numbers/scalar.js';
import { along, wayThrough } from '../../math/plane/ways.js';

/**
 * How she goes: metres a second at her fastest, seconds she lies, how far along the river her way leads her out, and how far to the right of it she keeps in the middle, metres, so that two on one
 * line, half a round apart, pass each other.
 */
export const FERRY_RUN = Object.freeze({ pace: 4.6, lies: 45, sweep: 46, points: 40, aside: 0 });

/**
 * Sets a ferry's run.
 *
 * @param {object} options
 * @param {{ x: number, z: number }} options.from Where her middle lies at one landing.
 * @param {{ x: number, z: number }} options.to Where at the other, across the river.
 * @param {number[]} options.stream `[x, z]`, of length one: the way along the river, in which she lies at both.
 * @param {Partial<typeof FERRY_RUN>} [options.run]
 * @returns {{ round: number, length: number, at: (seconds: number, out: object) => object }} `round`: seconds for there and back; `length`: metres
 *   across; `at` writes where she is: `{ x, z, yaw, pace }`, her length along `yaw` (0 looks along +z), `pace` in metres a second.
 */
export function createFerryRun({ from, to, stream, run = {} }) {
  const { pace, lies, sweep, points, aside } = { ...FERRY_RUN, ...run },
    // she leaves along the stream and comes in along it: a cubic between the two, and the way it goes at each of its points
    bend = ([k0, k1, k2, k3]) =>
      ['x', 'z'].map(
        (axis, i) => k0 * from[axis] + k1 * (from[axis] + stream[i] * sweep) + k2 * (to[axis] - stream[i] * sweep) + k3 * to[axis],
      ),
    shares = Array.from({ length: points + 1 }, (_, i) => i / points),
    line = wayThrough(shares.map(t => bend([(1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3]))),
    headings = shares.map(t => {
      const [x, z] = bend([-((1 - t) ** 2), (1 - t) * (1 - 3 * t), t * (2 - 3 * t), t * t]),
        long = Math.hypot(x, z);
      return [x / long, z / long];
    }),
    // she gathers way over the first part and loses it over the last: on the average she goes at 0.7 of her pace
    crossing = line.length / (pace * 0.7),
    half = lies + crossing,
    place = {};
  const gone = t => {
    // eased in and out over three tenths of the time each
    const ease = 0.3,
      whole = 1 - ease;
    if (t < ease) return (t * t) / (2 * ease * whole);
    if (t > 1 - ease) return 1 - ((1 - t) * (1 - t)) / (2 * ease * whole);
    return (t - ease / 2) / whole;
  };
  return {
    round: half * 2,
    length: line.length,
    at(seconds, out) {
      const time = ((seconds % (half * 2)) + half * 2) % (half * 2),
        back = time >= half,
        t = Math.max(0, (time % half) - lies) / crossing,
        s = gone(t) * line.length;
      along(line, back ? line.length - s : s, place);
      const [here, next] = [headings[place.i], headings[place.i + 1]],
        // she is the same at both ends, and goes back stern first as she came
        slip = back ? -1 : 1;
      // the way of the line there, and how far to the right of who goes along it
      const wayX = lerp(here[0], next[0], place.t),
        wayZ = lerp(here[1], next[1], place.t),
        off = slip * aside * Math.sin((Math.PI * s) / line.length) ** 2;
      out.x = place.x - wayZ * off;
      out.z = place.z + wayX * off;
      out.yaw = Math.atan2(wayX, wayZ);
      out.pace = slip * pace * sstep(0, 0.3, t) * sstep(1, 0.7, t);
      return out;
    },
  };
}

/**
 * The boats that keep one line: evenly apart, so that one goes as another comes, and in step with a line whose way crosses theirs.
 *
 * @template {{ from: { x: number, z: number }, to: { x: number, z: number }, stream: number[], run?: Partial<typeof FERRY_RUN> }} Line
 * @param {Line} line As {@link createFerryRun} takes it; what else it says goes with each boat.
 * @param {object} [options]
 * @param {number} [options.boats=1] How many keep it.
 * @param {number} [options.late=0] How many seconds the first is ahead of the clock.
 * @param {Line} [options.inStep] Another line: these lie so much longer at each end that they go a whole number of rounds to one of that line, and who does not meet its boats once never does.
 * @returns {(Line & { late: number })[]} A row for each boat: she is at `createFerryRun(row).at(seconds + row.late, out)`.
 */
export function boatsOnLine(line, { boats = 1, late = 0, inStep } = {}) {
  let run = line.run ?? {},
    { round } = createFerryRun(line);
  if (inStep) {
    const other = createFerryRun(inStep).round,
      own = other / Math.max(1, Math.floor(other / round));
    run = { ...run, lies: (run.lies ?? FERRY_RUN.lies) + Math.max(0, own - round) / 2 };
    round = Math.max(own, round);
  }
  return Array.from({ length: boats }, (_, i) => ({ ...line, run, late: late + (i / boats) * round }));
}
