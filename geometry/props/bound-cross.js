/**
 * A cross of whole trunks (`boundCross`), an upright and a crossbeam each of several hewn timbers bound side by side, lashed
 * where they meet, and the great spike that holds a body on it (`forgedSpike`). Pure geometry, worker-safe.
 *
 * ```js
 * const { face, beam } = boundCross(into, { seed: 4 });
 * forgedSpike(into, [0.6, beam, face + 0.3], [0.6, beam, face - 0.2]); // from its head to its point
 * ```
 *
 * @level part
 * @need a great cross of lashed timbers with the spike that is driven through it
 * @module
 */
import { createNoise } from '../../math/numbers/noise.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp, sstep } from '../../math/numbers/scalar.js';
import { sampleRockSheet } from '../shapes/creased-sheet.js';
import { sweepTube } from '../shapes/swept-tube.js';

/** Default shape of a bound cross. Metres; colours linear RGB. */
export const BOUND_CROSS = Object.freeze({
  height: 24, // of the upright over the floor
  span: 21, // of the crossbeam from end to end
  beamAt: 17, // the crossbeam's middle over the floor
  foot: 1, // how far the upright goes down into the floor
  thick: 2.1, // across a bundle
  trunks: 5, // timbers to a bundle
  bindings: 3.4, // from one binding to the next
  turns: 5, // of the rope in a binding
  rope: 0.085, // its radius
  wood: Object.freeze([0.022, 0.02, 0.023]),
  grain: Object.freeze([0.055, 0.05, 0.055]), // where the wood is split and worn
  binding: Object.freeze([0.05, 0.042, 0.034]),
});

// One hewn trunk along +y from 0 to `length`, laid in the world by `place`: flat-faced from the adze, split along its grain,
// broken off unevenly at its ends.
function trunk(builder, place, length, radius, { wood, grain }, fbm, k) {
  const faces = 9,
    rows = Math.max(8, Math.round(length / 0.7));
  sampleRockSheet(
    builder,
    faces * 2,
    rows,
    (u, v) => {
      const angle = u * TAU,
        // seams match at u 0 and 1: the noise is read round a circle
        ax = Math.cos(angle),
        az = Math.sin(angle),
        broken = 0.45 * radius * (fbm(ax * 2 + k * 3.1, az * 2, 2, 0) - 0.5),
        y = v * length + (v < 0.02 || v > 0.98 ? broken * 3 : 0),
        hewn = Math.cos(((((u * faces) % 1) - 0.5) * TAU) / faces) / Math.cos(Math.PI / faces),
        split = 0.09 * sstep(0.62, 0.72, fbm(ax * 3.1 + k * 5, az * 3.1 + y * 0.12, 3, 0)),
        r = radius * (0.94 + 0.14 * fbm(ax + k, az + y * 0.35, 2, 0)) * lerp(1, hewn, 0.4) * (1 - split) * (v === 0 || v === 1 ? 0.03 : 1);
      return place(ax * r, y, az * r);
    },
    (u, v) => {
      const ax = Math.cos(u * TAU),
        az = Math.sin(u * TAU),
        worn =
          0.75 * sstep(0.45, 0.75, fbm(ax * 5 + k * 7, az * 5 + v * length * 0.22, 3, 0)) +
          0.25 * fbm(v * length * 3, ax * 9 + az * 4 + k, 2, 0);
      return wood.map((c, i) => lerp(c, grain[i], worn));
    },
    { wrap: true, crease: 0.8, inside: true },
  );
}

/**
 * Builds a cross standing at the origin, its face towards +z.
 * @param {object} builder - A geometry builder with `raw` (GB).
 * @param {Partial<typeof BOUND_CROSS> & { seed?: number }} [shape]
 * @returns {{ face: number, beam: number }} How far its face stands before the upright's middle, and the crossbeam's height.
 */
