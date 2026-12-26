/**
 * Default configuration and option normalization for `createCellLod` (`rendering/batches/cell-lod.js`).
 *
 * @level matter
 * @module
 */

/**
 * Default option values for `createCellLod`:
 * `square` (metres, far-batch grouping side), `compact` (pack only visible instances when dirty),
 * `tableWidth` (texels across the visibility table), `thinFrom`/`thinTo` (dimensionless range share and kept fraction),
 * `thinImpostors` (whether impostor-backed cells thin), `instanceJitter`/`defaultJitter` (fractional handover jitter in `[0, 0.45]`),
 * `nearHysteresis`/`farHysteresis`/`impostorHysteresis` (metres of hysteresis at each LOD handover edge),
 * `farDistanceShare`/`impostorDistanceShare` (multiples of draw `distance`), `nearLensCap` (max `lensScale` multiplier on the
 * `near -> far` edge), `impostorLensCap` (max `lensScale` multiplier on impostors),
 * `frustumMargin` (degrees added to `camera.fov` when building a culling frustum), `frustumPad` (default sphere padding radius
 * in metres around each cell/instance during frustum culling), `frustumRefitAngle` (degrees of camera turn during `holdHandover`
 * that triggers a frustum-only visibility refresh), `frustumRefitMetres` (metres of camera move during `holdHandover` that
 * triggers a frustum-only refresh), `impostorAtlas` (optional baked atlas), and `impostorSquare` (metres, impostor grouping side).
 */
export const DEFAULT_CELL_LOD_OPTIONS = Object.freeze({
  square: 500,
  compact: false,
  tableWidth: 64,
  thinFrom: 0.45,
  thinTo: 0.55,
  thinImpostors: false,
  instanceJitter: 0,
  defaultJitter: 0.2,
  nearHysteresis: 1.5,
  farHysteresis: 3.0,
  impostorHysteresis: 6.0,
  farDistanceShare: 0.3,
  impostorDistanceShare: 2.2,
  nearLensCap: Infinity,
  impostorLensCap: 1.6,
  frustumMargin: 8,
  frustumPad: 16,
  frustumRefitAngle: 3.5,
  frustumRefitMetres: 8,
  impostorAtlas: null,
  impostorSquare: 1000,
});

/**
 * Merge caller-supplied cell-LOD options with `DEFAULT_CELL_LOD_OPTIONS` and clamp `jitter` to `[0, 0.45]`.
 *
 * @param {Partial<typeof DEFAULT_CELL_LOD_OPTIONS>} [options] Caller overrides.
 * @returns {typeof DEFAULT_CELL_LOD_OPTIONS & { jitter: number, frustumRefitCos: number, frustumRefitMetresSq: number }} Resolved option values.
 */
export function resolveCellLodOptions(options = {}) {
  const merged = { ...DEFAULT_CELL_LOD_OPTIONS, ...options };
  const refitAngle = Math.max(0, merged.frustumRefitAngle);
  const refitMetres = Math.max(0, merged.frustumRefitMetres);
  return {
    ...merged,
    jitter: Math.min(0.45, Math.max(0, merged.instanceJitter)),
    frustumRefitCos: Math.cos((refitAngle * Math.PI) / 180),
    frustumRefitMetresSq: refitMetres * refitMetres,
  };
}
