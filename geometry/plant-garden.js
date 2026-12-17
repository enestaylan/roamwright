/**
 * Procedural multi-lobe garden plant shapes (shrubs, clipped hedges, field crops and blossom clusters) built from
 * displaced foliage blobs with vertex ambient shading and leaf flags. Worker-safe.
 * @module
 */

import * as THREE from 'three';
import { createNoise } from '../math/noise.js';
import { createHash } from '../math/random.js';
import { partsGeometry, shapeParts } from './foliage.js';
import { addLeafCards } from './leaf-cards.js';
import { partitionInstances } from './instances.js';
import { createPlantTints } from './plant-tints.js';

const BLOSSOMS = 6;
const DEFAULT_BASE_COLOR = 0xffffff; // shaded in white so per-instance colours tint each plant
const DEFAULT_CELL_SIZE = 64; // spatial partition cell width in metres
const DEFAULT_HASH = createHash(0);
const _drift = [1, 1, 1];

/**
 * Default draw reach in metres beyond a garden plant list's own bounding radius for each plant shape.
 */
export const GARDEN_PLANT_SEEN = Object.freeze({
  shrub: 320,
  hedge: 260,
  bloom: 200,
  crop: 170,
});

/**
 * Default leaf cards of each garden plant's lobes (`addLeafCards` options): small round leaves, a clipped hedge's thickest,
 * so it reads as a clipped wall of leaf and not as loose sprays.
 */
export const GARDEN_PLANT_CARDS = Object.freeze({
  shrub: { leaf: 'round', card: 0.3, density: 0.6, heart: 0.68, sprays: 4 },
  hedge: { leaf: 'round', card: 0.28, density: 1.05, droop: 0.1, heart: 0.7, sprays: 3 },
  crop: { leaf: 'narrow', card: 0.4, density: 0.9, droop: 0.5 },
  bloom: { leaf: 'round', card: 0.2, density: 1.4, droop: 0 },
});
const DEFAULT_CARDS = GARDEN_PLANT_CARDS.shrub;

/**
 * Default unit-plant lobe tables standing on `y = 0`: each entry is `[x, y, z, width, height, depth]` in local metres.
 */
export const GARDEN_PLANT_LOBES = {
  shrub: [
    [0, 0.42, 0, 0.95, 0.82, 0.95],
    [0.24, 0.3, 0.12, 0.62, 0.56, 0.6],
    [-0.2, 0.3, -0.16, 0.64, 0.52, 0.6],
  ],
  hedge: [
    // Clipped hedge unit 1 m along z: two lobes across and three along so border segments merge cleanly.
    ...[-0.17, 0.17].flatMap(x => [-0.33, 0, 0.33].map(z => [x, 0.33, z, 0.52, 0.74, 0.56])),
  ],
  crop: [
    // Lighter two-lobe row-crop tuft for dense fields.
    [0, 0.34, 0, 0.92, 0.7, 0.92],
    [0.16, 0.24, -0.12, 0.6, 0.5, 0.6],
  ],
  bloom: [
    // Blossom clusters emerging from the top of a flowering shrub.
    ...Array.from({ length: BLOSSOMS }, (_, i) => {
      const a = i * 2.4;
      const r = 0.08 + 0.34 * Math.sqrt((i + 0.5) / BLOSSOMS);
      return [Math.cos(a) * r, 0.86 - r * 0.62, Math.sin(a) * r, 0.3, 0.2, 0.3];
    }),
  ],
};

/**
 * Creates a cached geometry factory for multi-lobe garden plants (`shrub`, `hedge`, `crop`, `bloom`, or custom kinds).
 * @param {object} [options] - Plant tint helpers and lobe overrides.
 * @param {(hex: number) => (x: number, y: number, z: number, out: number[]) => void} [options.crownTint] - Foliage vertex tint helper (`createPlantTints().crownTint`).
 * @param {Record<string, number[][]>} [options.lobes] - Map of plant kind name to `[x, y, z, w, h, d]` lobe lists.
 * @param {Record<string, object>} [options.cards] - Map of plant kind name to its lobes' leaf cards (`addLeafCards` options;
 *   `GARDEN_PLANT_CARDS` by default, a kind without an entry taking the shrub's).
 * @param {number} [options.color=0xffffff] - Base sRGB hex colour before per-instance tinting.
 * @returns {{
 *   plantShape: (kind: string) => THREE.BufferGeometry,
 *   geometries: WeakSet<THREE.BufferGeometry>,
 * }} Cached geometry accessor and shared-geometry membership set.
 */
