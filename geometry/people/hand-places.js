/**
 * What a place of the sculpted hand is: which finger it is of and where on it, which bones it follows, where it lies in the chart of lines
 * and nails, how much blood shows there, and where it comes to in a broader, an older or a child's hand (hand-form.js asks for each point).
 *
 * @level part
 * @module
 */
import { HAND_CHART } from '../../math/people/hand-chart.js';
import { bell, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { dot } from '../../math/numbers/vectors.js';
import { corded } from './hand-solid.js';

/**
 * @typedef {object} HandChain A finger of the sculpted hand, or its thumb.
 * @property {number} first - The number of its first bone.
 * @property {number[][]} joints - From its root to its tip.
 * @property {Array<{ way: number[], back: number[], across: number[] }>} frames - Of each bone (hand-solid.js, boneFrame).
 */

// The skin over the back of a joint goes with the bone before it, whose end is the knuckle one sees in a bent finger; in the bend it is
// shared about the joint's middle. How far on from the joint that is, on the back and in the bend, and half the way over which it passes
const GIVES = { back: 0.0045, bend: 0, over: 0.0055 },
  ROOT_GIVES = { back: 0.006, bend: 0.009, over: 0.009 }, // the same for a finger's root,
  BALL_GIVES = 0.02, //                                       and for the thumb's, whose whole ball turns with it
  WEBBED = 0.008, // how near two fingers a place between them lies that goes with both
  THUMB_WEBBED = 0.028,
  FOLD = { whole: 0.022, over: 0.036 }, // how far from the middle of the fold's edge its skin goes with it, metres
  PALM = -1, // the bone of the palm among those of the hand
  CARED = { tip: 6, joint: 1.6 }, // how much more the form of a finger's end and of its joints matters than the rest as triangles go
  // of great age: how much broader the joints, how much thinner the fingers between, how far the back sinks between its cords
  KNOBBY = { joint: 0.07, between: 0.07, sunk: 0.0026 };

// Where a place lies on a chain: how far from its bones, how far along them and on which, how much on their back (-1 to 1), and how far
// behind them and to their side (toward the thumb).
function onChain(place, { first, joints, frames }, hand) {
  let best = Infinity,
    along = 0,
    behind = 0,
    aside = 0,
    bone = 0,
    begins = 0;
  for (let i = 0; i + 1 < joints.length; i++) {
    const long = hand.length[first + i],
      from = place.map((v, k) => v - joints[i][k]),
      held = clamp(dot(from, frames[i].way), i ? 0 : -0.03, long),
      off = from.map((v, k) => v - frames[i].way[k] * held),
      away = Math.hypot(...off);
    if (away < best) {
      [best, along, bone] = [away, begins + held, i];
      behind = dot(off, frames[i].back);
      aside = -dot(off, frames[i].across);
    }
    begins += long;
  }
  return { away: best, along, back: behind / (best || 1), behind, aside, bone };
}

// Where a place lies on the chain it is nearest to, whose `number` that is.
function onNearest(place, hand, chains) {
  let best = null;
  chains.forEach((chain, number) => {
    const on = onChain(place, chain, hand);
    if (!best || on.away < best.away) best = { ...on, number };
  });
  return best;
}

// How much a place near to a chain belongs to its finger and not to the palm.
const ofFinger = ({ along, away, number }, hand) =>
  number === hand.fingers ? sstep(0.028, 0.051, along) : sstep(-0.004, 0.02, along) * sstep(0.03, 0.015, away);

// How near a place is to one of the joints between a finger's bones, 1 at it; `wide`, how soon that ends.
function nearJoint({ along }, { first, joints }, hand, wide) {
  let near = 0,
    joint = 0;
  for (let i = 0; i + 2 < joints.length; i++) {
    joint += hand.length[first + i];
    near = Math.max(near, bell(along - joint, wide));
  }
  return near;
}

// How much a place goes with the ball of the thumb, by how far along its bone and how far from it.
const inBall = (along, away) => sstep(-0.004, BALL_GIVES, along) * sstep(0.028, 0.011, away);

// The bones a place on a chain follows: a finger's by their number in the hand, the palm as -1.
function followed({ first, joints }, { along, back, away }, hand, weight, out) {
  const thumb = first === hand.thumb,
    behind = sstep(-0.5, 0.6, back),
    add = (bone, share) => out.set(bone, (out.get(bone) ?? 0) + share);
  let before = weight,
    joint = 0;
  for (let i = 0; i + 1 < joints.length; i++) {
    const gives = i ? GIVES : ROOT_GIVES,
      middle = joint + lerp(gives.bend, gives.back, behind),
      past = !i && thumb ? inBall(along, away) : sstep(middle - gives.over, middle + gives.over, along);
    add(i ? first + i - 1 : PALM, before * (1 - past));
    before *= past;
    joint += hand.length[first + i];
  }
  add(first + joints.length - 2, before);
}

// The skin of the fold between thumb and first finger goes with the fold's own bone: whole at its middle, and toward either side less, as the
// palm or the thumb has more of it.
function givesWay(bones, place, hand) {
  const within = sstep(FOLD.over, FOLD.whole, Math.hypot(...place.map((v, k) => v - hand.edge[k])));
  if (!within) return;
  let thumb = 0,
    rest = 0;
  for (const [bone, share] of bones)
    if (bone >= hand.thumb) thumb += share;
    else rest += share;
  const sides = thumb + rest,
    fold = within * 2 * Math.min(thumb, rest);
  if (fold < 0.01) return;
  // what the lesser side had, and as much of the greater, goes to the fold
  for (const [bone, share] of bones) bones.set(bone, share * (1 - fold / 2 / (bone >= hand.thumb ? thumb : rest)));
  bones.set(hand.fold, fold * sides);
}

/**
 * The bones a place of the sculpted hand follows.
 * @param {number[]} place
 * @param {object} hand - motion/people/figure-fingers.js, handOf.
 * @param {HandChain[]} chains
 * @returns {number[]} Up to four, each its number (the palm's is -1) and then its share.
 */
function sharesOf(place, hand, chains) {
  const on = chains.map(chain => onChain(place, chain, hand)),
    [nearest, next] = on.map((_, number) => number).sort((a, b) => on[a].away - on[b].away),
    bones = new Map(),
    // the skin between two fingers goes with both, and so does that between the thumb and the first finger's side, which is broader
    apart = on[next].away - on[nearest].away,
    byThumb = nearest === hand.fingers || next === hand.fingers,
    shared = 0.5 * (byThumb ? sstep(THUMB_WEBBED, 0, apart) * sstep(0.078, 0.058, on[hand.fingers].along) : sstep(WEBBED, 0, apart));
  followed(chains[nearest], on[nearest], hand, 1 - shared, bones);
  if (shared) followed(chains[next], on[next], hand, shared, bones);
  if (nearest < hand.fingers && bones.get(PALM)) {
    // the skin that runs from the palm to the thumb
    const { along, away } = on[hand.fingers],
      ball = bones.get(PALM) * inBall(along, away) * sstep(0.075, 0.05, along);
    bones.set(PALM, bones.get(PALM) - ball).set(hand.thumb, ball);
  }
  givesWay(bones, place, hand);
  const kept = [...bones].sort((a, b) => b[1] - a[1]).filter(([, share], i) => i < 4 && share > 0.01),
    whole = kept.reduce((sum, [, share]) => sum + share, 0);
  return kept.flatMap(([bone, share]) => [bone, share / whole]);
}

/**
 * How much the form of the hand matters at a place when it is thinned, 1 and more.
 * @param {number[]} place
 * @param {object} hand
 * @param {HandChain[]} chains
 * @returns {number}
 */
function careFor(place, hand, chains) {
  let care = 1;
  for (const chain of chains) {
    const { away, along } = onChain(place, chain, hand);
    if (away > 0.013) continue;
    let joint = 0;
    care = Math.max(care, 1 + CARED.joint * sstep(0.02, 0.01, Math.abs(along)));
    for (let i = 0; i + 1 < chain.joints.length; i++) {
      joint += hand.length[chain.first + i];
      const tip = i + 2 === chain.joints.length;
      care = Math.max(care, 1 + (tip ? CARED.tip : CARED.joint) * sstep(0.012, 0.004, Math.abs(along - joint + (tip ? 0.004 : 0))));
    }
  }
  return care;
}

/**
 * The row of the hand's chart a finger's lines and nail are drawn from: that of the finger of four it stands nearest to.
 * @param {object} hand
 * @param {number} chain - A finger by its number, or the thumb after them.
 * @returns {object}
 */
const chartRow = (hand, chain) =>
  HAND_CHART.fingers[chain === hand.fingers ? HAND_CHART.fingers.length - 1 : Math.round(hand.place[chain])];

/**
 * Where a place lies in the hand's chart (math/people/hand-chart.js).
 * @param {number[]} place
 * @param {number} facing - How far the skin there faces the palm's way, -1 to 1.
 * @param {object} hand
 * @param {HandChain[]} chains
 * @returns {{ palm: number, backs: number, low: number, back: number }} How far across it lies seen from the palm and from the back, how far down;
 *   and `back`, more than 0 where it is the back's.
 */
function chartPlace(place, facing, hand, chains) {
  const on = onNearest(place, hand, chains),
    { along, behind, aside, bone, away, number } = on,
    { a: middle, b: root, joints } = chartRow(hand, number),
    { first, joints: own } = chains[number];
  let begins = 0;
  for (let i = 0; i < bone; i++) begins += hand.length[first + i];
  // of a finger with more joints or fewer, by how far down it a joint is
  const share = ((bone + (along - begins) / hand.length[first + bone]) / (own.length - 1)) * (joints.length - 1),
    joint = clamp(Math.floor(share), 0, joints.length - 2),
    down = root + lerp(joints[joint], joints[joint + 1], share - joint),
    finger = ofFinger(on, hand),
    thick = number === hand.fingers ? 1 : hand.thick,
    round = ((away + 0.0015) * 1000) / thick,
    onSkin = across => lerp((place[2] * 1000) / hand.broad(place[1]), middle + round * Math.atan2(aside, across), finger);
  return {
    palm: onSkin(-behind),
    backs: onSkin(behind),
    low: lerp((-0.6 - place[1]) * 1000, down, finger),
    back: lerp(-facing, behind / (away || 1), finger),
  };
}

/**
 * How much blood shows through the skin at a place: at the fingers' ends, over their joints and knuckles, and in the pads of the palm.
 * @param {number[]} place
 * @param {number} facing - How far the skin there faces the palm's way, -1 to 1.
 * @param {object} hand
 * @param {HandChain[]} chains
 * @returns {number} 0 to 1.
 */
function flushOf(place, facing, hand, chains) {
  const on = onNearest(place, hand, chains),
    chain = chains[on.number],
    thumb = on.number === hand.fingers,
    behind = sstep(-0.1, 0.5, on.back),
    knuckle = thumb ? 0 : 0.55 * bell(on.along, 0.009) * behind,
    // the thumb's first joint lies deep in its ball
    joint = 0.62 * nearJoint(on, chain, hand, 0.0075) * behind * (thumb ? sstep(0.05, 0.065, on.along) : 1),
    [, down, across] = place;
  let end = 0;
  for (let i = 0; i + 1 < chain.joints.length; i++) end += hand.length[chain.first + i];
  const tip = 0.8 * sstep(end - 0.024, end - 0.006, on.along),
    pads =
      0.55 *
      sstep(0.1, 0.7, facing) *
      (bell(down + 0.73, 0.012) + bell(down + 0.67, 0.02) * bell(Math.abs(across / hand.broad(down)) - 0.026, 0.014));
  return clamp(Math.max(knuckle, joint, tip, pads), 0, 1);
}

/**
 * How one person's hand differs from the sculpted one, a man's of middling years.
 * @typedef {object} HandKind
 * @property {number} broad - Its breadth and thickness beside that one's.
 * @property {number} bony - How far its joints and cords stand out and the flesh between has gone: 0 as sculpted, 1 in great age, less than 0 in a child.
 */
/** The sculpted hand's own kind. */
const PLAIN = Object.freeze({ broad: 1, bony: 0 });

/**
 * Moves a place of the sculpted hand to where it is in one of a kind.
 * @param {number[]} place - Changed.
 * @param {number} facing
 * @param {object} hand
 * @param {HandChain[]} chains
 * @param {HandKind & { cords: ?number[][] }} kind - `cords`: those of its back (hand-solid.js, cordsOf), which it sinks between where the mesh is fine enough.
 * @returns {number[]} `place`.
 */
function ofKind(place, facing, hand, chains, { broad, bony, cords }) {
  const on = onNearest(place, hand, chains),
    chain = chains[on.number],
    finger = ofFinger(on, hand),
    // a finger grows or thins about its bone
    more = finger * (broad * (1 + bony * lerp(-KNOBBY.between, KNOBBY.joint, nearJoint(on, chain, hand, 0.008))) - 1),
    { back, across } = chain.frames[on.bone],
    // the palm about its middle, but not where the wrist goes into the arm; and between its cords the back sinks in
    [u, v, z] = place,
    palm = (1 - finger) * sstep(-0.645, -0.675, v),
    sunk = cords ? bony * KNOBBY.sunk * palm * sstep(0.2, 0.8, -facing) * (1 - corded(cords, v, z)) : 0;
  for (let k = 0; k < 3; k++) place[k] += more * (on.behind * back[k] - on.aside * across[k]);
  place[0] += palm * (broad - 1) * u * 0.8 + sunk;
  place[2] += palm * (broad - 1) * z;
  return place;
}

export { PLAIN, careFor, chartPlace, chartRow, flushOf, ofKind, sharesOf };
