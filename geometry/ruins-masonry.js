/**
 * Dressed masonry and architectural fittings geometry: coursed ashlar walls with optional ragged
 * ruined tops and open doorways, square flagstone paving, fluted standing or fallen column drums
 * built via `rockSheet`, brass oil-lamp stands, and iron bracketed wall lanterns. Worker-safe.
 * @module
 */

import * as THREE from 'three';
import { dim } from '../math/color.js';
import { createNoise } from '../math/noise.js';
import { createHash } from '../math/random.js';
import { TAU, sstep } from '../math/scalar.js';
import { rockSheet } from './creased-sheet.js';
import { C as defaultColor, TRS as defaultTransform, createUnitShapes, stick } from './primitives.js';

let fallbackShapes = null;
const defaultShapes = () => (fallbackShapes ??= createUnitShapes());
let fallbackNoise = null;
const defaultNoise = () => (fallbackNoise ??= createNoise().vnoise);
let fallbackHash = null;
const defaultHash = () => (fallbackHash ??= createHash(42));

/** Default dressed ashlar course height in metres. */
export const ASHLAR_COURSE = 0.42;

/** Default linear RGB colours for iron lantern fittings and brass lamp stands. */
export const MASONRY_METAL = Object.freeze({
  iron: Object.freeze([0.05, 0.048, 0.05]),
  brass: Object.freeze([0.62, 0.46, 0.16]),
});

/** Default fluting and axial profile settings for {@link buildColumnDrum}. */
export const COLUMN_DRUM = Object.freeze({
  flutes: 20,
  fluteDepth: 0.07,
  along: Object.freeze([0, 0.025, 0.07, 0.2, 0.35, 0.5, 0.65, 0.8, 0.93, 0.975, 1]),
  end: Object.freeze([1, 0.8, 0.45, 0.12, 0]),
});

const _drum = new THREE.Matrix4();

/**
 * Build an axis-aligned wall of coursed dressed ashlar blocks from `(x0, z0)` to `(x1, z1)` over a
 * darker recessed core so masonry joints read cleanly. Supports ragged ruined tops and open gaps.
 * Every stone above the first course is supported by placed stones below over at least half its span,
 * so a ragged crest steps down without leaving a block floating over a gap in the preceding course; the course
 * just over an open `gap` is its lintel and spans it.
 *
 * @param {Pick<import('./builder.js').GB, 'box'>} stone - Destination stone geometry builder.
 * @param {() => number} [random=Math.random] - Repeatable PRNG in `[0, 1)`.
 * @param {object} options
 * @param {number} options.x0 - Start X in metres.
 * @param {number} options.z0 - Start Z in metres.
 * @param {number} options.x1 - End X in metres.
 * @param {number} options.z1 - End Z in metres.
 * @param {number} [options.y=0] - Wall base elevation in metres.
 * @param {number} [options.height=3] - Standing wall height in metres.
 * @param {number} [options.thickness=0.6] - Wall thickness in metres.
 * @param {number} [options.colorHex=0xb9a686] - Stone sRGB hex colour.
 * @param {number} [options.ragged=0] - Ruin wear amplitude (`0` intact, `0..1` ragged crest).
 * @param {[number, number, number] | null} [options.gap=null] - Optional open doorway `[from, to, height]` along the wall in metres.
 * @param {number} [options.seed=1] - Crest wear hash seed.
 * @param {number} [options.course=ASHLAR_COURSE] - Course height in metres.
 * @param {(x: number, z: number, salt?: number) => number} [options.hash] - Seeded 2D hash in `[0, 1)`.
 * @param {Function} [options.color] - Linear RGB colour helper.
 */
