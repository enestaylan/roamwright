/**
 * The bones every person's figure is skinned to, numbered, and the lengths and heights its builders and poses share.
 * @module
 */
// The bones every person's figure is skinned to, numbered, and the heights of the shoulders and hips the limbs hang from: all a
// body's builders need of the skeleton (geometry/figure-body.js), apart from the bones themselves (rendering/figure-skeleton.js), so that
// the pool's workers can build a body without Three.js's scene objects or the page's materials.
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
  BONES = 39;
// The bones a head's builders weight to (figure-head.js, figure-head-features.js): of the brows, the mouth's corners and the eyes, left then right.
const HEAD_BONES = { head: HEAD, lid: LIDS, jaw: JAW, brow: [BROW_L, BROW_R], corner: [MOUTH_L, MOUTH_R], eye: [EYE_L, EYE_R] };
// In figure units (a figure of full size stands 1.8 m).
const SHOULDERS = 1.43,
  HIPS = 0.93,
  CHEST_AT = 1.12, // where the chest turns on the hips: the small of the back
  THIGH = 0.46, // hip to knee, and knee to ankle
  SHANK = 0.389,
  ANKLE = 0.085, // the ankle above the sole, and the ball of the foot (where the toes bend) before the ankle
  BALL = 0.125,
  BOOT_HEEL = 0.07, // the crowd’s rigid sole rolls about the welt at these distances behind and ahead of the ankle
  BOOT_TOE = 0.206,
  UPPER_ARM = 0.33, // the elbow below the shoulder, the wrist below the elbow,
  FOREARM = 0.315,
  PALM = 0.055, //     the middle of the palm below the wrist (where a hand rests on what it holds)
  GRIP = 0.09; //      and the bone of what a hand holds below the wrist

export {
  ANKLE,
  ARM_L,
  ARM_R,
  BALL,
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
  HIPS,
  ITEM_L,
  ITEM_R,
  JAW,
  LEG_L,
  LEG_R,
  LIDS,
  MOUTH_L,
  MOUTH_R,
  OPEN_L,
  OPEN_R,
  PALM,
  PELVIS,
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
