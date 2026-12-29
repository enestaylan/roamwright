/**
 * Standing wind-carved rock outcrops, tors, buttes and sea stacks wrapped as one creased sheet
 * with horizontal sedimentary beds, vertical joint fissures, wind-scoured basal notches, desert
 * varnish streaks, dusty crowns and surrounding talus aprons with fallen blocks.
 * Pure geometry assembly into a `GB` builder; worker-safe.
 *
 * ```js
 * buildOutcrop(into, groundAt, { x: 4, z: -6, rx: 8, rz: 7, h: 12, beds: 3, seed: 7 });
 * ```
 *
 * @level part
 * @need a tor, a butte or a sea stack worn by the wind
 * @module
 */

import { clamp, lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { defaultRockHash as defaultHash, rockSheet, rockSheetWork } from '../shapes/creased-sheet.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { defaultValueNoise } from '../builder/defaults.js';
import { C as defaultColor, TRS as defaultTransform, defaultUnitShapes } from '../builder/primitives.js';
import { jointed } from './strata-rocks.js';

/** Default weathered desert sandstone sRGB tones for bedded rock outcrops. */
export const OUTCROP_SANDSTONE = Object.freeze([0x8f6548, 0xa57856, 0x86593f, 0xae825e, 0x94694a]);

/** Default sRGB dust colour lying on horizontal ledges, rounded crowns and talus aprons. */
export const OUTCROP_DUST = 0xa98462;

const VARNISH = Object.freeze([0.2, 0.15, 0.12]);
const NOTCH = Object.freeze([0.02, 0.09, 0.16]);
const CAP = 0.86;
const CROWN = Object.freeze([0.8, 0.55, 0.3]);
const FACE_SHADE = 0.93;
const ROW_METRES = 1.1;
const COLUMN_METRES = 2.2;
const APRON = Object.freeze([0.16, 0.55]);
const RINGS_A_STEP = 4;
const BLOCK_EVERY = 4;

const defaultRock = () => defaultUnitShapes().rock;

const keyOf = seed => Math.abs(Math.round(seed)) % 97;
const outlineAt = (a, key, vnoise) => 0.66 + 0.68 * jointed(vnoise(Math.cos(a) * 1.9 + key * 3.1, Math.sin(a) * 1.9 + 5.3, 942), 3);
const chippedAt = (a, bed, key, vnoise) => 0.3 * (jointed(vnoise(Math.cos(a) * 3.7 + bed * 7.7, Math.sin(a) * 3.7 + key, 943), 2) - 0.5);

/**
 * Compute how far the foot of a bedded outcrop of `seed` stands from its centre at `bearing`
 * (radians, before yaw rotation), as a fraction of its half-width along that bearing. Useful for
 * placing props or structures flush against an outcrop face.
 *
 * @param {number} seed - Integer outcrop seed.
 * @param {number} bearing - Unrotated polar bearing in radians.
 * @param {object} [options]
 * @param {(x: number, z: number, salt: number) => number} [options.noise] - Value noise sampler in `[0, 1)`.
 * @returns {number} Fractional radial reach at ground level.
 */
export function outcropReach(seed, bearing, options = {}) {
  const vnoise = options.noise ?? defaultValueNoise();
  const key = keyOf(seed);
  return outlineAt(bearing, key, vnoise) + chippedAt(bearing, 0, key, vnoise);
}

/**
 * Build the concave talus apron and scattered fallen blocks ringing the foot of an outcrop.
 *
 * @param {import('../builder/builder.js').GB} builder - Destination geometry builder.
 * @param {(x: number, z: number) => number} ground - World ground elevation sampler `(x, z) => y` in metres.
 * @param {object} spec - Outcrop specification (`x`, `z`, optional `dust` and `tones`).
 * @param {object} options
 * @param {number[][]} options.foot - Ring of world `[x, y, z]` foot points around the outcrop perimeter.
 * @param {number} options.height - Effective talus height scale in metres (`h * talus`).
 * @param {number} options.key - Reduced integer seed key (`Math.abs(Math.round(seed)) % 97`).
 * @param {((angle: number, up: number) => number) | undefined} options.gap - Optional recess callback returning indentation depth in metres.
 * @param {(x: number, z: number, salt: number) => number} [options.noise] - Value noise sampler in `[0, 1)`.
 * @param {(x: number, y: number, salt: number) => number} [options.hash] - Deterministic 2D hash in `[0, 1)`.
 * @param {import('three').BufferGeometry} [options.rock] - Unit rock shape for fallen blocks.
 * @param {Function} [options.color] - Linear RGB colour helper (`C`).
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 */
export function buildTalusApron(builder, ground, spec, { foot, height, key, gap, ...options }) {
  const vnoise = options.noise ?? defaultValueNoise();
  const hash2 = options.hash ?? defaultHash();
  const rock = options.rock ?? defaultRock();
  const color = options.color ?? defaultColor;
  const transform = options.transform ?? defaultTransform;
  const { x, z, dust = OUTCROP_DUST, tones = OUTCROP_SANDSTONE } = spec;
  const n = foot.length;
  const dustTone = color(dust);
  const rings = [0, 0.35, 0.7, 1].map(() => []);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    const open = gap && gap(a, 0.05) > 0;
    const [fx, , fz] = foot[k];
    const dx = fx - x;
    const dz = fz - z;
    const d = Math.hypot(dx, dz) || 1;
    const tall = open ? 0 : height * APRON[0] * (0.6 + 0.8 * vnoise(Math.cos(a) * 3 + key, Math.sin(a) * 3, 952));
    const spread = height * APRON[1] * (0.7 + 0.6 * vnoise(Math.cos(a) * 2.3 - key, Math.sin(a) * 2.3, 953));
    [0, 0.35, 0.7, 1].forEach((f, i) => {
      const px = fx + (dx / d) * spread * f;
      const pz = fz + (dz / d) * spread * f;
      const y = ground(px, pz) + tall * (1 - f) ** 1.8 - (f === 1 ? 0.15 : 0);
      rings[i].push([px - (dx / d) * 0.3 * (1 - f), y, pz - (dz / d) * 0.3 * (1 - f)]);
    });
  }
  const shades = rings.map((ring, r) =>
    ring.map(p => {
      const pick = vnoise(p[0] * 0.21 + key, p[2] * 0.21, 959) * tones.length;
      const stone = color(tones[(Math.floor(pick) + key) % tones.length]);
      const mix = 0.6 + 0.35 * (r / (rings.length - 1));
      return [0, 1, 2].map(i => lerp(stone[i] * 0.85, dustTone[i], mix) * 0.95);
    }),
  );
  rockSheet(builder, [...rings].reverse(), shades.reverse(), { wrap: true, inside: true });
  const blocks = Math.round((n * COLUMN_METRES) / BLOCK_EVERY);
  for (let i = 0; i < blocks; i++) {
    const k = Math.floor(hash2(i, key, 954) * n);
    const f = hash2(i, key, 955) ** 1.5;
    const p = [0, 1, 2].map(j => lerp(rings[0][k][j], rings[3][k][j], f * 0.9));
    const size = (0.4 + 1.8 * hash2(i, key, 956) ** 2) * Math.min(1, height / 8 + 0.3);
    builder.add(
      rock,
      color(tones[i % tones.length], 0.12, () => hash2(i, key, 957)),
      transform(
        p[0] - builder.ox,
        ground(p[0], p[2]) - size * 0.25 - builder.oy,
        p[2] - builder.oz,
        size * 1.4,
        size * 0.85,
        size,
        hash2(i, key, 958) * TAU,
      ),
    );
  }
}