export function buildAshlarWall(stone, random = Math.random, options) {
  const {
    x0,
    z0,
    x1,
    z1,
    y = 0,
    height = 3,
    thickness = 0.6,
    colorHex = 0xb9a686,
    ragged = 0,
    gap = null,
    seed = 1,
    course = ASHLAR_COURSE,
    hash = defaultHash(),
    color = defaultColor,
  } = options;
  const along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
  const len = along ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
  const ax = Math.min(x0, x1);
  const az = Math.min(z0, z1);
  const top = u =>
    height - (ragged ? ragged * height * (0.5 + 0.5 * Math.sin(u * 1.7 + seed * 2.1)) * (0.4 + 0.6 * hash((u * 2) | 0, seed, 71)) : 0);
  const open = (u, v) => gap && u > gap[0] && u < gap[1] && v < gap[2];
  const place = (u, v, lu, hv, thick, c) => {
    const cu = u + lu / 2;
    if (along) stone.box(ax + cu, y + v, z0, lu, hv, thick, c);
    else stone.box(x0, y + v, az + cu, thick, hv, lu, c);
  };
  let previousCourse = [];
  for (let row = 0, v = 0; v < height; row++, v += course) {
    const placed = [];
    let u = row % 2 ? -0.45 : 0;
    while (u < len) {
      const lu = 0.7 + random() * 0.55;
      const a = Math.max(0, u);
      const b = Math.min(len, u + lu);
      u += lu;
      if (b - a < 0.12 || v + course * 0.5 > top((a + b) / 2) || open((a + b) / 2, v + course / 2)) continue;
      let supported = 0;
      for (const [start, end] of previousCourse) {
        if (end <= a) continue;
        if (start >= b) break;
        supported += Math.min(b, end) - Math.max(a, start);
      }
      // The course just over an opening is its lintel: it spans the gap, carried by the jambs either side.
      if (gap && v >= gap[2] && v - course < gap[2]) supported += Math.max(0, Math.min(b, gap[1]) - Math.max(a, gap[0]));
      // A midpoint crest sample alone can leave both stones below skipped; half-span support prevents that floating block.
      if (row > 0 && supported * 2 < b - a) continue;
      place(a + 0.012, v + 0.012, b - a - 0.024, course - 0.024, thickness, color(colorHex, 0.07, random));
      place(a, v, b - a, course, thickness - 0.07, dim(color(colorHex), 0.5));
      placed.push([a, b]);
    }
    previousCourse = placed;
  }
}

/**
 * Lay a rectangular floor of individually shaded, slightly tilted square flagstones over
 * `(x0, z0)..(x1, z1)` with their top faces at elevation `y`.
 *
 * @param {Pick<import('./builder.js').GB, 'box'>} stone - Destination stone geometry builder.
 * @param {object} options
 * @param {number} options.x0 - Minimum X in metres.
 * @param {number} options.z0 - Minimum Z in metres.
 * @param {number} options.x1 - Maximum X in metres.
 * @param {number} options.z1 - Maximum Z in metres.
 * @param {number} [options.y=0] - Top surface elevation in metres.
 * @param {number} [options.size=1] - Nominal flagstone side length in metres.
 * @param {number} [options.colorHex=0xb9a686] - Flagstone sRGB hex colour.
 * @param {number} [options.seed=1] - Hash seed for shade and tilt variation.
 * @param {(x: number, z: number, salt?: number) => number} [options.hash] - Seeded 2D hash in `[0, 1)`.
 * @param {Function} [options.color] - Linear RGB colour helper.
 */
export function buildFlagstones(stone, options) {
  const { x0, z0, x1, z1, y = 0, size = 1, colorHex = 0xb9a686, seed = 1, hash = defaultHash(), color = defaultColor } = options;
  for (let x = x0; x < x1 - 0.01; x += size) {
    for (let z = z0; z < z1 - 0.01; z += size) {
      const w = Math.min(size, x1 - x);
      const d = Math.min(size, z1 - z);
      const k = 0.84 + 0.18 * hash(x * 7 + seed, z * 7, 31);
      stone.box(x + w / 2, y - 0.12, z + d / 2, w - 0.016, 0.12, d - 0.016, dim(color(colorHex), k), (hash(x, z, seed + 32) - 0.5) * 0.015);
    }
  }
}

/**
 * Build a fluted stone column drum (lying on its side) or broken standing column stump using a
 * creased `rockSheet` mesh with chipped ends, fluted hollows and rising damp shading.
 *
 * @param {Pick<import('./builder.js').GB, 'raw'>} wall - Destination dressed-stone geometry builder.
 * @param {() => number} [random=Math.random] - Repeatable PRNG in `[0, 1)`.
 * @param {object} options
 * @param {number} [options.x=0] - Column X position in metres.
 * @param {number} [options.y=0] - Resting ground elevation in metres.
 * @param {number} [options.z=0] - Column Z position in metres.
 * @param {number} [options.radius=0.4] - Column radius in metres.
 * @param {number} [options.length=2] - Drum or stump length in metres.
 * @param {number} [options.colorHex=0xb8a888] - Stone sRGB hex colour.
 * @param {boolean} [options.lying=true] - True for a fallen horizontal drum, false for a broken standing stump.
 * @param {number} [options.yaw=0] - Orientation around Y in radians.
 * @param {(x: number, z: number, salt?: number) => number} [options.hash] - Seeded 2D hash in `[0, 1)`.
 * @param {(x: number, z: number, salt?: number) => number} [options.noise] - Seeded value noise in `[0, 1)`.
 * @param {Function} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {Partial<typeof COLUMN_DRUM>} [options.shape] - Overrides to {@link COLUMN_DRUM}.
 */
