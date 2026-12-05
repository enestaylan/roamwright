/**
 * Instanced weathered boulders and bedded rock outcrops: wind-worn stones shaped from superquadric
 * noise lumps and dipping strata outcrops with jointed ledges, weathered caps and foot scree.
 * Pure geometry builders, worker-safe.
 * @module
 */

import * as THREE from 'three';
import { createNoise } from '../math/noise.js';
import { mulberry32 } from '../math/random.js';
import { TAU, lerp, sstep } from '../math/scalar.js';
import { GB } from './builder.js';
import { lump } from './primitives.js';

/** Default depth in metres a loose weathered stone extends below its origin so it sits cleanly on slopes. */
export const WORN_STONE_FOOT = -0.3;

/**
 * Default shape descriptors for four loose weathered stone varieties (worn block, cobble, flat slab,
 * uneven lump). Dimensions (`long`, `high`, `deep`) are in metres.
 */
export const WORN_STONE_FORMS = Object.freeze([
  Object.freeze({ square: 2.7, long: 1.1, high: 0.7, deep: 0.8, wander: 0.14 }),
  Object.freeze({ square: 2.1, long: 1.0, high: 0.76, deep: 0.9, wander: 0.1 }),
  Object.freeze({ square: 2.9, long: 1.18, high: 0.5, deep: 0.76, wander: 0.12 }),
  Object.freeze({ square: 2.3, long: 0.96, high: 0.66, deep: 0.86, wander: 0.2 }),
]);

/**
 * Default shape descriptors for smaller scree stones lying around an outcrop's foot.
 */
export const SCREE_STONE_FORMS = Object.freeze([
  Object.freeze({ square: 2.5, long: 1.1, high: 0.72, deep: 0.86, wander: 0.16 }),
  Object.freeze({ square: 2.2, long: 1.0, high: 0.7, deep: 0.9, wander: 0.12 }),
  Object.freeze({ square: 2.8, long: 1.16, high: 0.56, deep: 0.78, wander: 0.14 }),
]);

/** Default seeds for the three distinct outcrop outline variations. */
export const OUTCROP_SEEDS = Object.freeze([11, 23, 37]);

/**
 * Default bedding, column density, dip and scree settings for {@link beddedOutcrop}.
 * Heights and offsets are in metres.
 */
export const OUTCROP_SHAPE = Object.freeze({
  /** Column count around a near-detail outcrop. */
  round: 16,
  /** Column count around a far-detail outcrop (must divide `round`). */
  farRound: 8,
  /** Fractional height where each rock bed ends, bottom to top. */
  bedTops: Object.freeze([0.2, 0.46, 0.64, 0.86]),
  /** Brightness shade factor for each bed, bottom to top. */
  bedShades: Object.freeze([0.78, 0.92, 0.84, 0.96]),
  /** Radial setback per successive bed in local metres. */
  setBack: 0.09,
  /** Base depth below ground in local metres. */
  foot: -0.18,
  /** Crest height of the top bed in local metres. */
  high: 0.34,
  /** Bed dip slope along the outcrop's length. */
  dip: 0.16,
  /** Number of fallen scree stones placed around the outcrop foot. */
  scree: 6,
});

const _u = [0, 0, 0];
const _v = [0, 0, 0];
const _m4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();

let fallbackNoiseObj = null;
const defaultNoiseObj = () => (fallbackNoiseObj ??= createNoise());
const defaultNoise = () => defaultNoiseObj().vnoise;
const defaultFbm = () => defaultNoiseObj().fbm;

/**
 * Append a flat-shaded quad `(a, b, c, d)` (anticlockwise from front) into a geometry builder,
 * with `low` linear RGB on `(a, b)` and `high` on `(c, d)`.
 *
 * @param {Pick<import('./builder.js').GB, 'raw'>} builder - Destination geometry builder.
 * @param {number[]} a - First lower corner `[x, y, z]`.
 * @param {number[]} b - Second lower corner `[x, y, z]`.
 * @param {number[]} c - Second upper corner `[x, y, z]`.
 * @param {number[]} d - First upper corner `[x, y, z]`.
 * @param {number[]} low - Linear RGB colour `[r, g, b]` for the lower edge.
 * @param {number[]} high - Linear RGB colour `[r, g, b]` for the upper edge.
 */