/**
 * Build a wind-carved bedded rock outcrop (tor, butte or sea stack) at `(spec.x, spec.z)` resting
 * on `ground(x, z)`: stepped sedimentary beds, vertical joint fissures, basal wind-scour notch,
 * rounded dusty cap, vertical varnish streaks, optional carved recess `gap(angle, up)`, and an
 * optional talus apron with fallen blocks.
 *
 * @param {import('../builder/builder.js').GB} builder - Destination geometry builder.
 * @param {(x: number, z: number) => number} ground - World ground elevation sampler `(x, z) => y` in metres.
 * @param {object} spec
 * @param {number} spec.x - Outcrop centre world X in metres.
 * @param {number} spec.z - Outcrop centre world Z in metres.
 * @param {number} spec.rx - Half-width along local X in metres.
 * @param {number} [spec.rz=spec.rx] - Half-width along local Z in metres.
 * @param {number} spec.h - Height above ground in metres.
 * @param {number} [spec.beds=4] - Number of horizontal rock beds.
 * @param {number} [spec.yaw=0] - Rotation around Y in radians.
 * @param {number} [spec.seed=1] - Integer seed controlling outline, joints and bedding.
 * @param {number} [spec.step=0.07] - Fractional inward setback per bed.
 * @param {number} [spec.taper=0.25] - Fractional top taper.
 * @param {number} [spec.soft=0.06] - Fractional basal wind-scour notch depth.
 * @param {readonly number[]} [spec.tones=OUTCROP_SANDSTONE] - Bed sRGB hex palette.
 * @param {number} [spec.dust=OUTCROP_DUST] - Ledge, cap and talus dust sRGB colour.
 * @param {number} [spec.slide=1] - Lateral offset scale between successive beds.
 * @param {number} [spec.talus=1] - Talus apron spread factor (`0` disables the apron).
 * @param {(angle: number, up: number) => number} [spec.gap] - Optional recess depth in metres at polar bearing `angle` and normalized height `up`.
 * @param {object} [options]
 * @param {(x: number, z: number, salt: number) => number} [options.noise] - Value noise sampler in `[0, 1)`.
 * @param {(x: number, y: number, salt: number) => number} [options.hash] - Deterministic 2D hash in `[0, 1)`.
 * @param {import('three').BufferGeometry} [options.rock] - Unit rock shape for fallen blocks.
 * @param {Function} [options.color] - Linear RGB colour helper (`C`).
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 */
export const buildOutcrop = (builder, ground, spec, options) => atOnce(outcropWork(builder, ground, spec, options));

