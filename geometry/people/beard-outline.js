/**
 * The outline of a long beard: where a lock ends that springs from a place of the jaw, by a few numbers. The hairs of one that is seen near by are laid to it (facial-hair.js),
 * the closed body it is from afar is hung in it (far-beard.js), and a moustache lies on its face (moustache.js).
 *
 * Millimetres of the sculpted head, as head-form.js.
 *
 * ```js
 * import { beardOutline } from 'roamwright/geometry/people/beard-outline.js';
 * import { createHair } from 'roamwright/rendering/people/hair.js';
 *
 * // a spade: short at the cheeks, long on the chin, cut nearly straight below
 * const shape = { cheek: 6, jaw: 40, narrow: 0.8, round: 4 };
 * createHair({ beardCut: { parts: {}, long: 90, full: 10, bend: 0.75, lift: 0.7, shape }, moustacheCut: 'handlebar' });
 * beardOutline(90, shape).low; // how far under the eyes such a beard ends (millimetres), for a chain or a collar worn below it
 * ```
 *
 * @level part
 * @need a long beard with an outline of my own, or a moustache over it
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

/** Half the breadth between the angles of the jaw, over which a beard is as broad as the face (millimetres). */
const HALF = 58;

const CHIN = -118, // the underside of the chin,
  JAW = -92, //   the height the edge of the jaw runs at beside it,
  FRONT = 88, //   and how far forward the chin stands
  BEHIND = [-4, 54], // from how far back on the jaw a lock belongs to the side of the beard, to where it belongs to its front
  BESIDE_EAR = [30, 2]; // and to what hangs before the ear, where one sees it from behind (BeardShape, `behind`)

/**
 * The form of a long beard, in millimetres on a grown head.
 * @typedef {object} BeardShape
 * @property {number} [cheek=13] How long the hair is on the cheek.
 * @property {number} [cheeks=1] How closely it stands there, of the beard's own thickness: well under 1 the skin shows through.
 * @property {number} [begins=-34] The height, under the pupils, at which it begins to grow long: near -34 it is full from the cheek down, near -75 its mass begins at the jaw.
 * @property {number} [jaw=44] How far it hangs below the edge of the jaw at the sides.
 * @property {number} [swell=1.1] How broad it is below the jaw, of the breadth of the jaw.
 * @property {number} [narrow=0.62] How broad its end is, of the breadth of the jaw.
 * @property {number} [round=2.6] How broad and flat its end is: 1 a point, 2 round, 4 cut nearly straight.
 * @property {number} [forward=16] How far it goes forward of the chin before it falls.
 * @property {number} [tuck=0.35] How far its end goes back to the chest again, of `forward`.
 * @property {number[]} [behind] What grows before the ear, seen from behind: how broad it hangs, of the breadth it springs at, and how far below the edge of the jaw. Without it
 *   it goes with `swell` and `jaw`; near `[0.95, 25]` it closes on the neck.
 * @property {number} [close=0] How far its hairs turn in to the middle at their ends, 0 to 1: a combed beard closes into one rounded end, and near 0 they hang side by side.
 * @property {number} [trimmed=0] The share of its long locks whose hairs were trimmed to one length and end nearly together: near 1 its end is a dense edge, near 0 it frays out.
 * @property {number} [soft=0] How unevenly long its hairs are, 0 to 1: at 0 most end at its outline, near 1 it thins out toward a soft round end.
 * @property {number} [deep=52] How thick it is from front to back.
 * @property {number} [dense=1] How closely its locks stand.
 * @property {number} [wave=1] How far they wind.
 * @property {number} [dry=1] How far their ends go astray from each other, and how many of them open: near 0 it is groomed, and its tips close to one line.
 * @property {number} [fluff=0] How far fine hairs stand out beside the corners of the jaw (millimetres).
 * @property {number} [strays=220] Single hairs that stand off its edge.
 * @property {number} [gleam=0.3] The share of its hairs and locks that catch the light, and part the dark of the rest.
 * @property {number} [bands=0] How much lighter than the rest the broad soft bands are that lie down a combed beard.
 * @property {{ colour: number[], share: number }} [cast] A second colour (linear) that shows where it is thin and light comes through, at the cheeks, and how much of it.
 */
/** A beard for which nothing is said. @type {BeardShape} */
const SHAPE = {
  cheek: 13,
  cheeks: 1,
  begins: -34,
  jaw: 44,
  swell: 1.1,
  narrow: 0.62,
  round: 2.6,
  forward: 16,
  tuck: 0.35,
  deep: 52,
  dense: 1,
  wave: 1,
  dry: 1,
  strays: 220,
  gleam: 0.3,
  bands: 0,
  soft: 0,
  close: 0,
  trimmed: 0,
};

/**
 * The outline of a beard: where a lock ends that springs from a place of the sculpted head.
 *
 * @param {number} long How far it falls below the chin.
 * @param {BeardShape} [own]
 * @returns {{ endOf: (root: number[], deep: number, out: number[]) => number[], frontAt: (y: number) => number, halfAt: (y: number) => number, low: number }} `endOf`
 *   by the root and by how deep within the beard the lock lies (0 to 1); `frontAt` how far forward its front stands at a height, `halfAt` half its breadth there.
 */
function beardOutline(long, own = {}) {
  const { jaw, swell, narrow, round, forward, tuck, deep, close, behind = null } = { ...SHAPE, ...own },
    low = CHIN - long,
    halfAt = y => HALF * lerp(swell, narrow, sstep(lerp(JAW, low, 0.12), lerp(JAW, low, 0.92), y)),
    // it leaves the chin forward and then hangs; what hangs low goes back a little to the chest
    frontAt = y => {
      const fallen = clamp((JAW - y) / (JAW - low), 0, 1);
      return FRONT + 9 + forward * sstep(0, 0.42, fallen) - tuck * forward * sstep(0.5, 1, fallen);
    };
  return {
    low,
    halfAt,
    frontAt,
    endOf([x, y, z], within, out) {
      const side = x < 0 ? -1 : 1,
        across = Math.min(1, Math.abs(x) / HALF),
        front = sstep(BEHIND[0], BEHIND[1], z),
        back = behind ? sstep(BESIDE_EAR[0], BESIDE_EAR[1], z) : 0,
        up = clamp(Math.max(across ** round, (1 - front) ** 2.2), 0, 1),
        // its end is round from front to back as well: neither its face nor its back hangs as low as its middle
        rolled = 0.36 * long * Math.abs(2 * within - 0.9) ** 3;
      out[1] = lerp(low, JAW - (back ? lerp(jaw, behind[1], back) : jaw), up) + rolled * (1 - up);
      out[0] =
        side *
        lerp(
          across * halfAt(out[1]),
          Math.abs(x) * (back ? lerp(1 + 0.6 * (swell - 1), behind[0], back) : 1 + 0.6 * (swell - 1)) +
            3 * (close ? sstep(0, 14, Math.abs(x)) : 1),
          (1 - front) * 0.6,
        );
      const rounded = frontAt(out[1]) - 0.42 * HALF * (out[0] / HALF) ** 2 - within * deep;
      out[2] = lerp(Math.min(z + 12, rounded), rounded, front);
      return out;
    },
  };
}

export { HALF, SHAPE, beardOutline };
