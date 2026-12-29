/**
 * Subterranean chamber and cavern rock geometry: jointed living-rock walls with door openings,
 * sagging cavern roofs, domed caverns with ceiling shafts and entry gaps, and hexagonal crystal
 * clusters and cavern mineral columns. Pure geometry assembly into a `GB` builder; worker-safe.
 *
 * ```js
 * buildRockWall(into, { from: [0, 0], to: [10, 0], y0: 0, y1: 5, normal: [0, 1], doors: [[0.3, 0.5, 2.5]] });
 * buildRockDome(into, { cx: 20, cz: 10, floor: 0, radius: 10, height: 9, hole: 2, through: 2.5, gap: [0.5, 1.2] });
 * ```
 *
 * @level part
 * @need a cave to walk about in, with walls and a roof of rock and crystals
 * @module
 */

import * as THREE from 'three';
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { lerp, TAU } from '../../math/numbers/scalar.js';
import { GB } from '../builder/builder.js';
import { defaultRockHash as defaultHash, sampleRockSheet } from '../shapes/creased-sheet.js';
import { defaultValueNoise } from '../builder/defaults.js';
import { C as defaultColor, TRS as defaultTransform, defaultUnitShapes as defaultShapes } from '../builder/primitives.js';
import { jointed } from './strata-rocks.js';

/** Default lime-crusted sandstone sRGB tones for underground chamber rock. */
export const CAVERN_ROCK_PALETTE = Object.freeze([0x8f7a62, 0x9c876c, 0x84705a, 0xa8937a]);

/** Default translucent mineral crystal sRGB tones for hexagonal prisms and columns. */
export const CRYSTAL_PALETTE = Object.freeze([0xd8d4e6, 0xc8b8e0, 0xe6dcc0, 0xbcd0d8]);

function sampleStoneTone(x, y, z, k, vnoise, palette, color) {
  return dim(
    color(palette[((x * 0.11 + z * 0.13 + y * 0.31) | 0) & (palette.length - 1)]),
    k * (0.72 + 0.5 * vnoise(x * 0.3 + z * 0.23, y * 0.5, 991)),
  );
}

/**
 * Build a jointed living-rock chamber wall from `from` to `to` (`[x, z]` in metres) between elevations
 * `y0` and `y1`, facing along `normal` (`[nx, nz]`), leaving rectangular doorway cutouts in `doors`.
 *
 * @param {import('../builder/builder.js').GB} builder - Destination geometry builder.
 * @param {object} options
 * @param {[number, number]} options.from - Start point `[x, z]` in metres.
 * @param {[number, number]} options.to - End point `[x, z]` in metres.
 * @param {number} options.y0 - Floor elevation in metres.
 * @param {number} options.y1 - Ceiling elevation in metres.
 * @param {[number, number]} options.normal - Inward horizontal normal `[nx, nz]`.
 * @param {Array<[number, number, number, number?]>} [options.doors=[]] - Cutouts as `[fromFraction, toFraction, doorHeight, sillHeight]`; without a sill, down to `y0`.
 * @param {number} [options.arch=1] - The share of a doorway's height at which its sides turn into its arch; 1, a square head.
 * @param {number} [options.trim=0] - Metres round a doorway over which the rock is dressed even, so that the walls beyond it meet its edge; it
 *   then meets the floor even too, with no light under it.
 * @param {number} [options.cell=1.1] - Metres between the points of its sheet: larger for what is seen from afar.
 * @param {(tone: number[], y: number) => number[]} [options.stain] - What the rock's colour is at a height: wet at its foot, sooted at its head.
 * @param {(x: number, z: number, salt: number) => number} [options.noise] - Value noise sampler in `[0, 1)`.
 * @param {readonly number[]} [options.palette=CAVERN_ROCK_PALETTE] - Rock sRGB hex palette.
 * @param {Function} [options.color] - Linear RGB colour helper (`C`).
 */
