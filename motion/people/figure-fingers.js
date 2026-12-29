/**
 * How the fingers of a hand lie that holds nothing: open, slack, laid on a table, flat, spread or pointing (hand-grasp.js closes them on what
 * a hand holds). The body's builder makes them in the pose between the open hand and the closed one (geometry/people/figure-hands.js), the skeleton
 * hangs a bone at each joint (rendering/people/figure-skeleton.js) and the grip turns them (figure-grip.js). Plain arithmetic, for the pool's
 * workers and the page alike. Lengths and the frame are hand-bones.js's.
 *
 * ```js
 * const hand = handOf();
 * const open = flatPose(hand);
 * ```
 *
 * @level part
 * @need an open, a pointing or a spread hand
 * @module
 */
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { BONES } from '../../geometry/bodies/figure-bones.js';
import {
  HAND_JOINTS,
  THUMB,
  alongFingers,
  chainOf,
  chainsOf,
  newPose,
  setCurl,
  setFold,
  setThumb,
  setWay,
} from '../../geometry/people/hand-bones.js';
import { shutPose } from './hand-grasp.js';

const PAD = 0.0085, // from the middle of a finger's bone to what it presses on
  CURL = [0.16, 0.44, 0.6], // how far round each bone of an open finger has curled toward the palm, radians from hanging straight,
  CURL_MORE = [0.06, 0.1, 0.12], // and how much further each finger's has than the one before it
  // A hand nobody minds: the knuckles bend by some 25 degrees, the middle joints by 30 and the last by 12, each finger more than the one
  // before it; `own`, how much each bone's bend is its own share more or less, and `apart`, how far a finger strays to a side (radians)
  SLACK = { curl: [0.34, 0.8, 0.98], more: [0.06, 0.13, 0.16], own: 0.2, apart: 0.035 },
  FLAT_CURL = [0.03, 0.05, 0.07], // flat open palm: fingers extended straight together in the palm's plane
  FLAT_MORE = [0.01, 0.01, 0.01],
  SPREAD_CURL = [0.04, 0.16, 0.28], // casting spread: fingers opened wide with light active tension at the tips
  SPREAD_MORE = [0.02, 0.03, 0.04],
  SPREAD_SPLAY = new Float32Array([-0.24, -0.06, 0.1, 0.26]), // knuckle abduction angles (radians about local x) fanning fingers across the palm
  THUMB_OPEN = [
    [0.4, -0.74, 0.54], // the way each runs in an open hand: out from the palm, then down beside the first finger
    [0.22, -0.9, 0.36],
    [0.12, -0.96, 0.24],
  ],
  THUMB_SLACK = [
    [0.5, -0.76, 0.42], // hanging: before the first finger's side
    [0.36, -0.92, 0.16],
    [0.3, -0.95, 0],
  ],
  THUMB_FLAT = [
    [0.03, -0.8, 0.6], // laid flat in the plane of the palm, alongside the first finger
    [-0.05, -0.95, 0.3],
    [-0.06, -0.98, 0.17],
  ],
  THUMB_SPREAD = [
    [0.22, -0.6, 0.77], // abducted wide from the palm for an open casting spread
    [0.12, -0.62, 0.77],
    [0.06, -0.72, 0.69],
  ],
  THUMB_PEN = [
    [0.36, -0.85, 0.39], // its tip against the first finger's, a pen between them
    [0.45, -0.89, 0.05],
    [0.55, -0.83, -0.08],
  ],
  THUMB_POINT = [
    [0.52, -0.62, 0.52], // laid over the curled middle finger instead of arching out over a grip
    [0.55, -0.78, -0.3],
    [0.35, -0.55, -0.76],
  ],
  BIND_GRIP = 0.014; // the radius of the grip a bending hand is built half closed on

