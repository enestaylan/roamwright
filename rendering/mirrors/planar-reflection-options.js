/**
 * Default configuration, water-body option normalization, and pure math helpers for
 * `createPlanarReflection` (`rendering/mirrors/planar-reflection.js`).
 *
 * ```js
 * const metres = distanceToBounds({ minX: 0, maxX: 40, minZ: 0, maxZ: 60 }, { x: 50, y: 0, z: 30 }, 0);
 * ```
 *
 * @level world
 * @need how far off a lake is, to spare its mirror
 * @module
 */

import { RENDER_LAYERS } from '../gpu/context.js';

/**
 * Default option values for `createPlanarReflection`:
 * `cellSize` (metres, water cell grid side), `scale` (render-target scale relative to screen),
 * `minSize` (minimum render-target side in pixels), `hiddenInterval` (frames between visibility checks when hidden),
 * `hysteresis` (score ratio needed to switch reflection owner), `fadeDistance` (`[near, far]` metres),
 * `altitudeFade` (`[near, far]` metres above water), `maxCellDistance` (metres), `levelSpan` (metres of vertical water-level tolerance),
 * `lowInlandDistance` (`[near, far]` metres inland), `lowInlandClearance` (`[high, low]` metres above ground),
 * `maskLayer` / `extraLayer` (Three.js layer indices), `smear` (vertical NDC reflection padding),
 * and `matchTarget` (optional reference render target, format descriptor, or getter whose colour
 * and depth attachment format the reflection target mirrors to avoid duplicate GPU pipeline builds).
 */
export const DEFAULT_PLANAR_REFLECTION_OPTIONS = Object.freeze({
  fxScene: null,
  waterCells: null,
  cellSize: 40,
  scale: 0.5,
  minSize: 256,
  hiddenInterval: 4,
  hysteresis: 1.4,
  fadeDistance: Object.freeze([900, 1300]),
  altitudeFade: Object.freeze([260, 420]),
  maxCellDistance: 2600,
  levelSpan: 0.65,
  lowInlandDistance: Object.freeze([220, 320]),
  lowInlandClearance: Object.freeze([10, 4]),
  maskLayer: RENDER_LAYERS.reflectionMask,
  extraLayer: RENDER_LAYERS.unmirrored,
  mirrorOnlyLayer: RENDER_LAYERS.mirrorOnly,
  aroundRender: null,
  hideMaterials: null,
  bendAt: null,
  smear: 0.16,
  matchTarget: null,
});

/**
 * Resolve caller-supplied planar reflection options against `DEFAULT_PLANAR_REFLECTION_OPTIONS`.
 *
 * @param {object} options Required `{ camera, renderer, scene, drawnSize }` plus any overrides from `DEFAULT_PLANAR_REFLECTION_OPTIONS`.
 * @returns {object} Merged options with all defaults filled in.
 */
export function resolvePlanarReflectionOptions(options) {
  return { ...DEFAULT_PLANAR_REFLECTION_OPTIONS, ...options };
}

/**
 * Normalize a registered water-body descriptor against the reflection pass's defaults.
 *
 * @param {object} spec Caller water-body specification (`id` and `uniforms` are required).
 * @param {object} defaults Pass-level defaults (`cellSize`, `levelSpan`, `maxCellDistance`, `fadeDistance`, `altitudeFade`, `lowInlandDistance`, `lowInlandClearance`).
 * @returns {object} Complete mutable water-body entry owned by the reflection pass.
 */
export function resolveWaterBody(spec, defaults) {
  if (!spec || !spec.id || !spec.uniforms) {
    throw new Error('registerWater requires an id and water shader uniforms');
  }
  const resolvedCellSize = spec.cellSize ?? defaults.cellSize;
  return {
    id: spec.id,
    space: spec.space ?? null,
    level: spec.level ?? 0,
    levelSpan: spec.levelSpan ?? defaults.levelSpan,
    bounds: spec.bounds ?? null,
    samplePoints: spec.samplePoints ?? null,
    patchArea: spec.patchArea ?? resolvedCellSize * resolvedCellSize,
    waterCells: spec.waterCells ?? null,
    cellSize: resolvedCellSize,
    maxCellDistance: spec.maxCellDistance ?? defaults.maxCellDistance,
    uniforms: spec.uniforms,
    materials: spec.materials ?? null,
    groundAt: spec.groundAt ?? null,
    hidden: spec.hidden ?? null,
    blocked: spec.blocked ?? null,
    cameraInside: spec.cameraInside ?? null,
    fadeDistance: spec.fadeDistance ?? defaults.fadeDistance,
    altitudeFade: spec.altitudeFade ?? defaults.altitudeFade,
    lowGroundFade: spec.lowGroundFade ?? Boolean(spec.groundAt),
    lowInlandDistance: spec.lowInlandDistance ?? defaults.lowInlandDistance,
    lowInlandClearance: spec.lowInlandClearance ?? defaults.lowInlandClearance,
    scenePriority: spec.scenePriority ?? 1,
    _samples: null,
    _cells: null,
    _lastLevel: typeof spec.level === 'number' ? spec.level : 0,
    _lastStrength: 0,
    _lastCoverage: 0,
    _lastScore: 0,
  };
}

