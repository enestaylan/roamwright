/**
 * Where the hands of somebody who stands go for what they do with them: a cup held before them and at the mouth, a telephone looked at or shown, a wrist whose watch is
 * read, the strap of a pack, and the gestures of one who speaks. Each is a place, the way the thumb's side of the hand points and the way its back looks, in metres on the
 * figure as it is modelled, told for a hand at x > 0; `rowsOf` brings the arms of one body to them, once.
 *
 * ```js
 * import { rowsOf } from 'roamwright/motion/people/hand-places.js';
 *
 * const rows = rowsOf({ breadth: 0.17, eyes: [0, 1.6, 0.08] }, ['cup', 'sip']);
 * rows.sip[1]; // the seven angles of the arm at x > 0 with the cup at the lips
 * ```
 *
 * @level part
 * @need hands that hold a cup, show a telephone, read a watch or tell something
 * @module
 */
import { cross, unit } from '../../math/numbers/vectors.js';
import { gripOf, handFor, handOf, reachTo } from './arm-to-place.js';
import { CRADLED } from './hand-grasp.js';

const UP = [0, 1, 0],
  OUT = [1, 0, 0],
  IN_CLOTH = 0.022, // metres the middle of a hand in a pocket is under the cloth
  LIPS = [0, -0.075, 0.03], // the lips, from between the eyes
  SETTLES = 5;

/** Where the middle of a cup is that one of a crowd drinks from: from between the eyes, metres. */
export const MOUTH = Object.freeze([0.012, -0.095, 0.075]);
/** How a cup is held, half as thick as `thick` where the fingers go round it, and how it is brought to the lips. */
export const CUPS = Object.freeze({
  thick: 0.0345,
  held: { at: [0.14, 1.14, 0.33], along: UP, out: OUT, from: [0, -0.1, 0.12, -1.6, 0, 0, 0] },
  near: { at: [0.1, 1.17, 0.25], along: UP, out: OUT, from: [0.2, -0.1, 0.12, -1.9, 0.2, 0, 0] },
  low: { at: [0.19, 1.03, 0.29], along: UP, out: OUT, from: [0.05, -0.1, 0.14, -1.3, 0, 0, 0] },
  drunk: { along: [0, 0.8, -0.6], out: [0.92, 0, 0.39], from: [-0.9, -0.4, 0.4, -2.3, 0.3, 0, 0] },
});
/** The hand on the strap of a pack where it runs down before the shoulder (geometry/people/bags-today.js), its elbow hanging: `share` of the shoulders' half breadth. */
export const ON_STRAP = Object.freeze({
  ...{ share: 0.64, at: [0, 1.225, 0.152], along: [0.55, 0.8, -0.24], out: [0.55, -0.12, 0.83], from: [0.25, -0.1, 0.15, -2.3, 0.3, 0, 0] },
  thick: 0.011,
});

const IN_FRONT = [-0.1, -0.1, 0.12, -1.5, 0, 0, 0],
  /**
   * What a hand does that tells something: where it is made ready and where its stroke brings it, each `at` a place with the ways `along` and `out`, and how the
   * fingers are meanwhile.
   */
  TELLS = {
    offers: {
      // turned up and held out: this is how it is
      ready: { at: [0.16, 1.08, 0.31], along: [0.45, 0.85, -0.2], out: [0.85, -0.45, 0] },
      stroke: { at: [0.22, 1.04, 0.4], along: [0.93, 0.3, -0.1], out: [0.3, -0.93, 0.1] },
      fingers: 'open',
    },
    beats: {
      // on its edge, coming down on a word
      ready: { at: [0.16, 1.15, 0.34], along: UP, out: OUT },
      stroke: { at: [0.17, 1.02, 0.39], along: [0, 0.98, 0.18], out: OUT },
      fingers: 'slack',
    },
    opens: {
      // out to the side: who knows
      ready: { at: [0.17, 1.06, 0.3], along: [0.3, 0.93, -0.1], out: [0.93, -0.3, 0.1] },
      stroke: { at: [0.33, 1.07, 0.32], along: [0.75, 0.5, -0.4], out: [0.5, -0.86, -0.05] },
      fingers: 'spread',
    },
    myself: {
      // to one's own breast
      ready: { at: [0.14, 1.1, 0.29], along: [0.25, 0.97, 0], out: [0.85, -0.2, 0.48] },
      stroke: { at: [0.065, 1.2, 0.205], along: [0.62, 0.78, 0], out: [0.25, -0.2, 0.95] },
      fingers: 'open',
    },
    turns: {
      // rolled over from the wrist: and so on
      ready: { at: [0.15, 1.09, 0.32], along: UP, out: OUT },
      stroke: { at: [0.21, 1.11, 0.36], along: [0.7, 0.7, 0.1], out: [0.7, -0.7, 0] },
      fingers: 'open',
    },
    sets: {
      // the palm down, set on something flat
      ready: { at: [0.17, 1.13, 0.33], along: [-0.8, 0.6, 0], out: [0.6, 0.8, 0] },
      stroke: { at: [0.21, 1.03, 0.37], along: [-0.97, 0.24, 0], out: [0.24, 0.97, 0] },
      fingers: 'flat',
    },
  };

/** The names of the gestures. */
export const TELLING = Object.freeze(Object.keys(TELLS));
/** Which shape of a hand (`gripShape`, figure-grip.js) goes with each gesture, by its name. */
export const FINGERS = Object.freeze(Object.fromEntries(TELLING.map(name => [name, TELLS[name].fingers])));

