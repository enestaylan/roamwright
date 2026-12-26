/**
 * Which hair somebody has: the cut and the beard their look asks for, a parting of their own, and how long it is.
 *
 * @level matter
 * @module
 */

import { sstep } from '../../math/numbers/scalar.js';
import { BEARDS, CUTS } from './hair-cuts.js';

const TOP = [0, 90, 0], // the place whose hair tells how long a head's is,
  SHORT_TO = [45, 90]; //   and between which lengths there it passes from short to long (millimetres)

// How much higher one's own hairline runs than the common one at a bearing from the front (degrees): its peak in the middle and its corners
// over the temples higher or lower, the whole a little askew, and nowhere a drawn line.
function ownLine({ peak = 0, temples = 0, lean = 0, phase = 0 }, at) {
  const front = sstep(66, 46, Math.abs(at));
  return (
    front *
    (peak * Math.exp(-((at / 13) ** 2)) +
      temples * Math.exp(-(((Math.abs(at) - 33) / 12) ** 2)) +
      lean * at +
      2 * Math.sin(at * 0.17 + phase) +
      1.3 * Math.sin(at * 0.41 + 2.3 * phase))
  );
}

/**
 * The cut a person wears, with their own hairline: `recede` draws it back, most at the temples (1: a man well past his youth), and
 * `hairline` is how it runs besides, for no two run alike, nor the two halves of one.
 *
 * @param {object} look The person's look.
 * @returns {object | null} The cut; null for a bald head.
 */
function cutOf(look) {
  const cut = CUTS[look.cut] ?? (typeof look.cut === 'object' ? look.cut : null),
    back = look.recede ?? 0,
    own = look.hairline;
  if (!cut || !(back || own)) return cut;
  const line = cut.line;
  return {
    ...cut,
    line: at =>
      (line?.(at) ?? 0) +
      back * (11 + 10 * Math.exp(-(((Math.abs(at) - 32) / 13) ** 2))) * sstep(62, 48, Math.abs(at)) +
      (own ? ownLine(own, at) : 0),
  };
}

/**
 * The beard a person wears.
 * @param {HairLook} look
 * @returns {object | null} Its row; none for one without a beard.
 */
const beardOf = ({ beard: kind }) => BEARDS[kind] ?? (typeof kind === 'object' ? kind : null);

/**
 * How short the hair is that a head shows from farther off, by which its locks are drawn there (rendering/materials/living-surface.js).
 * @param {HairLook} look
 * @returns {number} 1 for cropped and short hair, or a short beard alone, down to 0 for hair that falls.
 */
function shortnessOf(look) {
  const cut = cutOf(look),
    kind = beardOf(look),
    long = cut ? cut.long(...TOP) * (look.length ?? 1) : (kind?.long ?? 0) * (look.beardLength ?? 1);
  return sstep(SHORT_TO[1], SHORT_TO[0], long);
}

export { beardOf, cutOf, shortnessOf };
