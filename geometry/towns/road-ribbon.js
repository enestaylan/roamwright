/**
 * An earth road as a strip that lies on the ground.
 *
 * ```js
 * const ribbon = roadRibbon({ pts: [[0, 0], [40, 6], [90, 0]], w: 4 }, { ground: groundAt, soil: () => [0.2, 0.15, 0.1], verge: () => [0.12, 0.14, 0.06], wear: () => 1 });
 * ```
 *
 * @level part
 * @need a country road or a footpath worn into the ground
 * @module
 */

import { sstep } from '../../math/numbers/scalar.js';
import { spacedCurve } from '../../math/plane/curve.js';
import { WORN_TRAIL, wornTrailLine, wornTrailWidth } from '../land/worn-trail.js';

/**
 * The shape of an earth road, in metres: the verge of trodden ground beyond the travelled way that fades into the grass, the
 * points across the travelled way (as shares of its half width, the middle one on the road's line; the ribbon's two edges,
 * past the verge, are added to them), the spacing of its rows along it, the closest its rows are laid where the ground bends
 * under them, how far the ribbon may part from the ground between its vertices before a row is laid between two, how far
 * the ribbon stands over the ground (a margin for depth under a sole: figures stand on the ground and so on the road), the
 * verge a laid surface keeps (it wears away along its edge instead), the verge a foot trail keeps (its edges break into the
 * grass rather than into a trodden margin), how far beyond the ribbon's edge the soil and the verge are read, and how far
 * the ground may stand off the ribbon between two of its columns, anywhere along the road, before a column is laid there, none
 * closer than `columnFinest`: a ditch or a bank along the road would else stand through it in flat pieces.
 */
export const ROAD_RIBBON = Object.freeze({
  verge: 3.2,
  footVerge: 1.1,
  across: [-1, -2 / 3, -1 / 3, 0, 1 / 3, 2 / 3, 1],
  spacing: 3,
  finest: 0.75,
  fit: 0.01,
  over: 0.005,
  surfaceVerge: 0.4,
  vergeSample: 4,
  columnFit: 0.06,
  columnFinest: 0.8,
});

const LOOKED_AT = [0.25, 0.5, 0.75]; // of the way between two columns: where the ground is looked at

/**
 * The columns of a ribbon: those it is given, and more between two of them wherever on the road the ground stands off the
 * straight line between theirs.
 * @param {number[]} offsets - Metres from the road's line of each column, rising.
 * @param {number} count - The road's points.
 * @param {number} every - Points from one looked at to the next.
 * @param {(i: number, offset: number) => number} groundAt - The ground's height beside point `i`.
 * @param {number} fit - Metres it may stand off.
 * @param {number} finest - Metres between the closest two columns.
 * @returns {number[]} The columns, rising.
 */
function ribbonColumns(offsets, count, every, groundAt, fit, finest) {
  const columns = [offsets[0]];
  const stands = (left, right) => {
    for (let i = 0; i < count; i += every) {
      const from = groundAt(i, left),
        rise = groundAt(i, right) - from;
      for (const share of LOOKED_AT) if (Math.abs(groundAt(i, left + (right - left) * share) - from - rise * share) > fit) return true;
    }
    return false;
  };
  const split = (left, right) => {
    if (right - left >= 2 * finest && stands(left, right)) {
      split(left, (left + right) / 2);
      split((left + right) / 2, right);
    } else columns.push(right);
  };
  for (let j = 1; j < offsets.length; j++) split(offsets[j - 1], offsets[j]);
  return columns;
}

/**
 * The rows of a ribbon along its line: one every `spacing`, and between two of them more, down to `finest` apart, where the
 * ground under the row between them parts from the straight line between theirs by more than `fit` (at its vertices and
 * between them), so the ribbon follows the ground a figure stands on.
 * @param {number[][]} line - Points along the road's line `finest` apart, as `[x, z]`.
 * @param {number} every - Points of `line` to a row where the ground is plain.
 * @param {(i: number) => number[]} heights - The ground's heights at the vertices of a row at point `i`, then between them.
 * @param {number} fit - Metres the ground may part from the ribbon.
 * @returns {number[]} The points of `line` that are rows, in order.
 */
