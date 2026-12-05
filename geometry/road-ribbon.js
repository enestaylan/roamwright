import { sstep } from '../math/scalar.js';
import { spacedCurve } from '../math/curve.js';

/**
 * The shape of an earth road, in metres: the verge of trodden ground beyond the travelled way that fades into the grass, the
 * points across its ribbon (as shares of the half width, the middle one on the road's line), the spacing of its samples along
 * it, how far the ribbon stands over the ground, the verge a laid surface keeps (it wears away along its edge instead), and how
 * far beyond the half width the soil and the verge are read.
 */
export const ROAD_RIBBON = Object.freeze({
  verge: 3.2,
  across: [-1, -0.5, 0, 0.5, 1],
  spacing: 3,
  over: 0.14,
  surfaceVerge: 0.4,
  vergeSample: 4,
});

/**
 * The arrays of one road: a ribbon five vertices across that follows the ground, wider than the travelled way so its edge can
 * fade into the verge. The surface is drawn in the shader, in metres along and across the road (the `road` attribute); the
 * ribbon carries the soil's colour with its coverage as alpha, and the verge's colour beside it. A road that runs out into open
 * ground (`fadeEnd`, in metres) fades over its last stretch instead of stopping square; `fadeStart` does the same at its first.
 * Pure arithmetic, for the page or a worker.
 *
 * @param {object} r - The road: `pts` its line as `[x, z]` points in metres, `w` its travelled width in metres, `crown` how
 *   much grass grows on its crown (0 to 1), and `fadeStart` and `fadeEnd` in metres; `surface` truthy when a laid surface
 *   covers the middle (a material is the caller's).
 * @param {object} readers
 * @param {(x: number, z: number) => number} readers.ground - The terrain's height at a place, in metres.
 * @param {(x: number, z: number) => { r: number, g: number, b: number }} readers.soil - The colour of the soil the road is cut
 *   through at a place, linear.
 * @param {(x: number, z: number) => { r: number, g: number, b: number }} readers.verge - The colour of the ground a little
 *   beyond the verge at a place, linear.
 * @param {object} [options]
 * @param {Partial<typeof ROAD_RIBBON>} [options.shape] - Changes to {@link ROAD_RIBBON}.
 * @returns {{ position: Float32Array, normal: Float32Array, color: Float32Array, road: Float32Array, verge: Float32Array, index: number[] }}
 *   `position` and `normal` (up) by threes; `color` by fours (`r, g, b, coverage`); `road` by fours (`offset across in metres,
 *   metres along, half the travelled width, crown`); `verge` by threes; and the triangles' indices, wound to face up.
 */
export function roadRibbon(r, readers, options = {}) {
  const { ground, soil, verge } = readers,
    { shape = {} } = options;
  const { verge: VERGE, across: ACROSS, spacing, over, surfaceVerge, vergeSample } = { ...ROAD_RIBBON, ...shape };
  const pts = spacedCurve(r.pts, spacing),
    n = pts.length,
    hw = r.w * 0.5,
    half = hw + (r.surface ? surfaceVerge : VERGE),
    m = ACROSS.length,
    pos = new Float32Array(n * m * 3),
    nor = new Float32Array(n * m * 3),
    vg = new Float32Array(n * m * 3),
    col = new Float32Array(n * m * 4),
    road = new Float32Array(n * m * 4),
    idx = [];
  // the ends fade into open ground: at the last stretch, then at the first (the lesser where they meet)
  const fade = new Float32Array(n).fill(1);
  let left = 0;
  for (let i = n - 1; i > 0 && r.fadeEnd; i--) {
    fade[i] = sstep(0, r.fadeEnd, left);
    left += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  let gone = 0;
  for (let i = 0; i < n - 1 && gone < (r.fadeStart || 0); i++) {
    fade[i] = Math.min(fade[i], sstep(0, r.fadeStart, gone));
    gone += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  }
  let along = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)],
      b = pts[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0],
      dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    dx /= l;
    dz /= l;
    if (i > 0) along += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    for (let j = 0; j < m; j++) {
      const off = ACROSS[j] * half,
        x = pts[i][0] - dz * off,
        z = pts[i][1] + dx * off,
        v = i * m + j;
      pos.set([x, ground(x, z) + over, z], v * 3);
      nor.set([0, 1, 0], v * 3);
      // the soil and the verge are read a little beyond the ribbon's edge, on this vertex's side
      const side = ACROSS[j] === 0 ? 1 : Math.sign(ACROSS[j]),
        vx = pts[i][0] - dz * side * (half + vergeSample),
        vz = pts[i][1] + dx * side * (half + vergeSample);
      const sc = soil(vx, vz);
      const alpha = r.surface && Math.abs(ACROSS[j]) === 1 ? 0 : fade[i]; // a laid surface wears away along its verge
      col.set([sc.r, sc.g, sc.b, alpha], v * 4);
      const gc = verge(vx, vz);
      vg.set([gc.r, gc.g, gc.b], v * 3);
      road.set([off, along, hw, r.crown || 0], v * 4);
      if (i < n - 1 && j < m - 1) idx.push(v, v + 1, v + m, v + 1, v + m + 1, v + m); // wound to face up
    }
  }
  return { position: pos, normal: nor, color: col, road, verge: vg, index: idx };
}
