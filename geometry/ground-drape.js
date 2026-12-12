/**
 * Ground-drape patch geometry and loose surface debris scatter: draped elliptical discs conforming
 * to any height field with feathered ragged edges, trodden rim banking, per-vertex surface look
 * attributes (`aLook`), scattered cobbles/pebbles and droppings, and faceted pebble geometry.
 * Worker-safe.
 * @module
 */

import * as THREE from 'three';
import { createNoise } from '../math/noise.js';
import { mulberry32 } from '../math/random.js';
import { TAU, clamp, sstep } from '../math/scalar.js';

let fallbackFbm = null;
const defaultFbm = () => (fallbackFbm ??= createNoise().fbm);

/**
 * Surface kind codes written into the `aLook.x` vertex attribute for `rendering/ground-drape.js`.
 */
export const GROUND_PATCH_KINDS = Object.freeze({
  trodden: 0,
  cracked: 1,
  stain: 2,
  litter: 3,
});

/**
 * Default feathering, mottling, rim-banking, rutting and loose-stone scatter settings for
 * {@link drapeGroundPatch} and {@link scatterPatchBits}.
 */
export const GROUND_PATCH_DEFAULTS = Object.freeze({
  /** Metres between a patch's rings of vertices, out from its middle (a trodden patch has eight at least, others five). */
  ringStep: 3.5,
  /** Metres between a patch's vertices round its rim (thirty at least). */
  segmentStep: 5,
  /** Fraction of patch radius out to which the patch remains full thickness. */
  fadeFrom: 0.6,
  /** Rim-fade noise modulation amplitude so patch edges break up organically. */
  raggedFade: 0.25,
  /** Vertex-colour mottling amplitude. */
  mottle: 0.2,
  /** Spatial frequency (cycles/m) of vertex-colour mottling noise. */
  mottleGrain: 0.16,
  /** Fractional radius where a trodden patch's kicked-up bank peaks. */
  bankPeak: 0.66,
  /** Fractional radius half-width of the trodden rim bank. */
  bankWidth: 0.42,
  /** Bank height in metres per metre of the patch's lesser radius. */
  bankRise: 0.009,
  /** Maximum rim-bank height in metres. */
  bankMost: 0.22,
  /**
   * Share of a trodden patch's hoof and foot prints drawn, 0 to 1: none on ground churned by beasts standing about, where
   * prints on their two grids read from a few metres as a woven mat. Below 1 the patch's middle is written as lying further
   * out (its `aLook.y`), where the shader draws fewer prints: at 0 it is drawn as its loose rim throughout, with no packed
   * middle, prints or flat dung (its droppings still lie on it as bits). The shader is the same program either way.
   */
  prints: 1,
  /** Minimum length-to-width ratio above which a trodden patch carries wheel ruts. */
  rutsFrom: 1.8,
  /** Square metres of trodden ground per scattered loose stone. */
  stoneArea: 7,
  /** Square metres of trodden ground per scattered beast dropping cluster. */
  dungArea: 45,
  /** Maximum scattered stones per patch (droppings cap at one quarter of this). */
  bitsMost: 1400,
  /** Stones generated between async `breathe()` yields. */
  stonesABreath: 600,
  /** Default sRGB stone colours for scattered pebbles and cobbles. */
  stoneHues: Object.freeze([0x9a8c76, 0x857a68, 0xb0a28a, 0x6f6557, 0xa89478]),
  /** Default sRGB colours for scattered animal droppings. */
  dungHues: Object.freeze([0x4a3a26, 0x3e3424, 0x55462c, 0x4b4430]),
});

/**
 * Create an empty ground-patch vertex/index/bit accumulator consumed by {@link drapeGroundPatch} and
 * meshed by `rendering/ground-drape.js`.
 *
 * @returns {{ pos: number[], colours: number[], looks: number[], index: number[], bits: number[] }}
 */
export function createGroundPatchData() {
  return {
    pos: [],
    colours: [],
    looks: [],
    index: [],
    bits: [],
  };
}

/**
 * Build a faceted, noise-displaced pebble `BufferGeometry` with unit white vertex colours so
 * instanced stones inherit per-instance colours cleanly on vertex-coloured rock materials.
 *
 * @param {(x: number, z: number, octaves?: number, salt?: number) => number} [fbm] - Fractal noise in `[0, 1)`.
 * @returns {THREE.BufferGeometry}
 */
