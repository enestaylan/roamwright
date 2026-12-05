/**
 * Roamwright's public math helpers, grouped by subsystem. Re-exported whole from `roamwright`.
 * @module
 */

// ── Context, math & core geometry ────────────────────────────────────────
export { createNoise } from './noise.js';
export { angleDiff } from './scalar.js';
export { hashNumber, mulberry32 } from './random.js';
export { createCentripetalProfile, uniformSpline } from './curve.js';
