/**
 * A picture painted as outlined shapes: ellipses, limbs and polygons, each a flat colour with a dark line round it and smoothed
 * edges, laid one over another as a tile painter or a sign painter works. Worker-safe: numbers in, bytes out.
 *
 * ```js
 * const sheet = createOutlinedPainting({ width: 64, height: 64 });
 * sheet.ellipse(32, 32, 12, 8, { colour: [180, 60, 40] });
 * const { pixels } = sheet;
 * ```
 *
 * @level matter
 * @need to paint simple figures with a dark outline into a texture, off the page
 * @module
 */
import { clamp } from '../numbers/scalar.js';

/**
 * Opens a sheet to paint on. All measures are pixels; y counts down from the top of the band being painted.
 *
 * @param {object} sheet
 * @param {number} sheet.width Pixels across.
 * @param {number} sheet.height Pixels down.
 * @param {number} [sheet.line=1.7] How thick the outline is where a shape does not say.
 * @param {number[]} [sheet.ink=[38, 26, 18]] The outline's colour, sRGB 0 to 255, as every colour here.
 * @returns {{ width: number, height: number, ink: number[], pixels: Uint8ClampedArray, band: Function, ellipse: Function,
 * limb: Function, polygon: Function }} `pixels` holds the sheet, three bytes a pixel, row by row from the top.
 *
 * `band(top, height, ground)`: goes on painting in a band of the sheet, first filled with `ground(x, y)`, a colour for each pixel
 * of it, if given. Nothing painted after leaves the band. It begins as the whole sheet.
 *
 * `ellipse(cx, cy, rx, ry, { colour, line })`: a disc of two radii.
 *
 * `limb([ax, ay, ra], [bx, by, rb], { colour, line })`: a rounded bar from a to b, its half-width going from `ra` to `rb`.
 *
 * `polygon(corners, { colour, line })`: a convex shape, its corners `[x, y, x, y, ...]` in either winding.
 *
 * A `line` of 0 leaves a shape without its outline.
 */
export function createOutlinedPainting({ width, height, line: outline = 1.7, ink = [38, 26, 18] }) {
  const pixels = new Uint8ClampedArray(width * height * 3);
  let top = 0,
    high = height;

  function band(from, tall, ground) {
    top = from;
    high = tall;
    if (!ground) return;
    for (let y = 0; y < high; y++)
      for (let x = 0, i = (top + y) * width * 3; x < width; x++, i += 3) {
        const colour = ground(x, y);
        for (let channel = 0; channel < 3; channel++) pixels[i + channel] = colour[channel];
      }
  }

  function blend(i, colour, share) {
    for (let channel = 0; channel < 3; channel++) pixels[i + channel] += (colour[channel] - pixels[i + channel]) * share;
  }

  // Paints a shape given as a signed distance, negative inside it, over the box [x0, y0, x1, y1] that holds it.
  function shape([x0, y0, x1, y1], distance, { colour, line = outline }) {
    const firstRow = Math.max(0, Math.floor(y0 - line - 1)),
      lastRow = Math.min(high - 1, Math.ceil(y1 + line + 1)),
      first = Math.max(0, Math.floor(x0 - line - 1)),
      last = Math.min(width - 1, Math.ceil(x1 + line + 1));
    for (let y = firstRow; y <= lastRow; y++)
      for (let x = first, i = ((top + y) * width + first) * 3; x <= last; x++, i += 3) {
        const away = distance(x + 0.5, y + 0.5);
        if (away > line + 0.5) continue;
        if (line > 0) blend(i, ink, clamp(line + 0.5 - away, 0, 1));
        blend(i, colour, clamp(0.5 - away, 0, 1));
      }
  }

  function ellipse(cx, cy, rx, ry, paint) {
    const away = (x, y) => (Math.hypot((x - cx) / rx, (y - cy) / ry) - 1) * Math.min(rx, ry);
    shape([cx - rx, cy - ry, cx + rx, cy + ry], away, paint);
  }

  function limb([ax, ay, ra], [bx, by, rb], paint) {
    const dx = bx - ax,
      dy = by - ay,
      squared = dx * dx + dy * dy || 1,
      reach = Math.max(ra, rb),
      box = [Math.min(ax, bx) - reach, Math.min(ay, by) - reach, Math.max(ax, bx) + reach, Math.max(ay, by) + reach];
    const away = (x, y) => {
      const share = clamp(((x - ax) * dx + (y - ay) * dy) / squared, 0, 1);
      return Math.hypot(x - ax - dx * share, y - ay - dy * share) - (ra + (rb - ra) * share);
    };
    shape(box, away, paint);
  }

  function polygon(corners, paint) {
    const edges = [],
      box = [1e9, 1e9, -1e9, -1e9];
    let area = 0;
    for (let i = 0; i < corners.length; i += 2) {
      const j = (i + 2) % corners.length,
        [x, y, nextX, nextY] = [corners[i], corners[i + 1], corners[j], corners[j + 1]];
      box[0] = Math.min(box[0], x);
      box[1] = Math.min(box[1], y);
      box[2] = Math.max(box[2], x);
      box[3] = Math.max(box[3], y);
      area += x * nextY - nextX * y;
      edges.push({ x, y, alongX: nextX - x, alongY: nextY - y, length: Math.hypot(nextX - x, nextY - y) || 1 });
    }
    const winding = area > 0 ? 1 : -1;
    const away = (x, y) => {
      let most = -1e9;
      for (const edge of edges) most = Math.max(most, (winding * ((x - edge.x) * edge.alongY - (y - edge.y) * edge.alongX)) / edge.length);
      return most;
    };
    shape(box, away, paint);
  }

  return { width, height, ink, pixels, band, ellipse, limb, polygon };
}