export function buildRockWall(
  builder,
  { from, to, y0, y1, normal, doors = [], arch = 1, trim = 0, cell = 1.1, stain = tone => tone, ...options },
) {
  const vnoise = options.noise ?? defaultValueNoise();
  const palette = options.palette ?? CAVERN_ROCK_PALETTE;
  const color = options.color ?? defaultColor;
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const cuts = [0, ...doors.flatMap(([from, to]) => [from, to]), 1];
  // how high a doorway's head is over the floor, so far through its breadth
  const headOf = (height, across) => height * (arch + (1 - arch) * Math.sqrt(Math.max(0, 1 - (2 * across - 1) ** 2)));
  // how far a place of the wall is from the nearest doorway's edge, metres
  const fromDoors = (t, y) =>
    doors.reduce((least, [opens, closes, height, sill = 0]) => {
      const aside = Math.max(opens - t, t - closes, 0) * length,
        over = y - y0 - headOf(height, Math.min(1, Math.max(0, (t - opens) / (closes - opens))));
      return Math.min(least, Math.hypot(aside, Math.max(0, over, sill - (y - y0))));
    }, Infinity);
  const part = (u0, u1, lowAt, high) => {
    if (u1 - u0 < 0.002 || high - lowAt(0.5) < 0.05) return;
    const least = arch < 1 && lowAt(0.5) > y0 ? 12 : 1; // an arch is round
    const at = (u, v) => {
      const t = lerp(u0, u1, u);
      const x = lerp(from[0], to[0], t);
      const z = lerp(from[1], to[1], t);
      const y = lerp(lowAt(u), high, v);
      const edge = Math.min(1, t * length, (1 - t) * length, (y - y0) * 2 + (trim ? 0 : 0.2), trim ? fromDoors(t, y) / trim : 1);
      const out =
        (0.55 * (jointed(vnoise(t * length * 0.22, y * 0.3, 992), 3) - 0.5) + 0.25 * (vnoise(t * length * 0.9, y * 0.9, 993) - 0.5)) * edge;
      return [x + normal[0] * out, y, z + normal[1] * out];
    };
    sampleRockSheet(
      builder,
      Math.max(least, Math.round(((u1 - u0) * length) / cell)),
      Math.max(1, Math.round((high - lowAt(0.5)) / cell)),
      at,
      (u, v) => {
        const p = at(u, v);
        return stain(sampleStoneTone(p[0], p[1], p[2], 0.75 + 0.35 * v, vnoise, palette, color), p[1]);
      },
      { inside: normal[0] * (to[1] - from[1]) - normal[1] * (to[0] - from[0]) > 0 },
    );
  };
  for (let k = 0; k < cuts.length - 1; k += 2) part(cuts[k], cuts[k + 1], () => y0, y1);
  for (const [from, to, height, sill = 0] of doors) {
    part(from, to, across => y0 + headOf(height, across), y1);
    if (sill) part(from, to, () => y0, y0 + sill);
  }
}

/**
 * Build a sagging living-rock chamber ceiling over the axis-aligned rectangle `(x0..x1, z0..z1)`
 * at nominal elevation `y`.
 *
 * @param {import('../builder/builder.js').GB} builder - Destination geometry builder.
 * @param {object} options
 * @param {number} options.x0 - Minimum X in metres.
 * @param {number} options.z0 - Minimum Z in metres.
 * @param {number} options.x1 - Maximum X in metres.
 * @param {number} options.z1 - Maximum Z in metres.
 * @param {number} options.y - Nominal roof height in metres.
 * @param {number} [options.sag=0.9] - Maximum downward hang in metres.
 * @param {number} [options.cell=1.6] - Metres between the points of its sheet.
 * @param {(x: number, z: number, salt: number) => number} [options.noise] - Value noise sampler in `[0, 1)`.
 * @param {readonly number[]} [options.palette=CAVERN_ROCK_PALETTE] - Rock sRGB hex palette.
 * @param {Function} [options.color] - Linear RGB colour helper (`C`).
 */
export function buildRockRoof(builder, { x0, z0, x1, z1, y, sag = 0.9, cell = 1.6, ...options }) {
  const vnoise = options.noise ?? defaultValueNoise();
  const palette = options.palette ?? CAVERN_ROCK_PALETTE;
  const color = options.color ?? defaultColor;
  const at = (u, v) => {
    const x = lerp(x0, x1, u);
    const z = lerp(z0, z1, v);
    return [x, y - sag * jointed(vnoise(x * 0.16, z * 0.16, 994), 3) + 0.3 * vnoise(x * 0.6, z * 0.6, 995), z];
  };
  sampleRockSheet(builder, Math.max(2, Math.round((x1 - x0) / cell)), Math.max(2, Math.round((z1 - z0) / cell)), at, (u, v) => {
    const p = at(u, v);
    return sampleStoneTone(p[0], p[1], p[2], 0.55, vnoise, palette, color);
  });
}

/**
 * Compute how far a cavern dome's wall stands at its foot along bearing `angle` (radians, from +X
 * toward +Z), widening outward by 9 m across the entry passage bearing span `gap`.
 *
 * @param {number} radius - Nominal cavern radius in metres.
 * @param {[number, number]} gap - Entry passage bearing range `[minAngle, maxAngle]` in radians.
 * @param {number} angle - Bearing around the cavern centre in radians.
 * @param {object} [options]
 * @param {(x: number, z: number, salt: number) => number} [options.noise] - Value noise sampler in `[0, 1)`.
 * @returns {number} Radial distance from the cavern centre in metres.
 */
