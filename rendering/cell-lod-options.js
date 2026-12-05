/**
 * Default configuration and option normalization for `createCellLod` (`rendering/cell-lod.js`).
 * @module
 */

/**
 * Default option values for `createCellLod`:
 * `square` (metres, far-batch grouping side), `compact` (pack only visible instances when dirty),
 * `tableWidth` (texels across the visibility table), `thinFrom`/`thinTo` (dimensionless range share and kept fraction),
 * `thinImpostors` (whether impostor-backed cells thin), `instanceJitter`/`defaultJitter` (fractional handover jitter in `[0, 0.45]`),
 * `nearHysteresis`/`farHysteresis`/`impostorHysteresis` (metres of hysteresis at each LOD handover edge),
 * `farDistanceShare`/`impostorDistanceShare` (multiples of draw `distance`), `impostorLensCap` (max `lensScale` multiplier),
 * `impostorAtlas` (optional baked atlas), and `impostorSquare` (metres, impostor grouping side).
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
  impostorLensCap: 1.6,
  impostorAtlas: null,
  impostorSquare: 1000,
});

/**
 * Merge caller-supplied cell-LOD options with `DEFAULT_CELL_LOD_OPTIONS` and clamp `jitter` to `[0, 0.45]`.
 *
 * @param {Partial<typeof DEFAULT_CELL_LOD_OPTIONS>} [options] Caller overrides.
 * @returns {typeof DEFAULT_CELL_LOD_OPTIONS & { jitter: number }} Resolved option values and clamped `jitter`.
 */
export function resolveCellLodOptions(options = {}) {
  const merged = { ...DEFAULT_CELL_LOD_OPTIONS, ...options };
  return {
    ...merged,
    jitter: Math.min(0.45, Math.max(0, merged.instanceJitter)),
  };
}
