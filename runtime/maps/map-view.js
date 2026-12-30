/**
 * Pure map view framing, sizing, zoom bounds, marker hit-testing, marker clustering, and
 * orthogonal rectangle-union outlining. Worker-safe: imports nothing of Three.js or the DOM.
 *
 * ```js
 * const middle = clampViewCenter(950, 200, 0, 1000); // 900: a view 200 wide stays on the sheet
 * ```
 *
 * @level page
 * @need a map that can be dragged and zoomed no further than its edge
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';

/**
 * Clamps a view centre along one axis of a sheet running from `origin` for `size` units.
 * When the view is wider than the sheet, keeps it centred on the sheet.
 *
 * @param {number} center Requested view centre in sheet units.
 * @param {number} viewSpan Visible width or height in sheet units.
 * @param {number} origin Sheet start coordinate along this axis.
 * @param {number} size Sheet extent along this axis.
 * @returns {number} Clamped centre in sheet units.
 */
export function clampViewCenter(center, viewSpan, origin, size) {
  return viewSpan >= size ? origin + size / 2 : clamp(center, origin + viewSpan / 2, origin + size - viewSpan / 2);
}

/**
 * How far along a ray from the centre of a map a sight can be marked without crossing its rim.
 * A point on the sheet stays where it is. For example, `sightFraction(500, 200, 250, 150)` gives 0.5.
 *
 * @param {number} dx Horizontal offset of the sight from the centre.
 * @param {number} dy Vertical offset, in the same units.
 * @param {number} halfWidth Half the usable width, inside the margin.
 * @param {number} halfHeight Half the usable height.
 * @param {boolean} [round=false] Whether the rim is an ellipse.
 * @returns {number} The fraction to multiply both offsets by.
 */
export function sightFraction(dx, dy, halfWidth, halfHeight, round = false) {
  const x = Math.abs(dx) / halfWidth,
    y = Math.abs(dy) / halfHeight;
  return 1 / Math.max(1, round ? Math.hypot(x, y) : Math.max(x, y));
}

/**
 * Computes a map sheet's transform (`k`, `x0`, `z0`, `w`, `h`, `u`, `mini`) in place on `out`,
 * returning the clamped centre `[mx, mz]`. When `whole` is true the entire sheet fits inside
 * the canvas at zoom 1; otherwise the shorter canvas side fills edge to edge at zoom 1.
 *
 * @param {object} out Mutable view record updated in place (`x0`, `z0`, `k`, `w`, `h`, `u`, `mini`).
 * @param {object} options
 * @param {number} options.cx Requested view centre X in sheet units.
 * @param {number} options.cz Requested view centre Z/Y in sheet units.
 * @param {number} options.zoom Current zoom multiplier.
 * @param {number} options.originX Sheet X origin in sheet units.
 * @param {number} options.originZ Sheet Z/Y origin in sheet units.
 * @param {number} options.sheetWidth Sheet width in sheet units.
 * @param {number} options.sheetHeight Sheet height in sheet units.
 * @param {number} options.canvasWidth Canvas width in physical pixels.
 * @param {number} options.canvasHeight Canvas height in physical pixels.
 * @param {number} [options.dpr=1] The device pixel ratio: physical pixels to one CSS pixel.
 * @param {boolean} [options.whole=false] Fit the entire sheet inside the viewport at zoom 1.
 * @returns {[number, number]} Clamped `[mx, mz]` centre in sheet units.
 */
export function frameMapSheet(
  out,
  { cx, cz, zoom, originX, originZ, sheetWidth, sheetHeight, canvasWidth, canvasHeight, dpr = 1, whole = false },
) {
  const k =
    (whole
      ? Math.min(canvasWidth / sheetWidth, canvasHeight / sheetHeight)
      : Math.max(canvasWidth / sheetWidth, canvasHeight / sheetHeight)) * zoom;
  const mx = clampViewCenter(cx, canvasWidth / k, originX, sheetWidth);
  const mz = clampViewCenter(cz, canvasHeight / k, originZ, sheetHeight);
  out.k = k;
  out.x0 = mx - canvasWidth / k / 2;
  out.z0 = mz - canvasHeight / k / 2;
  out.w = canvasWidth;
  out.h = canvasHeight;
  out.u = dpr;
  out.mini = false;
  return [mx, mz];
}