export function domeReach(radius, gap, angle, options = {}) {
  const vnoise = options.noise ?? defaultValueNoise();
  return (
    radius * (1 + 0.1 * (vnoise(Math.cos(angle) * 2 + 3, Math.sin(angle) * 2 + 3, 996) - 0.5)) + (angle > gap[0] && angle < gap[1] ? 9 : 0)
  );
}

/**
 * Build a domed underground cavern centred at `(cx, cz)` over `floor`: curved rock vault descending
 * from a circular roof opening (`hole` radius) with a vertical shaft rising `through` metres, plus
 * the enclosing wall recessed across the entry passage bearing span `gap`.
 *
 * @param {import('../builder/builder.js').GB} builder - Destination geometry builder.
 * @param {object} options
 * @param {number} options.cx - Cavern centre X in metres.
 * @param {number} options.cz - Cavern centre Z in metres.
 * @param {number} options.floor - Floor elevation in metres.
 * @param {number} options.radius - Nominal cavern radius in metres.
 * @param {number} options.height - Vault apex height above `floor` in metres.
 * @param {number} options.hole - Circular ceiling opening radius in metres.
 * @param {number} options.through - Vertical shaft thickness above the apex in metres.
 * @param {[number, number]} options.gap - Passage opening bearing range `[minAngle, maxAngle]` in radians.
 * @param {(x: number, z: number, salt: number) => number} [options.noise] - Value noise sampler in `[0, 1)`.
 * @param {readonly number[]} [options.palette=CAVERN_ROCK_PALETTE] - Rock sRGB hex palette.
 * @param {Function} [options.color] - Linear RGB colour helper (`C`).
 */
export function buildRockDome(builder, { cx, cz, floor, radius, height, hole, through, gap, ...options }) {
  const vnoise = options.noise ?? defaultValueNoise();
  const palette = options.palette ?? CAVERN_ROCK_PALETTE;
  const color = options.color ?? defaultColor;
  const columns = 44;
  const bearing = u => u * TAU;
  sampleRockSheet(
    builder,
    columns,
    7,
    (u, v) => {
      const a = bearing(u);
      const r = lerp(hole, radius, v) * (1 + 0.1 * (v > 0.05 ? vnoise(Math.cos(a) * 2 + 3, Math.sin(a) * 2 + v * 3, 996) - 0.5 : 0));
      const y =
        floor + height - (height * 0.55 * (r / radius) ** 2 + 0.5 * jointed(vnoise(Math.cos(a) * 3, Math.sin(a) * 3 + v * 4, 997), 2) * v);
      return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
    },
    (u, v) =>
      sampleStoneTone(
        cx + Math.cos(bearing(u)) * radius * v,
        floor + height,
        cz + Math.sin(bearing(u)) * radius * v,
        0.5 + 0.2 * v,
        vnoise,
        palette,
        color,
      ),
    { inside: true },
  );
  const wallTop = floor + height * 0.45;
  sampleRockSheet(
    builder,
    columns,
    4,
    (u, v) => {
      const a = bearing(u);
      const r = domeReach(radius, gap, a, { noise: vnoise }) + 0.8 * (1 - v) * vnoise(a * 7, v * 3, 998);
      return [cx + Math.cos(a) * r, lerp(floor - 0.5, wallTop + 0.3, v), cz + Math.sin(a) * r];
    },
    (u, v) =>
      sampleStoneTone(
        cx + Math.cos(bearing(u)) * radius,
        floor + v * 4,
        cz + Math.sin(bearing(u)) * radius,
        0.6 + 0.3 * v,
        vnoise,
        palette,
        color,
      ),
  );
  sampleRockSheet(
    builder,
    16,
    2,
    (u, v) => {
      const a = bearing(u);
      const r = hole * (1 + 0.14 * (vnoise(Math.cos(a) * 2, Math.sin(a) * 2, 999) - 0.5));
      return [cx + Math.cos(a) * r, floor + height + through * v, cz + Math.sin(a) * r];
    },
    (u, v) =>
      sampleStoneTone(
        cx + Math.cos(bearing(u)) * hole,
        floor + height + v,
        cz + Math.sin(bearing(u)) * hole,
        0.5 + 0.3 * v,
        vnoise,
        palette,
        color,
      ),
  );
}

