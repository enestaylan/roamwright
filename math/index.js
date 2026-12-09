/**
 * Roamwright's public math helpers, grouped by subsystem. Re-exported whole from `roamwright`.
 * @module
 */

// ── Context, math & core geometry ────────────────────────────────────────
export { createNoise } from './noise.js';
export { angleDiff } from './scalar.js';
export { hashNumber, mulberry32 } from './random.js';
export { createCentripetalProfile, uniformSpline } from './curve.js';
export {
  INTERIOR_BAKE_CHUNK_VERTICES,
  INTERIOR_BAKE_SLICE_MS,
  bakeInteriorLightBuffers,
  bakeInteriorLightSliced,
  prepareInteriorBake,
} from './interior-bake.js';
export { FOREST_MURAL_PALETTE, createForestMural, paintForestMural } from './forest-mural.js';
