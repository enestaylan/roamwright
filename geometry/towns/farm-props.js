/**
 * Haystacks and the heaps of stone cleared from a field.
 *
 * ```js
 * buildHaystacks(into, mulberry32(4));
 * buildBarnDoors(into, mulberry32(5), { z: -1 });
 * ```
 *
 * @level place
 * @need a barn's doors, a haystack or a heap of stones by a field
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { createNoise } from '../../math/numbers/noise.js';
import { TAU } from '../../math/numbers/scalar.js';
import { C, TRS, box, defaultUnitShapes, stick } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';

/**
 * Default proportions, mesh resolution and straw colours (sRGB hex) for stacked farmyard haystacks built by
 * {@link buildHaystacks}. Dimensions are in metres.
 */
export const FARM_HAYSTACK = Object.freeze({
  count: 2,
  spacing: 3.05,
  offsetX: -1.1,
  height: Object.freeze([1.75, 0.65]),
  radius: Object.freeze([1.32, 0.2]),
  strawColor: 0xa89255,
  strawJitter: 0.12,
  strandColors: Object.freeze([0xa59157, 0xc8ad6e]),
  strandJitter: 0.13,
  strands: 126,
  columns: 29,
  rows: 18,
  noiseSeed: 370,
});

/**
 * Default stone count, footprint radii, diameter range (in metres) and sRGB stone colours for field-cleared stone piles built
 * by {@link buildStonePile}.
 */
export const FARM_STONE_PILE = Object.freeze({
  count: 22,
  radiusX: 1.4,
  radiusZ: 1.05,
  size: Object.freeze([0.3, 0.55]),
  colors: Object.freeze([0x544935, 0x7d6e53]),
  colorJitter: 0.24,
});

/**
 * Default plank count, framing dimensions (in metres) and weathered timber sRGB colours for braced
 * double barn doors built by {@link buildBarnDoors}.
 */
export const FARM_BARN_DOORS = Object.freeze({
  planks: 14,
  plankStep: 0.22,
  plankWidth: 0.215,
  plankHeight: 2.7,
  plankThickness: 0.13,
  plankColor: 0x68523b,
  plankJitter: 0.23,
  frameColor: 0x5b4936,
  jambOffset: 1.6,
  jambWidth: 0.23,
  jambHeight: 3,
  lintelWidth: 3.42,
  lintelHeight: 0.21,
  lintelDepth: 0.24,
  braceThickness: 0.1,
  zOutset: 0.19,
});

/**
 * Build one or more tall farmyard haystacks (by default a pair side by side) with weathered, bulging straw bodies and loose
 * projecting straw wisps into a geometry builder.
 *
 * @param {Pick<import('../builder/builder.js').GB, 'raw' | 'add'>} builder - Destination geometry builder (e.g. a kit's cloth builder).
 * @param {() => number} [random=Math.random] - Repeatable random stream in `[0, 1)`.
 * @param {object} [options]
 * @param {(x: number, z: number, seed: number) => number} [options.noise] - Seeded value noise (`createNoise().vnoise`).
 * @param {import('three').BufferGeometry} [options.box] - Unit box geometry for loose straw wisps (defaults to `primitives.box`).
 * @param {Partial<typeof FARM_HAYSTACK>} [options.shape] - Overrides for {@link FARM_HAYSTACK}.
 */
export function buildHaystacks(builder, random = Math.random, options = {}) {
  const noise = options.noise ?? createNoise().vnoise,
    strandBox = options.box ?? box,
    cfg = options.shape ? { ...FARM_HAYSTACK, ...options.shape } : FARM_HAYSTACK,
    { count, spacing, offsetX, height, radius, strawColor, strawJitter, strandColors, strandJitter, strands, columns, rows, noiseSeed } =
      cfg;
  for (let i = 0; i < count; i++) {
    const px = i * spacing + offsetX,
      h = height[0] + random() * height[1],
      wide = radius[0] + random() * radius[1];
    const straw = C(strawColor, strawJitter, random);
    const fibre = (u, v, offset = 0) => {
      const a = u * TAU,
        sn = Math.sin(a),
        cs = Math.cos(a);
      const profile = v < 0.45 ? 0.87 + 0.29 * Math.sin(v * 3.1) : 1.14 * ((1 - v) / 0.55) ** 0.73;
      const r = wide * profile * (0.96 + 0.09 * noise(4 * cs + i * 9, 4 * sn + 7 * v, noiseSeed)) + offset;
      return [px + cs * r - v * 0.21, h * v - 0.15 + 0.07 * sn * (1 - v), sn * r * 0.84 + v * 0.16];
    };
    sampleSurface(builder, columns, rows, fibre, (u, v) => dim(straw, (0.88 + random() * 0.22) * (0.73 + 0.29 * Math.sin(v * 1.9))));
    for (let j = 0; j < strands; j++) {
      const u = random(),
        v = 0.04 + random() * 0.87,
        strand = C(j % 3 ? strandColors[0] : strandColors[1], strandJitter, random);
      stick(builder, fibre(u, v, 0.025), fibre(u + (random() - 0.56) * 0.044, v + 0.035, random() * 0.09), 0.011, strand, strandBox);
    }
  }
}

