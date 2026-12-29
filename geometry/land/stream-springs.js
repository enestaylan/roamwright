/**
 * Where a stream comes out of the ground and how the earth round it is soaked.
 *
 * ```js
 * const fine = Array.from({ length: 60 }, (_, i) => [i * 3, 0]), // it runs along x, from the hill down
 *   river = { fine, level: Float32Array.from(fine, ([x]) => 30 - x * 0.13), w: 3 };
 * const [{ rocks, frame }] = planSprings({ rivers: [river], ground: (x, z) => 29.6 - x * 0.13 + Math.abs(z) * 0.1, random: mulberry32(7) });
 * ```
 *
 * @level part
 * @need a spring where a stream comes out of the hill, with wet ground and stones about it
 * @module
 */

import { createNoise } from '../../math/numbers/noise.js';
import { lerp, sstep, TAU } from '../../math/numbers/scalar.js';

/**
 * The layout of a stream's springhead and its soaked surround, in metres and turns: which point downstream sets the spring's
 * bearing, rock fineness thresholds, how deeply loose stones sit in the earth, what hill slope behind the pool forms a rock
 * cleft rather than a ring of boulders, and the reach and spacing of the wet-ground sheet.
 */
export const SPRING_HEAD = Object.freeze({
  /** Point index along `river.fine` that sets the downstream direction of the spring's local frame. */
  aim: 6,
  /** Rocks smaller than this diameter in metres use the coarsest rock fineness (1). */
  stoneUnder: 0.45,
  /** Rocks larger than this diameter in metres use the finest rock fineness (3); intermediate rocks use 2. */
  block: 2.4,
  /** Vertical centre offset of a loose rock above the terrain, as a share of its height. */
  settled: 0.1,
  /** Hillside slope measurement behind the spring (`back` to `far` metres upstream); steeper than `slope` builds a cleft. */
  steep: Object.freeze({ back: 10, far: 24, slope: 0.3 }),
  /** Boulders ringing a gentle spring's head: arc span in turns from downstream, radial reach and size range in metres. */
  ring: Object.freeze({ from: 0.2, to: 0.8, near: 2.7, far: 4.4, small: 0.9, large: 2.3 }),
  /** Soaked-ground strip: upstream/downstream reach, tail fade, half-width, column step, head/tail width and lift in metres. */
  wet: Object.freeze({ behind: 9, along: 46, fade: 18, half: 11.2, step: 0.8, head: 8, tail: 5.6, lift: 0.06 }),
  /** Value-noise seeds for the wet patch's ragged edge and local soil shade. */
  wetNoise: Object.freeze([907, 911]),
  /** Default spring eye offset along the stream as a share of the stream's full width. */
  eyeRatio: 0.43,
});

/**
 * Default linear RGB colours for springhead rocks and soaked earth: dry stone in sun, wet stone at the waterline, the dark
 * interior of a rock cleft's throat, and soaked mud around the pool.
 */
export const SPRING_COLOURS = Object.freeze({
  dry: Object.freeze([0.36, 0.34, 0.3]),
  wet: Object.freeze([0.17, 0.17, 0.16]),
  dark: Object.freeze([0.012, 0.012, 0.011]),
  mud: Object.freeze([0.075, 0.064, 0.048]),
});

/**
 * Compute a spring's local coordinate frame from its stream polyline and surrounding terrain: `at(along, across)` maps metres
 * downstream and to the left into world `[x, z]`, `eye` is the pool centre distance downstream, `turn` is the downstream yaw in
 * radians, and `steep` indicates whether the slope behind the spring rises steeply enough to form a rock cleft.
 *
 * @param {{ fine: number[][], w: number }} river - Stream polyline (`[x, z]` points in metres) and stream width in metres.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.ground - Terrain height sampler in metres.
 * @param {number | ((width: number) => number)} [options.eye] - Pool centre distance downstream in metres, or a function of stream width.
 * @param {Partial<typeof SPRING_HEAD>} [options.shape] - Overrides for {@link SPRING_HEAD}.
 * @returns {{ at: (along: number, across: number) => [number, number], eye: number, turn: number, steep: boolean }}
 */
