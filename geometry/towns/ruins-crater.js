/**
 * Impact crater bowls and shattered fallen boulders: high-resolution crater surfaces with thrown
 * subsoil lips and rim stones blended cleanly into sloped ground, plus shattered boulder clusters
 * with surrounding rock aprons. Pure geometry assembly into `GB` builders; worker-safe.
 *
 * ```js
 * buildCraterBowl({ builders: { earth: into, rock: into }, random: mulberry32(4), crater: { x: 0, z: 0, r: 3.5, deep: 0.8 } });
 * ```
 *
 * @level part
 * @need a crater in the ground, or a boulder that fell and burst
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { TAU, lerp, sstep } from '../../math/numbers/scalar.js';
import { mixed } from '../../math/numbers/vectors.js';
import { craterDip as defaultCraterDip } from '../land/crater-profile.js';
import { defaultValueNoise } from '../builder/defaults.js';
import { C as defaultColor, TRS as defaultTransform, defaultUnitShapes } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';

const BOWL_ROUND = 64;
const BOWL_OUT = 20;
const TINT_ROUND = 36;
const TINT_OUT = 12;
const BOWL_LIFT = 0.1;
const APRON_SINK = 0.1;

/** Default linear RGB soil/ash colours for impact craters built by {@link buildCraterBowl}. */
export const CRATER_PALETTE = Object.freeze({
  char: Object.freeze([0.034, 0.029, 0.024]),
  ash: Object.freeze([0.072, 0.068, 0.062]),
  subsoil: Object.freeze([0.088, 0.064, 0.04]),
  turf: Object.freeze([0.052, 0.046, 0.03]),
});

/**
 * Build a high-resolution impact crater bowl and thrown-subsoil lip blended cleanly into surrounding
 * sloped ground, ringed by ejected stones.
 *
 * @param {object} options
 * @param {{ earth: import('../builder/builder.js').GB, rock: import('../builder/builder.js').GB }} options.builders - Destination builders.
 * @param {() => number} [options.random=Math.random] - Repeatable PRNG in `[0, 1)`.
 * @param {(x: number, z: number) => number} [options.ground] - Surface height sampler `(x, z) => y`.
 * @param {number} [options.x=0] - Crater centre X in metres.
 * @param {number} [options.z=0] - Crater centre Z in metres.
 * @param {{ r: number, deep?: number, x?: number, z?: number }} options.crater - Crater dimensions (`r` radius, `deep` depth in metres).
 * @param {(crater: object, dx: number, dz: number) => number} [options.craterDip] - Crater height profile offset `(q, dx, dz) => dy`.
 * @param {typeof CRATER_PALETTE} [options.palette=CRATER_PALETTE] - Linear RGB soil/ash colours.
 * @param {import('three').BufferGeometry} [options.stoneShape] - Angular stone geometry for rim boulders.
 * @param {(x: number, z: number, salt: number) => number} [options.vnoise] - Value noise in `[0, 1)`.
 * @param {Function} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 */