/**
 * Hermite smoothstep interpolation returning a value in `[0, 1]`.
 *
 * @param {number} edge0 Lower or upper edge in caller units.
 * @param {number} edge1 Opposite edge in caller units.
 * @param {number} x Sample coordinate in caller units.
 * @returns {number} Smoothly interpolated weight in `[0, 1]`.
 */
export function smoothStep(edge0, edge1, x) {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Convert an array of `{ x, z }` points or flat numeric pairs into a packed `Float32Array` of `[x0, z0, ...]`.
 *
 * @param {Float32Array | ArrayLike<number> | Array<{ x: number, z: number }> | null | undefined} source Point source.
 * @returns {Float32Array} Packed XZ coordinates in metres.
 */
export function normalizePairArray(source) {
  if (!source) return new Float32Array(0);
  if (source instanceof Float32Array) return source;
  if (ArrayBuffer.isView(source)) return Float32Array.from(source);
  if (source.length && typeof source[0] === 'number') return new Float32Array(source);
  const flat = new Float32Array(source.length * 2);
  for (let i = 0; i < source.length; i++) {
    const point = source[i];
    flat[i * 2] = point.x;
    flat[i * 2 + 1] = point.z;
  }
  return flat;
}

/**
 * Euclidean distance (metres) from a 3D point to an axis-aligned bounds object or `THREE.Box3`.
 *
 * @param {{ minX: number, maxX: number, minZ: number, maxZ: number, minY?: number, maxY?: number, distanceToPoint?: (p: object) => number } | null} bounds Bounds to measure against.
 * @param {{ x: number, y: number, z: number }} position World-space point in metres.
 * @param {number} level Water surface height in metres (used when `minY`/`maxY` are omitted).
 * @returns {number} Distance to the bounds in metres (`0` when inside or when `bounds` is null).
 */
export function distanceToBounds(bounds, position, level) {
  if (!bounds) return 0;
  if (typeof bounds.distanceToPoint === 'function') return bounds.distanceToPoint(position);
  const dx = position.x < bounds.minX ? bounds.minX - position.x : position.x > bounds.maxX ? position.x - bounds.maxX : 0;
  const dz = position.z < bounds.minZ ? bounds.minZ - position.z : position.z > bounds.maxZ ? position.z - bounds.maxZ : 0;
  const minY = bounds.minY ?? level - 1;
  const maxY = bounds.maxY ?? level + 1;
  const dy = position.y < minY ? minY - position.y : position.y > maxY ? position.y - maxY : 0;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Return whether a Three.js group or scene has at least one direct child with `visible === true`.
 *
 * @param {{ children: Array<{ visible: boolean }> }} group Container to inspect.
 * @returns {boolean} True when any direct child is visible.
 */
export function hasVisibleChild(group) {
  const children = group.children;
  for (let i = 0; i < children.length; i++) {
    if (children[i].visible) return true;
  }
  return false;
}

/**
 * The squares that cover a level stretch of water or wet ground, as `waterCells` takes them.
 *
 * @param {{ x0: number, x1: number, z0: number, z1: number }} stretch Its edges, metres.
 * @param {number} size A square's side, metres: the pass's `cellSize`.
 * @returns {Float32Array} The x and z of each square's least corner, one after another.
 */
export function squaresOver({ x0, x1, z0, z1 }, size) {
  const squares = [];
  for (let x = x0; x < x1; x += size) for (let z = z0; z < z1; z += size) squares.push(x, z);
  return new Float32Array(squares);
}
