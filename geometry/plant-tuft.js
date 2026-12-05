/**
 * Pure geometry builder and flower/seed-head look tables for instanced grass tufts: fifteen tapered
 * blades, the last three carrying collapsed petal slots opened on the GPU by `rendering/plant-tuft.js`.
 * Worker-safe.
 * @module
 */

import * as THREE from 'three';
import { createNoise } from '../math/noise.js';
import { mulberry32 } from '../math/random.js';
import { TAU, sstep } from '../math/scalar.js';

let fallbackVnoise = null;
const defaultVnoise = () => (fallbackVnoise ??= createNoise().vnoise);

/**
 * Default tuft blade, stem and petal slot counts for {@link tuftGeometry}.
 */
export const TUFT_SHAPE = Object.freeze({
  /** Total blades in one grass tuft. */
  blades: 15,
  /** Trailing blades that can rise as flower or seed-head stems. */
  stems: 3,
  /** Petal slots attached to each stem tip (unused slots fold to zero). */
  petals: 6,
  /** Fractional distance along a petal where it reaches full width. */
  sideT: 0.42,
  /** Tallest blade height in tuft-local metres (`0.26..0.82`). */
  tallest: 0.82,
});

/**
 * Built-in flower and seed-head indices matching the order of {@link DEFAULT_FLOWER_LOOKS} (1-based; 0 is plain grass).
 */
export const FLOWER_KINDS = Object.freeze({
  poppy: 1,
  cornflower: 2,
  daisy: 3,
  buttercup: 4,
  yarrow: 5,
  tansy: 6,
  seeds: 7,
  ear: 8,
});

const look = (stem, over, r, cup, wide, petals, spread, nod, heart, tip) =>
  Object.freeze({ stem, over, r, cup, wide, petals, spread, nod, heart: Object.freeze(heart), tip: Object.freeze(tip) });

/**
 * Default flower and grain-ear descriptors (metres, radians, linear RGB heart/tip colours) indexed by
 * `FLOWER_KINDS[name] - 1`.
 */
export const DEFAULT_FLOWER_LOOKS = Object.freeze([
  // Field poppy: four broad scarlet petals cupped round a dark heart, nodding on a tall stem.
  look(0.5, 1.12, 0.052, 0.7, 0.95, 4, 0, 0.35, [0.02, 0.012, 0.01], [0.6, 0.03, 0.015]),
  // Cornflower: ragged blue flower head standing in grain.
  look(0.55, 1.1, 0.03, 0.4, 0.42, 6, 0, 0.15, [0.07, 0.05, 0.2], [0.1, 0.2, 0.72]),
  // Ox-eye daisy: flat white rays around a yellow centre.
  look(0.32, 1.06, 0.032, 0.06, 0.36, 6, 0, 0.1, [0.78, 0.5, 0.03], [0.86, 0.86, 0.8]),
  // Buttercup: small glossy yellow cup of damp ground.
  look(0.36, 1.02, 0.021, 0.85, 0.9, 5, 0, 0.2, [0.62, 0.42, 0.01], [0.86, 0.68, 0.03]),
  // Yarrow: flat-topped spray of off-white florets for dry plains.
  look(0.4, 1.08, 0.046, 0.12, 0.62, 6, 0, 0.08, [0.5, 0.5, 0.42], [0.8, 0.78, 0.7]),
  // Tansy: flat spray of golden buttons along damp margins and field edges.
  look(0.45, 1.1, 0.04, 0.15, 0.62, 6, 0, 0.08, [0.45, 0.3, 0.02], [0.76, 0.56, 0.03]),
  // Dry grass seed head: buff spikelets climbing a stalk over the tuft.
  look(0, 1.24, 0.055, 1.2, 0.3, 6, 0.04, 0.5, [0.27, 0.22, 0.12], [0.48, 0.42, 0.27]),
  // Ripe barley or wheat ear: close upright golden ear heavy enough to nod.
  look(0, 1.12, 0.06, 1.38, 0.34, 6, 0.028, 0.42, [0.3, 0.2, 0.06], [0.5, 0.36, 0.12]),
]);

/**
 * Build a grass tuft `BufferGeometry` with `position`, `normal`, `aStem` and `aPetal` attributes.
 * Each blade has a tapered base and bent tip (five vertices); trailing stem blades carry collapsed
 * petal quads opened by the flowering tuft vertex shader (`rendering/plant-tuft.js`).
 *
 * @param {object} [options]
 * @param {() => number} [options.random] - Deterministic PRNG in `[0, 1)` (defaults to `mulberry32(seed)`).
 * @param {number} [options.seed=5] - Seed used when `random` is omitted.
 * @param {Partial<typeof TUFT_SHAPE>} [options.shape] - Overrides to {@link TUFT_SHAPE}.
 * @returns {THREE.BufferGeometry}
 */
