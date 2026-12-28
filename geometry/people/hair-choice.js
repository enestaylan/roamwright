/**
 * Which hair somebody has: the cut and the beard their look asks for, a parting of their own, and how long it is.
 *
 * @level part
 * @module
 */

import { lerp, sstep } from '../../math/numbers/scalar.js';
import { BEARDS, CUTS, MOUSTACHES, hairlineAt } from './hair-cuts.js';

const SQUARED = { high: 73, corner: [46, 54] }, // how high a squared hairline runs across the brow (millimetres), and between which bearings it turns down (degrees)
  TOP = [0, 90, 0], // the place whose hair tells how long a head's is,
  SHORT_TO = [45, 90]; //   and between which lengths there it passes from short to long (millimetres)

// How much higher one's own hairline runs than the common one at a bearing from the front (degrees): its peak in the middle and its corners
// over the temples higher or lower, the whole a little askew, and nowhere a drawn line.
// (`square`: how straight it runs across the brow and how sharply it turns down at the corners, as a barber lines it.)
function ownLine({ peak = 0, temples = 0, lean = 0, phase = 0, square = 0 }, at) {
  const front = sstep(66, 46, Math.abs(at)),
    side = Math.abs(at),
    lined = square * (SQUARED.high - hairlineAt(at)) * sstep(SQUARED.corner[1], SQUARED.corner[0], side);
  if (square >= 1) return lined + front * (peak + temples * Math.exp(-(((side - 40) / 12) ** 2)) + lean * at);
  return (
    lined +
    front *
      (peak * Math.exp(-((at / 13) ** 2)) +
        temples * Math.exp(-(((Math.abs(at) - 33) / 12) ** 2)) +
        lean * at +
        (1 - square) * (2 * Math.sin(at * 0.17 + phase) + 1.3 * Math.sin(at * 0.41 + 2.3 * phase)))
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
  const worn = CUTS[look.cut] ?? (typeof look.cut === 'object' ? look.cut : null),
    cut = worn && look.fade ? { ...worn, ...faded(worn, look.fade) } : worn,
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
 * Hair cut shorter and shorter down the sides and the back, as a clipper does it.
 * @typedef {object} Fade
 * @property {number} [from=58] The height over the pupils down to which the hair keeps its length (millimetres).
 * @property {number} [to=2] Where it has come down to its shortest.
 * @property {number} [least=0.8] How long it is there, millimetres: under 1 the skin shows.
 * @property {number} [bend=1.6] How soon it grows short: 1 evenly, more the sooner.
 * @property {number} [behind=0] How much lower than at the sides it lies at the back of the head.
 */
// What a cut becomes with a fade: `long` by the height, and `faded`, how much of a place's hair is left, which its skin is shaded by.
function faded(cut, fade) {
  const { from = 58, to = 2, least = 0.8, bend = 1.6, behind = 0 } = fade,
    // before the temple the hair of the front goes over into the side
    left = (y, z) => sstep(to, from, y + behind * sstep(0, -70, z)) ** bend;
  return {
    long: (x, y, z) => lerp(least, cut.long(x, y, z), left(y, z)),
    faded: (y, z) => left(y, z),
    least,
  };
}

/** The moustache a person wears: its row (facial-hair.js), none for one without. */
const moustacheOf = ({ moustache: kind }) => MOUSTACHES[kind] ?? (typeof kind === 'object' ? kind : null);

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

export { beardOf, cutOf, moustacheOf, shortnessOf };