export function buildCraterBowl(options) {
  const {
    builders,
    random = Math.random,
    ground = () => 0,
    x = 0,
    z = 0,
    crater,
    vnoise = defaultValueNoise(),
    craterDip = (cr, dx, dz) => defaultCraterDip(cr, dx, dz, vnoise),
    palette = CRATER_PALETTE,
    stoneShape = defaultUnitShapes().rock,
    color = defaultColor,
    transform = defaultTransform,
  } = options;
  const between = (a, b) => a + random() * (b - a);
  const seed = random() * 40;
  const tints = Float32Array.from({ length: TINT_ROUND * TINT_OUT }, () => random());
  const n = 8;
  const R = crater.r * 1.75;
  let base = 0;
  let gx = 0;
  let gz = 0;
  for (let i = 0; i < n; i++) {
    const a = (i * TAU) / n;
    const h = ground(x + Math.cos(a) * R, z + Math.sin(a) * R);
    base += h / n;
    gx += (2 * h * Math.cos(a)) / (n * R);
    gz += (2 * h * Math.sin(a)) / (n * R);
  }
  const before = (px, pz) => base + gx * (px - x) + gz * (pz - z);
  const pastApron = (px, pz) => sstep(1.12, 1.55, (Math.hypot(px - x, pz - z) / crater.r) * (0.9 + 0.2 * vnoise(px * 0.4, pz * 0.4, 38)));
  const surfaceAt = (px, pz) => {
    const g = ground(px, pz);
    const fine = before(px, pz) + craterDip(crater, px - x, pz - z) * (0.85 + 0.3 * vnoise(px * 0.5 + seed, pz * 0.5, 36));
    return lerp(Math.max(fine, g + BOWL_LIFT), g - APRON_SINK, pastApron(px, pz));
  };
  const bowlAt = (u, v) => {
    const a = u * TAU;
    const t = 0.05 + 1.5 * v;
    const px = x + Math.cos(a) * t * crater.r;
    const pz = z + Math.sin(a) * t * crater.r;
    return [px, pz, t];
  };
  const tintAt = (u, v) => {
    const fu = u * TINT_ROUND;
    const fv = Math.min(v * (TINT_OUT - 1), TINT_OUT - 1.001);
    const i0 = Math.floor(fu) % TINT_ROUND;
    const i1 = (i0 + 1) % TINT_ROUND;
    const j0 = Math.floor(fv);
    const ku = sstep(0, 1, fu - Math.floor(fu));
    const kv = sstep(0, 1, fv - j0);
    const at = (i, j) => tints[j * TINT_ROUND + i];
    return lerp(lerp(at(i0, j0), at(i1, j0), ku), lerp(at(i0, j0 + 1), at(i1, j0 + 1), ku), kv);
  };
  sampleSurface(
    builders.earth,
    BOWL_ROUND,
    BOWL_OUT,
    (u, v) => {
      const [px, pz] = bowlAt(u, v);
      return [px, surfaceAt(px, pz), pz];
    },
    (u, v) => {
      const [px, pz, t] = bowlAt(u, v);
      const lip = Math.exp(-(((t - 1.06) / 0.2) ** 2));
      const ash = sstep(0.45, 0.75, vnoise(px * 0.35 + seed, pz * 0.35, 39)) * (1 - lip);
      const clods = lip * (0.45 + 0.55 * vnoise(px * 0.9, pz * 0.9, 37));
      const rays = sstep(0.58, 0.8, vnoise(u * 23 + seed, t * 1.3, 40)) * sstep(0.95, 1.1, t) * (1 - sstep(1.25, 1.5, t));
      let c = mixed(palette.char, palette.ash, ash * 0.55);
      c = mixed(c, palette.subsoil, Math.min(1, clods * 1.3 + rays * 0.8));
      c = mixed(c, palette.turf, pastApron(px, pz) * (1 - rays * 0.6));
      return dim(c, 0.88 + 0.24 * tintAt(u, v));
    },
    { flip: true, blend: true },
  );
  for (let i = 0; i < 12; i++) {
    const a = random() * TAU;
    const d = crater.r * between(0.95, 1.5);
    const s2 = between(0.2, 0.55);
    const px = x + Math.cos(a) * d;
    const pz = z + Math.sin(a) * d;
    builders.rock.add(
      stoneShape,
      color(0x3f3832, 0.2, random),
      transform(px, Math.max(ground(px, pz), surfaceAt(px, pz)) - s2 * 0.3, pz, s2 * 1.5, s2, s2 * 1.2, random() * 6, random(), random()),
    );
  }
}