export function flatQuad(builder, a, b, c, d, low, high) {
  for (let k = 0; k < 3; k++) {
    _u[k] = b[k] - a[k];
    _v[k] = d[k] - a[k];
  }
  const nx = _u[1] * _v[2] - _u[2] * _v[1];
  const ny = _u[2] * _v[0] - _u[0] * _v[2];
  const nz = _u[0] * _v[1] - _u[1] * _v[0];
  const len = Math.hypot(nx, ny, nz) || 1;
  const rx = nx / len;
  const ry = ny / len;
  const rz = nz / len;
  builder.raw(a[0], a[1], a[2], rx, ry, rz, low[0], low[1], low[2]);
  builder.raw(b[0], b[1], b[2], rx, ry, rz, low[0], low[1], low[2]);
  builder.raw(c[0], c[1], c[2], rx, ry, rz, high[0], high[1], high[2]);
  builder.raw(a[0], a[1], a[2], rx, ry, rz, low[0], low[1], low[2]);
  builder.raw(c[0], c[1], c[2], rx, ry, rz, high[0], high[1], high[2]);
  builder.raw(d[0], d[1], d[2], rx, ry, rz, high[0], high[1], high[2]);
}

/**
 * Quantize a noise value `n` in `[0, 1]` into `steps` flat plateaus joined by steep ramps,
 * modelling rock or ice fractured cleanly along geological joints.
 *
 * @param {number} n - Input noise value in `[0, 1]`.
 * @param {number} steps - Number of fracture steps.
 * @param {number} [ramp=0.7] - Fractional start of the smoothstep ramp within each step.
 * @returns {number} Stepped value in `[0, 1]`.
 */
export function jointed(n, steps, ramp = 0.7) {
  const u = n * steps;
  const k = Math.floor(u);
  return (k + sstep(ramp, 1, u - k)) / steps;
}

/**
 * Build a wind-worn boulder or cobble geometry with smooth normals and white vertex colours (ready
 * for per-instance tinting). `detail` 2 emits 320 triangles, `detail` 1 emits 80, and `detail` 0 emits 20.
 *
 * @param {number} detail - Icosahedron subdivision level (`0`, `1` or `2`).
 * @param {number} seed - Seed offset into the surface noise field.
 * @param {{ square: number, long: number, high: number, deep: number, wander: number }} form - Proportions in metres and superquadric exponent.
 * @param {object} [options]
 * @param {(x: number, z: number, salt: number) => number} [options.noise] - Value noise in `[0, 1)`.
 * @param {number} [options.foot=-0.3] - Flat underside clip height in local metres.
 * @returns {import('three').BufferGeometry}
 */
export function wornStone(detail, seed, { square, long, high, deep, wander }, options = {}) {
  const noise = options.noise ?? defaultNoise();
  const foot = options.foot ?? WORN_STONE_FOOT;
  const g = lump(detail, (dir, out) => {
    const boxiness = Math.abs(dir.x) ** square + Math.abs(dir.y) ** square + Math.abs(dir.z) ** square;
    const broad = noise(dir.x * 2.3 + seed, dir.z * 2.3 + dir.y * 1.7, 612) - 0.5;
    const grain = noise(dir.x * 5.1 + seed, dir.y * 5.1 + dir.z * 4.3, 613) - 0.5;
    const r = (1 + wander * (broad + 0.5 * grain)) / boxiness ** (1 / square);
    return out.set((dir.x * r * long) / 2, Math.max((dir.y * r * high) / 2, foot), (dir.z * r * deep) / 2);
  });
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
  return g;
}

/**
 * Build a low outcrop of dipping, jointed sedimentary beds with dust-covered ledges, a weathered
 * cap and fallen scree stones around its base. Vertex colours sit around white for per-instance tinting.
 *
 * @param {number} seed - Outline and joint fracture seed.
 * @param {boolean} [far=false] - When true, builds the coarser far-LOD outcrop sharing the same footprint.
 * @param {object} [options]
 * @param {(x: number, z: number, salt: number) => number} [options.noise] - Value noise in `[0, 1)`.
 * @param {import('three').BufferGeometry[]} [options.screeStones] - Near scree stone geometries.
 * @param {import('three').BufferGeometry[]} [options.farScreeStones] - Far scree stone geometries.
 * @param {typeof GB} [options.Builder] - Geometry builder constructor (defaults to `GB`).
 * @param {Partial<typeof OUTCROP_SHAPE>} [options.shape] - Overrides to {@link OUTCROP_SHAPE}.
 * @returns {import('three').BufferGeometry}
 */
