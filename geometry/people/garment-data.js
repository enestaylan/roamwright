/**
 * Hung garments (garment-sew.js) and the body's meshes they are cut from (body-net.js) as text, so that a world can have them made
 * when it is built and nobody waits while cloth falls: a garment is where each of its points came to rest beside where it was cut,
 * told apart from the points about it, which moved much as it did.
 *
 * @level part
 * @module
 */
import { neighboursOf } from './cloth-drape.js';
import { numbersAsText, textAsNumbers } from '../meshes/number-text.js';

const PER_METRE = 8192, // the fineness places are kept to
  FACING = 1000; // and the ways out

// Goes over the points of a mesh in order, giving each what those before it that lie beside it have come to, on the middle.
function fromNeighbours({ index, count, wide }, visit) {
  const { begin, next } = neighboursOf(index, count),
    guess = new Float64Array(wide);
  for (let i = 0; i < count; i++) {
    let beside = 0;
    guess.fill(0);
    for (let n = begin[i]; n < begin[i + 1]; n++) {
      if (next[n] >= i) continue;
      beside++;
      visit.add(next[n], guess);
    }
    visit.point(
      i,
      guess.map(v => Math.round(beside ? v / beside : 0)),
    );
  }
}

/**
 * A garment written down as text, in whole numbers each told apart from the one before it: for garments made once ahead of time and
 * kept with the page.
 *
 * @param {{ at: Float64Array, start: Float64Array, index: Uint32Array }} hung The garment as it hangs, as it was cut, and its
 *   triangles.
 * @returns {string} The text, read back by `hungFrom` of `geometry/people/garment-sew.js`.
 */
function garmentAsText({ at, start, index }) {
  const moved = Int32Array.from(at, (v, i) => Math.round((v - start[i]) * PER_METRE)),
    apart = new Int32Array(moved.length);
  fromNeighbours(
    { index, count: at.length / 3, wide: 3 },
    {
      add: (q, guess) => guess.forEach((_, k) => (guess[k] += moved[q * 3 + k])),
      point: (i, guess) => guess.forEach((v, k) => (apart[i * 3 + k] = moved[i * 3 + k] - v)),
    },
  );
  return numbersAsText(apart);
}

/**
 * @param {string} text - garmentAsText's.
 * @param {{ start: Float64Array, index: Uint32Array }} pieces - The same garment cut and not yet hung.
 * @returns {?Float64Array} Where its points came to rest; null if it was cut in another number of them.
 */
function garmentFromText(text, { start, index }) {
  if (text.length !== start.length) return null;
  const moved = textAsNumbers(text);
  fromNeighbours(
    { index, count: start.length / 3, wide: 3 },
    {
      add: (q, guess) => guess.forEach((_, k) => (guess[k] += moved[q * 3 + k])),
      point: (i, guess) => guess.forEach((v, k) => (moved[i * 3 + k] += v)),
    },
  );
  return Float64Array.from(start, (v, i) => v + moved[i] / PER_METRE);
}

/**
 * Numbers in groups of n, each told apart from the one before it, as text; and read back.
 *
 * @param {ArrayLike<number>} values Whole numbers.
 */
const apartBy = (values, n) => numbersAsText(Int32Array.from(values, (v, i) => v - (values[i - n] ?? 0)));
/**
 * Numbers written down as steps from one to the next, read back.
 *
 * @param {string} text The text ({@link apartBy}).
 * @param {number} n How many go together: each is told apart from the one `n` before it.
 * @returns {Int32Array} The numbers.
 */
const summed = (text, n) => {
  const out = textAsNumbers(text);
  for (let i = n; i < out.length; i++) out[i] += out[i - n];
  return out;
};

/**
 * The half of a body's mesh that is made (body-net.js): `middle` marks its points in the middle plane, which the other half shares.
 *
 * @param {object} o
 * @param {ArrayLike<number>} o.position The points, three numbers each.
 * @param {ArrayLike<number>} o.normal The unit ways out there.
 * @param {ArrayLike<number>} o.index The triangles.
 * @returns {object} The texts, for {@link netFromText}.
 */
const netAsText = ({ position, normal, index, middle }) => ({
  index: apartBy(Int32Array.from(index), 3),
  position: apartBy(
    Int32Array.from(position, v => Math.round(v * PER_METRE)),
    3,
  ),
  normal: apartBy(
    Int32Array.from(normal, v => Math.round(v * FACING)),
    3,
  ),
  middle: apartBy(Int32Array.from([...middle.keys()].filter(i => middle[i])), 1),
});
/**
 * A body's mesh read back from the text it was written down as.
 *
 * @param {object} text What {@link netAsText} gave.
 * @param {ArrayLike<number>} text.index The triangles.
 * @param {ArrayLike<number>} text.position The points, three numbers each.
 * @param {ArrayLike<number>} text.normal The unit ways out there.
 * @param {ArrayLike<number>} text.middle Which of them lie in the middle plane.
 * @returns {{ position: Float64Array, normal: Float64Array, index: Uint32Array, middle: ArrayLike<number> }} The mesh.
 */
function netFromText({ index, position, normal, middle }) {
  const at = Float64Array.from(summed(position, 3), v => v / PER_METRE),
    shared = new Uint8Array(at.length / 3);
  for (const i of summed(middle, 1)) shared[i] = 1;
  return {
    position: at,
    normal: Float64Array.from(summed(normal, 3), v => v / FACING),
    index: Uint32Array.from(summed(index, 3)),
    middle: shared,
  };
}

const told = new Map(); // what a world has had made ahead, by name

/**
 * Gives garments and meshes made ahead, as text by their names (garment-fit.js garmentName, body-net.js netName).
 *
 * @param {Record<string, string>} texts The texts by name.
 */
function keepMade(texts) {
  for (const [name, text] of Object.entries(texts)) told.set(name, text);
}
/**
 * The text of one, if it was given.
 *
 * @param {string} name Its name.
 */
const madeAhead = name => told.get(name);

export { apartBy, garmentAsText, garmentFromText, keepMade, madeAhead, netAsText, netFromText, summed };