export function springFrame(river, { ground, eye, shape = {} }) {
  const aim = shape.aim ?? SPRING_HEAD.aim,
    eyeRatio = shape.eyeRatio ?? SPRING_HEAD.eyeRatio,
    steep = shape.steep ? { ...SPRING_HEAD.steep, ...shape.steep } : SPRING_HEAD.steep;
  const [x, z] = river.fine[0],
    [ax, az] = river.fine[aim],
    length = Math.hypot(ax - x, az - z),
    dx = (ax - x) / length,
    dz = (az - z) / length,
    eyeOffset = typeof eye === 'function' ? eye(river.w) : (eye ?? river.w * eyeRatio),
    at = (along, across) => [x + dx * along - dz * across, z + dz * along + dx * across],
    behind = (ground(...at(-steep.far, 0)) - ground(...at(-steep.back, 0))) / (steep.far - steep.back);
  return { at, eye: eyeOffset, turn: Math.atan2(dx, dz), steep: behind > steep.slope };
}

/**
 * Plan the rock placements around one springhead: either a hillside cleft (two leaning slabs over a dark throat, chockstone,
 * capstone and flanking boulders) or a boulder-ringed hollow, followed by wet stones in the pool and stones strewn along the
 * wet rill. Pure arithmetic, safe for workers and Node tests.
 *
 * @param {ReturnType<typeof springFrame>} frame - The spring's local frame from {@link springFrame}.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.ground - Terrain height sampler in metres.
 * @param {() => number} [options.random=Math.random] - Repeatable random stream in `[0, 1)`.
 * @param {Partial<typeof SPRING_HEAD>} [options.shape] - Overrides for {@link SPRING_HEAD}.
 * @param {Partial<typeof SPRING_COLOURS>} [options.colours] - Overrides for {@link SPRING_COLOURS}.
 * @returns {number[]} Flat rows of 13 numbers per rock: `[x, y, z, sx, sy, sz, turn, leanX, leanZ, fineness, r, g, b]`.
 */
