/**
 * Underground and vaulted stone-hall masonry builders: coursed stone walls with lintelled doorways
 * and walk colliders, flagstone floors with optional cutouts, beam-and-slab flat ceilings, ribbed
 * barrel vaults, eight-sided chambers, and corbelled stone roofs. Worker-safe.
 *
 * ```js
 * const { wall } = createStoneHalls();
 * wall(room, [-4, 0], [4, 0], 0, 3.4, [{ at: 4, w: 1.4, h: 2.2 }]); // with a doorway in its middle
 * ```
 *
 * @level place
 * @need an underground hall of stone with a vault, flagstones and doorways
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { createHash } from '../../math/numbers/random.js';
import { C as defaultColor, TRS as defaultTransform, defaultUnitShapes } from '../builder/primitives.js';

let fallbackHash = null;
const defaultHash = () => (fallbackHash ??= createHash(42));

/** Default thickness of a coursed stone hall wall in metres. */
export const HALL_WALL_THICKNESS = 0.8;

/** Default pale dressed limestone sRGB hex colour for stone halls. */
export const HALL_STONE_TONE = 0xb9ad94;

/** Default darker stone sRGB hex colour for older underground chambers and corbelled roofs. */
export const HALL_OLD_STONE_TONE = 0x8a7c68;

/**
 * Create a set of stone-hall masonry builders bound to a world's hash, unit shapes, transform
 * helper and default wall thickness and tones.
 *
 * @param {object} [options]
 * @param {(i: number, j: number, salt?: number) => number} [options.hash] - Seeded 2D hash in `[0, 1)`.
 * @param {{ box: import('three').BufferGeometry }} [options.shapes] - Unit shapes providing `box` for vault voussoirs.
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {number} [options.wallThickness=HALL_WALL_THICKNESS] - Wall thickness in metres.
 * @param {number} [options.tone=HALL_STONE_TONE] - Default stone sRGB hex colour for walls, floors, slab ceilings and barrel vaults.
 * @param {number} [options.oldTone=HALL_OLD_STONE_TONE] - Default darker stone sRGB hex colour for octagonal chambers and corbel roofs.
 * @returns {{
 *   wall: (K: object, a: [number, number], b: [number, number], y: number, h: number, gaps?: Array<{ at: number, w: number, h: number }>, stoneTone?: number, course?: number) => void,
 *   flags: (K: object, x0: number, x1: number, z0: number, z1: number, y: number, size?: number, stoneTone?: number, skip?: ((x: number, z: number) => boolean) | null) => void,
 *   slabCeiling: (K: object, x0: number, x1: number, z0: number, z1: number, y: number, stoneTone?: number) => void,
 *   barrelVault: (K: object, x0: number, x1: number, z0: number, z1: number, y: number, rise: number, stoneTone?: number) => void,
 *   octagonWalls: (K: object, c: { x: number, z: number }, r: number, y: number, h: number, doors?: Record<number, { w: number, h: number }>, stoneTone?: number) => void,
 *   corbelRoof: (K: object, c: { x: number, z: number }, r: number, y: number, stoneTone?: number) => void,
 * }}
 */