export function boundCross(builder, { seed = 1, ...shape } = {}) {
  const settings = { ...BOUND_CROSS, ...shape },
    random = mulberry32(seed),
    { fbm } = createNoise(seed),
    trunkRadius = settings.thick / (1.9 * Math.sqrt(settings.trunks)), // so many round trunks fill the bundle's section
    // where each trunk of a bundle lies in its section: one in the middle, the rest round it
    section = Array.from({ length: settings.trunks }, (_, i) => {
      if (i === 0) return [0, 0];
      const angle = ((i - 1) / (settings.trunks - 1)) * TAU + 0.4;
      return [Math.cos(angle) * (settings.thick / 2 - trunkRadius), Math.sin(angle) * (settings.thick / 2 - trunkRadius)];
    });
  const bundle = (length, place, set) =>
    section.forEach(([a, b], i) => {
      const short = random() * length * 0.05,
        long = length - short - random() * length * 0.05,
        lean = (random() - 0.5) * 0.12;
      trunk(
        builder,
        (x, y, z) => place(x + a + lean * (y / length - 0.5), y + short, z + b),
        long,
        trunkRadius * (0.9 + 0.25 * random()),
        settings,
        fbm,
        i + set,
      );
    });
  const wind = (middle, along, across, out, half, deep, turns, pitch) => {
    // a rope wound about a bundle: `along` the way it climbs, `across` and `out` the plane it goes round in
    const points = [],
      steps = turns * 14;
    for (let i = 0; i <= steps; i++) {
      const angle = (i / 14) * TAU,
        up = (i / steps - 0.5) * turns * pitch,
        c = Math.cos(angle),
        z = Math.sin(angle),
        round = (Math.abs(c) ** 3 + Math.abs(z) ** 3) ** (-1 / 3); // drawn tight over the timbers' shoulders
      points.push([0, 1, 2].map(n => middle[n] + along[n] * up + across[n] * c * half * round + out[n] * z * deep * round));
    }
    sweepTube(builder, points, {
      sides: 6,
      radius: settings.rope,
      color: settings.binding,
      shade: f => 0.8 + 0.4 * fbm(f * 30, middle[1], 2, 0),
    });
  };
  const half = settings.thick / 2,
    beamZ = half * 0.62; // the crossbeam is let into the upright and lies a little before it
  bundle(settings.height + settings.foot, (x, y, z) => [x, y - settings.foot, z], 0);
  bundle(settings.span, (x, y, z) => [y - settings.span / 2, settings.beamAt - x, z + beamZ], 20);
  const RIGHT = [1, 0, 0],
    UP = [0, 1, 0],
    FORWARD = [0, 0, 1],
    pitch = settings.rope * 2.05,
    clear = half + settings.rope * 0.4;
  for (let y = settings.bindings * 0.5; y < settings.height - 0.6; y += settings.bindings)
    if (Math.abs(y - settings.beamAt) > settings.thick) wind([0, y, 0], UP, RIGHT, FORWARD, clear, clear, settings.turns, pitch);
  for (let x = settings.bindings * 0.8; x < settings.span / 2 - 0.5; x += settings.bindings)
    for (const side of [-1, 1]) wind([side * x, settings.beamAt, beamZ], RIGHT, UP, FORWARD, clear, clear, settings.turns, pitch);
  // where they cross, rope over both ways slantwise
  const slant = Math.SQRT1_2;
  for (const side of [-1, 1])
    wind(
      [0, settings.beamAt, beamZ / 2],
      [slant, slant * side, 0],
      [slant, -slant * side, 0],
      FORWARD,
      half * 1.45,
      half * 1.36,
      settings.turns + 1,
      pitch,
    );
  return { face: beamZ + half, beam: settings.beamAt };
}

/** Default shape of a spike. Metres; colours linear RGB. */
export const FORGED_SPIKE = Object.freeze({
  radius: 0.36,
  head: 1.55, // how much wider its beaten head is
  iron: Object.freeze([0.06, 0.05, 0.048]),
  rust: Object.freeze([0.23, 0.085, 0.036]),
  rusted: 0.7, // how much of it is rust
});

/**
 * Builds a forged spike from its head to the point it has gone in to.
 * @param {object} builder - A geometry builder with `raw` (GB).
 * @param {number[]} head - The middle of its head, [x, y, z] metres.
 * @param {number[]} point - Its other end.
 * @param {Partial<typeof FORGED_SPIKE> & { seed?: number }} [shape]
 */
export function forgedSpike(builder, head, point, { seed = 3, ...shape } = {}) {
  const settings = { ...FORGED_SPIKE, ...shape },
    { fbm } = createNoise(seed),
    way = point.map((p, i) => p - head[i]),
    length = Math.hypot(...way),
    direction = way.map(c => c / length),
    // two directions square to it
    flat = Math.hypot(direction[0], direction[2]),
    a = flat > 1e-3 ? [direction[2] / flat, 0, -direction[0] / flat] : [1, 0, 0],
    across = [
      direction[1] * a[2] - direction[2] * a[1],
      direction[2] * a[0] - direction[0] * a[2],
      direction[0] * a[1] - direction[1] * a[0],
    ],
    // [share of its length, share of its radius]: the domed, mushroomed head, then the shank narrowing to its point
    profile = [
      [0, 0.02],
      [0.004, 0.75],
      [0.025, 1.02],
      [0.075, 1],
      [0.1, 0.72],
      [0.12, 1 / settings.head],
      [0.4, 0.97 / settings.head],
      [0.7, 0.9 / settings.head],
      [0.9, 0.6 / settings.head],
      [1, 0.02],
    ];
  sampleRockSheet(
    builder,
    16,
    profile.length - 1,
    (u, v) => {
      const [t, wide] = profile[Math.round(v * (profile.length - 1))],
        angle = u * TAU,
        c = Math.cos(angle),
        z = Math.sin(angle),
        square = t > 0.09 ? 1 + 0.09 * Math.cos(angle * 4) : 1, // forged four-square below its head
        r = settings.radius * settings.head * wide * square * (0.95 + 0.12 * fbm(c * 2 + t * 9, z * 2, 2, 0));
      return [0, 1, 2].map(i => head[i] + direction[i] * t * length + (a[i] * c + across[i] * z) * r);
    },
    (u, v) => {
      const k = sstep(
        1 - settings.rusted - 0.25,
        1 - settings.rusted + 0.25,
        fbm(Math.cos(u * TAU) * 3 + v * 7, Math.sin(u * TAU) * 3 + 2, 3, 0) + 0.05,
      );
      return settings.iron.map((c, i) => lerp(c, settings.rust[i], k));
    },
    { wrap: true, crease: 0.72 },
  );
}