const PLACES = {
  cup: () => ({ ...CUPS.held }),
  'cup near': () => ({ ...CUPS.near }),
  'cup low': () => ({ ...CUPS.low }),
  strap: ({ breadth }) => ({ ...ON_STRAP, at: [ON_STRAP.share * breadth, ON_STRAP.at[1], ON_STRAP.at[2]] }),
  // before the breast, its face to the eyes; and out to whoever stands on that side, turned so that both see it
  telephone: ({ eyes }) => facing([0.07, 1.2, 0.33], eyes, [0, 1, 0.25]),
  shown: ({ eyes }) => facing([0.2, 1.24, 0.36], [eyes[0] + 0.24, eyes[1], eyes[2] + 0.16], [0, 1, 0.3]),
  // across the breast, the dial up to the eyes
  watch: () => ({ at: [0, 1.13, 0.29], along: [0, -0.55, -0.83], out: [0, 0.83, -0.55], from: [-0.3, -0.7, 0.35, -1.55, 0, 0.3, 0] }),
  // in the pocket of the trousers: the hand is under the cloth, the wrist comes out over it
  pocket: ({ hip = 0.17 }) => ({
    at: [hip - IN_CLOTH, 0.83, 0.03],
    along: [-0.1, -0.1, 0.99],
    out: [0.99, 0.1, 0.11],
    from: [0.4, 0, 0.2, -0.9, 0.3, 0, 0],
  }),
};
// A telephone at a place, its face to the eyes that read it and its upper end `up`.
function facing(at, eyes, up) {
  const face = unit(eyes.map((v, k) => v - at[k])),
    along = unit(up.map((v, k) => v - face[k] * up.reduce((sum, w, n) => sum + w * face[n], 0)));
  return { ...handFor(CRADLED, { at, face, along }), from: [-0.2, -0.3, 0.2, -1.7, 0, 0, 0] };
}

const known = new WeakMap(); // the rows of each body that were worked out already
// The cup at the lips: the hand goes where the edge one drinks from is at them, as the wrist can turn it.
function drinking({ breadth, lips, rim }, side, thick) {
  const { along, out, from } = CUPS.drunk,
    goal = { side, breadth, thick, along: mirrored(along, side), out: mirrored(out, side), wrist: 1.05 };
  let at = [lips[0] * side, lips[1] - 0.03, lips[2] + 0.07],
    row = from;
  for (let round = 0; round < SETTLES; round++) {
    row = reachTo({ ...goal, at }, row === from ? from : row);
    const hand = handOf(row, side, breadth, gripOf(thick)),
      toFace = cross(hand.along, hand.out).map(v => v * side),
      edge = hand.at.map((v, k) => v + hand.along[k] * rim[0] + toFace[k] * rim[1]);
    at = at.map((v, k) => v + (lips[k] * (k ? 1 : side) - edge[k]));
  }
  return row;
}

const mirrored = ([x, y, z], side) => [x * side, y, z];

/**
 * The angles of either arm for each place.
 *
 * @param {object} body
 * @param {number} body.breadth Half the breadth of the shoulders, metres (`figure.sx`).
 * @param {number[]} body.eyes The point between the eyes.
 * @param {number[]} [body.lips] Where the lips meet; by the eyes without it.
 * @param {number[]} [body.rim=[0.065, 0.036]] Where the edge one drinks from is, from the middle of the hand: up the cup, and toward the face.
 * @param {number} [body.hip=0.17] How far out the trousers are where the pocket is.
 * @param {number} [body.thick] Half the thickness of the cup where it is held, metres in the figure.
 * @param {object} [body.of] Whose body it is: what was worked out for it once is kept with it.
 * @param {string[]} names `'cup'`, `'cup near'`, `'cup low'`, `'sip'`, `'strap'`, `'telephone'`, `'shown'`, `'watch'`, `'pocket'`, or a gesture of `TELLING`.
 * @returns {Object<string, number[][] | { ready: number[][], stroke: number[][] }>} By name the row of the arm at x < 0 and that of the one at x > 0, in the order of
 *   `HABITS` (crowd-idle.js).
 */
export function rowsOf(
  { breadth, eyes, thick = CUPS.thick, of = {}, hip, lips = eyes.map((v, k) => v + LIPS[k]), rim = [0.065, 0.036] },
  names,
) {
  if (!known.has(of)) known.set(of, new Map());
  const kept = known.get(of),
    reach = ({ at, along, out, from = IN_FRONT, thick: own }, holds) =>
      [-1, 1].map(side =>
        reachTo(
          { side, breadth, at: mirrored(at, side), along: mirrored(along, side), out: mirrored(out, side), thick: own ?? holds },
          from,
        ),
      );
  function rowOf(name) {
    const isCup = /cup|sip/.test(name),
      key = isCup ? `${name} ${thick}` : name;
    if (!kept.has(key))
      kept.set(
        key,
        TELLS[name]
          ? { ready: reach(TELLS[name].ready), stroke: reach(TELLS[name].stroke) }
          : name === 'sip'
            ? [-1, 1].map(side => drinking({ breadth, lips, rim }, side, thick))
            : reach(PLACES[name]({ breadth, eyes, hip }), isCup ? thick : undefined),
      );
    return kept.get(key);
  }
  // each is worked out when a hand first goes there: all of them for a few who talk held a frame for a tenth of a second
  const rows = {};
  for (const name of names) Object.defineProperty(rows, name, { get: () => rowOf(name), enumerable: true });
  return rows;
}