/**
 * Build a shattered fallen boulder cluster with surrounding rock fragments, optional circle
 * collider, ground scorch scar, and impact crater bowl ({@link buildCraterBowl}).
 *
 * @param {object} options
 * @param {{ basalt: import('../builder/builder.js').GB, earth?: import('../builder/builder.js').GB, rock?: import('../builder/builder.js').GB }} options.builders - Destination builders.
 * @param {() => number} [options.random=Math.random] - Repeatable PRNG in `[0, 1)`.
 * @param {(x: number, z: number) => number} [options.ground] - Surface height sampler `(x, z) => y`.
 * @param {number} [options.x=0] - Impact X in metres.
 * @param {number} [options.z=0] - Impact Z in metres.
 * @param {number} [options.size=3] - Main boulder nominal scale in metres.
 * @param {number} [options.lift=0.08] - Vertical lift share of `size`.
 * @param {number} [options.fragments=3] - Secondary large boulder fragments around the core.
 * @param {number} [options.scarRadius] - Ground scar radius in metres (defaults to `size * 3.4`).
 * @param {object | null} [options.crater=null] - Optional crater descriptor forwarded to {@link buildCraterBowl}.
 * @param {(crater: object, dx: number, dz: number) => number} [options.craterDip] - Crater height profile callback.
 * @param {import('three').BufferGeometry} [options.rockShape] - Main boulder unit shape.
 * @param {import('three').BufferGeometry} [options.chipShape] - Small scattered fragment shape.
 * @param {() => number[]} [options.rockColor] - Returns linear RGB boulder colour.
 * @param {((x: number, z: number, radius: number) => void) | null} [options.onCollider=null] - Optional circle collider callback.
 * @param {((x: number, z: number, radius: number, weight: number) => void) | null} [options.onScar=null] - Optional ground scar callback.
 * @param {(x: number, z: number, salt: number) => number} [options.vnoise] - Value noise forwarded to {@link buildCraterBowl}.
 * @param {Function} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 */
export function buildFallenBoulder(options) {
  const {
    builders,
    random = Math.random,
    ground = () => 0,
    x = 0,
    z = 0,
    size = 3,
    lift = 0.08,
    fragments = 3,
    scarRadius = undefined,
    crater = null,
    craterDip = undefined,
    rockShape = defaultUnitShapes().rock,
    chipShape = defaultUnitShapes().rock,
    rockColor = null,
    onCollider = null,
    onScar = null,
    vnoise = defaultValueNoise(),
    color = defaultColor,
    transform = defaultTransform,
  } = options;
  const between = (a, b) => a + random() * (b - a);
  const y = ground(x, z);
  const boulderColour =
    rockColor ??
    (() => {
      const t = between(0.012, 0.03);
      return [t, t, t * 1.15];
    });
  builders.basalt.add(
    rockShape,
    boulderColour(),
    transform(
      x,
      y + size * lift,
      z,
      size * between(1.3, 1.7),
      size * between(0.95, 1.25),
      size * between(0.95, 1.2),
      random() * 6,
      between(-0.35, 0.35),
      between(-0.35, 0.35),
    ),
  );
  for (let i = 0; i < fragments; i++) {
    const a = random() * TAU;
    const d = size * between(0.35, 0.8);
    const fragmentSize = size * between(0.35, 0.7);
    builders.basalt.add(
      rockShape,
      boulderColour(),
      transform(
        x + Math.cos(a) * d,
        y - fragmentSize * 0.3 + (i ? 0 : size * 0.35),
        z + Math.sin(a) * d,
        fragmentSize * between(0.9, 1.6),
        fragmentSize * between(0.8, 1.5),
        fragmentSize,
        random() * 6,
        between(-0.7, 0.7),
        between(-0.7, 0.7),
      ),
    );
  }
  for (let i = 0, n = Math.round(8 + size * 3); i < n; i++) {
    const a = random() * TAU;
    const d = size * between(0.8, 2.6);
    const q = between(0.25, 0.9) * Math.min(1.6, size * 0.3);
    const px = x + Math.cos(a) * d;
    const pz = z + Math.sin(a) * d;
    builders.basalt.add(
      chipShape,
      boulderColour(),
      transform(px, ground(px, pz) - q * 0.3, pz, q * between(0.8, 1.8), q, q, random() * 6, random(), random()),
    );
  }
  onCollider?.(x, z, size * 0.72);
  onScar?.(x, z, scarRadius ?? size * 3.4, 1);
  if (crater) {
    buildCraterBowl({
      builders,
      random,
      ground,
      x,
      z,
      crater,
      craterDip,
      stoneShape: chipShape,
      vnoise,
      color,
      transform,
    });
  }
}