/**
 * Append a cluster of leaning hexagonal mineral crystal prisms sprouting from `(x, y, z)` into
 * `builder`, with the primary crystal reaching `size` metres.
 *
 * @param {import('../builder/builder.js').GB} builder - Destination geometry builder.
 * @param {number} x - Cluster root X in metres.
 * @param {number} y - Cluster root Y in metres.
 * @param {number} z - Cluster root Z in metres.
 * @param {object} options
 * @param {number} options.size - Tallest prism length in metres.
 * @param {() => number} [options.random] - Deterministic PRNG in `[0, 1)`.
 * @param {number} [options.lean=0.5] - Maximum outward tilt in radians.
 * @param {object} [options.shapes] - Unit shapes containing `cyl6` and `cone6`.
 * @param {readonly number[]} [options.palette=CRYSTAL_PALETTE] - Crystal sRGB hex palette.
 * @param {Function} [options.color] - Linear RGB colour helper (`C`).
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 */
export function buildCrystalCluster(builder, x, y, z, { size, random = mulberry32(1), lean = 0.5, ...options }) {
  const shapes = options.shapes ?? defaultShapes();
  const palette = options.palette ?? CRYSTAL_PALETTE;
  const color = options.color ?? defaultColor;
  const transform = options.transform ?? defaultTransform;
  const count = 4 + ((random() * 5) | 0);
  for (let k = 0; k < count; k++) {
    const a = random() * TAU;
    const tilt = k ? lean * (0.3 + random()) : lean * 0.2 * random();
    const length = size * (k ? 0.35 + random() * 0.6 : 1);
    const thick = length * (0.1 + random() * 0.07);
    const tone = dim(color(palette[(random() * palette.length) | 0]), 0.8 + random() * 0.5);
    const turn = new THREE.Matrix4()
      .makeRotationY(a)
      .multiply(new THREE.Matrix4().makeRotationZ(tilt))
      .setPosition(x, y - 0.1, z);
    builder.add(shapes.cyl6, tone, turn.clone().multiply(transform(0, 0, 0, thick, length, thick)));
    builder.add(shapes.cone6, dim(tone, 1.2), turn.clone().multiply(transform(0, length, 0, thick, thick * 1.5, thick)));
  }
}

/**
 * Scatter hexagonal crystal clusters across a circular cavern floor around `(cx, cz)` and erect one
 * stacked mineral column at `column` (`{ x, z, h }`).
 *
 * @param {number} cx - Cavern centre X in metres.
 * @param {number} cz - Cavern centre Z in metres.
 * @param {(x: number, z: number) => number} floorAt - Floor height sampler `(x, z) => y` in metres.
 * @param {object} options
 * @param {number} options.radius - Cavern radius in metres.
 * @param {{ x: number, z: number, h: number }} options.column - Primary crystal column position and height in metres.
 * @param {() => number} [options.random] - Deterministic PRNG in `[0, 1)`.
 * @param {number} [options.clusters=46] - Number of crystal clusters scattered on the cavern floor.
 * @param {(x: number, y: number, salt: number) => number} [options.hash] - Deterministic 2D hash in `[0, 1)`.
 * @param {object} [options.shapes] - Unit shapes containing `cyl6` and `cone6`.
 * @param {readonly number[]} [options.palette=CRYSTAL_PALETTE] - Crystal sRGB hex palette.
 * @param {Function} [options.color] - Linear RGB colour helper (`C`).
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {typeof GB} [options.Builder=GB] - Geometry builder class.
 * @returns {GB} Populated crystal geometry builder.
 */
export function buildCavernCrystal(cx, cz, floorAt, { radius, column, random = mulberry32(1), ...options }) {
  const clusters = options.clusters ?? 46;
  const hash2 = options.hash ?? defaultHash();
  const shapes = options.shapes ?? defaultShapes();
  const palette = options.palette ?? CRYSTAL_PALETTE;
  const color = options.color ?? defaultColor;
  const transform = options.transform ?? defaultTransform;
  const Builder = options.Builder ?? GB;
  const builder = new Builder();
  for (let k = 0; k < clusters; k++) {
    const a = random() * TAU;
    const r = radius * (0.35 + 0.62 * Math.sqrt(random()));
    const x = cx + Math.cos(a) * r;
    const z = cz + Math.sin(a) * r;
    buildCrystalCluster(builder, x, floorAt(x, z), z, {
      size: 0.5 + random() * random() * 3.2,
      random,
      lean: 0.5,
      shapes,
      palette,
      color,
      transform,
    });
  }
  const foot = floorAt(column.x, column.z);
  for (let d = 0; d < column.h; d += 0.9) {
    const girth = 1 + 0.16 * Math.sin(d * 1.3) + 0.2 * hash2(d * 10, 1, 990);
    builder.add(
      shapes.cyl6,
      dim(color(palette[0]), 0.7 + 0.3 * hash2(d * 10, 2, 990)),
      transform(column.x, foot + d - 0.2, column.z, girth, 1, girth * 0.9, d * 0.4),
    );
  }
  return builder;
}