export function createGardenPlantShapes(options = {}) {
  let tintsFallback = null;
  const getTints = () => {
    if (!tintsFallback) {
      const { vnoise } = createNoise(0);
      tintsFallback = createPlantTints({ vnoise, hash: createHash(0) });
    }
    return tintsFallback;
  };
  const crownTint = options.crownTint ?? getTints().crownTint;
  const lobes = options.lobes ?? GARDEN_PLANT_LOBES;
  const cards = options.cards ?? GARDEN_PLANT_CARDS;
  const baseColor = options.color ?? DEFAULT_BASE_COLOR;

  const shapes = {};
  const geometries = new WeakSet();

  function plantShape(kind) {
    if (shapes[kind]) return shapes[kind];
    const spec = lobes[kind];
    if (!spec) throw new Error(`Unknown garden plant shape: ${kind}`);
    const parts = shapeParts();
    const m = new THREE.Matrix4();
    spec.forEach(([x, y, z, w, h, d], i) => {
      m.makeScale(w, h, d).setPosition(x, y, z);
      addLeafCards(parts, m, crownTint(baseColor), { ...(cards[kind] ?? DEFAULT_CARDS), seed: i * 3.7 + kind.length });
    });
    const geometry = partsGeometry(parts);
    geometries.add(geometry);
    return (shapes[kind] = geometry);
  }

  return { plantShape, geometries };
}

function seenBounds(shape, matrices, seen) {
  let x0 = Infinity;
  let x1 = -Infinity;
  let z0 = Infinity;
  let z1 = -Infinity;
  for (let i = 12; i < matrices.length; i += 16) {
    x0 = Math.min(x0, matrices[i]);
    x1 = Math.max(x1, matrices[i]);
    z0 = Math.min(z0, matrices[i + 2]);
    z1 = Math.max(z1, matrices[i + 2]);
  }
  return {
    x: (x0 + x1) / 2,
    z: (z0 + z1) / 2,
    range: Math.hypot(x1 - x0, z1 - z0) / 2 + (seen[shape] ?? 260),
  };
}

/**
 * Creates a garden and field plant collector that gathers world matrices and tinted colours per plant shape
 * (transforming each local matrix by `frame` when supplied, optionally applying spatial colour drift), and emits
 * spatially partitioned instanced-plant orders (`plant.orders()`) with per-shape draw reach.
 *
 * @param {object} [options] - Frame, colour-drift, partitioning and visibility reach options.
 * @param {THREE.Matrix4 | null} [options.frame=null] - Current parent transform frame (e.g. `kitFrame`) multiplied ahead of each matrix.
 * @param {(a: number, b: number, salt: number) => number} [options.hash] - Deterministic `[0, 1)` 2D hash for per-plant colour drift share.
 * @param {((x: number, z: number, share: number, out: number[], strength: number) => void) | null} [options.colourDrift=null] - Optional spatial stand colour drift callback (`createPlantTints().standColourDrift`).
 * @param {number} [options.bloomDrift=0.12] - Colour drift strength applied to `'bloom'` plants.
 * @param {number} [options.foliageDrift=0.85] - Colour drift strength applied to non-bloom plant shapes.
 * @param {Record<string, number>} [options.seen=GARDEN_PLANT_SEEN] - Extra draw reach in metres per plant shape.
 * @param {number} [options.cellSize=64] - Spatial partition cell width in metres passed to `partitionInstances`.
 * @param {string[]} [options.kinds=['shrub', 'hedge', 'bloom', 'crop']] - Plant shape buckets to initialize.
 * @returns {((shape: string, tone: number[], matrix: THREE.Matrix4) => void) & { orders: () => Array<{ plants: { shape: string, cells: object[] }, seen: { x: number, z: number, range: number } }> }}
 */
export function createPlantList({
  frame = null,
  hash = DEFAULT_HASH,
  colourDrift = null,
  bloomDrift = 0.12,
  foliageDrift = 0.85,
  seen = GARDEN_PLANT_SEEN,
  cellSize = DEFAULT_CELL_SIZE,
  kinds = ['shrub', 'hedge', 'bloom', 'crop'],
} = {}) {
  const of = Object.fromEntries(kinds.map(kind => [kind, { m: [], t: [] }]));
  const at = new THREE.Matrix4();
  const plant = (shape, tone, m) => {
    if (frame) at.multiplyMatrices(frame, m);
    else at.copy(m);
    if (colourDrift) {
      const wx = at.elements[12];
      const wz = at.elements[14];
      const share = hash(Math.round(wx * 11), Math.round(wz * 11), 439);
      colourDrift(wx, wz, share, _drift, shape === 'bloom' ? bloomDrift : foliageDrift);
      of[shape].m.push(...at.elements);
      of[shape].t.push(tone[0] * _drift[0], tone[1] * _drift[1], tone[2] * _drift[2]);
    } else {
      of[shape].m.push(...at.elements);
      of[shape].t.push(tone[0], tone[1], tone[2]);
    }
  };
  plant.orders = () =>
    Object.keys(of)
      .filter(shape => of[shape].t.length)
      .map(shape => ({
        plants: {
          shape,
          cells: partitionInstances({ matrices: new Float32Array(of[shape].m), colours: new Float32Array(of[shape].t) }, cellSize),
        },
        seen: seenBounds(shape, of[shape].m, seen),
      }));
  return plant;
}
