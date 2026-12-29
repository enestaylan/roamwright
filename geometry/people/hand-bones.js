/**
 * The bones of a hand: four fingers of three each (or as many as it is asked for, of as many bones as its joints say) and a thumb of three,
 * each a chain from its knuckle, how thick the flesh is about them, and the poses that say which way every bone runs. Plain arithmetic, for
 * the pool's workers and the page alike.
 *
 * Lengths are figure units (a figure of full size stands 1.8 m) in the arm's frame, which starts at the shoulder: u toward the
 * palm's side, v up the arm (the hand hangs at negative v), z across the palm from the little finger to the first. A hand's
 * own x is -u for the right hand and u for the left.
 *
 * ```js
 * const hand = chainsOf([0.05, 0.03, 0.024], 3); // three fingers, of three bones each
 * ```
 *
 * @level part
 * @need a hand with three fingers, or six, or longer ones
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

/** How many fingers a hand has beside its thumb: a person's, and the fewest and the most one can be given. */
const FINGERS = { usual: 4, least: 2, most: 6 };
/** By how many fingers a hand has: how much broader its palm is at the knuckles, and how much thicker each finger, than one of four. */
const BUILDS = { 2: [0.78, 1.5], 3: [0.9, 1.22], 4: [1, 1], 5: [1.13, 0.86], 6: [1.25, 0.76] };
const BROADENS = [-0.625, -0.7]; // between which heights a palm comes to be so much broader: at the wrist it is as broad as any
// What follows is of a hand of four fingers. One of more or fewer has its own between these, spread evenly over them (alongFingers).
const KNUCKLES = [
    [0.003, -0.72, 0.0325],
    [0.0015, -0.7235, 0.011],
    [0.0025, -0.719, -0.0105],
    [0.0055, -0.7115, -0.0305],
  ], // each finger's root, from the first to the little one: they stand in an arc, seen from the back and from the finger tips
  // how long each bone of a finger is beside the middle one's, from the knuckle out (near to Buryanov and Kotiuk 2010; the middle finger is
  // 0.43 of the hand from the crease of the wrist, and the little one ends at the ring finger's last joint)
  LONG = [
    [0.89, 0.85, 0.93],
    [1, 1, 1],
    [0.93, 0.98, 1],
    [0.77, 0.76, 0.95],
  ];
/** The bones of the middle finger, from the knuckle out, the last with the flesh of its tip. */
const HAND_JOINTS = [0.046, 0.0285, 0.0225];
/** The thumb's root, beside the wrist. */
const THUMB_AT = [0.012, -0.652, 0.019];
/** Its bones: the one in the ball of the thumb, and the two that are seen. */
const THUMB = [0.045, 0.032, 0.027];
/** The way each of them runs in the hand as it is sculpted. */
const THUMB_WAY = [
  [0.34, -0.72, 0.6],
  [0.2, -0.88, 0.42],
  [0.12, -0.94, 0.3],
];
/**
 * Where the fold of skin between the thumb and the first finger begins. It gives way before what is held: a bone without a finger, from the
 * back of the hand to the middle of the fold's edge.
 */
const WEB_FROM = [-0.003, -0.692, 0.046];
/** The middle of that edge, as it is sculpted. */
const WEB_TO = [0.0185, -0.7015, 0.0475];

/**
 * The flesh of a finger and of the thumb, by their joints, in thousandths of a figure's metre (the middle finger's): how far along (a joint's
 * number, and the share of the way to the next), half its breadth, and how far its back and its belly are from the bone.
 */
const FINGER_FLESH = [
    [-0.48, 7, 5, 7],
    [-0.24, 8.4, 8.6, 9],
    [-0.04, 9.6, 11.4, 11],
    [0.2, 9.5, 8.8, 11.2],
    [0.5, 9.1, 7.2, 10.4],
    [0.78, 9.3, 7.5, 8.9],
    [1, 10.1, 8.7, 8],
    [1.25, 9.1, 7.4, 8.8],
    [1.55, 8.3, 6.6, 8.7],
    [1.8, 8.3, 6.7, 7.5],
    [2, 8.7, 7, 6.7],
    [2.25, 8.1, 6, 7.7],
    [2.5, 7.5, 4.8, 7.7],
  ],
  THUMB_FLESH = [
    [-0.1, 10, 9, 9],
    [0.3, 10.5, 9.6, 11],
    [0.7, 10.6, 9.6, 11],
    [1, 11.6, 10.6, 10.4],
    [1.3, 10.1, 8.6, 9.6],
    [1.6, 9.5, 7.7, 9.2],
    [1.85, 10.4, 8.2, 8.7],
    [2, 10.9, 8.3, 8.2],
    [2.25, 10.8, 6.8, 9.6],
    [2.48, 10, 5.1, 9.6],
  ],
  /** Each finger's thickness beside the middle one's. */
  STOUT = [0.97, 1, 0.94, 0.83],
  MILLIMETRE = 0.001;

