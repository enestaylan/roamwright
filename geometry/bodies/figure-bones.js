/**
 * The bones every person's figure is skinned to, numbered, and the lengths and heights its builders and poses share.
 *
 * ```js
 * const size = 0.96; // of this person, against one of full size
 * const shoulder = SHOULDERS * size, // metres from the soles up
 *   lintel = FIGURE_HEIGHT * size + 0.25; // a door to walk through upright
 * ```
 *
 * @level part
 * @need how tall a grown person stands, and at what height the shoulders and hips are
 * @module
 */
/**
 * The bones every person's figure is skinned to, numbered, and the heights of the shoulders and hips the limbs hang from: all a
 * body's builders need of the skeleton (geometry/people/figure-body.js), apart from the bones themselves (rendering/people/figure-skeleton.js), so that
 * the pool's workers can build a body without Three.js's scene objects or the page's materials. `ARM` is the upper arm and `FORE` the forearm, `LEG` the
 * thigh and `SHIN` the lower leg, `HAND` the hand from the wrist, `FOOT` turns at the ankle and `TOE` bends; `HEAD`, `JAW`, `BROW`, `MOUTH` and
 * `EYE` move the face; `CLOAK` and `CAPE` hang from the shoulders; `ITEM` is what a hand holds, `OPEN` its fingers when it holds nothing, `STRING` half a bowstring. A
 * name that ends in L or R is the left or the right one's.
 */
const ROOT = 0, // the hips, which shift and turn over the legs
  HEAD = 1,
  ARM_L = 2,
  FORE_L = 3,
  ARM_R = 4,
  FORE_R = 5,
  LEG_L = 6,
  SHIN_L = 7,
  LEG_R = 8,
  SHIN_R = 9,
  CLOAK = 10,
  LIDS = 11, // the blinking lids
  JAW = 12,
  HAND_L = 13,
  HAND_R = 14,
  ITEM_R = 15, // a drawn weapon with the fingers round it, in each hand
  ITEM_L = 16,
  BELT = 17, // things worn at the belt
  OPEN_R = 18, // the open fingers of an empty weapon hand
  OPEN_L = 19,
  STOWED = 20, // a weapon put away
  BROW_L = 21,
  BROW_R = 22,
  MOUTH_L = 23, // the corners of the mouth
  MOUTH_R = 24,
  EYE_L = 25, // the balls of the eyes
  EYE_R = 26,
  CLOAK_LOW = 27, // the cape below the seat, which folds back over a seat or a kneeling figure's calves
  CAPE_L = 28, // what of a cape hangs beside and behind each arm, which goes with it back and out but not forward
  CAPE_R = 29,
  PELVIS = 30, // the hips' own turn and list over the legs: the trunk below the waist, and what hangs at the belt
  CHEST = 31, // the ribs and shoulders, which turn against the hips in a stride and rise with a breath: the head, the arms and the cloak hang from it
  FOOT_L = 32, // the feet, which turn at the ankle,
  FOOT_R = 33,
  TOE_L = 34, // and the toes, which stay on the ground as the heel rises
  TOE_R = 35,
  HAIR = 36, // the hair that hangs below the nape, which swings
  STRING_UP = 37, // the halves of an archer's bowstring, each hung at a tip of the stave
  STRING_DOWN = 38,
  NECK = 39, // the middle of the neck, which goes half as far as the head does (neck-turn.js)
  BONES = 40;
/**
 * The bones a head's builders weight to (figure-head.js, figure-head-features.js): of the brows, the mouth's corners and the eyes, left then right.
 */
const HEAD_BONES = { head: HEAD, lid: LIDS, jaw: JAW, brow: [BROW_L, BROW_R], corner: [MOUTH_L, MOUTH_R], eye: [EYE_L, EYE_R] };
// In figure units (a figure of full size stands 1.8 m).
/** Where hanging hair swings from, height and depth in metres. */
export const NAPE = [1.5, -0.07];
/** About which a head turns: over the first of the neck's own bones, behind the middle of the skull. */
const HEAD_JOINT = [0, 1.53, -0.025];
/** The middle of the neck, which leans forward from the shoulders. */
const NECK_MIDDLE = [0, 1.565, -0.036];
/** Metres from the soles up to where the arms hang. */
const SHOULDERS = 1.43;
/** Metres from the soles up to where the legs hang. */
const HIPS = 0.93;
/** The height at which the chest turns on the hips: the small of the back. */
const CHEST_AT = 1.12;
/** From the hip to the knee. */
const THIGH = 0.46;
/** From the knee to the ankle. */
const SHANK = 0.389;
/** The ankle above the sole. */
const ANKLE = 0.085;
/** The ball of the foot, where the toes bend, before the ankle. */
const BALL = 0.125;
/** How far behind the ankle the crowd's rigid sole rolls about the welt. */
const BOOT_HEEL = 0.07;
/** How far ahead of the ankle it does. */
const BOOT_TOE = 0.206;
/** The elbow below the shoulder. */
const UPPER_ARM = 0.33;
/** The wrist below the elbow. */
const FOREARM = 0.315;
/** The middle of the palm below the wrist, where a hand rests on what it holds. */
const PALM = 0.055;
/** The bone of what a hand holds below the wrist. */
const GRIP = 0.09;

/** Radius (metres) of a carried standard pole around which a bearer's right fist is sculpted. */
const BEARER_POLE = 0.024;

/** Metres a figure of full size (`h: 1`) stands: its crown over the ground its soles stand on. The body's own units are these
 * metres (a bone 1.53 up stands 1.53 m), so whatever a figure draws, sits on or rides is solved in them; a look's `h` scales
 * the whole figure from here. */
const FIGURE_HEIGHT = 1.8;
/** How much higher a rider's crown is than the same figure's standing, metres: the saddle (1.53 m) and the hips' rise above a seat
 * (0.092 m), less their standing height (0.93 m), with the riding lean. */
const RIDER = 0.675;

export {
  ANKLE,
  ARM_L,
  ARM_R,
  BALL,
  BEARER_POLE,
  BELT,
  BONES,
  BOOT_HEEL,
  BOOT_TOE,
  BROW_L,
  BROW_R,
  CAPE_L,
  CAPE_R,
  CHEST,
  CHEST_AT,
  CLOAK,
  CLOAK_LOW,
  EYE_L,
  EYE_R,
  FIGURE_HEIGHT,
  FOOT_L,
  FOOT_R,
  FOREARM,
  FORE_L,
  FORE_R,
  GRIP,
  HAIR,
  HAND_L,
  HAND_R,
  HEAD,
  HEAD_BONES,
  HEAD_JOINT,
  HIPS,
  ITEM_L,
  ITEM_R,
  JAW,
  LEG_L,
  LEG_R,
  LIDS,
  MOUTH_L,
  MOUTH_R,
  NECK,
  NECK_MIDDLE,
  OPEN_L,
  OPEN_R,
  PALM,
  PELVIS,
  RIDER,
  ROOT,
  SHANK,
  SHIN_L,
  SHIN_R,
  SHOULDERS,
  STOWED,
  STRING_DOWN,
  STRING_UP,
  THIGH,
  TOE_L,
  TOE_R,
  UPPER_ARM,
};

/** What a crowd carries on the cloak's bone (motion/crowds/held-things.js): the hanging hair of who has one of these cannot swing on it. */
export const STANDS_APART = Object.freeze(['stick', 'pram', 'lead']);

/** How many pairs of arms a person may have beside the first (people/more-arms.js). */
export const MOST_PAIRS = 2;
/** The bones of one further arm that carries no fingers of its own: the upper arm, the forearm and the hand. */
export const ARM_BONES = 3;