export function beddedOutcrop(seed, far = false, options = {}) {
  const noise = options.noise ?? defaultNoise();
  const Builder = options.Builder ?? GB;
  const cfg = options.shape ? { ...OUTCROP_SHAPE, ...options.shape } : OUTCROP_SHAPE;
  const b = new Builder();
  const columns = far ? cfg.farRound : cfg.round;
  const step = cfg.round / columns;
  const scree = far
    ? (options.farScreeStones ?? SCREE_STONE_FORMS.map((form, i) => wornStone(0, 9 + 4 * i, form, { noise })))
    : (options.screeStones ?? SCREE_STONE_FORMS.map((form, i) => wornStone(1, 9 + 4 * i, form, { noise })));
  const long = 1.2 + 0.25 * noise(seed, 3.7, 905);
  const edge = i => {
    const a = (i / cfg.round) * TAU;
    const r = 0.5 * (0.62 + 0.65 * noise(Math.cos(a) * 2.2 + seed, Math.sin(a) * 2.2, 901));
    return [Math.cos(a) * r * long, Math.sin(a) * r];
  };
  const point = (i, k, top) => {
    const [x, z] = edge(i % cfg.round);
    const block = 1 - cfg.setBack * k - 0.24 * (jointed(noise(x * 3.1 + k * 5.3, z * 3.1 + seed, 902), 3) - 0.3) - 0.04 * top;
    const up = top ? cfg.bedTops[k] : k ? cfg.bedTops[k - 1] : 0;
    return [x * block, lerp(cfg.foot, cfg.high, up) + cfg.dip * x * up, z * block];
  };
  const dust = [1, 0.95, 0.87];
  for (let k = 0; k < cfg.bedTops.length; k++) {
    const shade = cfg.bedShades[k];
    const last = k === cfg.bedTops.length - 1;
    for (let i = 0; i < cfg.round; i += step) {
      const p = point(i, k, 0);
      const q = point(i + step, k, 0);
      const r = point(i + step, k, 1);
      const s = point(i, k, 1);
      const weather = shade * (0.92 + 0.08 * noise(i * 0.7 + seed, k * 1.3, 903));
      flatQuad(b, q, p, s, r, [weather * 0.8, weather * 0.79, weather * 0.78], [weather, weather, weather]);
      if (last) continue;
      flatQuad(b, r, s, point(i, k + 1, 0), point(i + step, k + 1, 0), dust, dust);
    }
  }
  const top = cfg.bedTops.length - 1;
  const inner = i => {
    const [x, y, z] = point(i, top, 1);
    return [x * 0.55, y + 0.025 + 0.02 * noise(i * 1.1, seed + 6, 909), z * 0.55];
  };
  const middle = [0, lerp(cfg.foot, cfg.high, cfg.bedTops[top]) + 0.045, 0];
  const cap = [0.94, 0.92, 0.88];
  for (let i = 0; i < cfg.round; i += step) {
    flatQuad(b, point(i + step, top, 1), point(i, top, 1), inner(i), inner(i + step), cap, cap);
    flatQuad(b, inner(i + step), inner(i), middle, middle, cap, cap);
  }
  for (let n = 0; n < cfg.scree; n++) {
    const a = (n / cfg.scree) * TAU + noise(n, seed, 904) * 0.8;
    const [x, z] = edge(Math.round((a / TAU) * cfg.round) % cfg.round);
    const out = 1.08 + 0.3 * noise(n * 1.7, seed + 2, 906);
    const size = 0.07 + 0.08 * noise(n * 2.3, seed + 4, 907);
    _euler.set(n, a, n * 0.7, 'XYZ');
    _quat.setFromEuler(_euler);
    b.add(
      scree[n % scree.length],
      [0.86, 0.84, 0.81],
      _m4.compose(_pos.set(x * out, size * 0.2, z * out), _quat, _scale.set(size * 1.3, size * 0.7, size)),
    );
  }
  return b.build(true);
}

/**
 * Create a world-bound rock shape library producing near and far weathered loose stones and bedded
 * outcrops from a supplied noise function and optional form/seed tables.
 *
 * @param {object} [options]
 * @param {(x: number, z: number, salt: number) => number} [options.noise] - Seeded value noise (`createNoise().vnoise`).
 * @param {readonly object[]} [options.stoneForms] - Loose stone form descriptors (defaults to {@link WORN_STONE_FORMS}).
 * @param {readonly object[]} [options.screeForms] - Outcrop foot scree descriptors (defaults to {@link SCREE_STONE_FORMS}).
 * @param {readonly number[]} [options.outcropSeeds] - Seeds for the outcrop variants (defaults to {@link OUTCROP_SEEDS}).
 * @param {number} [options.foot=-0.3] - Flat underside clip height for worn stones in metres.
 * @param {typeof GB} [options.Builder] - Geometry builder class.
 * @param {Partial<typeof OUTCROP_SHAPE>} [options.shape] - Overrides to {@link OUTCROP_SHAPE}.
 * @returns {{
 *   stones: import('three').BufferGeometry[],
 *   farStones: import('three').BufferGeometry[],
 *   screeStones: import('three').BufferGeometry[],
 *   farScreeStones: import('three').BufferGeometry[],
 *   outcrop: (seed: number, far?: boolean) => import('three').BufferGeometry,
 *   outcropShapes: () => import('three').BufferGeometry[],
 *   farOutcropShapes: () => import('three').BufferGeometry[],
 * }}
 */
