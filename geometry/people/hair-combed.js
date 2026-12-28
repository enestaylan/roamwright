/**
 * Hair combed to one surface: over from a parting, and up off the brow at the front, where it ends in one swept edge. How high it stands
 * at a place, how far a place is brushed up at all, and the bands of light and dark that run along the combing.
 *
 * @level part
 * @module
 */
import { cross, unitInPlace } from '../../math/numbers/vectors.js';
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { headNear } from './head-near.js';
import { scalp } from './hair-cuts.js';

const KEPT = 0.55, // how much of its hair a place still has where a lock may lie that comes from above it
  BROW_FROM = 30, // how far forward on the head its front edge begins (millimetres before the ears)
  EDGE_NEAR = 16, // how near its line a lock is turned to run along it,
  WHOLE = 32, // and how long a lock is that comes up to the whole height
  THINNED = 0.7, // how thick hair stands at least along that edge where a lock may still end,
  EVEN = 1.05, // how high it stands all over, of the height its cut has: no lower over the corners of the brow
  HIGHEST = [-40, 50], // from how far back on the head on it is brushed up, and where wholly (millimetres before the ears)
  BESIDE = [0.94, 2, 10], // how high it stands close beside the parting, of that, and between what distances from it it comes to all of it (millimetres)
  EDGE_HIGH = 0.4, // how high it stands at its very edge, of its height behind that: higher, and it would stand out before the brow
  BANDS = [0.34, 0.83], // how near each other the bands lie that run along the combing (radians to a millimetre), broad and narrow ones,
  BAND_DEEP = [0.16, 0.12]; //   and how much lighter and darker they are

// How far beside the parting it is brushed up (`past`: millimetres from it), and lies down again over the far temple.
const over = past => sstep(-34, 26, past) * lerp(1, 0.55, sstep(98, 124, past));

/**
 * How far the hair of a place is brushed up off the brow: all along the front from the parting on, less toward the crown.
 *
 * @param {object} cut The cut (hair-cuts.js), whose `part` it is combed from.
 * @param {number[]} place `[x, y, z]`, millimetres of the sculpted head.
 * @returns {number} 0 to 1.
 */
const brushedUp = ({ part }, [x, y, z]) =>
  sstep(...HIGHEST, z) * sstep(40, 60, y) * (part === undefined ? sstep(62, 40, Math.abs(x)) : over(part < 0 ? x - part : part - x));

/**
 * The surface such hair is combed to.
 *
 * @param {{ quiff: number, volume?: number }} look
 * @param {object} cut
 * @returns {function(number, number): function(number[]): number} By how deep under it a lock lies (1 on it) and how much of it the lock's
 *   length allows: how far off the skin that is at a place, millimetres.
 */
const surfaceOf = (look, cut) => (layer, may) => place =>
  layer *
  may *
  (EVEN * cut.full * (look.volume ?? 1) + look.quiff * brushedUp(cut, place)) *
  (cut.part === undefined ? 1 : lerp(BESIDE[0], 1, sstep(BESIDE[1], BESIDE[2], Math.abs(place[0] - cut.part)))) *
  lerp(EDGE_HIGH, 1, sstep(0.1, 1, scalp(place[0], place[1], place[2], cut)));

/**
 * How much of the height of such hair a lock comes up to by its length: beside clipped sides it falls in a curve and not in a step.
 *
 * @param {number} long Millimetres.
 * @returns {number} 0 to 1.
 */
const comesUp = long => 1 - (1 - Math.min(1, long / WHOLE)) ** 2;

/**
 * The way such hair is combed: as the cut's, but along its front edge and never out over it, for the ends that came to lie there would hang
 * before the brow.
 *
 * @param {object} cut
 * @returns {function(number[], number[]): void} Writes the way at a place, as the cut's own `flow`.
 */
const alongEdge = cut => (place, out) => {
  const [x, y, z] = place;
  cut.flow(place, out);
  const near = sstep(BROW_FROM, 50, z) * (1 - scalp(x, y - EDGE_NEAR, z, cut));
  out[1] = lerp(out[1], Math.max(out[1], 0.35 * Math.hypot(out[0], out[2])), near);
};

/**
 * How light a lock is among the others by where it lies across the way it is combed: neighbours alike, so that bands run along the combing.
 *
 * @param {object} cut
 * @param {number[]} root
 * @returns {number} About 1.
 */
function bandOf(cut, root) {
  const [out, way] = [
    [0, 0, 0],
    [0, 0, 0],
  ];
  headNear.gradient(root[0], root[1], root[2], out);
  cut.flow(root, way);
  const across = unitInPlace(cross(out, way)),
    line = across[0] * root[0] + across[1] * root[1] + across[2] * root[2];
  return 1 + BAND_DEEP[0] * Math.sin(line * BANDS[0]) + BAND_DEEP[1] * Math.sin(line * BANDS[1] + 1.7);
}

/**
 * Cuts a lock off where it comes to hang over clipped hair, as a barber does: whoever wears a fade has no long hair lying on it.
 *
 * @param {{ points: number[][], outs: number[][] }} path A lock as it was laid (hair-ribbon.js); it is made shorter itself.
 * @param {object} cut The cut.
 * @param {Function} [cut.faded] How much of its hair a clipper left a place, 0 to 1 (hair-choice.js).
 */
function trimmed(path, cut) {
  const { faded } = cut;
  if (!faded) return;
  const { points } = path,
    thick = points.map(p => (p[2] > BROW_FROM ? scalp(p[0], p[1], p[2], cut) : 1)),
    // nor does any go out over the line it grows from, onto the brow
    last = points.findIndex((p, i) => i > 1 && (faded(p[0], p[1], p[2]) < KEPT || thick[i] < Math.min(THINNED, thick[i - 1])));
  if (last < 0) return;
  path.points.length = last + 1;
  path.outs.length = last + 1;
}

export { alongEdge, bandOf, brushedUp, comesUp, surfaceOf, trimmed };