function ribbonRows(line, every, heights, fit) {
  const last = line.length - 1,
    rows = [];
  const split = (first, last) => {
    if (last - first < 2) return;
    const mid = (first + last) >> 1,
      t = (mid - first) / (last - first),
      a = heights(first),
      b = heights(last),
      h = heights(mid);
    let worst = 0;
    for (let k = 0; k < h.length; k++) worst = Math.max(worst, Math.abs(h[k] - (a[k] + (b[k] - a[k]) * t)));
    if (worst <= fit) return;
    split(first, mid);
    rows.push(mid);
    split(mid, last);
  };
  for (let i = 0; i < last; i += every) {
    rows.push(i);
    split(i, Math.min(i + every, last));
  }
  rows.push(last);
  return rows;
}

/**
 * The arrays of one road: a ribbon that lies on the ground, wider than the travelled way so its edge can fade into the verge.
 * Its vertices stand on `readers.ground` (lifted only by `over`), its columns are close across the travelled way and its rows
 * close up where the ground bends, so a figure standing on that same ground has its soles on the drawn road (within 2 cm); a
 * world draws its roads and stands its people on one height reader. The surface is drawn in the shader, in metres along and
 * across the road (the `road` attribute); the ribbon carries the soil's colour with its coverage as alpha, and the verge's
 * colour beside it. A road that runs out into open ground (`fadeEnd`, in metres) fades over its last stretch instead of
 * stopping square; `fadeStart` does the same at its first. A foot trail (`foot`) is laid on its worn line
 * ({@link geometry/land/worn-trail!wornTrailLine | wornTrailLine}), narrows and widens along it ({@link geometry/land/worn-trail!wornTrailWidth | wornTrailWidth}: the `road` attribute's half width), keeps a
 * narrow verge, and fades where `readers.wear` says the ground holds no trodden path (bare rock, bog). Pure arithmetic, for the
 * page or a worker.
 *
 * @param {object} way - The road: `pts` its line as `[x, z]` points in metres, `w` its travelled width in metres, `crown` how
 *   much grass grows on its crown (0 to 1), and `fadeStart` and `fadeEnd` in metres; `surface` truthy when a laid surface
 *   covers the middle (a material is the caller's); `foot` for a foot trail: `true`, or `{ seed, keep }` as
 *   {@link geometry/land/worn-trail!wornTrailLine | wornTrailLine} takes them.
 * @param {object} readers
 * @param {(x: number, z: number) => number} readers.ground - The height of the ground at a place, in metres: the same reader
 *   the world's figures stand on.
 * @param {(x: number, z: number) => { r: number, g: number, b: number }} readers.soil - The colour of the soil the road is cut
 *   through at a place, linear.
 * @param {(x: number, z: number) => { r: number, g: number, b: number }} readers.verge - The colour of the ground a little
 *   beyond the verge at a place, linear.
 * @param {(x: number, z: number) => number} [readers.wear] - How far the ground at a place holds a trodden foot trail, 0 to 1
 *   (1 if not given): low on bare rock and in bog, where the trail fades out.
 * @param {object} [options]
 * @param {Partial<typeof ROAD_RIBBON>} [options.shape] - Changes to {@link ROAD_RIBBON}.
 * @returns {{ position: Float32Array, normal: Float32Array, color: Float32Array, road: Float32Array, verge: Float32Array, index: number[] }}
 *   `position` and `normal` (up) by threes; `color` by fours (`r, g, b, coverage`); `road` by fours (`offset across in metres,
 *   metres along, half the travelled width, crown`); `verge` by threes; and the triangles' indices, wound to face up.
 */
