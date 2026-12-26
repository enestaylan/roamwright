/**
 * The edges at which a cell's copies hand over: near to far, and far to impostor, each spread by the jitter and widened by the
 * hysteresis at each side of it, measured for the cell being fitted from the camera's lens, the distances given and the cell's
 * own reach.
 *
 * @level matter
 * @module
 */
/**
 * The edges, in metres from the camera, at which a cell's copies hand over: near to far and far to impostor, each spread by the
 * jitter and widened by the hysteresis at each side of it. The minimum is the edge a copy that stands in the nearer tier keeps
 * it until, and the maximum the edge one that stands in the farther tier comes back at.
 * @typedef {object} HandoverEdges
 * @property {number} near - The `near -> far` edge, before the jitter and the hysteresis.
 * @property {number} far - The `far -> impostor` edge, before them.
 * @property {number} imp - The `impostor -> hidden` edge, before them.
 * @property {number} jitter - The jitter, as a share of an edge.
 * @property {number} nearMin - The near edge less its jitter and hysteresis.
 * @property {number} nearMax - The near edge plus them.
 * @property {number} farMin - The far edge less them.
 * @property {number} farMax - The far edge plus them.
 * @property {number} impMin - The impostor edge less half its jitter and its hysteresis.
 * @property {number} impMax - The impostor edge plus them.
 * @property {number} nearHyst - The hysteresis at the near edge, in metres.
 * @property {number} farHyst - The hysteresis at the far edge, in metres.
 */

/**
 * Measure, for the cell being fitted, the edges its copies hand over at.
 * @param {import('./cell-lod.js').CellLodState} lod - The level of detail's state, the cell measured into its `place`; its
 *   `edges` is filled in.
 * @param {import('./cell-lod-cell.js').CellRecord} at - The cell's record.
 */
export function measureEdges(lod, at) {
  const { view, place, edges } = lod,
    jitter = lod.jitter > 0 ? lod.jitter : lod.defaultJitter,
    nearLens = Math.min(view.lensScale, lod.nearLensCap),
    near = Math.max(Math.min(view.detail, at.near) * view.rangeScale, at.nearLeast) * nearLens,
    far =
      (place.hasImp ? view.farToImp * view.lensScale : Math.min(view.distance * Math.max(1, view.lensScale), at.until)) * view.rangeScale,
    imp = (place.hasImp ? Math.min(view.impMax * view.impLensBoost, at.until) : far) * view.rangeScale;
  edges.near = near;
  edges.far = far;
  edges.imp = imp;
  edges.jitter = jitter;
  edges.nearHyst = lod.nearHysteresis * nearLens;
  edges.farHyst = lod.farHysteresis * view.lensScale;
  edges.nearMin = near > 0 ? near * (1 - jitter) - edges.nearHyst : -Infinity;
  edges.nearMax = near > 0 ? near * (1 + jitter) + edges.nearHyst : -Infinity;
  edges.farMin = place.hasFar ? far * (1 - jitter) - edges.farHyst : edges.nearMin;
  edges.farMax = place.hasFar ? far * (1 + jitter) + edges.farHyst : edges.nearMax;
  edges.impMin = place.hasImp ? imp * (1 - jitter * 0.5) - lod.impostorHysteresis : edges.farMin;
  edges.impMax = place.hasImp ? imp * (1 + jitter * 0.5) + lod.impostorHysteresis : edges.farMax;
}
