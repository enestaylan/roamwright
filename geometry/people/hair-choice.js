/**
 * Which hair somebody has: the cut and the beard their look asks for, a parting of their own, how long it is, how a barber clipped its sides and
 * which side it is combed over to.
 *
 * ```js
 * import { cutOf } from 'roamwright/geometry/people/hair-choice.js';
 * import { createPerson } from 'roamwright/rendering/people/person.js';
 *
 * const wearing = hair => scene.add(createPerson({ person: { hair } }).group);
 * wearing({ cut: 'combed', combed: 'left', fade: { from: 98, to: -6, sides: 9 }, quiff: 7 }); // brushed up and over, the sides clipped
 * wearing({ cut: 'combed', combed: 'right', hairline: { temples: 6 } }); // flat to the other side, all of one length
 * wearing({ cut: 'curly', fade: { from: 60, to: 5, least: 0.5 }, hairline: { square: 1, edge: 4 } }); // curls over a high fade, lined with a blade
 * cutOf({ cut: 'short', fade: { from: 60, to: 5 } }).long(76, 10, -20); // how long it is over the ear, millimetres, for a cap to sit on
 * ```
 *
 * @level part
 * @need a haircut with clipped sides, a parting and a front line of one's own
 * @module
 */

import { lerp, sstep } from '../../math/numbers/scalar.js';
import { BEARDS, CUTS, MOUSTACHES, hairlineAt } from './hair-cuts.js';

const SQUARED = { high: 73, corner: [46, 54] }, // how high a squared hairline runs across the brow (millimetres), and between which bearings it turns down (degrees)
  STEP_DOWN = 34, // over how much the hair of the top comes down to that of clipped sides (millimetres),
  CLIPPED = 0.92, //   and how much of its hair's shade the skin there has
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
  if (!cut) return cut;
  if (!(back || own)) return turnedOver(look, cut);
  const line = cut.line;
  return turnedOver(look, {
    ...cut,
    ...(own?.edge && { edge: own.edge }),
    ...(own?.square && { ragged: (cut.edge ? 0.33 : 1) * (1 - own.square) }),
    line: at =>
      (line?.(at) ?? 0) +
      back * (11 + 10 * Math.exp(-(((Math.abs(at) - 32) / 13) ** 2))) * sstep(62, 48, Math.abs(at)) +
      (own ? ownLine(own, at) : 0),
  });
}

// Cuts are written as combed over to the left of the head as it is built, and a right-handed figure is drawn as the mirror image of what is built.
function turnedOver({ combed, mirrored = false }, cut) {
  if (!combed || cut.part === undefined || (combed === 'right') === mirrored) return cut;
  const turned = { ...cut, part: -cut.part };
  for (const name of ['long', 'swells', 'faded']) if (cut[name]) turned[name] = (x, y, z) => cut[name](-x, y, z);
  turned.flow = ([x, y, z], out) => {
    cut.flow([-x, y, z], out);
    out[0] = -out[0];
  };
  return turned;
}

/**
 * Hair cut shorter and shorter down the sides and the back, as a clipper does it.
 * @typedef {object} Fade
 * @property {number} [from=58] The height over the pupils down to which the hair keeps its length (millimetres).
 * @property {number} [to=2] Where it has come down to its shortest.
 * @property {number} [least=0.8] How long it is there, millimetres: under 1 the skin shows.
 * @property {number} [bend=1.6] How soon it grows short: 1 evenly, more the sooner.
 * @property {number} [sides] How long the sides are clipped above the fade, millimetres: the hair of the top comes down to that at once, and thins out from there; without it the one
 *   goes over into the other all the way down.
 * @property {number} [over=34] How much lower the hair of the top lies on the side it is combed over to, with `sides`: near 0 that side is clipped as high as the other.
 * @property {number} [behind=0] How much lower than at the sides it lies at the back of the head.
 * @property {number} [topBehind=behind] The same of where the hair of the top ends, with `sides`: less, and the back is clipped higher up.
 */
/**
 * What a cut becomes with a fade.
 *
 * @param {object} cut A row like those of hair-cuts.js.
 * @param {Fade} fade
 * @returns {{ long: Function, faded: Function, least: number }} What the row has instead: `long` by the height, and `faded`, how much of a place's hair is left, which its skin is shaded by.
 */
function faded(cut, fade) {
  const { from = 58, to = 2, least = 0.8, bend = 1.6, behind = 0, topBehind = behind, over = STEP_DOWN, sides } = fade,
    // before the temple the hair of the front goes over into the side
    left = (y, z) => sstep(to, from, y + behind * sstep(0, -70, z)) ** bend;
  if (sides) {
    const edge = from - STEP_DOWN,
      low = (y, z) => sstep(to, edge, y + behind * sstep(0, -70, z)) ** bend,
      // where the hair is parted, all beyond the parting is clipped
      // (on the side it is combed over to, the hair of the top lies down farther)
      high = (x, y, z) =>
        sstep(
          cut.part === undefined ? edge : edge - over * Math.max(sstep(-10, 40, x), sstep(10, -60, z)),
          from,
          y + topBehind * sstep(0, -70, z),
        ) * (cut.part === undefined ? 1 : sstep(cut.part, cut.part + 14, x));
    return {
      long: (x, y, z) => lerp(lerp(least, sides, low(y, z)), cut.long(x, y, z), high(x, y, z)),
      faded: (x, y, z) => lerp(CLIPPED * low(y, z), 1, high(x, y, z)),
      least,
    };
  }
  return {
    long: (x, y, z) => lerp(least, cut.long(x, y, z), left(y, z)),
    faded: (x, y, z) => left(y, z),
    least,
  };
}

/**
 * The moustache a person wears.
 * @param {object} look The person's look.
 * @returns {object | null} Its row (moustache.js, Moustache); none for one without.
 */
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

export { beardOf, cutOf, faded, moustacheOf, shortnessOf };