export function roadRibbon(way, readers, options = {}) {
  const { ground, soil, verge, wear } = readers,
    { shape = {} } = options;
  const {
    verge: VERGE,
    footVerge,
    across,
    spacing,
    finest,
    fit,
    over,
    surfaceVerge,
    vergeSample,
    columnFit,
    columnFinest,
  } = { ...ROAD_RIBBON, ...shape };
  const foot = way.foot ? (way.foot === true ? {} : way.foot) : null,
    every = Math.max(1, Math.round(spacing / finest)),
    line = spacedCurve(foot ? wornTrailLine(way.pts, foot) : way.pts, spacing / every),
    halfWidth = way.w * 0.5,
    // a foot trail's ribbon is as wide as the trail is at its widest; each row says how wide it is worn there
    wide = foot ? halfWidth * WORN_TRAIL.width[1] : halfWidth,
    half = wide + (way.surface ? surfaceVerge : foot ? footVerge : VERGE),
    given = [-half, ...across.map(s => s * wide), half];
  // each point of the line, its direction there and the ground under its row: at the vertices, then between them
  const dirs = line.map((p, i) => {
    const a = line[Math.max(0, i - 1)],
      b = line[Math.min(line.length - 1, i + 1)],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  });
  const at = (i, off) => [line[i][0] - dirs[i][1] * off, line[i][1] + dirs[i][0] * off];
  const offsets = ribbonColumns(given, line.length, every, (i, off) => ground(...at(i, off)), columnFit, columnFinest),
    acrossCount = offsets.length;
  const grounds = new Map();
  const heights = i => {
    if (!grounds.has(i)) {
      const h = offsets.map(off => ground(...at(i, off)));
      for (let j = 0; j < acrossCount - 1; j++) h.push(ground(...at(i, (offsets[j] + offsets[j + 1]) * 0.5)));
      grounds.set(i, h);
    }
    return grounds.get(i);
  };
  const rows = ribbonRows(line, every, heights, fit),
    n = rows.length,
    pos = new Float32Array(n * acrossCount * 3),
    nor = new Float32Array(n * acrossCount * 3),
    vergeColour = new Float32Array(n * acrossCount * 3),
    col = new Float32Array(n * acrossCount * 4),
    road = new Float32Array(n * acrossCount * 4),
    idx = [];
  const pts = rows.map(i => line[i]);
  // the ends fade into open ground: at the last stretch, then at the first (the lesser where they meet)
  const fade = new Float32Array(n).fill(1);
  let left = 0;
  for (let i = n - 1; i > 0 && way.fadeEnd; i--) {
    fade[i] = sstep(0, way.fadeEnd, left);
    left += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  let gone = 0;
  for (let i = 0; i < n - 1 && gone < (way.fadeStart || 0); i++) {
    fade[i] = Math.min(fade[i], sstep(0, way.fadeStart, gone));
    gone += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
  }
  let along = 0;
  for (let i = 0; i < n; i++) {
    const k = rows[i],
      h = heights(k),
      [dx, dz] = dirs[k];
    if (i > 0) along += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const worn = foot ? halfWidth * wornTrailWidth(along, foot.seed) : halfWidth,
      held = foot && wear ? wear(pts[i][0], pts[i][1]) : 1;
    for (let j = 0; j < acrossCount; j++) {
      const off = offsets[j],
        [x, z] = at(k, off),
        v = i * acrossCount + j;
      pos.set([x, h[j] + over, z], v * 3);
      nor.set([0, 1, 0], v * 3);
      // the soil and the verge are read a little beyond the ribbon's edge, on this vertex's side
      const side = off === 0 ? 1 : Math.sign(off),
        vx = pts[i][0] - dz * side * (half + vergeSample),
        vz = pts[i][1] + dx * side * (half + vergeSample);
      const sc = soil(vx, vz);
      const alpha = way.surface && (j === 0 || j === acrossCount - 1) ? 0 : fade[i] * held; // a laid surface wears away along its verge
      col.set([sc.r, sc.g, sc.b, alpha], v * 4);
      const gc = verge(vx, vz);
      vergeColour.set([gc.r, gc.g, gc.b], v * 3);
      road.set([off, along, worn, way.crown || 0], v * 4);
      if (i < n - 1 && j < acrossCount - 1) idx.push(v, v + 1, v + acrossCount, v + 1, v + acrossCount + 1, v + acrossCount); // wound to face up
    }
  }
  return { position: pos, normal: nor, color: col, road, verge: vergeColour, index: idx };
}
