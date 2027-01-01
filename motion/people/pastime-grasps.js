/**
 * How a hand holds what somebody reads, drinks or eats: told once for a kind of thing, it says where the arm brings the hand for the thing to be in its place, where
 * the thing hangs on a hand that carries it away, and how each finger lies: a book's cover on the fingers and the thumb on its page, a telephone in the palm, a cup in the
 * fist, the fingers' ends on the keys. So hand and thing are never told apart, and never come apart.
 *
 * ```js
 * import { GRASPS, fingersAbout } from 'roamwright/motion/people/pastime-grasps.js';
 * import { handOf } from 'roamwright/motion/people/figure-fingers.js';
 *
 * const pose = fingersAbout(handOf(), GRASPS.page, 0.4); // the hand at the edge of an open book
 * ```
 *
 * @level part
 * @need hands that hold a book, a cup, a telephone, a ring of bread, a pen
 * @module
 */
import { FOREARM, UPPER_ARM } from '../../geometry/bodies/figure-bones.js';
import { cross, unit } from '../../math/numbers/vectors.js';
import { gripOf, handFor } from './arm-to-place.js';
import { PEN_LIES, flatPose, laidPose, penPose, slackPose } from './figure-fingers.js';
import { CRADLED, cradlePose, gripMiddle, shutPose, sidesOf } from './hand-grasp.js';

const UNDER = 0.0165, // from the arm's middle to the back of a flat thing that lies on the fingers, metres
  CLEFT = -0.7015, // how far down the arm the fold between thumb and first finger lets its edge come
  OVER = { ...CRADLED.thumb, ball: 0.74 }; // the thumb, well over what is thicker than a telephone

/** How far each half of a book that is held open stands up from flat, radians. */
export const HELD_OPEN = 0.42;

/** Forward bend in radians with both hands on a long handle. Its head lies flat when the chest bends this far. */
export const SHAFT_LEAN = 0.15;

/**
 * A flat thing held by its edge: that lies in the fold of the thumb, the fingers under it and the thumb upon it.
 *
 * @param {object} o
 * @param {[number, number, number]} o.size Thick, across the fingers' way and along its edge, metres.
 * @param {number} [o.turn=0] How far the fingers point along the edge and not straight in from it, radians.
 * @param {number} [o.along=0] Where on the edge it is held: metres from the middle, toward the end beyond the first finger.
 * @param {number} [o.across=0.032] Where across the hand the edge crosses the thumb, metres toward the first finger.
 * @param {{ across: number[], ball: number, goes: number[][] }} [o.thumb] How the thumb closes on it (hand-grasp.js).
 * @returns {object} How it lies, for `cradlePose` and `handFor`.
 */
export function byItsEdge({ size, turn = 0, along = 0, across = 0.032, thumb = CRADLED.thumb }) {
  const [, inward, on] = sidesOf({ lean: 0, turn }),
    at = [UNDER + size[0] / 2, CLEFT, across].map((v, k) => v - (inward[k] * size[1]) / 2 - on[k] * along);
  return Object.freeze({ at, lean: 0, turn, size, thumb, clear: 1 });
}

/**
 * How each kind of thing is held. `lies`: a flat one, as `byItsEdge` or hand-grasp.js's `CRADLED` say, with `middle`, where in the thing's own frame the middle of its upper face
 * is for the right hand, and the `fold` by which that half of it is raised; `round`: the radius of one in the fist, its upright along the thumb's way; `over`: how far under the hand's middle lies what the fingers rest on, metres;
 * `pen` a pen or a fork, with how far from its end the fingers hold it; `flat` a flat hand.
 */
export const GRASPS = {
  page: {
    lies: byItsEdge({ size: [0.0145, 0.146, 0.225], turn: 0.5, along: -0.05, across: 0.02, thumb: OVER }),
    middle: [0.076, 0.0115, 0],
    fold: HELD_OPEN,
  },
  phone: { lies: { ...CRADLED, size: [0.0088, 0.072, 0.15], at: [0.0206, -0.7375, 0.026] }, middle: [0, 0.0044, 0] },
  bread: { lies: byItsEdge({ size: [0.027, 0.131, 0.131], turn: 0.5, across: 0.02, thumb: OVER }), middle: [0, 0.0135, 0] },
  cup: { round: 0.0335 },
  neck: { round: 0.022 },
  fingerboard: { round: 0.014 },
  bow: { round: 0.007 },
  baton: { round: 0.009 },
  shaft: { round: 0.014 },
  keys: { over: 0.028 },
  laid: { over: 0.03 },
  pen: { pen: 0.034 },
  flat: { flat: true },
};