/**
 * What a list told for four fingers comes to at a place among them.
 * @template {number | number[]} T
 * @param {ArrayLike<T>} list - Of the first finger to the little one.
 * @param {number} place - 0 to 3.
 * @returns {T}
 */
function alongFingers(list, place) {
  const before = Math.floor(place),
    share = place - before,
    [a, b] = [list[before], list[before + 1]];
  if (!share) return a;
  return typeof a === 'number' ? lerp(a, b, share) : a.map((v, k) => lerp(v, b[k], share));
}

/**
 * How far the skin of a finger is from its bone.
 * @param {object} hand
 * @param {number} chain - Which: a finger by its number, or the thumb after them all.
 * @param {number} place - How far along it: the number of a joint and the share of the way to the next, of three.
 * @param {2|3} side - 2 on its back, 3 on its belly.
 * @returns {number}
 */
function fleshAt(hand, chain, place, side) {
  const rows = chain < hand.fingers ? FINGER_FLESH : THUMB_FLESH,
    end = rows[rows.length - 1][0];
  let row = 1;
  while (row < rows.length - 1 && place > rows[row][0]) row++;
  const [before, after] = [rows[row - 1], rows[row]],
    thick = lerp(before[side], after[side], clamp((place - before[0]) / (after[0] - before[0]), 0, 1)),
    past = clamp((place - end) / (3 - end), 0, 1); // its end is round
  return thick * Math.sqrt(1 - past * past) * hand.stout[chain] * MILLIMETRE;
}

const KNUCKLE = (() => {
  const long = Math.hypot(...THUMB_WAY[0]);
  return THUMB_WAY[0].map(v => (v / long) * THUMB[0]);
})(); // where the bone in the ball of the thumb ends in the sculpted hand, from the thumb's root

/**
 * @typedef {object} HandChains What there is of a hand, by how many fingers it has and how long their bones are.
 * @property {number} fingers - How many, beside the thumb. Its chains are numbered so: the fingers from the first to the little one, the thumb, the fold.
 * @property {number} each - The bones of a finger.
 * @property {number} count - All its bones: the fingers' in order from the knuckle out, the thumb's, and the fold's between them.
 * @property {number} thumb - The first bone of the thumb.
 * @property {number} fold - The bone of the fold of skin beside it.
 * @property {number[]} length - Of each bone.
 * @property {number[][]} root - Where each chain starts.
 * @property {number[]} place - Where each finger stands among four, 0 the first and 3 the little one.
 * @property {number[]} stout - How thick each finger is beside the middle one of four, and the thumb last.
 * @property {number} thick - How much thicker a finger of this hand is than the same one of four.
 * @property {(v: number) => number} broad - How much broader the palm is at a height than that of four fingers.
 * @property {number[]} edge - The middle of the fold's edge, as it is sculpted.
 * @property {number[]} foldWay - The way the fold's bone runs there, and its length.
 */
/**
 * A hand's chains for so many fingers whose bones are `joints` long.
 * @param {number[]} joints
 * @param {number} [fingers=4]
 * @returns {HandChains}
 */
