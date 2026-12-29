/**
 * Generic fallen-masonry rubble heaps and scree scatters for ruined walls, collapsed buildings and rocky slopes.
 * Pure geometry assembly into a `GB` builder; worker-safe.
 *
 * ```js
 * buildRubbleHeap(into, mulberry32(7), { x: 2, z: -3, radius: 4, count: 16, ground: groundAt });
 * ```
 *
 * @level part
 * @need a heap of fallen masonry, or rubble strewn about a ruin
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { C as defaultColor, TRS as defaultTransform, defaultUnitShapes } from '../builder/primitives.js';
import { gravelStone } from '../stones/stones.js';

/**
 * Default tone and weathering settings for heaped fallen masonry built by {@link buildRubbleHeap}.
 */
export const RUBBLE_HEAP = Object.freeze({
  /** Default stone colour in sRGB hex. */
  hue: 0xb39c76,
  /** Colour jitter amplitude applied per piece. */
  jitter: 0.1,
  /** Number of damp-darkened courses (blocks at course 1 are darkened). */
  dampCourses: 2,
  /** Share of pieces darkened by lichen or run-off staining. */
  stained: 0.12,
});

/**
 * Default parameters for mixed cut-block and broken-rock rubble scatter built by {@link scatterRubble}.
 */
export const RUBBLE_SCATTER = Object.freeze({
  /** Default stone colour in sRGB hex. */
  hue: 0xb8a888,
  /** Colour jitter amplitude applied per piece. */
  jitter: 0.1,
  /** Size multiplier for blocks and broken stone. */
  scale: 1,
  /** Share of pieces emitted as dressed rectangular blocks rather than rough broken rock. */
  dressed: 0.45,
});

/**
 * A stone of broken masonry for heaps seen by the thousand: about 30 triangles, standing on its foot rather than about its middle.
 *
 * @param {object} [options]
 * @param {number} [options.seed=23] - Which stone.
 * @returns {THREE.BufferGeometry} About a metre across, with two more of its family.
 */
export function createRubbleStone({ seed = 23 } = {}) {
  return gravelStone('broken', { seed, stands: 0.1 });
}

function weatheredTone(hue, random, course, cfg, color) {
  const col = color(hue, cfg.jitter, random);
  const k = (course < cfg.dampCourses ? 0.8 + 0.08 * course : 1) * (random() < cfg.stained ? 0.78 : 1);
  return [col[0] * k, col[1] * k, col[2] * k];
}

/**
 * Append a heaped pile of fallen masonry around `(x, z)` into a geometry builder: squared blocks,
 * rough stone lumps, and clusters of smaller stone chips, piled higher toward the middle and half-sunk
 * into the ground.
 *
 * @param {Pick<import('../builder/builder.js').GB, 'box' | 'add'>} builder - Destination geometry builder.
 * @param {() => number} [random=Math.random] - Repeatable random stream in `[0, 1)`.
 * @param {object} options
 * @param {number} [options.x=0] - Heap centre X in metres.
 * @param {number} [options.z=0] - Heap centre Z in metres.
 * @param {number} [options.radius=3] - Heap footprint radius in metres.
 * @param {number} [options.count=12] - Number of debris pieces (blocks, lumps or chip clusters).
 * @param {(x: number, z: number) => number} [options.ground] - Surface height sampler `(x, z) => y` in metres.
 * @param {number} [options.hue] - Stone sRGB hex colour (defaults to `RUBBLE_HEAP.hue`).
 * @param {import('three').BufferGeometry} [options.rock] - Unit broken stone geometry (defaults to `defaultUnitShapes().rock`).
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {Partial<typeof RUBBLE_HEAP>} [options.shape] - Overrides to {@link RUBBLE_HEAP}.
 */
