/**
 * Instanced weathered boulders and bedded rock outcrops: wind-worn stones shaped from superquadric
 * noise lumps and dipping strata outcrops with jointed ledges, weathered caps and foot scree.
 * Pure geometry builders, worker-safe.
 *
 * ```js
 * const { stones, outcropShapes } = createRockShapes();
 * const boulders = new THREE.InstancedMesh(stones[0], new THREE.MeshStandardMaterial({ vertexColors: true }), 40);
 * ```
 *
 * @level part
 * @need a few boulders and outcrops to copy all over a land
 * @module
 */

import { sstep } from '../../math/numbers/scalar.js';
import { OUTCROP_SEEDS, beddedOutcrop } from './bedded-outcrop.js';
import { GB } from '../builder/builder.js';
import { stoneShape } from '../stones/stones.js';
import { EDGE_CHIPS, SCREE_STONE_FORMS, SKIN_FACES, WORN_STONE_FOOT, WORN_STONE_FORMS, mixedStones, wornStone } from './worn-stone.js';

const _u = [0, 0, 0];
const _v = [0, 0, 0];

/**
 * Append a flat-shaded quad `(cornerA, cornerB, cornerC, cornerD)` (anticlockwise from front) into a geometry builder,
 * with `low` linear RGB on the first two and `high` on the others.
 *
 * @param {Pick<import('../builder/builder.js').GB, 'raw'>} builder - Destination geometry builder.
 * @param {number[]} cornerA - First lower corner `[x, y, z]`.
 * @param {number[]} cornerB - Second lower corner `[x, y, z]`.
 * @param {number[]} cornerC - Second upper corner `[x, y, z]`.
 * @param {number[]} cornerD - First upper corner `[x, y, z]`.
 * @param {number[]} low - Linear RGB colour `[r, g, b]` for the lower edge.
 * @param {number[]} high - Linear RGB colour `[r, g, b]` for the upper edge.
 */
export function flatQuad(builder, cornerA, cornerB, cornerC, cornerD, low, high) {
  for (let k = 0; k < 3; k++) {
    _u[k] = cornerB[k] - cornerA[k];
    _v[k] = cornerD[k] - cornerA[k];
  }
  const nx = _u[1] * _v[2] - _u[2] * _v[1];
  const ny = _u[2] * _v[0] - _u[0] * _v[2];
  const nz = _u[0] * _v[1] - _u[1] * _v[0];
  const len = Math.hypot(nx, ny, nz) || 1;
  const rx = nx / len;
  const ry = ny / len;
  const rz = nz / len;
  builder.raw(cornerA[0], cornerA[1], cornerA[2], rx, ry, rz, low[0], low[1], low[2]);
  builder.raw(cornerB[0], cornerB[1], cornerB[2], rx, ry, rz, low[0], low[1], low[2]);
  builder.raw(cornerC[0], cornerC[1], cornerC[2], rx, ry, rz, high[0], high[1], high[2]);
  builder.raw(cornerA[0], cornerA[1], cornerA[2], rx, ry, rz, low[0], low[1], low[2]);
  builder.raw(cornerC[0], cornerC[1], cornerC[2], rx, ry, rz, high[0], high[1], high[2]);
  builder.raw(cornerD[0], cornerD[1], cornerD[2], rx, ry, rz, high[0], high[1], high[2]);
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
 * Create a world-bound rock shape library producing near and far weathered loose stones and bedded
 * outcrops from optional form/seed tables.
 *
 * @param {object} [options]
 * @param {ReadonlyArray<object | object[]>} [options.stoneForms] - Loose stone form descriptors (defaults to {@link geometry/land/worn-stone!WORN_STONE_FORMS | WORN_STONE_FORMS}).
 *   A list among them is one family of unlike stones ({@link geometry/land/worn-stone!mixedStones | mixedStones}), laid side by side.
 * @param {readonly object[]} [options.screeForms] - Outcrop foot scree descriptors (defaults to {@link geometry/land/worn-stone!SCREE_STONE_FORMS | SCREE_STONE_FORMS}).
 * @param {readonly number[]} [options.outcropSeeds] - Seeds for the outcrop variants (defaults to {@link geometry/land/bedded-outcrop!OUTCROP_SEEDS | OUTCROP_SEEDS}).
 * @param {number} [options.foot=-0.3] - Flat underside clip height for worn stones in metres.
 * @param {typeof GB} [options.Builder] - Geometry builder class.
 * @param {Partial<typeof import('./bedded-outcrop.js').OUTCROP_SHAPE>} [options.shape] - Overrides to {@link geometry/land/bedded-outcrop!OUTCROP_SHAPE | OUTCROP_SHAPE}.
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
  const stoneForms = options.stoneForms ?? WORN_STONE_FORMS;
  const screeForms = options.screeForms ?? SCREE_STONE_FORMS;
  const outcropSeeds = options.outcropSeeds ?? OUTCROP_SEEDS;
  const foot = options.foot ?? WORN_STONE_FOOT;
  const Builder = options.Builder ?? GB;
  const shape = options.shape;
  const stoneOf = detail => (form, i) => (Array.isArray(form) ? mixedStones : wornStone)(detail, 7 + 4 * i, form, { foot });
  const stones = stoneForms.map(stoneOf(2));
  const farStones = stoneForms.map(stoneOf(1));
  const screeStones = screeForms.map((form, i) => wornStone(1, 9 + 4 * i, form, { foot }));
  const farScreeStones = screeForms.map((form, i) => wornStone(0, 9 + 4 * i, form, { foot }));
  const outcrop = (seed, far = false) => beddedOutcrop(seed, far, { screeStones, farScreeStones, Builder, shape });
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
 * A rock of about a metre broken from a crag along its joints, with a flat underside and two more of its family ({@link geometry/stones/stone-family!stoneFamily | stoneFamily}).
 *
 * @param {number} fineness - Level of detail (`0` stone, `1` boulder, `2` slab).
 * @returns {import('three').BufferGeometry}
 */
export function cragRock(fineness) {
  return stoneShape('block', {
    seed: 733,
    kind: 'crag',
    form: {
      high: 0.94,
      deep: 0.92,
      foot: -0.36,
      breaks: 5,
      depth: 0.24,
      skin: SKIN_FACES[Math.min(fineness, 2)],
      chips: EDGE_CHIPS[Math.min(fineness, 2)],
    },
  });
}

/**
 * A stone about a metre long as it fell from a face: broken flats, chipped corners, a flat underside. White at its breaks and darker
 * at its foot, ready for a tint to each copy, with two more of its family ({@link geometry/stones/stone-family!stoneFamily | stoneFamily}).
 *
 * @param {number} detail - Level of detail (`0`, `1` or `2`).
 * @param {number} [seed=1] - Which stone.
 * @returns {import('three').BufferGeometry}
 */
export function fallenStone(detail, seed = 1) {
  return stoneShape('broken', {
    seed,
    kind: 'worn',
    form: { long: 1.08, high: 0.66, deep: 0.9, foot: -0.3, skin: SKIN_FACES[Math.min(detail, 2)], chips: EDGE_CHIPS[Math.min(detail, 2)] },
  });
}

/**
 * A library of crag rocks and fallen stones, each made once.
 *
 * @returns {{
 *   crag: (fineness: number) => import('three').BufferGeometry,
 *   fallenStone: (detail: number, seed?: number) => import('three').BufferGeometry,
 * }}
 */
export function createCragLibrary() {
  const crags = [];
  return { crag: fineness => (crags[fineness] ??= cragRock(fineness)), fallenStone };
}
