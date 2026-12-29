/**
 * How a garment opens before: a gap that closes downward, in the middle or, as a shirt's does, under the strip its buttonholes are in.
 *
 * @level part
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';

const BENEATH = 0.03, // metres past the strip's edge that are still told as less than 0 where the other side lies beneath it, for the line of it to be drawn between the cloth's points
  EVER = 9;

/**
 * Half the opening at a height.
 * @param {number[][]} open [height, half the opening] from the neck down, metres.
 * @returns {(y: number) => number} Of a height, metres: half the opening there, under 0 where it is shut.
 */
const gapOf = open => y => {
  let i = 1;
  while (i < open.length - 1 && open[i][0] > y) i++;
  const [y0, a] = open[i - 1],
    [y1, b] = open[i];
  return lerp(a, b, Math.min(1, Math.max(0, (y0 - y) / (y0 - y1))));
};

/**
 * Where a garment that is open before is closed from.
 * @param {number[][]} open As `gapOf` takes it.
 * @returns {number} The height, metres.
 */
const shutAt = open => open.find(([, half]) => half <= 0.002)[0];

/**
 * An opening whose foot lies beside the middle: the one side's strip runs from the hem to the neck in one line and lies over the other side below.
 *
 * @param {number[][]} open [height, half the opening] from the neck down.
 * @param {number} lap How far to the wearer's right of the middle the edge of the strip lies, metres: half its breadth.
 * @returns {{ outside: function(number, number): number, strip: function(number, number): number }} Of a place across and up, metres: `outside` how far it lies
 *   beside the gap (less than 0 in it), and `strip` how far in from the edge of its side; below the gap that is the strip's edge, and what lies beside it there is less than 0.
 */
function lappedOpening(open, lap) {
  const gap = gapOf(open),
    foot = shutAt(open),
    widest = open[0][1],
    edges = y => {
      const half = Math.max(0, gap(y)),
        aside = lap * (1 - Math.min(1, half / widest));
      return [aside + half, aside - half]; // (their right is where x is more than 0)
    };
  return {
    outside(x, y) {
      if (y < foot) return Infinity;
      const [right, left] = edges(y);
      return Math.max(x - right, left - x);
    },
    strip(x, y) {
      const [right, left] = edges(y);
      if (y < foot) return lap - x > -BENEATH ? lap - x : EVER;
      return x < (left + right) / 2 ? Math.max(0, left - x) : Math.max(0, x - right);
    },
  };
}

export { gapOf, lappedOpening, shutAt };