export function tuftGeometry(options = {}) {
  const cfg = options.shape ? { ...TUFT_SHAPE, ...options.shape } : TUFT_SHAPE;
  const rng = options.random ?? mulberry32(options.seed ?? 5);
  const pos = [];
  const stem = [];
  const petal = [];
  const index = [];
  const corner = (x, y, z, s, h, cx, cz, p = 0, t = 0, side = 0, head = 0) => {
    pos.push(x, y, z);
    stem.push(s, h, cx, cz);
    petal.push(p, t, side, head);
    return pos.length / 3 - 1;
  };
  for (let b = 0; b < cfg.blades; b++) {
    const a = rng() * TAU;
    const r = Math.sqrt(rng()) * 0.63;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const h = 0.26 + rng() * 0.56;
    const w = 0.016 + rng() * 0.021;
    const la = rng() * TAU;
    const lean = 0.08 + rng() * 0.26;
    const dx = Math.cos(la);
    const dz = Math.sin(la);
    const mx = x + dx * lean * 0.32;
    const mz = z + dz * lean * 0.32;
    const mh = h * 0.58;
    const w2 = w * 0.6;
    const s = b >= cfg.blades - cfg.stems ? b - (cfg.blades - cfg.stems) + 1 : 0;
    const tx = x + dx * lean;
    const tz = z + dz * lean;
    const i0 = corner(x - dz * w, 0, z + dx * w, s, h, x, z);
    const i1 = corner(x + dz * w, 0, z - dx * w, s, h, x, z);
    const i2 = corner(mx + dz * w2, mh, mz - dx * w2, s, h, mx, mz);
    const i3 = corner(mx - dz * w2, mh, mz + dx * w2, s, h, mx, mz);
    const i4 = corner(tx, h, tz, s, h, tx, tz);
    index.push(i0, i1, i2, i0, i2, i3, i3, i2, i4);
    if (!s) continue;
    for (let p = 0; p < cfg.petals; p++) {
      const foot = corner(tx, h, tz, s, h, x, z, p, 0, 0, 1);
      const left = corner(tx, h, tz, s, h, x, z, p, cfg.sideT, -1, 1);
      const right = corner(tx, h, tz, s, h, x, z, p, cfg.sideT, 1, 1);
      const end = corner(tx, h, tz, s, h, x, z, p, 1, 0, 1);
      index.push(foot, left, end, foot, end, right);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setAttribute('aStem', new THREE.Float32BufferAttribute(stem, 4));
  g.setAttribute('aPetal', new THREE.Float32BufferAttribute(petal, 4));
  g.setIndex(index);
  return g;
}

/** Default spatial frequency (cycles per metre) for wildflower drift noise in {@link createFlowerDrift}. */
export const DEFAULT_DRIFT_SCALE = 1 / 30;

/**
 * Default drift parameters (`seed`, noise threshold `from`, peak tuft `share`) per built-in flower
 * or seed-head species in {@link FLOWER_KINDS}.
 */
export const DEFAULT_FLOWER_DRIFTS = Object.freeze({
  poppy: Object.freeze({ seed: 41, from: 0.56, share: 0.7 }),
  cornflower: Object.freeze({ seed: 42, from: 0.64, share: 0.3 }),
  daisy: Object.freeze({ seed: 43, from: 0.6, share: 0.6 }),
  buttercup: Object.freeze({ seed: 44, from: 0.6, share: 0.6 }),
  yarrow: Object.freeze({ seed: 46, from: 0.6, share: 0.7 }),
  tansy: Object.freeze({ seed: 47, from: 0.64, share: 0.6 }),
  seeds: Object.freeze({ seed: 45, from: 0.5, share: 0.5 }),
});

/**
 * Create a noise-driven wildflower drift sampler that evaluates per-species drift density at
 * `(x, z)` and packs a chosen species and head count (`kind * 4 + heads`, or `0` for plain grass)
 * into the `aFlower` attribute read by `rendering/plant-tuft.js`. Zero per-call allocation.
 *
 * @param {object} [options]
 * @param {(x: number, z: number, salt?: number) => number} [options.vnoise] - Seeded value noise in `[0, 1)`.
 * @param {Record<string, { seed: number, from: number, share: number }>} [options.drifts=DEFAULT_FLOWER_DRIFTS] - Drift table by species name.
 * @param {number} [options.scale=DEFAULT_DRIFT_SCALE] - Noise coordinate scale in cycles per metre.
 * @param {Record<string, number>} [options.kinds=FLOWER_KINDS] - Mapping from species name to 1-based shader flower index.
 * @param {number} [options.ramp=0.2] - Smoothstep noise width from `from` to full drift `share`.
 * @param {number} [options.maxHeads=3] - Maximum flower heads encoded per tuft (`1..maxHeads`).
 * @returns {{
 *   driftOf: (kind: string, x: number, z: number) => number,
 *   pickFlower: (candidates: readonly string[] | null | undefined, x: number, z: number, pick: number) => number,
 * }}
 */
export function createFlowerDrift(options = {}) {
  const {
    vnoise = defaultVnoise(),
    drifts = DEFAULT_FLOWER_DRIFTS,
    scale = DEFAULT_DRIFT_SCALE,
    kinds = FLOWER_KINDS,
    ramp = 0.2,
    maxHeads = 3,
  } = options;

  function driftOf(kind, x, z) {
    const d = drifts[kind];
    return d ? d.share * sstep(d.from, d.from + ramp, vnoise(x * scale, z * scale, d.seed)) : 0;
  }

  function pickFlower(candidates, x, z, pick) {
    if (!candidates) return 0;
    let below = 0;
    for (let i = 0; i < candidates.length; i++) {
      const kind = candidates[i];
      below += driftOf(kind, x, z);
      if (pick < below) return kinds[kind] * 4 + 1 + (Math.floor(pick * 1e4) % maxHeads);
    }
    return 0;
  }

  return { driftOf, pickFlower };
}