/**
 * Computes a map canvas's CSS and physical pixel dimensions from its container layout.
 * Stacked layouts cap height to `viewportHeight * narrowShare` (never taller than wide).
 *
 * @param {object} options
 * @param {boolean} options.stacked Whether the legend is stacked below the canvas (`flexDirection === 'column'`).
 * @param {number} options.parentWidth Parent container width in CSS pixels.
 * @param {number} options.boxWidth Map box width in CSS pixels.
 * @param {number} options.boxHeight Map box height in CSS pixels.
 * @param {number} options.viewportHeight Live viewport height in CSS pixels.
 * @param {number} [options.narrowShare=0.52] Maximum fraction of viewport height when stacked.
 * @param {number} [options.minSide=240] Minimum width and height in CSS pixels.
 * @param {number} [options.maxDpr=2] Maximum device pixel ratio.
 * @param {number} [options.devicePixelRatio=1] Current screen pixel density.
 * @returns {{ cssWidth: number, cssHeight: number, pixelWidth: number, pixelHeight: number, dpr: number }}
 */
export function fitMapDimensions({
  stacked,
  parentWidth,
  boxWidth,
  boxHeight,
  viewportHeight,
  narrowShare = 0.52,
  minSide = 240,
  maxDpr = 2,
  devicePixelRatio = 1,
}) {
  const wide = stacked ? parentWidth : boxWidth;
  const tall = stacked ? Math.min(wide, viewportHeight * narrowShare) : boxHeight;
  const cssWidth = Math.max(minSide, Math.floor(wide));
  const cssHeight = Math.max(minSide, Math.floor(tall));
  const dpr = Math.min(devicePixelRatio || 1, maxDpr);
  return {
    cssWidth,
    cssHeight,
    pixelWidth: Math.round(cssWidth * dpr),
    pixelHeight: Math.round(cssHeight * dpr),
    dpr,
  };
}

/**
 * Minimum zoom at which a square land sheet fits completely inside a canvas of `width` by `height`.
 *
 * @param {number} width Canvas width in pixels.
 * @param {number} height Canvas height in pixels.
 * @returns {number} Minimum zoom multiplier (at most 1).
 */
export function sheetMinZoom(width, height) {
  return Math.min(1, Math.min(width, height) / Math.max(width, height, 1));
}

/**
 * Maximum zoom for a land sheet of `landSize` metres, scaling down on very large lands before baked ground blurs.
 *
 * @param {number} landSize Land side length in metres.
 * @param {number} [divisor=400] Metres per zoom step.
 * @param {number} [floor=9] Minimum maximum-zoom value.
 * @returns {number} Maximum zoom multiplier.
 */
export function sheetMaxZoom(landSize, divisor = 400, floor = 9) {
  return Math.max(floor, landSize / divisor);
}

/**
 * Picks the hit circle closest to `(px, py)` within its radius plus a touch-friendly padding.
 *
 * @template {{ x: number, y: number, r: number }} T
 * @param {ReadonlyArray<T>} hits Screen-space hit circles.
 * @param {number} px Tap X in canvas pixels.
 * @param {number} py Tap Y in canvas pixels.
 * @param {number} [dpr=1] Physical pixels per CSS pixel.
 * @param {number} [padCss=8] Extra tap forgiveness in CSS pixels.
 * @returns {T | null} Closest matching hit, or null.
 */
export function pickMapHit(hits, px, py, dpr = 1, padCss = 8) {
  let best = null;
  let bestDist = 1e9;
  const pad = padCss * dpr;
  for (let i = 0; i < hits.length; i++) {
    const hit = hits[i];
    const d = Math.hypot(hit.x - px, hit.y - py);
    if (d < hit.r + pad && d < bestDist) {
      bestDist = d;
      best = hit;
    }
  }
  return best;
}

/**
 * Groups nearby screen-space items into clusters whose centroid averages their screen and world coordinates.
 *
 * @template {{ x: number, z: number }} T
 * @param {ReadonlyArray<T>} items World items to cluster.
 * @param {(x: number) => number} projectX Maps world X to canvas X.
 * @param {(z: number) => number} projectY Maps world Z to canvas Y.
 * @param {number} thresholdPx Maximum screen distance in pixels to merge into an existing cluster.
 * @returns {Array<{ x: number, y: number, wx: number, wz: number, list: T[] }>}
 */