/**
 * Build a low mound of field-cleared stones into a geometry builder, piling stones higher toward the middle and scattering
 * them wider around the base.
 *
 * @param {Pick<import('../builder/builder.js').GB, 'add'>} builder - Destination geometry builder (e.g. a kit's wall/stone builder).
 * @param {() => number} [random=Math.random] - Repeatable random stream in `[0, 1)`.
 * @param {object} [options]
 * @param {import('three').BufferGeometry} [options.rock] - Unit broken stone geometry (defaults to `defaultUnitShapes().rock`).
 * @param {Partial<typeof FARM_STONE_PILE>} [options.shape] - Overrides for {@link FARM_STONE_PILE}.
 */
export function buildStonePile(builder, random = Math.random, options = {}) {
  const rock = options.rock ?? defaultUnitShapes().rock,
    cfg = options.shape ? { ...FARM_STONE_PILE, ...options.shape } : FARM_STONE_PILE,
    { count, radiusX, radiusZ, size, colors, colorJitter } = cfg;
  for (let i = 0; i < count; i++) {
    const a = random() * TAU,
      r = Math.sqrt(random()),
      d = size[0] + random() * size[1];
    builder.add(
      rock,
      C(i % 6 ? colors[0] : colors[1], colorJitter, random),
      TRS(Math.cos(a) * r * radiusX, 0.05 + (1 - r) * 0.46, Math.sin(a) * r * radiusZ, d * 1.55, d * 0.7, d, a, random(), random()),
    );
  }
}

/**
 * Build a pair of vertical-planked, diagonally braced double barn doors framed by heavy jamb posts
 * and a lintel into a wood geometry builder.
 *
 * @param {Pick<import('../builder/builder.js').GB, 'box' | 'add'>} builder - Destination wood geometry builder.
 * @param {() => number} [random=Math.random] - Repeatable random stream in `[0, 1)`.
 * @param {object} [options]
 * @param {number} [options.depth=5.9] - Barn depth in metres used to position the door face when `z` is omitted.
 * @param {number} [options.z] - Explicit local Z position of the door plane in metres (overrides `depth * 0.5 + shape.zOutset`).
 * @param {import('three').BufferGeometry} [options.box] - Unit box geometry for diagonal timber braces (defaults to `primitives.box`).
 * @param {Partial<typeof FARM_BARN_DOORS>} [options.shape] - Overrides for {@link FARM_BARN_DOORS}.
 */
export function buildBarnDoors(builder, random = Math.random, options = {}) {
  const cfg = options.shape ? { ...FARM_BARN_DOORS, ...options.shape } : FARM_BARN_DOORS;
  const braceBox = options.box ?? box;
  const doorZ = options.z ?? (options.depth ?? 5.9) * 0.5 + cfg.zOutset;
  const timber = C(cfg.frameColor);
  const half = (cfg.planks - 1) * 0.5;
  for (let j = 0; j < cfg.planks; j++) {
    builder.box(
      (j - half) * cfg.plankStep,
      0.02 + (j % 3) * 0.015,
      doorZ,
      cfg.plankWidth,
      cfg.plankHeight,
      cfg.plankThickness,
      C(cfg.plankColor, cfg.plankJitter, random),
    );
  }
  for (const sign of [-1, 1]) {
    builder.box(sign * cfg.jambOffset, -0.12, doorZ, cfg.jambWidth, cfg.jambHeight, cfg.jambWidth, timber);
    stick(builder, [sign * 0.16, 0.28, doorZ + 0.075], [sign * 1.43, 2.38, doorZ + 0.075], cfg.braceThickness, timber, braceBox);
  }
  builder.box(0, cfg.plankHeight, doorZ, cfg.lintelWidth, cfg.lintelHeight, cfg.lintelDepth, timber);
}