/**
 * Where a right hand goes for a flat thing to be where it is.
 *
 * @param {object} grasp One of `GRASPS` with `lies`: how it `lies` in the hand, the `middle` of its face there, and the `fold` of a half that is raised.
 * @param {{ at: number[], x: number[], y: number[], z: number[] }} thing Its middle, and the ways its breadth, its upper face and its far edge look: the hand is on the side of x.
 * @returns {{ at: number[], along: number[], out: number[] }} For `reachTo`.
 */
export function handAt({ lies, middle, fold = 0 }, { at, x, y, z }) {
  const [c, s] = [Math.cos(fold), Math.sin(fold)],
    out = x.map((v, k) => v * c + y[k] * s),
    face = y.map((v, k) => v * c - x[k] * s);
  return handFor(lies, { at: at.map((v, k) => v + out[k] * middle[0] + face[k] * middle[1] + z[k] * middle[2]), face, along: z });
}

// Three ways square to each other: the first, and as near to the second as that lets it.
const square = (first, second) => {
    const third = unit(cross(first, second));
    return [first, cross(third, first), third];
  },
  FINGERS = [0, -1, 0]; // the way they go, in the hand's own frame

/**
 * Where a right hand goes for the pen in it to stand on its place.
 *
 * @param {object} grasp The one with `pen`.
 * @param {{ at: number[], way: number[], fingers: number[] }} goal Where its end is, which way it leans, and which way the hand comes to it, as unit vectors.
 * @returns {{ at: number[], along: number[], out: number[] }} For `reachTo`.
 */
export function handAtPen({ pen }, { at, way, fingers }) {
  const [u, v, z] = PEN_LIES.way,
    own = square([-u, v, z], FINGERS),
    there = square(way, fingers),
    [out, up, along] = [0, 1, 2].map(axis => [0, 1, 2].map(k => own.reduce((sum, each, n) => sum + each[axis] * there[n][k], 0))),
    grip = gripOf(),
    off = [grip.in - PEN_LIES.at[0], PEN_LIES.at[1] + UPPER_ARM + FOREARM + grip.down, PEN_LIES.at[2]];
  return { at: at.map((c, k) => c + way[k] * pen - out[k] * off[0] - up[k] * off[1] - along[k] * off[2]), along, out };
}

const _middle = [0, 0, 0];
/**
 * Where a thing hangs on the right hand that holds it, in the frame of the hand's bone.
 *
 * @param {object} grasp One of `GRASPS` with `lies` and `middle`, `round` or `pen`.
 * @returns {number[]} The ways of its breadth, its upper face and its far edge, and its middle: twelve numbers.
 */
export function hungOn({ lies, round, pen, middle }) {
  const wrist = UPPER_ARM + FOREARM,
    inHand = ([u, v, z], down = 0) => [-u, v + down, z];
  if (round) return [1, 0, 0, 0, 0, 1, 0, -1, 0, ...inHand(gripMiddle(round, 1, _middle), wrist)];
  if (pen) {
    // it stands on its end
    const [stands, ahead, aside] = square(inHand(PEN_LIES.way), FINGERS);
    return [...aside, ...stands, ...ahead, ...inHand(PEN_LIES.at, wrist).map((v, k) => v - stands[k] * pen)];
  }
  const [through, across, along] = sidesOf(lies).map(way => inHand(way)),
    held = inHand(lies.at, wrist);
  return [
    ...across,
    ...through,
    ...along,
    ...held.map((v, k) => v + (through[k] * lies.size[0]) / 2 - across[k] * middle[0] - through[k] * middle[1] - along[k] * middle[2]),
  ];
}

/**
 * How the fingers lie about it.
 *
 * @param {object} hand The hand's chains (figure-fingers.js, `handOf`).
 * @param {?object} grasp One of `GRASPS`; none for a hand at its ease.
 * @param {number} own Whose hand it is, 0 to 1: no two lie down alike.
 * @returns {object} The pose.
 */
export function fingersAbout(hand, grasp, own) {
  if (grasp?.lies) return cradlePose(hand, grasp.lies);
  if (grasp?.round) return shutPose(hand, grasp.round, 1);
  if (grasp?.over) return laidPose(hand, own, gripOf().in + grasp.over);
  if (grasp?.pen) return penPose(hand);
  return grasp?.flat ? flatPose(hand) : slackPose(hand, own);
}