function chainsOf(joints, fingers = FINGERS.usual) {
  if (!BUILDS[fingers]) throw new Error(`a hand has ${FINGERS.least} to ${FINGERS.most} fingers beside its thumb, not ${fingers}`);
  const [breadth, thick] = BUILDS[fingers],
    broad = v => (breadth === 1 ? 1 : lerp(1, breadth, sstep(BROADENS[0], BROADENS[1], v))),
    wider = ([u, v, z]) => [u, v, z * broad(v)],
    // two fingers do not stand at the palm's two edges
    [from, to] = fingers === FINGERS.least ? [0.4, 2.6] : [0, FINGERS.usual - 1],
    place = Array.from({ length: fingers }, (_, f) => lerp(from, to, f / (fingers - 1))),
    each = joints.length,
    thumb = fingers * each,
    fold = thumb + THUMB.length,
    [start, edge] = [wider(WEB_FROM), wider(WEB_TO)],
    foldWay = edge.map((v, k) => v - start[k]);
  return {
    fingers,
    each,
    count: fold + 1,
    thumb,
    fold,
    place,
    thick,
    broad,
    edge,
    foldWay,
    stout: [...place.map(at => alongFingers(STOUT, at) * thick), 1],
    root: [...place.map(at => wider(alongFingers(KNUCKLES, at))), wider(THUMB_AT), start],
    length: [
      ...place.flatMap(at => {
        const long = alongFingers(LONG, at);
        return joints.map((joint, i) => joint * long[Math.min(i, long.length - 1)]);
      }),
      ...THUMB,
      Math.hypot(...foldWay),
    ],
  };
}

/**
 * How many chains a hand has: its fingers, the thumb, and the fold of skin between that and the first finger.
 * @param {HandChains} hand
 * @returns {number}
 */
const chainCount = hand => hand.fingers + 2;
/**
 * The bones of one of a hand's chains.
 * @param {HandChains} hand
 * @param {number} chain - A finger by its number, then the thumb, then the fold.
 * @returns {{ first: number, bones: number }} The number of its first, and how many it has.
 */
function chainOf(hand, chain) {
  if (chain < hand.fingers) return { first: chain * hand.each, bones: hand.each };
  return chain === hand.fingers ? { first: hand.thumb, bones: THUMB.length } : { first: hand.fold, bones: 1 };
}

/**
 * Has the fold of skin beside the thumb come half the way the thumb has gone from where it was sculpted.
 * @param {object} pose - Written to; its thumb is set.
 * @param {HandChains} hand
 */
function setFold(pose, hand) {
  const k = hand.thumb * 3;
  setWay(pose, hand.fold, ...hand.foldWay.map((v, n) => v + 0.5 * (pose.way[k + n] * THUMB[0] - KNUCKLE[n])));
}

/**
 * A pose of a hand: `curl`, how far round each finger bone has turned toward the palm from hanging straight down (radians, not
 * kept within a turn: a finger closed on a thin thing goes most of the way round it), and `way`, the way each bone runs
 * (u, v, z, of length 1); `splay`, how far each finger's root is turned to the side (radians, toward the little finger).
 * @param {object} hand
 * @returns {{ curl: Float32Array, way: Float32Array, splay: Float32Array }}
 */
const newPose = hand => ({
  curl: new Float32Array(hand.thumb),
  way: new Float32Array(hand.count * 3),
  splay: new Float32Array(hand.fingers),
});

/**
 * Has a bone of a pose run along (u, v, z), of any length.
 * @param {object} pose
 * @param {number} k - The bone's number.
 * @param {number} u
 * @param {number} v
 * @param {number} z
 */
function setWay(pose, k, u, v, z) {
  const n = Math.hypot(u, v, z);
  pose.way[k * 3] = u / n;
  pose.way[k * 3 + 1] = v / n;
  pose.way[k * 3 + 2] = z / n;
}

/**
 * Has a bone of a finger be curled so far.
 * @param {object} pose
 * @param {number} k - The bone's number.
 * @param {number} curl - Radians toward the palm from hanging straight down.
 * @param {number} [apart=0] - How far the finger's root turns to the side, radians, toward the little finger where more than 0.
 */
function setCurl(pose, k, curl, apart = 0) {
  pose.curl[k] = curl;
  setWay(pose, k, Math.sin(curl), -Math.cos(curl) * Math.cos(apart), -Math.cos(curl) * Math.sin(apart));
}

/**
 * Has the three bones of the thumb run so, and the fold of skin beside it with them.
 * @param {object} pose
 * @param {object} hand
 * @param {number[][]} ways - Of each bone, u, v and z.
 */
function setThumb(pose, hand, ways) {
  for (let i = 0; i < THUMB.length; i++) setWay(pose, hand.thumb + i, ways[i][0], ways[i][1], ways[i][2]);
  setFold(pose, hand);
}

export {
  FINGERS,
  FINGER_FLESH,
  HAND_JOINTS,
  THUMB,
  THUMB_AT,
  THUMB_FLESH,
  THUMB_WAY,
  alongFingers,
  chainCount,
  chainOf,
  chainsOf,
  fleshAt,
  newPose,
  setCurl,
  setFold,
  setThumb,
  setWay,
};