const last = (list, i) => list[Math.min(i, list.length - 1)]; // of a bone beyond the third, the third's
// The open hand: the fingers a little curled, each more than the one before it, the thumb beside the first.
function openPose(hand, pose = newPose(hand)) {
  for (let f = 0; f < hand.fingers; f++)
    for (let i = 0; i < hand.each; i++) setCurl(pose, f * hand.each + i, last(CURL, i) + hand.place[f] * last(CURL_MORE, i));
  setThumb(pose, hand, THUMB_OPEN);
  return pose;
}
// One of many chances, 0 to 1, drawn from another.
function chance(draw, k) {
  const x = Math.sin((draw * 41 + k) * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}
/**
 * A hand nobody is minding: more curled than an open one, and no two fingers alike. How far each joint has bent is its own, by
 * `draw` (0 to 1), so that one hand differs from the other and from itself a minute ago.
 * @param {object} hand - The hand (handOf).
 * @param {number} draw - Which of all the ways a hand can hang.
 * @param {object} [pose] - What to fill.
 * @returns {object} The pose.
 */
function slackPose(hand, draw, pose = newPose(hand)) {
  const { splay } = pose,
    whole = 0.82 + 0.4 * chance(draw, 17); // some hands hang more shut than others
  for (let f = 0; f < hand.fingers; f++) {
    splay[f] = SLACK.apart * (2 * chance(draw, f + 5) - 1) - 0.02 * (hand.place[f] - 1.5);
    let before = 0,
      curl = 0;
    for (let i = 0; i < hand.each; i++) {
      const to = last(SLACK.curl, i) + hand.place[f] * last(SLACK.more, i);
      curl += (to - before) * whole * (1 + SLACK.own * (2 * chance(draw, f * 3 + i + 23) - 1));
      before = to;
      setCurl(pose, f * hand.each + i, curl, splay[f]);
    }
  }
  const lies = chance(draw, 11); // the thumb hangs before the first finger, or beside it
  for (let i = 0; i < THUMB.length; i++) {
    const [a, b] = [THUMB_SLACK[i], THUMB_OPEN[i]];
    setWay(pose, hand.thumb + i, lerp(a[0], b[0], 0.6 * lies), lerp(a[1], b[1], 0.6 * lies), lerp(a[2], b[2], 0.6 * lies));
  }
  setFold(pose, hand);
  return pose;
}
/**
 * A hand nobody is minding that lies on a table: as slack as it can be with its fingers' ends and its thumb's on the wood and not in it.
 * @param {object} hand - The hand (handOf).
 * @param {number} draw - As for `slackPose`.
 * @param {number} under - How far under the wrist's joint the wood is, in the hand's own size.
 * @param {object} [pose] - What to fill.
 * @returns {object} The pose.
 */
function laidPose(hand, draw, under, pose = newPose(hand)) {
  slackPose(hand, draw, pose);
  const room = under - PAD,
    slack = Array.from(pose.curl);
  // the deepest joint of a finger with so much of its curl
  const deepest = (f, share) => {
    let [at, most] = [hand.root[f][0], -Infinity];
    for (let i = 0; i < hand.each; i++) {
      const k = f * hand.each + i;
      at += Math.sin(slack[k] * share) * hand.length[k];
      most = Math.max(most, at);
    }
    return most;
  };
  for (let f = 0; f < hand.fingers; f++) {
    let [least, most] = [0, 1];
    if (deepest(f, 1) <= room) least = 1;
    else
      for (let n = 0; n < 12; n++) {
        const middle = (least + most) / 2;
        if (deepest(f, middle) > room) most = middle;
        else least = middle;
      }
    for (let i = 0; i < hand.each; i++) setCurl(pose, f * hand.each + i, slack[f * hand.each + i] * least, pose.splay[f]);
  }
  // the thumb comes out to the side by as much as it would go down
  const start = hand.thumb * 3,
    thumb = Array.from(pose.way.subarray(start, start + THUMB.length * 3)),
    down = THUMB.reduce((sum, long, i) => sum + thumb[i * 3] * long, hand.root[hand.fingers][0]),
    share = clamp((room - hand.root[hand.fingers][0]) / (down - hand.root[hand.fingers][0]), 0, 1);
  THUMB.forEach((_, i) => {
    const [u, v, z] = thumb.slice(i * 3, i * 3 + 3),
      lost = Math.sqrt(Math.max(0, 1 - (u * share) ** 2 - v * v));
    setWay(pose, hand.thumb + i, u * share, v, Math.max(z, lost));
  });
  setFold(pose, hand);
  return pose;
}
/**
 * A flat open palm: all fingers extended straight together in the palm's plane, thumb laid flat beside the first finger.
 * @param {object} hand - Hand topology from `handOf`.
 * @param {object} [pose] - Optional destination pose record.
 * @returns {object} The populated hand pose.
 */
function flatPose(hand, pose = newPose(hand)) {
  for (let f = 0; f < hand.fingers; f++)
    for (let i = 0; i < hand.each; i++) setCurl(pose, f * hand.each + i, last(FLAT_CURL, i) + hand.place[f] * last(FLAT_MORE, i));
  setThumb(pose, hand, THUMB_FLAT);
  return pose;
}
/**
 * An open spread hand for casting: fingers opened wide and fanned apart across the palm (`splay`), with the thumb abducted.
 * @param {object} hand - Hand topology from `handOf`.
 * @param {object} [pose] - Optional destination pose record.
 * @returns {object} The populated hand pose with `splay` knuckle abduction angles (radians).
 */
function spreadPose(hand, pose = newPose(hand)) {
  hand.place.forEach((place, f) => (pose.splay[f] = alongFingers(SPREAD_SPLAY, place)));
  for (let f = 0; f < hand.fingers; f++)
    for (let i = 0; i < hand.each; i++)
      setCurl(pose, f * hand.each + i, last(SPREAD_CURL, i) + hand.place[f] * last(SPREAD_MORE, i), pose.splay[f]);
  setThumb(pose, hand, THUMB_SPREAD);
  return pose;
}
// The pose a bending hand is built and bound in: halfway between open and closed on a grip of middling size, so that neither
// end of its reach folds the skin at a joint far from how it was made.
function bindPose(hand) {
  const open = openPose(hand),
    shut = shutPose(hand, BIND_GRIP, 1, newPose(hand)),
    pose = newPose(hand);
  for (let k = 0; k < hand.thumb; k++) setCurl(pose, k, (open.curl[k] + shut.curl[k]) / 2);
  for (let k = hand.thumb * 3; k < hand.fold * 3; k += 3)
    setWay(pose, k / 3, open.way[k] + shut.way[k], open.way[k + 1] + shut.way[k + 1], open.way[k + 2] + shut.way[k + 2]);
  setFold(pose, hand);
  return pose;
}
// The hand that points: middle, ring and little fingers curled as a fist, first finger out along the hand, and thumb laid flat against the side of the curled middle finger.
const POINT_FIST = 0.011, // the other fingers close as if on something this thick (figure units),
  POINT_BEND = 0.06; //     and each bone of the first finger turns this much on from the one before it (radians)
/**
 * The hand with its first finger out and the rest a fist, into `pose`.
 *
 * @param {object} hand The hand's chains (`handOf`).
 * @param {number} girth Times larger than a man's the hand is.
 * @param {object} [pose] Written to.
 * @returns {object} `pose`.
 */
function pointPose(hand, girth, pose = newPose(hand)) {
  shutPose(hand, POINT_FIST, girth, pose);
  for (let i = 0; i < hand.each; i++) setCurl(pose, i, POINT_BEND * (i + 1));
  setThumb(pose, hand, THUMB_POINT);
  return pose;
}
// The hand that types: nothing in it is stiff. Its first finger reaches, a little bent at every joint, and the others hang half shut beside it.
const TAP_CURL = [
  [0.42, 0.86, 1.1], // each bone of the first finger, radians from hanging straight,
  [0.78, 1.72, 2.3], // and of the next, and how much more each has than the finger before it
];
const TAP_MORE = [0.09, 0.12, 0.1];
/**
 * The hand with its first finger reaching for a key or a glass and the rest at their ease, into `pose`.
 *
 * @param {object} hand The hand's chains (`handOf`).
 * @param {object} [pose] Written to.
 * @returns {object} `pose`.
 */
function tapPose(hand, pose = newPose(hand)) {
  pose.splay.fill(0);
  for (let f = 0; f < hand.fingers; f++)
    for (let i = 0; i < hand.each; i++)
      setCurl(
        pose,
        f * hand.each + i,
        f ? last(TAP_CURL[1], i) + Math.max(0, hand.place[f] - 1) * last(TAP_MORE, i) : last(TAP_CURL[0], i),
      );
  setThumb(pose, hand, THUMB_SLACK);
  return pose;
}
/** How far under the wrist's joint a table's top is where a hand lies on it, for a figure of full size. */
const HAND_LIES = 0.036;
const HANDS = new Map(), // by the lengths and the number of its fingers,
  KNOWN = new WeakMap(); // and by the list itself, for who asks every frame
/**
 * The hand of so many fingers whose bones have these lengths, made once: its chains, the pose it is bound in, its open,
 * flat and spread poses, and a scratch pose to work a closed or pointing one out in (`shutPose`/`pointPose`).
 * @param {number[]} [joints=HAND_JOINTS] - The lengths of a finger's bones from the knuckle out (figure units), as many as it
 *   has; each finger is these times its own length beside the middle one.
 * @param {number} [fingers=4] - How many it has beside its thumb, 2 to 6.
 * @returns {object} The hand: `fingers`, `each` bones a finger, `count` bones in all, `length`, `root`, `thumb`, `bind`, `open`, `flat`, `spread`, `shut`.
 */
function handOf(joints = HAND_JOINTS, fingers = 4) {
  if (!KNOWN.has(joints)) KNOWN.set(joints, []);
  const known = KNOWN.get(joints);
  return (known[fingers] ??= handAlike(joints, fingers));
}
function handAlike(joints, fingers) {
  const key = `${fingers}:${joints}`;
  let hand = HANDS.get(key);
  if (!hand) {
    hand = chainsOf(joints, fingers);
    hand.joints = joints;
    hand.bind = bindPose(hand);
    hand.open = openPose(hand);
    hand.flat = flatPose(hand);
    hand.spread = spreadPose(hand);
    hand.shut = newPose(hand);
    HANDS.set(key, hand);
  }
  return hand;
}
/**
 * The joints of chain c (hand-bones.js, chainOf) of a hand in its bind pose, from its root out to its tip: [u, v, z] each.
 *
 * @returns {number[][]} The places, root first.
 */
function jointsOf(hand, c) {
  const { first, bones } = chainOf(hand, c),
    at = [...hand.root[c]],
    joints = [[...at]];
  for (let i = first; i < first + bones; i++) {
    for (let x = 0; x < 3; x++) at[x] += hand.bind.way[i * 3 + x] * hand.length[i];
    joints.push([...at]);
  }
  return joints;
}
// Which of a figure's hands have fingers that bend, and the number of the first bone of each (its bones follow the body's own,
// a hand's in the order of its chains); -1 for a hand that has none. `L`: the look; `hold`: how what it carries is held (a
// `hold` of its row in props/tool-kinds.js), if anything; `hand`: its hands (handOf). A look says so itself (`grip`: one who
// holds something by a grip, or is handed something): the right hand then bends, which may be handed a thing, and the left
// where it holds a thing itself. Both hands of a rider do: they close on the reins (figure-mount.js).
const NO_HANDS = { right: -1, left: -1, bones: BONES };
/**
 * Which of a figure's hands have fingers that bend: those that hold something. The rest are drawn as one shape and cost no bones.
 *
 * @param {object} L The figure's look: what it grips and whether it rides.
 * @param {object | null} hold How it holds what it carries.
 * @param {object} hand Its hands (handOf).
 * @returns {{ right: number, left: number, bones: number }} The number of the first bone of each hand, -1 for none, and how many bones
 *   the figure has with them.
 */
function bendingHands(L, hold, hand) {
  if (!(L.grip || L.horse) || L.handless) return NO_HANDS;
  const { count } = hand,
    left = L.leftGrip || (!!L.horse && !L.onearm) || (!!hold && !!hold.r && !!(hold.both || hold.left || (hold.supportGrip && !L.onearm)));
  return { right: BONES, left: left ? BONES + count : -1, bones: BONES + count * (left ? 2 : 1) };
}
// The hand that writes: first finger and thumb meet at the pen, the middle finger bends under it and the last two are drawn in beneath.
const PEN_CURL = [
  [0.65, 1.5, 1.75],
  [0.8, 1.75, 2.1],
  [0.95, 2, 2.5],
  [1.02, 2.1, 2.6],
];
/** Where a pen goes through the hand of `penPose`: the place where its fingers meet about it, and the way its upper end points; metres, the hand's frame. */
const PEN_LIES = Object.freeze({ at: [0.063, -0.746, 0.037], way: [-0.888, 0.424, 0.177] });
/**
 * The hand that writes, or that eats with a fork, into `pose`.
 *
 * @param {object} hand The hand's chains (`handOf`).
 * @param {object} [pose] Written to.
 * @returns {object} `pose`.
 */
function penPose(hand, pose = newPose(hand)) {
  pose.splay.fill(0);
  for (let f = 0; f < hand.fingers; f++) {
    const curl = alongFingers(PEN_CURL, hand.place[f]);
    for (let i = 0; i < hand.each; i++) setCurl(pose, f * hand.each + i, last(curl, i));
  }
  setThumb(pose, hand, THUMB_PEN);
  return pose;
}
export { HAND_LIES, PEN_LIES, bendingHands, flatPose, handOf, jointsOf, laidPose, penPose, pointPose, slackPose, spreadPose, tapPose };
