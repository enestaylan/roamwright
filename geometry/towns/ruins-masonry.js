/**
 * Dressed masonry and architectural fittings geometry: coursed ashlar walls with optional ragged
 * ruined tops and open doorways, square flagstone paving, fluted standing or fallen column drums
 * built via `rockSheet`, brass oil-lamp stands, and iron bracketed wall lanterns. Worker-safe.
 *
 * ```js
 * buildAshlarWall(into, mulberry32(4), { x0: -6, z0: -4, x1: 6, z1: -4, height: 3.4, ragged: 0.25, gap: [4.8, 7.2, 2.3] }); // with a doorway
 * buildColumnDrum(into, mulberry32(5), { x: 2, z: 0, radius: 0.4, length: 2.6, lying: true });
 * ```
 *
 * @level part
 * @need a wall of cut stone, whole or ragged, a paved floor or a broken column
 * @module
 */

import * as THREE from 'three';
import { dim } from '../../math/numbers/color.js';
import { createNoise } from '../../math/numbers/noise.js';
import { createHash } from '../../math/numbers/random.js';
import { TAU, sstep } from '../../math/numbers/scalar.js';
import { rockSheet } from '../shapes/creased-sheet.js';
import { C as defaultColor, TRS as defaultTransform } from '../builder/primitives.js';

let fallbackNoise = null;
const defaultNoise = () => (fallbackNoise ??= createNoise().vnoise);
let fallbackHash = null;
const defaultHash = () => (fallbackHash ??= createHash(42));

/** Default dressed ashlar course height in metres. */
export const ASHLAR_COURSE = 0.42;
const MEAN_BLOCK = 0.975; // how long its blocks are, one with another, metres

/** Default fluting and axial profile settings for {@link buildColumnDrum}. */
export const COLUMN_DRUM = Object.freeze({
  flutes: 20,
  fluteDepth: 0.07,
  along: Object.freeze([0, 0.025, 0.07, 0.2, 0.35, 0.5, 0.65, 0.8, 0.93, 0.975, 1]),
  end: Object.freeze([1, 0.8, 0.45, 0.12, 0]),
});

const _drum = new THREE.Matrix4();