export function clusterMapPoints(items, projectX, projectY, thresholdPx) {
  const clusters = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const x = projectX(item.x);
    const y = projectY(item.z);
    const existing = clusters.find(c => Math.hypot(c.x - x, c.y - y) < thresholdPx);
    if (existing) {
      const n = existing.list.push(item);
      existing.x += (x - existing.x) / n;
      existing.y += (y - existing.y) / n;
      existing.wx += (item.x - existing.wx) / n;
      existing.wz += (item.z - existing.wz) / n;
    } else {
      clusters.push({ x, y, wx: item.x, wz: item.z, list: [item] });
    }
  }
  return clusters;
}

/**
 * Computes the merged outer perimeter of axis-aligned square or rectangular frames as flat `[x0, y0, x1, y1, ...]`
 * line segments. Overlapping or adjacent frames within `meetTolerance` share no interior border line.
 *
 * @param {ReadonlyArray<{ x: number, y: number, side?: number, width?: number, height?: number }>} frames
 * @param {number} [meetTolerance=2] Coordinates within this distance snap into one grid line.
 * @returns {number[]} Flat list of outer boundary segments `[x0, y0, x1, y1, ...]`.
 */
export function rectUnionOutline(frames, meetTolerance = 2) {
  const snap = values => {
    const out = [];
    for (const v of [...values].sort((a, b) => a - b)) {
      if (!out.length || v - out[out.length - 1] > meetTolerance) out.push(v);
    }
    return out;
  };
  const widthOf = f => f.width ?? f.side;
  const heightOf = f => f.height ?? f.side;
  const columns = snap(frames.flatMap(f => [f.x, f.x + widthOf(f)]));
  const rows = snap(frames.flatMap(f => [f.y, f.y + heightOf(f)]));
  const inside = (x, y) =>
    frames.some(
      f =>
        x > f.x - meetTolerance && x < f.x + widthOf(f) + meetTolerance && y > f.y - meetTolerance && y < f.y + heightOf(f) + meetTolerance,
    );
  const covered = (i, j) =>
    i >= 0 &&
    j >= 0 &&
    i < columns.length - 1 &&
    j < rows.length - 1 &&
    inside((columns[i] + columns[i + 1]) / 2, (rows[j] + rows[j + 1]) / 2);
  const segments = [];
  for (let i = 0; i < columns.length; i++) {
    for (let j = 0; j < rows.length - 1; j++) {
      if (covered(i - 1, j) === covered(i, j)) continue;
      let k = j;
      while (k + 1 < rows.length - 1 && covered(i - 1, k + 1) !== covered(i, k + 1)) k++;
      segments.push(columns[i], rows[j], columns[i], rows[k + 1]);
      j = k;
    }
  }
  for (let j = 0; j < rows.length; j++) {
    for (let i = 0; i < columns.length - 1; i++) {
      if (covered(i, j - 1) === covered(i, j)) continue;
      let k = i;
      while (k + 1 < columns.length - 1 && covered(k + 1, j - 1) !== covered(k + 1, j)) k++;
      segments.push(columns[i], rows[j], columns[k + 1], rows[j]);
      i = k;
    }
  }
  return segments;
}

/**
 * The strips between rectangles that meet across a gap no wider than `meetTolerance`: `rectUnionOutline` joins such rectangles,
 * and a fill of them alone would leave the gap as a seam.
 * @param {{ x: number, y: number, side?: number, width?: number, height?: number }[]} frames
 * @param {number} [meetTolerance=2]
 * @returns {[number, number, number, number][]} Each strip's `x0, y0, x1, y1`.
 */
export function rectUnionGaps(frames, meetTolerance = 2) {
  const gaps = [],
    right = f => f.x + (f.width ?? f.side),
    bottom = f => f.y + (f.height ?? f.side),
    // the span two rectangles share along one axis, or the gap between them where they do not meet on it
    span = (a0, a1, b0, b1) => (a0 < b1 && b0 < a1 ? [Math.max(a0, b0), Math.min(a1, b1)] : [Math.min(a1, b1), Math.max(a0, b0)]),
    near = (a0, a1, b0, b1) => a0 <= b1 + meetTolerance && b0 <= a1 + meetTolerance;
  for (let i = 0; i < frames.length; i++)
    for (let j = i + 1; j < frames.length; j++) {
      const a = frames[i],
        frame = frames[j];
      if (!near(a.x, right(a), frame.x, right(frame)) || !near(a.y, bottom(a), frame.y, bottom(frame))) continue;
      const [x0, x1] = span(a.x, right(a), frame.x, right(frame)),
        [y0, y1] = span(a.y, bottom(a), frame.y, bottom(frame));
      if (x1 > x0 && y1 > y0) gaps.push([x0, y0, x1, y1]);
    }
  return gaps;
}
