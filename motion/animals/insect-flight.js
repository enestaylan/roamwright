/**
 * How small animals fly about a place, each in its own way and none of them leaving it. A path is two journeys laid on one another, each
 * from one scattered point to the next: a slow one over the whole room of the swarm and a quick short one, by which flies hang and dart,
 * moths jink and butterflies bob. Where one is at a time is worked out from the time alone, so a film may start at any moment of it.
 *
 * ```js
 * const flies = createInsectFlight({ count: 12, manner: 'hover', anchors: [0, 1, 0], beat: { rate: 12 } });
 * ```
 *
 * @level place
 * @need flies round a head, bees at flowers, butterflies over a meadow
 * @module
 */

import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';

/**
 * Each manner's two journeys: `wide` over the swarm's spread and `near` within its own few hand's breadths. `speed` in metres a second,
 * `up` the share of its reach that is up and down, `reach` in metres (`near` only), `step` its seconds, `hang` the share of a step it
 * stands still in the air, `sharp` whether it turns on the spot between steps or rounds them off.
 */
export const FLIGHTS = {
  // round a lamp, in and out, now and then into it
  hover: { wide: { orbit: [0.12, 0.62], speed: 1.5, up: 0.7 }, near: { reach: 0.1, step: 0.17, up: 1 } },
  // loose over a stretch of ground: moths and butterflies
  cloud: { wide: { speed: 1.1, up: 0.35 }, near: { reach: 0.13, step: 0.33, up: 1.3 } },
  // flies: they hang, dart a little way in a line, turn on the spot and hang again
  jitter: { wide: { speed: 0.45, up: 0.5 }, near: { reach: 0.34, step: 0.34, up: 0.6, hang: 0.55, sharp: true } },
  // hunters of insects: long fast swoops, broken by snatches
  dart: { wide: { speed: 5.2, up: 0.3 }, near: { reach: 0.3, step: 0.42, up: 0.8 } },
};
FLIGHTS.forage = FLIGHTS.jitter;

// Round a body in the middle: radians to a step of the wide journey, how close its nearest points lie in shares of that body's thickness, and
// over how many metres one is turned aside.
const ROUND = { step: 0.55, near: 1.3, soft: 0.05 };