export function buildDrapePebbleGeometry(fbm = defaultFbm()) {
  const g = new THREE.IcosahedronGeometry(0.5, 0);
  const a = g.attributes.position.array;
  for (let i = 0; i < a.length; i += 3) {
    const l = Math.hypot(a[i], a[i + 1], a[i + 2]);
    const r = (0.5 * (0.7 + 0.6 * fbm((a[i] / l) * 1.9 + 7, (a[i + 2] / l) * 1.9 + (a[i + 1] / l) * 1.4, 2, 311))) / l;
    a[i] *= r;
    a[i + 1] *= r * 0.7;
    a[i + 2] *= r;
  }
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(a.length).fill(1), 3));
  return g;
}

/**
 * Scatter kicked-loose stones and beast droppings onto a trodden ground patch around `(x, z)` in
 * local frame `at`, appending packed 8-number tuples `[wx, wy, wz, size, height, turn, tilt, hex]`
 * to `patches.bits`. Optionally yields via `breathe` every `cfg.stonesABreath` stones.
 *
 * @param {{ bits: number[] }} patches - Target patch data accumulator.
 * @param {{ x0: number, z0: number, Y: (x: number, z: number) => number }} at - Local origin and ground height sampler.
 * @param {() => number} rng - Dedicated repeatable PRNG stream in `[0, 1)`.
 * @param {number} x - Patch centre local X in metres.
 * @param {number} z - Patch centre local Z in metres.
 * @param {number} rx - Patch semi-axis along X in metres.
 * @param {number} rz - Patch semi-axis along Z in metres.
 * @param {(() => Promise<void>) | null} [breathe=null] - Optional async frame-yield callback.
 * @param {typeof GROUND_PATCH_DEFAULTS} [cfg=GROUND_PATCH_DEFAULTS] - Scatter tuning parameters.
 */
export async function scatterPatchBits(patches, at, rng, x, z, rx, rz, breathe = null, cfg = GROUND_PATCH_DEFAULTS) {
  const area = Math.PI * rx * rz;
  const stones = Math.min(cfg.bitsMost, Math.round(area / cfg.stoneArea));
  const dung = Math.min(cfg.bitsMost / 4, Math.round(area / cfg.dungArea));
  const put = (px, pz, s, h, sink, col) =>
    patches.bits.push(at.x0 + px, at.Y(px, pz) - sink, at.z0 + pz, s, h, rng() * TAU, (rng() - 0.5) * 0.5, col);
  const inside = () => {
    const a = rng() * TAU;
    const d = Math.sqrt(rng()) * 0.85;
    return [x + Math.cos(a) * rx * d, z + Math.sin(a) * rz * d];
  };
  const step = Math.max(1, Math.min(cfg.stonesABreath, 150));
  for (let i = 0; i < stones; i++) {
    const [px, pz] = inside();
    const s = rng() < 0.12 ? 0.22 + rng() * 0.25 : 0.06 + rng() * 0.12;
    put(px, pz, s, s, -s * 0.08, cfg.stoneHues[(rng() * cfg.stoneHues.length) | 0]);
    if (breathe && i % step === step - 1) await breathe();
  }
  for (let i = 0; i < dung; i++) {
    const [px, pz] = inside();
    const col = cfg.dungHues[(rng() * cfg.dungHues.length) | 0];
    if (rng() < 0.6) {
      const balls = 3 + ((rng() * 4) | 0);
      for (let k = 0; k < balls; k++) {
        put(px + (rng() - 0.5) * 0.22, pz + (rng() - 0.5) * 0.22, 0.07 + rng() * 0.03, 0.06, -0.012, col);
      }
    } else {
      put(px, pz, 0.22 + rng() * 0.12, 0.05, -0.006, col);
    }
    if (breathe && i % 80 === 79) await breathe();
  }
}

/**
 * Append one draped elliptical ground patch conforming to `at.Y(x, z)` into `patches`, with a
 * ragged feathered rim, mottled linear vertex colours, per-vertex `aLook` surface parameters, and
 * optional scattered loose stones and droppings for large `'trodden'` patches.
 *
 * @param {{ pos: number[], colours: number[], looks: number[], index: number[], bits: number[] }} patches - Accumulator from {@link createGroundPatchData}.
 * @param {{ x0: number, z0: number, Y: (x: number, z: number) => number }} at - Local origin and ground height sampler.
 * @param {() => number} rng - Repeatable PRNG in `[0, 1)`.
 * @param {number} x - Patch centre local X in metres.
 * @param {number} z - Patch centre local Z in metres.
 * @param {number} rx - Patch semi-axis along X in metres.
 * @param {number} rz - Patch semi-axis along Z in metres.
 * @param {readonly [number, number, number]} col - Base linear RGB colour `[r, g, b]`.
 * @param {object} [options]
 * @param {number} [options.lift=0.04] - Vertical lift above the terrain surface in metres.
 * @param {number} [options.rag=0.12] - Rim radial irregularity share.
 * @param {'trodden' | 'cracked' | 'stain' | 'litter'} [options.kind='trodden'] - Patch surface kind.
 * @param {(() => Promise<void>) | null} [options.breathe=null] - Optional async frame-yield callback.
 * @param {(x: number, z: number, octaves?: number, salt?: number) => number} [options.fbm] - Fractal noise in `[0, 1)`.
 * @param {Partial<typeof GROUND_PATCH_DEFAULTS>} [options.shape] - Overrides to {@link GROUND_PATCH_DEFAULTS}.
 */
