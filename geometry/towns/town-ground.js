/**
 * Town ground-surface and lamplight atlas rasteriser: converts a laid-out town plan and its lantern coordinates into a
 * 1-metre-per-texel RGBA map (R = softened paving, G = beaten earth, B = quadratic lantern light pools, A = walled
 * town interior) plus a packed bitmask of paved cells for fast footstep/surface queries. Worker-safe.
 *
 * ```js
 * const districts = [{ id: 'home', u0: -64, u1: 64, v0: 6, v1: 114, lanes: 8, alleys: 6, lane: 4 }];
 * const plan = layTown({ half: 70, depth: 120, inland: true, town: { margin: 6, kept: [], squares: [], streets: [{ id: 'high', w: 8, pts: [[0, 6], [0, 114]] }], districts } }, mulberry32(4));
 * const { data } = paintTown(plan, null, [[4, 20], [4, 60]]); // two lamps; a texel to a metre
 * ```
 *
 * @level place
 * @need the ground of a town painted: paving, bare earth and the light under its lamps
 * @module
 */

import { packCellMask } from '../ground/cell-mask.js';
import { paintInterior } from './town-interior.js';
import { SQUARE, STREET, stampLine } from './town-plan.js';

const DEFAULT_LAMP_RADIUS = 6; // lantern ground-pool radius, metres

/**
 * Paints a town's ground map and packed paving bitmask from its occupancy grid and lantern/brazier coordinates.
 * @param {object} plan - Town plan from `layTown`. Optional `town.paving` strips `{pts, w}` lay paving
 *   along polylines of width `w` metres without reserving lots or adding pedestrian routes.
 *   Excavated canal beds cut through these strips.
 * @param {object} frame - Town coordinate frame (passed through on the returned record).
 * @param {Array<[number, number]>} lamps - Lantern and brazier `[u, v]` positions in town-frame metres.
 * @param {object} [options] - Optional falloff radius.
 * @param {number} [options.lampRadius=6] - Ground light pool falloff radius in metres.
 * @returns {{
 *   data: Uint8Array,
 *   paving: { width: number, height: number, bits: Uint8Array },
 *   f: object,
 *   half: number,
 *   width: number,
 *   depth: number,
 * }}
 */
export function paintTown(plan, frame, lamps, { lampRadius = DEFAULT_LAMP_RADIUS } = {}) {
  const { nu: columns, nv: rows, cells, p: layout } = plan;
  const raw = new Uint8Array(columns * rows);
  const data = new Uint8Array(columns * rows * 4);
  for (let i = 0; i < columns * rows; i++) raw[i] = cells[i] === STREET || cells[i] === SQUARE ? 255 : 0;
  if (plan.town?.paving?.length) {
    // A quay or forecourt runs right up to the surrounding buildings, across
    // both occupied and reserved cells. Keep their owners and access intact.
    const surface = { index: plan.index, cells: raw };
    for (const { pts, w } of plan.town.paving) stampLine(surface, pts, w, 255);
    // The unlined channel floor can be seen through shallow water. Leave
    // a metre under the coping for the filter kernel on either side.
    for (const { pts, width, cutY } of layout.canals ?? []) {
      if (cutY != null && width > 0) stampLine(surface, pts, width + 2, 0);
    }
  }
  for (const k of plan.kept) {
    if (!k.paved) continue;
    for (let v = Math.max(0, Math.floor(k.v - k.d / 2)); v < Math.min(rows, k.v + k.d / 2); v++) {
      for (let u = Math.max(0, Math.floor(k.u - k.w / 2 + layout.half)); u < Math.min(columns, k.u + k.w / 2 + layout.half); u++) {
        raw[v * columns + u] = 255;
      }
    }
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      let sum = 0;
      let n = 0;
      for (let b = -1; b <= 1; b++) {
        for (let a = -1; a <= 1; a++) {
          const x = i + a;
          const y = j + b;
          if (x < 0 || y < 0 || x >= columns || y >= rows) continue;
          sum += raw[y * columns + x];
          n++;
        }
      }
      const k = (j * columns + i) * 4;
      const paved = sum / n;
      data[k] = paved;
      data[k + 1] = 255 - paved;
      if (!layout.outline) data[k + 3] = 255;
    }
  }
  if (layout.outline) paintInterior(plan, data, 0, 255, { stride: 4, offset: 3 });
  for (const [lu, lv] of lamps) {
    const ci = Math.floor(lu + layout.half);
    const cj = Math.floor(lv);
    for (let j = cj - lampRadius; j <= cj + lampRadius; j++) {
      for (let i = ci - lampRadius; i <= ci + lampRadius; i++) {
        if (i < 0 || j < 0 || i >= columns || j >= rows) continue;
        const d = Math.hypot(i + 0.5 - lu - layout.half, j + 0.5 - lv) / lampRadius;
        const k = (j * columns + i) * 4 + 2;
        if (d < 1) data[k] = Math.max(data[k], 255 * (1 - d) * (1 - d));
      }
    }
  }
  const paving = packCellMask(columns, rows, k => data[k * 4] >= 128);
  return { data, paving, f: frame, half: layout.half, width: columns, depth: rows };
}
