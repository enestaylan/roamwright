/**
 * How a body moves where nothing has weight. `createDriftPath` carries it along a path the only way it can go: straight on at one
 * pace and one slow turn from push to push, its heading and speed changing only where something touches it. `createRailCrawl` takes
 * it along a pair of rails hand over hand: a hand holds one place on its rail while the body is drawn past it, then lets go and
 * reaches ahead, and the pull shows in the body's pace. Both are drivers for {@link motion/people/weightless!createWeightless |
 * createWeightless}. Plain numbers, no Three.js.
 *
 * ```js
 * const drift = createDriftPath([[0, 0, 0, 0, 0, 0, 0], [4, 2, 1, 0, 0, 0.8, 0], [8, 2, 3, 0, 0, 1.6, 0]]); // the second, the place, the turn
 * const { x, y, yaw } = drift(seconds, driftState());
 * ```
 *
 * @level matter
 * @need a thing or a person adrift in a spaceship
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

const SETTLED = 0.94, // the share of a hand's turn by which it has come down on its rail, to close there
  CHANNELS = 6; // x, y, z, yaw, pitch, roll

/**
 * Where a drifting body is: its middle (metres), how it is turned (radians: `yaw` about the upright, then `pitch` head forward,
 * then `roll`), and where each hand holds on, if it does (`grip` 0 let go, 1 closed).
 * @typedef {object} DriftState
 * @property {number} x
 * @property {number} y
 * @property {number} z
 * @property {number} yaw
 * @property {number} pitch
 * @property {number} roll
 * @property {{ x: number, y: number, z: number, grip: number }} left
 * @property {{ x: number, y: number, z: number, grip: number }} right
 */

/** An empty state for a driver to write into. @returns {DriftState} */
export function driftState() {
  return { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, left: { x: 0, y: 0, z: 0, grip: 0 }, right: { x: 0, y: 0, z: 0, grip: 0 } };
}

/**
 * A path of pushes. Between two rows the body neither speeds up nor slows; a row is where it is pushed, caught or fended off, and
 * the change is spread over `soften` seconds before and after it, as an arm gives. It rests at the first row before its time and
 * at the last after it.
 * @param {number[][]} rows - `[seconds, x, y, z, yaw, pitch, roll]`, in order of time: at least one.
 * @param {{ soften?: number }} [options] - Seconds either side of a row over which its push acts (0.4).
 * @returns {(t: number, out: DriftState) => DriftState} The driver.
 */
export function createDriftPath(rows, { soften = 0.4 } = {}) {
  if (!rows.length) throw new Error('A drift path needs a row');
  for (let i = 1; i < rows.length; i++) if (!(rows[i][0] > rows[i - 1][0])) throw new Error('Drift rows out of order at ' + i);
  const n = rows.length,
    first = rows[0][0],
    last = rows[n - 1][0];
  // The integral of each channel up to each row: the mean of the path over a window is then two reads and a difference, and the
  // mean of a line is the line itself, so only the corners are rounded.
  const sums = new Float64Array(n * CHANNELS);
  for (let i = 1; i < n; i++) {
    const seconds = rows[i][0] - rows[i - 1][0];
    for (let c = 0; c < CHANNELS; c++)
      sums[i * CHANNELS + c] = sums[(i - 1) * CHANNELS + c] + (rows[i][c + 1] + rows[i - 1][c + 1]) * 0.5 * seconds;
  }
  function spanAt(t) {
    let i = 1;
    while (i < n - 1 && rows[i][0] < t) i++;
    return i;
  }
  function integral(t, i, channel) {
    if (t <= first) return (t - first) * rows[0][channel + 1];
    if (t >= last) return sums[(n - 1) * CHANNELS + channel] + (t - last) * rows[n - 1][channel + 1];
    const a = rows[i - 1],
      b = rows[i],
      along = t - a[0],
      value = lerp(a[channel + 1], b[channel + 1], along / (b[0] - a[0]));
    return sums[(i - 1) * CHANNELS + channel] + (a[channel + 1] + value) * 0.5 * along;
  }
  return function driftAt(t, out) {
    const from = t - soften,
      to = t + soften,
      i = spanAt(from),
      j = spanAt(to),
      mean = c => (integral(to, j, c) - integral(from, i, c)) / (2 * soften);
    out.x = mean(0);
    out.y = mean(1);
    out.z = mean(2);
    out.yaw = mean(3);
    out.pitch = mean(4);
    out.roll = mean(5);
    out.left.grip = out.right.grip = 0;
    return out;
  };
}