// A number of its own, 0 to 1, for a flier, a step of its journey and a use.
function own(seed, i, k, use) {
  let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(k + 7919, 0x85ebca6b) ^ Math.imul(use + 31, 0xc2b2ae35) ^ seed;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
const turned = a => a - TAU * Math.round(a / TAU);

/**
 * @param {object} options
 * @param {number} options.count
 * @param {keyof typeof FLIGHTS} options.manner
 * @param {ArrayLike<number>} options.anchors x, y, z of each place the swarm keeps to, read anew each time: flier i keeps to the i-th of them.
 * @param {number} [options.spread] Metres of room about each.
 * @param {number} [options.seed]
 * @param {{ rate: number }} options.beat How it beats its wings (geometry/animals/flier-rows.js).
 * @param {number} [options.size] The length of its body in metres.
 * @param {number} [options.glide] The share of the time it holds its wings still.
 * @param {number} [options.bob] How far its body is thrown up and down by each beat, in its own lengths.
 * @param {number} [options.round] Metres: somebody so thick stands upright in the swarm's middle (x 0, z 0), and it flies round about them, never
 *   through; `spread` is then how far out it goes from that body.
 */
export function createInsectFlight({ count, manner, anchors, spread = 1, seed = 1, beat, size = 0.01, glide = 0, bob = 0, round = 0 }) {
  const { wide, near } = FLIGHTS[manner] ?? FLIGHTS.cloud,
    places = anchors.length / 3,
    stride = wide.orbit ? 0.42 : Math.max(0.5, (1.1 * spread) / wide.speed), // seconds to a step of the wide journey
    // the four points either side of where each flier is on its two journeys, found anew only as it passes one
    held = { wide: new Float32Array(count * 12), near: new Float32Array(count * 12) },
    passed = { wide: new Int32Array(count).fill(-1), near: new Int32Array(count).fill(-1) },
    at = [0, 0, 0],
    going = [0, 0, 0], // metres a second
    bending = [0, 0, 0],
    out = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, phase: 0, strength: 1, closed: 0, size };

  // a point of the wide journey, about the anchor
  const node = (i, k, axis) => {
    if (round && axis !== 1) {
      const way = own(seed, i, 0, 1) < 0.5 ? -1 : 1,
        a = own(seed, i, 0, 2) * TAU + way * (k * ROUND.step + own(seed, i, k, 3) * ROUND.step),
        r = round * ROUND.near + spread * own(seed, i, k, 4) ** 1.6;
      return axis ? Math.sin(a) * r : Math.cos(a) * r;
    }
    if (wide.orbit) {
      const way = own(seed, i, 0, 1) < 0.5 ? -1 : 1,
        a = own(seed, i, 0, 2) * TAU + way * (k * 1.15 + own(seed, i, k, 3) * 0.9),
        r = lerp(wide.orbit[0], wide.orbit[1], own(seed, i, k, 4) ** 1.5);
      return axis === 0 ? Math.cos(a) * r : axis === 2 ? Math.sin(a) * r : (own(seed, i, k, 5) - 0.55) * wide.up;
    }
    return (own(seed, i, k, 1 + axis) * 2 - 1) * spread * (axis === 1 ? wide.up : 0.8);
  };
  const jink = (i, n, axis) => (own(seed, i, n, 21 + axis) - 0.5) * 2 * near.reach * (axis === 1 ? near.up : 1);
  // the points about step k, from the store
  const around = (journey, point, i, k) => {
    if (passed[journey][i] === k) return held[journey];
    passed[journey][i] = k;
    for (let axis = 0; axis < 3; axis++) for (let n = 0; n < 4; n++) held[journey][i * 12 + axis * 4 + n] = point(i, k - 1 + n, axis);
    return held[journey];
  };
  // adds a journey's place, its speed and how that changes, u of the way between the middle two of its points
  const along = (points, i, u, rate, sharp) => {
    for (let axis = 0; axis < 3; axis++) {
      const offset = i * 12 + axis * 4,
        here = points[offset + 1],
        next = points[offset + 2];
      if (sharp) {
        const v = clamp(u / sharp, 0, 1);
        at[axis] += lerp(here, next, v * v * (3 - 2 * v));
        going[axis] += ((next - here) * 6 * v * (1 - v) * rate) / sharp;
        continue;
      }
      const a = points[offset],
        d = points[offset + 3],
        p = 0.5 * (next - a),
        q = 0.5 * (2 * a - 5 * here + 4 * next - d),
        r = 0.5 * (3 * (here - next) + d - a);
      at[axis] += here + u * (p + u * (q + u * r));
      going[axis] += (p + u * (2 * q + 3 * u * r)) * rate;
      bending[axis] += (2 * q + 6 * u * r) * rate * rate;
    }
  };
  // what is each one's own for good: its pace, where it is on its journeys, the way it likes to face, its beat
  const traits = Float32Array.from({ length: count * 6 }, (_, n) => own(seed, (n / 6) | 0, 0, 11 + (n % 6)));

  /**
   * Where flier i is at time t: x, y, z, its yaw, pitch and roll, the beat of its wings (radians), how hard it beats, and how far its wings
   * are closed. `settled` (0 to 1) brings a foraging swarm down on the ground, y = 0, but for the few that stay up. The one object is used again.
   */
  function fly(i, t, settled = 0) {
    const offset = i * 6,
      pace = 0.8 + 0.4 * traits[offset],
      wide = (t * pace) / stride + traits[offset + 1] * 97,
      narrow = (t * pace) / near.step + traits[offset + 2] * 89,
      k = Math.floor(wide),
      j = Math.floor(narrow),
      a = (i % places) * 3;
    for (let axis = 0; axis < 3; axis++) {
      at[axis] = round && axis !== 1 ? 0 : anchors[a + axis]; // about the middle, not about its own place there
      going[axis] = bending[axis] = 0;
    }
    along(around('wide', node, i, k), i, wide - k, pace / stride, 0);
    along(around('near', jink, i, j), i, narrow - j, pace / near.step, near.sharp ? 1 - near.hang : 0);
    if (round) {
      // what would still go in is turned aside, gently, so that its way stays smooth
      const from = Math.hypot(at[0], at[2]) || 1e-6,
        kept = round + ROUND.soft * Math.log1p(Math.exp((from - round) / ROUND.soft));
      at[0] *= kept / from;
      at[2] *= kept / from;
    }
    const [vx, vy, vz] = going,
      flat = Math.hypot(vx, vz),
      yaw = Math.atan2(vx, vz),
      turn = (vz * bending[0] - vx * bending[2]) / Math.max(flat * flat, 0.05), // radians a second
      drift = traits[offset + 3] * TAU + 0.6 * Math.sin(t * 0.8 + i), // one that hangs still looks slowly about itself
      moving = sstep(0.08, 0.35, flat);
    [out.x, out.y, out.z] = at;
    out.yaw = near.sharp ? drift + turned(yaw - drift) * moving : yaw;
    out.pitch = -0.45 * Math.atan2(vy, Math.max(flat, 0.3)) - 0.12 * moving;
    out.roll = clamp(-Math.atan((turn * flat) / 9.8), -0.9, 0.9);
    const rate = beat.rate * (0.9 + 0.2 * traits[offset + 4]);
    out.phase = (t * rate * TAU + traits[offset + 5] * TAU) % TAU;
    const rest = glide
      ? sstep(1 - glide - 0.08, 1 - glide + 0.08, 0.5 + 0.5 * Math.sin(t * 2.3 + traits[offset] * TAU) * Math.sin(t * 0.9 + i))
      : 0;
    out.strength = 1 - 0.92 * rest;
    out.y += bob * size * Math.sin(out.phase + 1) * out.strength;
    out.closed = 0;
    if (settled > 0 && manner === 'forage' && i % 11) {
      const share = sstep(0, 1, settled * 1.3 - (i % 7) * 0.05),
        // now and then one runs a little way and stops again
        w = t * 0.35 + own(seed, i, 0, 41) * 9,
        n = Math.floor(w),
        run = sstep(0.8, 0.92, w - n),
        spot = (m, use) => (own(seed, i, 0, use) - 0.5) * spread + (own(seed, i, m, use + 1) - 0.5) * 0.05,
        sx = lerp(spot(n, 42), spot(n + 1, 42), run),
        sz = lerp(spot(n, 44), spot(n + 1, 44), run),
        facing = lerp(own(seed, i, n, 46), own(seed, i, n + 1, 46), run) * TAU;
      out.x = lerp(out.x, anchors[a] + sx, share);
      out.z = lerp(out.z, anchors[a + 2] + sz, share);
      out.y *= 1 - share;
      out.pitch *= 1 - share;
      out.roll *= 1 - share;
      out.yaw += turned(facing - out.yaw) * share;
      out.closed = sstep(0.95, 0.995, share);
    }
    return out;
  }
  return { fly };
}