export function planSpringRocks(frame, { ground, random = Math.random, shape = {}, colours = {} }) {
  const stoneUnder = shape.stoneUnder ?? SPRING_HEAD.stoneUnder,
    block = shape.block ?? SPRING_HEAD.block,
    settled = shape.settled ?? SPRING_HEAD.settled,
    ring = shape.ring ? { ...SPRING_HEAD.ring, ...shape.ring } : SPRING_HEAD.ring,
    dry = colours.dry ?? SPRING_COLOURS.dry,
    wetTone = colours.wet ?? SPRING_COLOURS.wet,
    dark = colours.dark ?? SPRING_COLOURS.dark;
  const fineness = size => (size < stoneUnder ? 1 : size < block ? 2 : 3);
  const between = (a, b) => a + random() * (b - a);
  const rocks = [];
  // One rock in the spring's frame: default lean and turn draw before shape and shade to preserve seeded stream order.
  const rock = (
    along,
    across,
    size,
    wet,
    blockShape = null,
    lean = [between(-0.4, 0.4), between(-0.4, 0.4)],
    lift = 0,
    turn = random() * TAU,
  ) => {
    const [px, pz] = frame.at(along, across),
      [sx, sy, sz] = blockShape ?? [1.2, between(0.6, 0.95), between(0.8, 1.1)],
      shade = between(0.82, 1.18),
      r = wet < 0 ? dark[0] : lerp(dry[0], wetTone[0], wet) * shade,
      g = wet < 0 ? dark[1] : lerp(dry[1], wetTone[1], wet) * shade,
      b = wet < 0 ? dark[2] : lerp(dry[2], wetTone[2], wet) * shade,
      y = ground(px, pz) + (blockShape ? lift : size * sy * settled);
    rocks.push(px, y, pz, size * sx, size * sy, size * sz, turn, lean[0], lean[1], fineness(size * Math.max(sx, sy, sz)), r, g, b);
  };
  if (frame.steep) {
    // A cleft: two slabs leaning together over a dark throat, a chockstone wedged between them and a capstone across their heads.
    rock(-1.3, 1.75, 1, 0.35, [2.6, 4.9, 3.4], [-0.14, -0.19], 1.5, frame.turn + 0.12);
    rock(-1.2, -1.8, 1, 0.3, [2.4, 4.4, 3.1], [-0.1, 0.21], 1.3, frame.turn - 0.1);
    rock(-2.5, 0, 1, -1, [1.7, 3.6, 1.6], [0, 0], 1.1, frame.turn);
    rock(-1.5, 0.05, 1.25, 0.2, [1.1, 0.9, 1.2], [0.3, 0.5], 2.9);
    rock(-1.9, 0.1, 1, 0.1, [5.0, 1.5, 3.6], [-0.1, 0.07], 4.3, frame.turn + 0.2);
    for (const side of [-1, 1]) {
      rock(-0.4 + between(-0.5, 0.5), side * between(3.4, 4.2), between(1.4, 2.0), 0.25);
      rock(-2.2 + between(-0.6, 0.6), side * between(3.6, 4.8), between(1.0, 1.7), 0.1);
      rock(0.8 + between(-0.4, 0.4), side * between(2.6, 3.2), between(0.7, 1.1), 0.6);
    }
  } else {
    // A hollow: boulders ringing the pool's head, the largest at its back, and a second rank behind them.
    const stand = 9;
    for (let i = 0; i < stand; i++) {
      const round = lerp(ring.from, ring.to, (i + between(0.2, 0.8)) / stand),
        back = 1 - Math.abs(round - 0.5) / 0.3,
        reach = between(ring.near, ring.far) - back * 0.4;
      rock(
        frame.eye + Math.cos(round * TAU) * reach,
        Math.sin(round * TAU) * reach,
        lerp(ring.small, ring.large, back * between(0.55, 1)),
        0.45,
      );
    }
    for (let i = 0; i < 6; i++) {
      const round = between(0.27, 0.73),
        reach = between(5.0, 7.2);
      rock(frame.eye + Math.cos(round * TAU) * reach, Math.sin(round * TAU) * reach, between(0.55, 1.3), 0.1);
    }
  }
  // Stones in the pool and its outlet, wet and half sunk; then stones strewn over the wet ground and along the rill.
  for (let i = 0; i < 9; i++) rock(frame.eye + between(-1.8, 5), between(-1.5, 1.5), between(0.2, 0.55), 1);
  for (let i = 0; i < 54; i++) {
    const along = between(-5, 30),
      spread = lerp(6.5, 4.2, sstep(0, 20, along)),
      across = between(-1, 1) * spread;
    rock(along, across, lerp(0.1, 0.5, random() ** 2.2), sstep(spread, 1, Math.abs(across)) * 0.8);
  }
  return rocks;
}

/**
 * Build the vertex arrays of a spring's soaked-ground sheet: a strip draped over the terrain round the pool and down both
 * sides of the rill, with RGBA vertex colours whose alpha thins out along a noise-ragged margin. Pure typed-array builder.
 *
 * @param {{ fine: number[][] }} river - Stream polyline (`[x, z]` points in metres).
 * @param {ReturnType<typeof springFrame>} frame - The spring's local frame from {@link springFrame}.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.drawnGround - Drawn triangle height of the terrain mesh in metres.
 * @param {(x: number, z: number, seed: number) => number} [options.noise] - Seeded value noise (`createNoise().vnoise`).
 * @param {Partial<typeof SPRING_HEAD>} [options.shape] - Overrides for {@link SPRING_HEAD}.
 * @param {Partial<typeof SPRING_COLOURS>} [options.colours] - Overrides for {@link SPRING_COLOURS}.
 * @returns {{ position: Float32Array, normal: Float32Array, color: Float32Array, index: number[] }}
 */
