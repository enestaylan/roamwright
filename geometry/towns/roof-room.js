/**
 * Where on a flat roof something may stand: off its edges, on a roof of any outline. Worker-safe.
 *
 * @level matter
 * @module
 */
import { cleanOutline, convexParts } from '../../math/plane/polygon-cut.js';
import { insetPolygon, polygonArea } from '../../math/plane/polygon.js';

/**
 * The part of a roof that lies so far within its edges. An outline with a short side or a notch has no such part as a whole: then it is the largest of those of its pieces.
 *
 * @param {number[][]} outline The roof's, `[x, z]` points in metres, counter-clockwise seen from above.
 * @param {number} keep How far from its edges, metres.
 * @returns {number[][] | null} The part's outline; null for a roof too narrow for it.
 */
export function roomOn(outline, keep) {
  const whole = insetPolygon(outline, keep);
  if (whole) return whole;
  let best = null,
    most = 0;
  // by less and less where the sides are short
  for (const piece of convexParts(cleanOutline(outline))) {
    const inner = insetPolygon(piece, keep) ?? insetPolygon(withoutShortSides(piece, keep * 1.6), keep),
      area = inner ? Math.abs(polygonArea(inner)) : 0;
    if (area > most) [best, most] = [inner, area];
  }
  return best;
}

// The same piece with the corners of its short sides left out: it lies within the piece, for that bulges everywhere.
function withoutShortSides(piece, least) {
  let kept = piece;
  while (kept.length > 3) {
    const at = kept.findIndex(([x, z], i) => {
      const [nextX, nextZ] = kept[(i + 1) % kept.length];
      return Math.hypot(nextX - x, nextZ - z) < least;
    });
    if (at < 0) return kept;
    kept = kept.filter((_, i) => i !== at);
  }
  return kept;
}