export function createStoneHalls(options = {}) {
  const {
    hash = defaultHash(),
    shapes = defaultUnitShapes(),
    color = defaultColor,
    transform = defaultTransform,
    wallThickness = HALL_WALL_THICKNESS,
    tone: defaultTone = HALL_STONE_TONE,
    oldTone: defaultOldTone = HALL_OLD_STONE_TONE,
  } = options;

  /**
   * Build a wall of coursed stone blocks along the centre line from `a` to `b` (`[x, z]` in metres),
   * standing on elevation `y` and `height` metres high. Doorways in `gaps` (`{ at, w, h }`) receive stone
   * jambs and lintels and are carved out of the box colliders pushed to `kit.solid`.
   */
  function wall(kit, a, b, y, height, gaps = [], stoneTone = defaultTone, course = 0.52) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]),
      ux = (b[0] - a[0]) / len,
      uz = (b[1] - a[1]) / len,
      ry = -Math.atan2(uz, ux),
      rows = Math.max(1, Math.round(height / course)),
      rise = height / rows,
      seed = Math.round(a[0] * 31 + a[1] * 17 + b[0] * 7 + b[1] * 3),
      stone = color(stoneTone),
      lay = (s0, s1, y0, sy, t, k) =>
        kit.B.stone.box(a[0] + ux * ((s0 + s1) / 2), y0, a[1] + uz * ((s0 + s1) / 2), s1 - s0, sy, t, dim(stone, k), ry);
    for (let i = 0; i < rows; i++) {
      const y0 = y + i * rise;
      let along = i % 2 ? -0.5 : 0;
      while (along < len - 0.01) {
        const from = Math.max(0, along),
          gap = gaps.find(g => y0 - y < g.h - 0.02 && along + 0.85 > g.at - g.w / 2 + 0.01 && from < g.at + g.w / 2 - 0.01);
        if (gap) {
          if (from < gap.at - gap.w / 2 - 0.05) lay(from, gap.at - gap.w / 2, y0, rise - 0.015, wallThickness, 0.86);
          along = gap.at + gap.w / 2;
          continue;
        }
        let e = Math.min(len, along + 0.85 + 0.5 * hash(i, Math.round(along * 10), seed));
        const next = gaps.find(g => y0 - y < g.h - 0.02 && e > g.at - g.w / 2 && from < g.at - g.w / 2);
        if (next) e = next.at - next.w / 2;
        else if (len - e < 0.3) e = len;
        const worn = hash(Math.round(along * 10), i, seed + 1);
        lay(from, e - 0.015, y0, rise - 0.015, wallThickness + (worn - 0.5) * 0.05, 0.8 + 0.22 * worn - (i === 0 ? 0.08 : 0));
        along = e;
      }
    }
    for (const g of gaps) {
      for (const sg of [-1, 1]) {
        lay(g.at + sg * (g.w / 2 + 0.11) - 0.11, g.at + sg * (g.w / 2 + 0.11) + 0.11, y, g.h, wallThickness + 0.1, 1.04);
      }
      lay(g.at - g.w / 2 - 0.4, g.at + g.w / 2 + 0.4, y + g.h, 0.4, wallThickness + 0.12, 1.08);
    }
    // a dark heart behind the joints, down past the floor and up over the doorways, so that none of them shows what lies beyond the wall
    const edges = [0, ...gaps.flatMap(g => [g.at - g.w / 2, g.at + g.w / 2]).sort((p, q) => p - q), len],
      heart = wallThickness * 0.4;
    for (let i = 0; i < edges.length; i += 2)
      if (edges[i + 1] - edges[i] > 0.15) lay(edges[i] + 0.06, edges[i + 1] - 0.06, y - 0.3, height + 0.28, heart, 0.35);
    for (const g of gaps) if (height - g.h > 0.1) lay(g.at - g.w / 2, g.at + g.w / 2, y + g.h + 0.05, height - g.h - 0.07, heart, 0.35);
    // Walk colliders cover the wall segments less its doorways.
    if (kit.solid) {
      const ox = kit.O?.x ?? 0,
        oz = kit.O?.z ?? 0;
      for (let i = 0; i < edges.length; i += 2) {
        const m = (edges[i] + edges[i + 1]) / 2;
        if (edges[i + 1] - edges[i] > 0.05) {
          kit.solid.push({
            x: ox + a[0] + ux * m,
            z: oz + a[1] + uz * m,
            hx: (edges[i + 1] - edges[i]) / 2,
            hz: wallThickness / 2,
            rot: ry,
          });
        }
      }
    }
  }

  /**
   * Lay a floor of square stone flags over `(x0, z0)..(x1, z1)` with their top surfaces at `y`.
   * An optional `skip(x, z)` callback omits individual flags for drains, pits or stair wells.
   */
  function flags(kit, x0, x1, z0, z1, y, size = 1, stoneTone = defaultTone, skip = null) {
    const nx = Math.round((x1 - x0) / size),
      nz = Math.round((z1 - z0) / size),
      sx = (x1 - x0) / nx,
      sz = (z1 - z0) / nz;
    // a dark bed under all of it and under the foot of the walls, so that no joint shows what lies beyond the room
    if (!skip) kit.B.stone.box((x0 + x1) / 2, y - 0.5, (z0 + z1) / 2, x1 - x0 + 0.8, 0.36, z1 - z0 + 0.8, dim(color(stoneTone), 0.3));
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        const x = x0 + (i + 0.5) * sx,
          z = z0 + (j + 0.5) * sz,
          k = hash(i + Math.round(x0), j + Math.round(z0), 771);
        if (skip && skip(x, z)) continue;
        kit.B.stone.box(x, y - 0.3, z, sx - 0.02, 0.3 - (k < 0.12 ? 0.02 : 0), sz - 0.02, dim(color(stoneTone), 0.66 + 0.2 * k));
      }
    }
  }

  /**
   * Build a flat stone ceiling at elevation `y` over `(x0, z0)..(x1, z1)`: cross-beams spanning the
   * narrower dimension carrying roof slabs laid above them.
   */
  function slabCeiling(kit, x0, x1, z0, z1, y, stoneTone = defaultTone) {
    const alongX = x1 - x0 > z1 - z0,
      run = alongX ? x1 - x0 : z1 - z0,
      n = Math.max(1, Math.round(run / 2.2));
    for (let i = 0; i <= n; i++) {
      const s = (i / n) * run;
      if (alongX) kit.B.stone.box(x0 + s, y - 0.34, (z0 + z1) / 2, 0.42, 0.34, z1 - z0 + 0.5, dim(color(stoneTone), 0.6));
      else kit.B.stone.box((x0 + x1) / 2, y - 0.34, z0 + s, x1 - x0 + 0.5, 0.34, 0.42, dim(color(stoneTone), 0.6));
    }
    for (let i = 0; i < n; i++) {
      const s = ((i + 0.5) / n) * run,
        k = 0.5 + 0.12 * hash(i, Math.round(x0 + z0), 772);
      if (alongX) kit.B.stone.box(x0 + s, y, (z0 + z1) / 2, run / n - 0.02, 0.4, z1 - z0 + 0.6, dim(color(stoneTone), k));
      else kit.B.stone.box((x0 + x1) / 2, y, z0 + s, x1 - x0 + 0.6, 0.4, run / n - 0.02, dim(color(stoneTone), k));
    }
  }

  /**
   * Build a stone barrel vault running along `x` from `x0` to `x1` over the span `z0..z1`, springing
   * at elevation `y` and rising by `rise` metres, with transverse ribs proud of the voussoirs.
   */
  function barrelVault(kit, x0, x1, z0, z1, y, rise, stoneTone = defaultTone) {
    const half = (z1 - z0) / 2,
      zc = (z0 + z1) / 2,
      N = 14,
      point = f => [zc + half * Math.cos(f), y + rise * Math.sin(f)],
      ribs = Math.round((x1 - x0) / 4.5),
      span = (fromX, toX, proud, shade) => {
        for (let j = 0; j < N; j++) {
          const [fromZ, fromY] = point((j / N) * Math.PI),
            [toZ, toY] = point(((j + 1) / N) * Math.PI),
            lenZ = Math.hypot(toZ - fromZ, toY - fromY),
            fm = ((j + 0.5) / N) * Math.PI,
            nz = Math.cos(fm) / half,
            ny = Math.sin(fm) / rise,
            n = Math.hypot(nz, ny),
            tilt = Math.atan2(nz / n, ny / n);
          kit.B.stone.add(
            shapes.box,
            dim(color(stoneTone), shade + 0.1 * hash(j, Math.round(fromX * 3), 773)),
            transform(
              (fromX + toX) / 2,
              (fromY + toY) / 2 - (proud * ny) / n,
              (fromZ + toZ) / 2 - (proud * nz) / n,
              toX - fromX - 0.02,
              0.5,
              lenZ + 0.06,
              0,
              tilt,
            ),
          );
        }
      };
    for (let i = 0; i < ribs; i++) span(x0 + (i / ribs) * (x1 - x0), x0 + ((i + 1) / ribs) * (x1 - x0), 0, 0.5);
    for (let i = 0; i <= ribs; i++) {
      const x = Math.min(x1 - 0.25, Math.max(x0 + 0.25, x0 + (i / ribs) * (x1 - x0)));
      span(x - 0.25, x + 0.25, 0.22, 0.7);
    }
  }

  /**
   * Build the eight coursed walls of an octagonal chamber centred at `centre` (`{ x, z }`) with apothem
   * `radius` metres to the inner face. `doors` maps side index (`0` east, `2` south, `4` west, `6` north)
   * to `{ w, h }`.
   */
  function octagonWalls(kit, centre, radius, y, height, doors = {}, stoneTone = defaultOldTone) {
    const mid = radius + wallThickness / 2,
      half = (radius + wallThickness) * Math.tan(Math.PI / 8);
    for (let k = 0; k < 8; k++) {
      const t = (k * Math.PI) / 4,
        cx = centre.x + Math.cos(t) * mid,
        cz = centre.z + Math.sin(t) * mid,
        dx = -Math.sin(t),
        dz = Math.cos(t),
        gap = doors[k];
      wall(
        kit,
        [cx - dx * half, cz - dz * half],
        [cx + dx * half, cz + dz * half],
        y,
        height,
        gap ? [{ at: half, ...gap }] : [],
        stoneTone,
        0.6,
      );
    }
  }

  /**
   * Build a seven-ring stepped corbelled stone roof over an octagonal chamber centred at `centre` with
   * apothem `radius` metres, springing at elevation `y` and closed by a top capstone.
   */
  function corbelRoof(kit, centre, radius, y, stoneTone = defaultOldTone) {
    const rings = 7;
    for (let i = 0; i < rings; i++) {
      const ri = radius + 0.5 - i * (radius / rings),
        half = (ri + 0.6) * Math.tan(Math.PI / 8);
      for (let k = 0; k < 8; k++) {
        const t = (k * Math.PI) / 4;
        kit.B.stone.box(
          centre.x + Math.cos(t) * ri,
          y + i * 0.46,
          centre.z + Math.sin(t) * ri,
          1.9,
          0.5,
          2 * half,
          dim(color(stoneTone), 0.62 - i * 0.03 + 0.08 * hash(i, k, 774)),
          -t,
        );
      }
    }
    kit.B.stone.box(centre.x, y + rings * 0.46, centre.z, 2.6, 0.4, 2.6, dim(color(stoneTone), 0.4), Math.PI / 8);
  }

  return { wall, flags, slabCeiling, barrelVault, octagonWalls, corbelRoof };
}