export function springWetGround(river, frame, { drawnGround, noise = createNoise().vnoise, shape = {}, colours = {} }) {
  const wet = shape.wet ? { ...SPRING_HEAD.wet, ...shape.wet } : SPRING_HEAD.wet,
    wetNoise = shape.wetNoise ?? SPRING_HEAD.wetNoise,
    mud = colours.mud ?? SPRING_COLOURS.mud,
    pts = river.fine,
    rows = [];
  for (let along = -wet.behind; along < 0; along += 1.5) {
    const [x, z] = frame.at(along, 0),
      [lx, lz] = frame.at(along, 1);
    rows.push({ along, x, z, nx: lx - x, nz: lz - z });
  }
  for (let i = 0, along = 0; along < wet.along && i < pts.length - 1; i++) {
    const a = pts[Math.max(0, i - 1)],
      b = pts[i + 1],
      length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    rows.push({ along, x: pts[i][0], z: pts[i][1], nx: -(b[1] - a[1]) / length, nz: (b[0] - a[0]) / length });
    along += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  }
  const columns = Math.round((wet.half * 2) / wet.step) + 1,
    position = new Float32Array(rows.length * columns * 3),
    normal = new Float32Array(rows.length * columns * 3),
    color = new Float32Array(rows.length * columns * 4),
    index = [];
  rows.forEach((row, i) => {
    const reach =
        row.along < 0 ? wet.head * Math.sqrt(1 - (row.along / wet.behind) ** 2) : lerp(wet.head, wet.tail, sstep(0, 16, row.along)),
      ending = sstep(wet.along, wet.along - wet.fade, row.along);
    for (let j = 0; j < columns; j++) {
      const across = j * wet.step - wet.half,
        x = row.x + row.nx * across,
        z = row.z + row.nz * across,
        v = i * columns + j,
        ragged = reach * (0.7 + 0.6 * noise(x / 2.7, z / 2.7, wetNoise[0])),
        shade = 0.75 + 0.5 * noise(x / 1.3, z / 1.3, wetNoise[1]);
      position.set([x, drawnGround(x, z) + wet.lift, z], v * 3);
      normal.set([0, 1, 0], v * 3);
      color.set([mud[0] * shade, mud[1] * shade, mud[2] * shade, 0.94 * ending * sstep(ragged, ragged * 0.45, Math.abs(across))], v * 4);
      if (i < rows.length - 1 && j < columns - 1) index.push(v, v + 1, v + columns, v + 1, v + columns + 1, v + columns);
    }
  });
  return { position, normal, color, index };
}

/**
 * Plan the springheads and soaked ground for every rising stream in `rivers` (entries carrying a `level` profile). Pure
 * arithmetic, suitable for the page or a worker.
 *
 * @param {object} options
 * @param {{ fine: number[][], w: number, level?: Float32Array | number[] }[]} options.rivers - Streams to inspect; rivers without `level` are skipped.
 * @param {(x: number, z: number) => number} options.ground - Terrain height sampler in metres, for rocks and slope checks.
 * @param {(x: number, z: number) => number} [options.drawnGround=options.ground] - Drawn mesh triangle height in metres, for the wet-ground sheet.
 * @param {number | ((width: number) => number)} [options.eye] - Pool centre distance downstream in metres, or a function of stream width.
 * @param {(x: number, z: number, seed: number) => number} [options.noise] - Seeded value noise (`createNoise().vnoise`).
 * @param {() => number} [options.random=Math.random] - Repeatable random stream shared across springs in order.
 * @param {Partial<typeof SPRING_HEAD>} [options.shape] - Overrides for {@link SPRING_HEAD}.
 * @param {Partial<typeof SPRING_COLOURS>} [options.colours] - Overrides for {@link SPRING_COLOURS}.
 * @returns {{ frame: ReturnType<typeof springFrame>, wetGround: ReturnType<typeof springWetGround>, rocks: number[] }[]}
 */
export function planSprings({
  rivers,
  ground,
  drawnGround = ground,
  eye,
  noise = createNoise().vnoise,
  random = Math.random,
  shape = {},
  colours = {},
}) {
  const plans = [];
  for (const river of rivers) {
    if (!river.level) continue;
    const frame = springFrame(river, { ground, eye, shape }),
      wetGround = springWetGround(river, frame, { drawnGround, noise, shape, colours }),
      rocks = planSpringRocks(frame, { ground, random, shape, colours });
    plans.push({ frame, wetGround, rocks });
  }
  return plans;
}