export function buildColumnDrum(wall, random = Math.random, options = {}) {
  const {
    x = 0,
    y = 0,
    z = 0,
    radius: r = 0.4,
    length: len = 2,
    colorHex = 0xb8a888,
    lying = true,
    yaw = 0,
    hash = defaultHash(),
    noise = defaultNoise(),
    color = defaultColor,
    transform = defaultTransform,
  } = options;
  const cfg = options.shape ? { ...COLUMN_DRUM, ...options.shape } : COLUMN_DRUM;
  const around = cfg.flutes * 3;
  const key = random();
  const c = dim(color(colorHex), 0.8 + 0.1 * key);
  const seed = Math.floor(key * 997);
  const e = _drum.copy(transform(x, y + (lying ? r : 0), z, 1, 1, 1, yaw, lying ? Math.PI / 2 : 0)).elements;
  const place = (px, py, pz) => [
    e[0] * px + e[4] * py + e[8] * pz + e[12],
    e[1] * px + e[5] * py + e[9] * pz + e[13],
    e[2] * px + e[6] * py + e[10] * pz + e[14],
  ];
  const slope = lying ? 0 : 0.2 * len * (0.4 + 0.6 * hash(seed, 2, 731));
  const facing = TAU * hash(seed, 3, 732);
  const topAt = (ca, sa, f) => len - slope * 0.5 * (1 + f * (ca * Math.cos(facing) + sa * Math.sin(facing)));
  const radiusAt = (a, along, end) => {
    const t = (a / TAU) * cfg.flutes;
    const hollow = Math.sin(Math.PI * (t - Math.floor(t)));
    const chip = 0.14 * sstep(0.62, 0.85, noise(Math.cos(a) * 3 + seed, Math.sin(a) * 3 + along * 4, 733)) * sstep(0.25, 0, end);
    return r * (1 - cfg.fluteDepth * hollow) * (1 - chip) * (end < 0.004 ? 0.95 : 1);
  };
  const tone = (shade, low) => {
    const k = shade * (lying ? 1 : 1 - 0.22 * sstep(0.5, 0, low));
    return [c[0] * k, c[1] * k, c[2] * k];
  };
  const rows = [];
  const tones = [];
  const ring = (fn, tn) => {
    const row = [];
    const shades = [];
    for (let i = 0; i < around; i++) {
      const a = (i / around) * TAU;
      const p = fn(a, Math.cos(a), Math.sin(a));
      row.push(place(p[0], p[1], p[2]));
      shades.push(tn(a));
    }
    rows.push(row);
    tones.push(shades);
  };
  const grain = (a, along) => 0.9 + 0.16 * noise(Math.cos(a) * 2 + seed + along * 1.3, Math.sin(a) * 2, 734);
  if (lying) {
    for (const f of [...cfg.end].reverse()) {
      ring(
        (a, ca, sa) => [ca * radiusAt(a, 0, 0) * f, 0.01 * (1 - f), sa * radiusAt(a, 0, 0) * f],
        a => tone(grain(a, 0) * 0.92, 1),
      );
    }
  }
  for (const share of cfg.along) {
    ring(
      (a, ca, sa) => {
        const top = topAt(ca, sa, 1);
        const along = share * top;
        const rr = radiusAt(a, along, Math.min(along, top - along));
        return [ca * rr, along, sa * rr];
      },
      a => {
        const t = (a / TAU) * cfg.flutes;
        const hollow = Math.sin(Math.PI * (t - Math.floor(t)));
        return tone(grain(a, share * len) * (1 - 0.12 * hollow), share * len);
      },
    );
  }
  for (const f of cfg.end.slice(1)) {
    ring(
      (a, ca, sa) => {
        const rr = radiusAt(a, len, 0) * f;
        const rough = lying ? 0.004 : 0.05 * r * (noise(ca * f * 4 + seed, sa * f * 4, 735) - 0.5);
        return [ca * rr, topAt(ca, sa, f) + rough * (1 - f * f), sa * rr];
      },
      a => tone(grain(a, len) * (lying ? 0.92 : 1.04), len),
    );
  }
  rockSheet(wall, rows, tones, { wrap: true, inside: true });
}