export async function drapeGroundPatch(patches, at, rng, x, z, rx, rz, col, options = {}) {
  const { lift = 0.04, rag = 0.12, kind = 'trodden', breathe = null, fbm = defaultFbm() } = options;
  const cfg = options.shape ? { ...GROUND_PATCH_DEFAULTS, ...options.shape } : GROUND_PATCH_DEFAULTS;
  const trodden = kind === 'trodden';
  const rings = Math.max(trodden ? 8 : 5, Math.ceil(Math.max(rx, rz) / cfg.ringStep));
  const segs = Math.max(30, Math.ceil((Math.max(rx, rz) * TAU) / cfg.segmentStep));
  const { pos, colours, looks, index } = patches;
  const first = pos.length / 3;
  const edge = Array.from({ length: segs }, () => 1 + (rng() - 0.5) * 2 * rag);
  const seed = Math.floor(rng() * 1e4);
  // Dedicated stream so internal debris scattering never shifts the caller's layout RNG.
  const own = mulberry32(seed + 7);
  const long = Math.max(rx, rz) / Math.min(rx, rz);
  const ruts = trodden ? clamp((long - cfg.rutsFrom) / 1.5, 0, 1) : 0;
  const bearing = long > cfg.rutsFrom ? (rx >= rz ? 0 : Math.PI / 2) : own() * Math.PI;
  const bank = trodden ? Math.min(cfg.bankMost, cfg.bankRise * Math.min(rx, rz)) : 0;
  const code = GROUND_PATCH_KINDS[kind];
  // where the shader's packed middle ends (rendering/ground-drape.js: its prints fade out from 0.45 of the way out to 0.8)
  const middleFrom = trodden ? 0.8 * (1 - clamp(cfg.prints, 0, 1)) : 0;
  const vertex = (px, pz, y, out) => {
    const wx = at.x0 + px;
    const wz = at.z0 + pz;
    const grain = 2 * fbm(wx * cfg.mottleGrain, wz * cfg.mottleGrain, 3, seed) - 1;
    const mottle = 1 + cfg.mottle * grain;
    const thick = out >= 1 ? 0 : sstep(1, cfg.fadeFrom, out + cfg.raggedFade * grain);
    const rise = bank * Math.max(0, 1 - ((out - cfg.bankPeak) / cfg.bankWidth) ** 2) ** 2;
    pos.push(wx, y + rise, wz);
    colours.push(col[0] * mottle, col[1] * mottle, col[2] * mottle, thick);
    looks.push(code, Math.min(Math.max(out, middleFrom), 1), ruts, bearing);
  };
  vertex(x, z, at.Y(x, z) + lift, 0);
  for (let r = 1; r <= rings; r++) {
    for (let k = 0; k < segs; k++) {
      const a = (k / segs) * TAU;
      const d = (r / rings) * (r === rings ? edge[k] : 1);
      const px = x + Math.cos(a) * rx * d;
      const pz = z + Math.sin(a) * rz * d;
      vertex(px, pz, at.Y(px, pz) + lift * (r === rings ? 0.3 : 1), r / rings);
    }
    if (breathe && r % 4 === 0) await breathe();
  }
  for (let k = 0; k < segs; k++) {
    const n = (k + 1) % segs;
    index.push(first, first + 1 + n, first + 1 + k);
    for (let r = 1; r < rings; r++) {
      const a = first + 1 + (r - 1) * segs;
      const b = a + segs;
      index.push(a + k, a + n, b + k, a + n, b + n, b + k);
    }
  }
  if (trodden && Math.min(rx, rz) > 3) {
    if (breathe) await breathe();
    await scatterPatchBits(patches, at, own, x, z, rx, rz, breathe, cfg);
  }
}