export function buildRubbleHeap(builder, random = Math.random, options = {}) {
  const {
    x = 0,
    z = 0,
    radius = 3,
    count = 12,
    ground = () => 0,
    rock = defaultUnitShapes().rock,
    color = defaultColor,
    transform = defaultTransform,
  } = options;
  const cfg = options.shape ? { ...RUBBLE_HEAP, ...options.shape } : RUBBLE_HEAP;
  const hue = options.hue ?? cfg.hue;
  for (let i = 0; i < count; i++) {
    const a = random() * TAU;
    const d = Math.sqrt(random()) * radius;
    const px = x + Math.cos(a) * d;
    const pz = z + Math.sin(a) * d;
    const heap = (1 - d / radius) * radius * 0.18 * random();
    const size = 0.15 + 0.6 * random() * random();
    const y = ground(px, pz) + heap;
    const pick = random();
    const col = weatheredTone(hue, random, 1 + (random() < 0.4), cfg, color);
    if (pick < 0.45)
      builder.box(
        px,
        y - size * 0.25,
        pz,
        size * 1.5,
        size * 0.72,
        size,
        col,
        random() * TAU,
        (random() - 0.5) * 0.6,
        (random() - 0.5) * 0.4,
      );
    else if (pick < 0.8)
      builder.add(rock, col, transform(px, y - size * 0.2, pz, size * 1.3, size * 0.8, size * 1.1, random() * TAU, (random() - 0.5) * 0.4));
    else
      for (let k = 0; k < 3; k++) {
        const cx = px + (random() - 0.5) * 0.7;
        const cz = pz + (random() - 0.5) * 0.7;
        const c = size * 0.35;
        builder.add(rock, col, transform(cx, ground(cx, cz) - c * 0.2, cz, c * 1.3, c * 0.7, c, random() * TAU));
      }
  }
}

/**
 * Scatter fallen stone and optional cut masonry blocks over a circular patch around `(x, z)`, larger
 * toward the centre. Setting `dressed: 0` emits natural scree without rectangular blocks.
 *
 * @param {Pick<import('../builder/builder.js').GB, 'box' | 'add'>} builder - Destination geometry builder.
 * @param {() => number} [random=Math.random] - Repeatable random stream in `[0, 1)`.
 * @param {object} options
 * @param {number} [options.x=0] - Patch centre X in metres.
 * @param {number} [options.z=0] - Patch centre Z in metres.
 * @param {number} [options.radius=4] - Patch radius in metres.
 * @param {number} [options.count=20] - Number of pieces to scatter.
 * @param {(x: number, z: number) => number} [options.ground] - Surface height sampler `(x, z) => y` in metres.
 * @param {number} [options.hue] - Stone sRGB hex colour (defaults to `RUBBLE_SCATTER.hue`).
 * @param {number} [options.scale] - Size multiplier (defaults to `RUBBLE_SCATTER.scale`).
 * @param {number} [options.dressed] - Share of dressed cut blocks in `[0, 1]` (defaults to `RUBBLE_SCATTER.dressed`).
 * @param {import('three').BufferGeometry} [options.rock] - Unit broken stone geometry (defaults to `defaultUnitShapes().rock`).
 * @param {(hex: number, jitter?: number, rng?: () => number) => number[]} [options.color] - Linear RGB colour helper.
 * @param {Function} [options.transform] - Transform matrix helper (`TRS`).
 * @param {Partial<typeof RUBBLE_SCATTER>} [options.shape] - Overrides to {@link RUBBLE_SCATTER}.
 */
export function scatterRubble(builder, random = Math.random, options = {}) {
  const {
    x = 0,
    z = 0,
    radius = 4,
    count = 20,
    ground = () => 0,
    rock = defaultUnitShapes().rock,
    color = defaultColor,
    transform = defaultTransform,
  } = options;
  const cfg = options.shape ? { ...RUBBLE_SCATTER, ...options.shape } : RUBBLE_SCATTER;
  const hue = options.hue ?? cfg.hue;
  const scale = options.scale ?? cfg.scale;
  const dressed = options.dressed ?? cfg.dressed;
  for (let i = 0; i < count; i++) {
    const a = random() * TAU;
    const d = Math.sqrt(random()) * radius;
    const px = x + Math.cos(a) * d;
    const pz = z + Math.sin(a) * d;
    const size = (0.25 + random() * 0.75) * (1.2 - d / radius) * scale;
    const colour = color(hue, cfg.jitter, random);
    if (random() < dressed)
      builder.box(
        px,
        ground(px, pz) - 0.1 * size,
        pz,
        1.1 * size,
        0.5 * size,
        0.7 * size,
        colour,
        random() * TAU,
        (random() - 0.5) * 0.7,
        (random() - 0.5) * 0.4,
      );
    else
      builder.add(
        rock,
        colour,
        transform(px, ground(px, pz) + 0.1 * size, pz, 1.2 * size, 0.7 * size, 1.0 * size, random() * TAU, (random() - 0.5) * 0.4),
      );
  }
}