/**
 * Emit the brass stand and oil-lamp vessel geometry into `kit.trim` and `kit.cloth`, returning the
 * local `[x, y, z]` wick position for a flame.
 *
 * @param {{ trim: import('./builder.js').GB, cloth: import('./builder.js').GB }} kit - Destination geometry builders.
 * @param {object} [options]
 * @param {number} [options.x=0] - Base X in metres.
 * @param {number} [options.y=0] - Base elevation in metres.
 * @param {number} [options.z=0] - Base Z in metres.
 * @param {number} [options.height=1.25] - Stand height in metres.
 * @param {readonly [number, number, number]} [options.metal=MASONRY_METAL.brass] - Linear RGB metal colour.
 * @param {object} [options.shapes] - Unit shapes (`createUnitShapes()`).
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @returns {[number, number, number]} Wick position `[x, y, z]` in metres.
 */
export function buildLampStandGeometry(kit, options = {}) {
  const {
    x = 0,
    y = 0,
    z = 0,
    height: h = 1.25,
    metal = MASONRY_METAL.brass,
    shapes = defaultShapes(),
    transform = defaultTransform,
  } = options;
  kit.trim.add(shapes.cyl16, dim(metal, 0.7), transform(x, y, z, 0.3, 0.03, 0.3));
  kit.trim.add(shapes.cyl6, dim(metal, 0.8), transform(x, y, z, 0.035, h, 0.035));
  kit.trim.add(shapes.cyl16, metal, transform(x, y + h, z, 0.2, 0.02, 0.2));
  kit.cloth.add(shapes.sph, metal, transform(x, y + h + 0.01, z, 0.17, 0.09, 0.12));
  kit.cloth.add(shapes.cone6, metal, transform(x + 0.1, y + h + 0.04, z, 0.04, 0.09, 0.04, 0, 0, -1.2));
  return [x + 0.16, y + h + 0.13, z];
}

/**
 * Emit an iron wall bracket and six-bar lantern cage into `kit.trim`, returning the lantern centre
 * `[lx, y, lz]` in local metres.
 *
 * @param {{ trim: import('./builder.js').GB }} kit - Destination geometry builder container.
 * @param {object} [options]
 * @param {number} [options.x=0] - Wall anchor X in metres.
 * @param {number} [options.y=2.5] - Bracket height in metres.
 * @param {number} [options.z=0] - Wall anchor Z in metres.
 * @param {number} [options.out=0] - Outward bearing in radians (`0` east, clockwise through south).
 * @param {readonly [number, number, number]} [options.metal=MASONRY_METAL.iron] - Linear RGB metal colour.
 * @param {object} [options.shapes] - Unit shapes (`createUnitShapes()`).
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {Function} [options.stickFn] - Tapered rod helper (`stick`).
 * @returns {{ x: number, y: number, z: number }} Lantern centre position in metres.
 */
export function buildWallLanternGeometry(kit, options = {}) {
  const {
    x = 0,
    y = 2.5,
    z = 0,
    out = 0,
    metal = MASONRY_METAL.iron,
    shapes = defaultShapes(),
    transform = defaultTransform,
    stickFn = stick,
  } = options;
  const dx = Math.cos(out);
  const dz = Math.sin(out);
  const lx = x + dx * 0.55;
  const lz = z + dz * 0.55;
  stickFn(kit.trim, [x, y + 0.34, z], [lx, y + 0.34, lz], 0.016, metal);
  stickFn(kit.trim, [x, y - 0.1, z], [x + dx * 0.4, y + 0.34, z + dz * 0.4], 0.012, metal);
  stickFn(kit.trim, [lx, y + 0.34, lz], [lx, y + 0.22, lz], 0.008, metal);
  kit.trim.add(shapes.cone6, metal, transform(lx, y + 0.14, lz, 0.2, 0.09, 0.2));
  kit.trim.add(shapes.cyl6, metal, transform(lx, y - 0.16, lz, 0.17, 0.025, 0.17));
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU;
    const bx = lx + Math.cos(a) * 0.075;
    const bz = lz + Math.sin(a) * 0.075;
    stickFn(kit.trim, [bx, y - 0.14, bz], [bx, y + 0.14, bz], 0.006, metal);
  }
  return { x: lx, y, z: lz };
}