export function createRockShapes(options = {}) {
  const noise = options.noise ?? defaultNoise();
  const stoneForms = options.stoneForms ?? WORN_STONE_FORMS;
  const screeForms = options.screeForms ?? SCREE_STONE_FORMS;
  const outcropSeeds = options.outcropSeeds ?? OUTCROP_SEEDS;
  const foot = options.foot ?? WORN_STONE_FOOT;
  const Builder = options.Builder ?? GB;
  const shape = options.shape;
  const stones = stoneForms.map((form, i) => wornStone(2, 7 + 4 * i, form, { noise, foot }));
  const farStones = stoneForms.map((form, i) => wornStone(1, 7 + 4 * i, form, { noise, foot }));
  const screeStones = screeForms.map((form, i) => wornStone(1, 9 + 4 * i, form, { noise, foot }));
  const farScreeStones = screeForms.map((form, i) => wornStone(0, 9 + 4 * i, form, { noise, foot }));
  const outcrop = (seed, far = false) => beddedOutcrop(seed, far, { noise, screeStones, farScreeStones, Builder, shape });
  return {
    stones,
    farStones,
    screeStones,
    farScreeStones,
    outcrop,
    outcropShapes: () => outcropSeeds.map(seed => outcrop(seed, false)),
    farOutcropShapes: () => outcropSeeds.map(seed => outcrop(seed, true)),
  };
}

/**
 * Build a roughly half-metre radius crag rock cut by two intersecting joint planes with a flat
 * underside, shaded smoothly over rounded faces.
 *
 * @param {number} fineness - Icosahedron subdivision level (`0` stone, `1` boulder, `2` slab).
 * @param {object} [options]
 * @param {(x: number, z: number, octaves: number, salt: number) => number} [options.fbm] - Seeded fractal noise (`createNoise().fbm`).
 * @returns {import('three').BufferGeometry}
 */
export function cragRock(fineness, options = {}) {
  const fbm = options.fbm ?? defaultFbm();
  return lump(fineness, (dir, out) => {
    const bulge = 0.74 + 0.5 * fbm(dir.x * 1.3 + 7, dir.z * 1.3 + dir.y * 1.1, 3, 733);
    const joint = Math.min(
      1,
      0.86 / Math.max(Math.abs(dir.x * 0.8 + dir.z * 0.6), Math.abs(dir.z * 0.8 - dir.x * 0.6 + dir.y * 0.3), 0.01),
    );
    return out.set(dir.x * 0.5 * bulge * joint, Math.max(dir.y * 0.5 * bulge, -0.36), dir.z * 0.5 * bulge * joint);
  });
}

/**
 * Build a metre-long weathered stone with a tilted fracture plane across its top, a flat underside,
 * smooth normals over rounded parts and white vertex colours ready for per-instance tinting.
 *
 * @param {number} detail - Icosahedron subdivision level (`0`, `1` or `2`).
 * @param {number} [seed=1] - Seed for fracture plane tilt and surface noise.
 * @param {object} [options]
 * @param {(x: number, z: number, salt: number) => number} [options.vnoise] - Seeded value noise (`createNoise().vnoise`).
 * @returns {import('three').BufferGeometry}
 */
export function fallenStone(detail, seed = 1, options = {}) {
  const vnoise = options.vnoise ?? options.noise ?? defaultNoise();
  const rng = mulberry32(seed);
  const cx = (rng() - 0.5) * 0.5;
  const cz = (rng() - 0.5) * 0.5;
  const g = lump(detail, (dir, out) => {
    const x = dir.x * 0.5;
    const y = dir.y * 0.5;
    const z = dir.z * 0.5;
    const r = 0.78 + 0.38 * vnoise(x * 3 + seed, z * 3 + y * 2, 611);
    return out.set(x * r * 1.15, Math.max(Math.min(y * r, 0.28 + x * cx + z * cz), -0.3), z * r);
  });
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
  return g;
}

/**
 * Create a cached library of crag rocks and fallen stones bound to a world's noise functions.
 *
 * @param {object} [options]
 * @param {(x: number, z: number, octaves: number, salt: number) => number} [options.fbm] - Seeded fractal noise (`createNoise().fbm`).
 * @param {(x: number, z: number, salt: number) => number} [options.vnoise] - Seeded value noise (`createNoise().vnoise`).
 * @returns {{
 *   crag: (fineness: number) => import('three').BufferGeometry,
 *   fallenStone: (detail: number, seed?: number) => import('three').BufferGeometry,
 * }}
 */
export function createCragLibrary(options = {}) {
  const fbm = options.fbm ?? defaultFbm();
  const vnoise = options.vnoise ?? defaultNoise();
  const crags = [];
  return {
    crag: fineness => (crags[fineness] ??= cragRock(fineness, { fbm })),
    fallenStone: (detail, seed = 1) => fallenStone(detail, seed, { vnoise }),
  };
}