/**
 * {@link buildOutcrop} in steps (runtime/frames/in-steps.js), for a page that must not be held while a crag is shaped.
 * @param {object} builder - As buildOutcrop's.
 * @param {(x: number, z: number) => number} ground - As buildOutcrop's.
 * @param {object} spec - As buildOutcrop's.
 * @param {object} [options={}] - As buildOutcrop's.
 * @returns {Generator<void, void>}
 */
export function* outcropWork(builder, ground, spec, options = {}) {
  const vnoise = options.noise ?? defaultValueNoise();
  const hash2 = options.hash ?? defaultHash();
  const color = options.color ?? defaultColor;
  const {
    x,
    z,
    rx,
    rz = rx,
    h: height,
    beds = 4,
    yaw = 0,
    seed = 1,
    step = 0.07,
    taper = 0.25,
    soft = 0.06,
    tones = OUTCROP_SANDSTONE,
    dust = OUTCROP_DUST,
    slide = 1,
    talus = 1,
    gap,
  } = spec;
  const reach = Math.max(rx, rz);
  const columns = clamp(Math.round((TAU * reach) / COLUMN_METRES), 16, 150);
  const bury = Math.min(2, 0.4 + height * 0.08);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const dustTone = color(dust);
  const key = keyOf(seed);
  const heads = [];
  let sum = 0;
  for (let b = 0; b < beds; b++) heads.push((sum += 0.6 + hash2(b, Math.abs(seed), 941)));
  for (let b = 0; b < beds; b++) heads[b] /= sum;
  const bedAt = up => {
    let b = 0;
    while (b < beds - 1 && up > heads[b]) b++;
    return b;
  };
  const hard = b => hash2(b, key, 948) > 0.45;
  const outline = a => outlineAt(a, key, vnoise);
  const joints = a => 0.07 * sstep(0.74, 0.9, vnoise(Math.cos(a) * 5.3 + key, Math.sin(a) * 5.3 - key, 949));
  const chipped = (a, b) => 0.05 * (jointed(vnoise(Math.cos(a) * 3.7 + b * 7.7, Math.sin(a) * 3.7 + key, 943), 2) - 0.5);
  const shift = (b, axis) => (b ? (hash2(b + axis * 31, key, 947) - 0.5) * 0.06 * slide : 0);
  const girthAt = up => {
    const b = bedAt(up);
    const from = b ? heads[b - 1] : 0;
    const t = (up - from) / Math.max(1e-3, heads[b] - from);
    const ledge = sstep(0.82, 1, t) * step;
    const relief = (hard(b) ? 0.008 : -0.012) * Math.sin(Math.PI * Math.min(1, t * 1.15));
    const notch = soft * 2.2 * (sstep(NOTCH[0], NOTCH[1], up) - sstep(NOTCH[1], NOTCH[2], up));
    const cap = up > CAP ? 1 - Math.sqrt(Math.max(0, 1 - ((up - CAP) / (1 - CAP)) ** 2)) : 0;
    return { b, girth: (1 - step * b - ledge) * (1 - taper * up) * (1 + relief - notch) * (1 - 0.22 * cap) };
  };
  const local = (px, pz) => [x + px * cy + pz * sy, z - px * sy + pz * cy];
  const point = (k, up) => {
    const a = (k / columns) * TAU;
    const { b, girth } = girthAt(Math.max(0, up));
    const press = gap ? gap(a, Math.max(0, up)) : 0;
    const r = Math.max(0.05, (outline(a) - joints(a) + chipped(a, b)) * girth - press / reach);
    const [wx, wz] = local((Math.cos(a) * r + shift(b, 0)) * rx, (Math.sin(a) * r + shift(b, 1)) * rz);
    return [wx, ground(wx, wz) + height * up, wz];
  };
  const ups = [-bury / height];
  for (let b = 0; b < beds; b++) {
    const from = b ? heads[b - 1] : 0;
    const rows = Math.max(3, Math.ceil(((heads[b] - from) * height) / ROW_METRES));
    for (let r = 1; r <= rows; r++) ups.push(lerp(from, heads[b], r / rows));
  }
  for (const u of [NOTCH[0], NOTCH[1], NOTCH[2], CAP + (1 - CAP) * 0.5, CAP + (1 - CAP) * 0.85]) ups.push(u);
  ups.sort((p, q) => p - q);
  const rings = [];
  for (const up of ups) {
    rings.push(Array.from({ length: columns }, (_, k) => point(k, up)));
    if (rings.length % RINGS_A_STEP === 0) yield;
  }
  const faceTone = (p, up, k) => {
    const bedTone = color(tones[(bedAt(Math.max(0, up)) + key) % tones.length]);
    const bearing = (k / columns) * TAU;
    const band = 0.9 + 0.2 * vnoise(p[1] * 0.35 + key, bearing * 0.3, 950);
    const grain = 0.88 + 0.24 * vnoise(p[0] * 0.23 + p[2] * 0.19, p[1] * 0.3, 944 + key);
    const streak = sstep(0.62, 0.86, vnoise(Math.cos(bearing) * 11 + key, Math.sin(bearing) * 11, 951)) * (0.35 + 0.65 * up);
    const under = sstep(NOTCH[0] - 0.03, NOTCH[0] + 0.02, up) * sstep(NOTCH[2] + 0.02, NOTCH[1], up);
    const shade = FACE_SHADE * (1 - 0.12 * under);
    return [0, 1, 2].map(i => lerp(bedTone[i] * band * grain, VARNISH[i], streak * 0.75) * shade);
  };
  const brow = rings[rings.length - 1];
  const top = brow.reduce((s, p) => s + p[1], 0) / columns;
  const lumps = (px, pz) => vnoise(px * 0.09 + key, pz * 0.09, 945) - 0.35;
  const crown = CROWN.map(f =>
    brow.map(([px, , pz]) => {
      const cx = lerp(x, px, f);
      const cz = lerp(z, pz, f);
      return [cx, top + height * (0.05 * (1 - f * f) + 0.03 * lumps(cx, cz)), cz];
    }),
  );
  const middle = [x, top + height * 0.05, z];
  const crownTone = p => {
    const shade = 0.84 + 0.26 * vnoise(p[0] * 0.15 - key, p[2] * 0.15, 946);
    return [dustTone[0] * shade, dustTone[1] * shade, dustTone[2] * shade];
  };
  const rows = [...rings, ...crown, brow.map(() => middle)];
  const shades = [];
  for (const [r, row] of rows.entries()) {
    shades.push(row.map((p, k) => (r < rings.length ? faceTone(p, ups[r], k) : crownTone(p))));
    if (r % RINGS_A_STEP === 0) yield;
  }
  yield* rockSheetWork(builder, rows, shades, { wrap: true, inside: true, dust: dustTone });
  yield;
  if (talus > 0)
    buildTalusApron(builder, ground, spec, { foot: rings[ups.indexOf(NOTCH[0])], height: height * talus, key, gap, ...options });
}
