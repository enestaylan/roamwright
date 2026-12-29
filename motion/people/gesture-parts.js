/**
 * The parts of a person's figure that a gesture (figure-gestures.js) and an act (figure-acts.js) move, as places in an array.
 *
 * ```js
 * const row = new Float32Array(PARTS);
 * row[LA] = -0.6; // the left arm forward
 * ```
 *
 * @level part
 * @need which numbers of a gesture are the arms, the head and the feet
 * @module
 */

/**
 * The parts a gesture (and an act, `motion/people/figure-acts.js`) moves, as places in its array of `PARTS` values. Where a name ends in L or
 * R it is the left or the right one's.
 * - `LA`, `RA`: the upper arms; less is further forward and up. `LZ`, `RZ`: the arms out from the sides (left: more is inward; right:
 * less is). `LY`, `RY`: their turn about their own length (left: more turns the forearm inward; right: less does).
 * - `FL`, `FR`: the elbows (the forearms); less is more bent. `HL`, `HR`: the hand left and the hand right, their turn about the forearm (the right palm up by
 * plus, the left by minus). `TL`, `TR`: the same turn made by the forearms, which carry a wrist's bend round with them. `WL`, `WR`: the wrists' bend; more is toward the back of the hand.
 * - `NOD`, `TURN`, `TILT`: the head. `TWIST`: the trunk's twist. `SHRUG`: the shoulders lifted, 0 to 1.
 * - `LEAN` tips the whole figure forward from the feet, as a run does; `BEND` bends the trunk at the waist over hips that stay where
 * they are, as a bow does.
 * - `SINK`: the hips lowered, and `SHIFT`: shifted forward, in figure units.
 * - `LL`, `LR`: the thighs of legs that are not standing (a climber's, a crawler's).
 * - `WEIGHT`: for an act, the leg the weight is on, 1 all on the right and -1 on the left. `STEP_L`, `STEP_R`: how far forward of its
 * place it sets each foot, in figure units.
 */
export const LA = 0,
  RA = 1,
  LZ = 2,
  RZ = 3,
  FL = 4,
  FR = 5,
  LEAN = 6,
  NOD = 7,
  LY = 8,
  RY = 9,
  TURN = 10,
  TILT = 11,
  TWIST = 12,
  SINK = 13,
  SHIFT = 14,
  SHRUG = 15,
  LL = 16,
  LR = 17,
  BEND = 18,
  HL = 19,
  HR = 20,
  WL = 21,
  WR = 22,
  WEIGHT = 23,
  STEP_L = 24,
  STEP_R = 25,
  TL = 26,
  TR = 27,
  PARTS = 28;