/**
 * Build a wall of coursed dressed ashlar blocks from `(x0, z0)` to `(x1, z1)`, whichever way that runs, over a
 * darker recessed core so masonry joints read cleanly. Supports ragged ruined tops and open gaps.
 * Every stone above the first course is supported by placed stones below over at least half its span,
 * so a ragged crest steps down without leaving a block floating over a gap in the preceding course; the course
 * just over an open `gap` is its lintel and spans it.
 *
 * @param {Pick<import('../builder/builder.js').GB, 'box'>} stone - Destination stone geometry builder.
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
 * @param {[number, number, number] | null} [options.gap=null] - Optional open doorway `[from, to, height]` in metres along the wall, from its end with the smaller x (or z, where it runs more along z).
 * @param {boolean} [options.trimmed=false] - Whether the blocks beside that doorway are cut to its edges; else they end where they fall, as in a wall broken through.
 * @param {number} [options.seed=1] - Crest wear hash seed.
 * @param {number} [options.course=ASHLAR_COURSE] - Course height in metres.
 * @param {number} [options.block=0.975] - How long a block is on average, in metres.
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
    trimmed = false,
    seed = 1,
    course = ASHLAR_COURSE,
    block = MEAN_BLOCK,
    hash = defaultHash(),
    color = defaultColor,
  } = options;
  const longer = block / MEAN_BLOCK,
    along = Math.abs(x1 - x0) > Math.abs(z1 - z0),
    slants = x0 !== x1 && z0 !== z1,
    len = slants ? Math.hypot(x1 - x0, z1 - z0) : along ? Math.abs(x1 - x0) : Math.abs(z1 - z0),
    // It is laid from the end with the smaller coordinate; a slanting one turns its blocks the way it goes.
    ahead = along ? x0 < x1 : z0 < z1,
    [ax, az] = slants && !ahead ? [x1, z1] : slants ? [x0, z0] : [Math.min(x0, x1), Math.min(z0, z1)],
    wayX = slants ? ((x1 - x0) / len) * (ahead ? 1 : -1) : 0,
    wayZ = slants ? ((z1 - z0) / len) * (ahead ? 1 : -1) : 0,
    turn = Math.atan2(-wayZ, wayX);
  const top = u =>
    height - (ragged ? ragged * height * (0.5 + 0.5 * Math.sin(u * 1.7 + seed * 2.1)) * (0.4 + 0.6 * hash((u * 2) | 0, seed, 71)) : 0);
  const open = (u, v) => gap && u > gap[0] && u < gap[1] && v < gap[2];
  const place = (u, v, lu, hv, thick, c) => {
    const cu = u + lu / 2;
    if (slants) stone.box(ax + wayX * cu, y + v, az + wayZ * cu, lu, hv, thick, c, turn);
    else if (along) stone.box(ax + cu, y + v, z0, lu, hv, thick, c);
    else stone.box(x0, y + v, az + cu, thick, hv, lu, c);
  };
  const mid = trimmed ? course / 2 : 0; // how high up a course is judged to be over the opening or beside it
  let previousCourse = [];
  for (let row = 0, v = 0; v < height; row++, v += course) {
    const placed = [];
    let u = row % 2 ? -0.45 * longer : 0;
    while (u < len) {
      const lu = (0.7 + random() * 0.55) * longer;
      let left = Math.max(0, u);
      let right = Math.min(len, u + lu);
      u += lu;
      if (trimmed && gap && v + mid < gap[2]) {
        // the block that reaches into the opening ends at its edge
        if (left < gap[0] && right > gap[0]) right = gap[0];
        else if (left < gap[1] && right > gap[1]) left = gap[1];
      }
      const cut = trimmed && (right === gap?.[0] || left === gap?.[1]);
      if (right - left < (cut ? 0.02 : 0.12) || v + course * 0.5 > top((left + right) / 2) || open((left + right) / 2, v + course / 2))
        continue;
      let supported = 0;
      for (const [start, end] of previousCourse) {
        if (end <= left) continue;
        if (start >= right) break;
        supported += Math.min(right, end) - Math.max(left, start);
      }
      // The course just over an opening is its lintel: it spans the gap, carried by the jambs either side.
      if (gap && v + mid >= gap[2] && v + mid - course < gap[2]) supported += Math.max(0, Math.min(right, gap[1]) - Math.max(left, gap[0]));
      // A midpoint crest sample alone can leave both stones below skipped; half-span support prevents that floating block.
      if (row > 0 && supported * 2 < right - left) continue;
      place(left + 0.012, v + 0.012, right - left - 0.024, course - 0.024, thickness, color(colorHex, 0.07, random));
      placed.push([left, right]);
    }
    // the dark core shows in the joints: one piece behind all the blocks that lie end to end
    for (let i = 0, from = 0; i < placed.length; i++) {
      if (placed[i + 1]?.[0] === placed[i][1]) continue;
      place(placed[from][0], v, placed[i][1] - placed[from][0], course, thickness - 0.07, dim(color(colorHex), 0.5));
      from = i + 1;
    }
    previousCourse = placed;
  }
}

/**
 * Lay a rectangular floor of individually shaded, slightly tilted square flagstones over
 * `(x0, z0)..(x1, z1)` with their top faces at elevation `y`.
 *
 * @param {Pick<import('../builder/builder.js').GB, 'box'>} stone - Destination stone geometry builder.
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
 * @param {Pick<import('../builder/builder.js').GB, 'raw'>} wall - Destination dressed-stone geometry builder.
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
    radius = 0.4,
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
  const stone = dim(color(colorHex), 0.8 + 0.1 * key);
  const seed = Math.floor(key * 997);
  const e = _drum.copy(transform(x, y + (lying ? radius : 0), z, 1, 1, 1, yaw, lying ? Math.PI / 2 : 0)).elements;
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
    return radius * (1 - cfg.fluteDepth * hollow) * (1 - chip) * (end < 0.004 ? 0.95 : 1);
  };
  const tone = (shade, low) => {
    const k = shade * (lying ? 1 : 1 - 0.22 * sstep(0.5, 0, low));
    return [stone[0] * k, stone[1] * k, stone[2] * k];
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
        const rough = lying ? 0.004 : 0.05 * radius * (noise(ca * f * 4 + seed, sa * f * 4, 735) - 0.5);
        return [ca * rr, topAt(ca, sa, f) + rough * (1 - f * f), sa * rr];
      },
      a => tone(grain(a, len) * (lying ? 0.92 : 1.04), len),
    );
  }
  rockSheet(wall, rows, tones, { wrap: true, inside: true });
}