/** The default of a crawl along rails, for a body 1.8 m tall. Metres, seconds and radians. */
export const RAIL_CRAWL = Object.freeze({
  pace: 0.42, // metres a second along the rails
  stride: 0.74, // metres one hand moves on at each reach
  half: 0.75, // half the way across between the rails
  over: 0.42, // the body's middle over the line of the rails
  shoulders: 0.4, // the shoulders ahead of the body's middle, lying along the rails
  hold: 0.62, // share of a hand's turn it holds on: over a half, so one hand always does
  lift: 0.16, // a reaching hand's rise over its rail
  pull: 0.34, // how much the pace swells and dies with each pull
  pitch: 1.42, // lying along the rails, the head a little up
  sway: 0.09, // how far the loose body swings about its hands
});

/**
 * A crawl along two parallel rails, hand over hand, the rest of the body adrift behind the hands.
 * @param {object} plan
 * @param {number[]} plan.from - The middle between the rails where the crawl starts, [x, y, z] metres (y the rails' height).
 * @param {number[]} plan.to - Where it ends.
 * @param {number} [plan.start=0] - Seconds at which it starts.
 * @param {number} [plan.phase=0] - Turns (0 to 1) by which its hands are ahead, so two in file do not move alike.
 * @param {number} [plan.pace] - And the rest of {@link RAIL_CRAWL}.
 * @returns {((t: number, out: DriftState) => DriftState) & { seconds: number }} The driver, and how long the crawl takes.
 */
export function createRailCrawl({ from, to, start = 0, phase = 0, ...changes }) {
  const crawl = { ...RAIL_CRAWL, ...changes },
    dx = to[0] - from[0],
    dy = to[1] - from[1],
    dz = to[2] - from[2],
    length = Math.hypot(dx, dy, dz),
    ux = dx / length,
    uy = dy / length,
    uz = dz / length,
    flat = Math.hypot(ux, uz) || 1,
    acrossX = -uz / flat, // to the right of the way it goes
    acrossZ = ux / flat,
    yaw = Math.atan2(ux, uz),
    seconds = length / crawl.pace,
    turn = crawl.stride / crawl.pace; // seconds between a hand's reach and its next
  // Two pulls to a turn, one from each hand. The swell is the derivative's: the place along the rails is its integral.
  const beat = (2 * Math.PI * 2) / turn;
  const along = t => {
    const s = clamp(t - start, 0, seconds),
      settled = sstep(0, 0.7, s) * sstep(seconds, seconds - 0.7, s);
    return s * crawl.pace + (crawl.pull * crawl.pace * settled * Math.sin(s * beat + phase * 4 * Math.PI)) / beat;
  };
  function hand(t, side, out) {
    const s = clamp(t - start, 0, seconds),
      at = s / turn + phase + (side > 0 ? 0.5 : 0),
      k = Math.floor(at),
      share = at - k,
      // the place on the rail this hold is taken at: as far ahead of the shoulders at its start as it is left behind at its end
      place = j => (j - phase - (side > 0 ? 0.5 : 0)) * crawl.stride + crawl.shoulders + crawl.stride * crawl.hold * 0.5,
      reach = sstep(crawl.hold + 0.04, SETTLED, share), // the fingers open before the hand leaves
      distance = clamp(lerp(place(k), place(k + 1), reach), 0.05, length + crawl.shoulders),
      rise = crawl.lift * Math.sin(Math.PI * reach);
    out.x = from[0] + ux * distance + acrossX * side * crawl.half;
    out.y = from[1] + uy * distance + rise;
    out.z = from[2] + uz * distance + acrossZ * side * crawl.half;
    out.grip = 1 - sstep(crawl.hold, crawl.hold + 0.08, share) * sstep(1, SETTLED, share);
  }
  function crawlAt(t, out) {
    const distance = along(t),
      spent = t - start,
      loose = crawl.sway * sstep(0, 2, spent);
    out.x = from[0] + ux * distance + acrossX * loose * 0.6 * Math.sin(spent * 0.61 + phase * 6);
    out.y = from[1] + uy * distance + crawl.over + loose * 0.7 * Math.sin(spent * 0.47 + 1.3 + phase * 6);
    out.z = from[2] + uz * distance + acrossZ * loose * 0.6 * Math.sin(spent * 0.61 + phase * 6);
    out.yaw = yaw + loose * Math.sin(spent * 0.53 + 0.4 + phase * 6);
    out.pitch = crawl.pitch - Math.asin(clamp(uy, -1, 1)) + loose * 1.6 * Math.sin(spent * 0.39 + phase * 6);
    out.roll = loose * 1.9 * Math.sin(spent * 0.71 + 2 + phase * 6);
    hand(t, -1, out.left);
    hand(t, 1, out.right);
    return out;
  }
  return Object.assign(crawlAt, { seconds });
}
