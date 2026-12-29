/**
 * People of today as they sit: a figure of the crowd (`crowd-today.js`) bent into a seat once and for all, its hands on a steering wheel
 * or in its lap, with its clothes, skin and hair dyed. A still thing of a few thousand triangles, for who sits in a vehicle and is seen
 * through its windows. Worker-safe.
 *
 * ```js
 * import { seatPerson } from 'roamwright/geometry/people/seated-person.js';
 *
 * const driver = seatPerson(0, { hands: [0.46, 0.34] });
 * driver.position; // metres from the hip joints, facing +z
 * ```
 *
 * @level whole
 * @need a person who sits in a vehicle, seen through its windows
 * @module
 */

import { linearOfScreen } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { solveTwoBone } from '../../math/people/two-bone.js';
import {
  BELT,
  ANKLE,
  ARM_L,
  ARM_R,
  CHEST_AT,
  FORE_L,
  FORE_R,
  FOREARM,
  HAND_L,
  HAND_R,
  HEAD,
  HEAD_JOINT,
  HIPS,
  LEG_L,
  LEG_R,
  LIDS,
  PALM,
  ROOT,
  SHANK,
  SHIN_L,
  SHIN_R,
  SHOULDERS,
  THIGH,
  UPPER_ARM,
} from '../bodies/figure-bones.js';
import { todaysBodies, todaysCrowd } from './crowd-today.js';
import { CROWD_BONES, CROWD_CHEST, CROWD_DYE, CROWD_PANTS, crowdArrays } from './crowd-weld.js';
import { TODAY_LOOKS } from './looks-today.js';
import { TODAY_TONES } from './peoples-today.js';

/** How one sits: radians the hips and then the back lean backwards, metres the feet are ahead of the hips and how far below them. */
export const SEATED = Object.freeze({ lean: 0.34, back: -0.1, feet: Object.freeze([0.74, -0.3]), size: 0.95 });

const FAR = 1, // the figure's level of detail
  ANKLES = [15, 16], // the bones of the crowd's rig that carry the feet
  LAP = [0.3, 0.06];

const rgb = hex => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255].map(value => linearOfScreen(value / 255));

// Rows of a turn about x, then about z within it.
const turned = (x, z = 0) => {
  const [a, b, c, d] = [Math.cos(x), Math.sin(x), Math.cos(z), Math.sin(z)];
  return [c, -d, 0, a * d, a * c, -b, b * d, b * c, a];
};
const times = (m, n) =>
  [0, 1, 2].flatMap(row => [0, 1, 2].map(col => m[row * 3] * n[col] + m[row * 3 + 1] * n[3 + col] + m[row * 3 + 2] * n[6 + col]));
const moved = (m, [x, y, z]) => [0, 1, 2].map(row => m[row * 3] * x + m[row * 3 + 1] * y + m[row * 3 + 2] * z);

// Every bone of the crowd's rig as it stands: what it hangs from and where its joint is. The crowd's figures are mirrored, so its left is +x.
function rigOf({ sx, lx }) {
  const joints = {
    [ROOT]: [-1, [0, 0, 0]],
    [CROWD_CHEST]: [ROOT, [0, CHEST_AT, 0]],
    [HEAD]: [CROWD_CHEST, HEAD_JOINT],
    [BELT]: [ROOT, [0, HIPS, 0]], // the back of a skirt
  };
  for (const [side, arm, fore, hand, leg, shin, ankle] of [
    [1, ARM_L, FORE_L, HAND_L, LEG_L, SHIN_L, ANKLES[0]],
    [-1, ARM_R, FORE_R, HAND_R, LEG_R, SHIN_R, ANKLES[1]],
  ]) {
    joints[arm] = [CROWD_CHEST, [side * sx, SHOULDERS, 0]];
    joints[fore] = [arm, [side * sx, SHOULDERS - UPPER_ARM, 0]];
    joints[hand] = [fore, [side * sx, SHOULDERS - UPPER_ARM - FOREARM, 0]];
    joints[leg] = [ROOT, [side * lx, HIPS, 0]];
    joints[shin] = [leg, [side * lx, HIPS - THIGH, 0]];
    joints[ankle] = [shin, [side * lx, ANKLE, 0]];
  }
  // what else the rig has goes with the back, and the lids with the head
  for (let i = 0; i < CROWD_BONES; i++) joints[i] ??= i === LIDS ? [HEAD, HEAD_JOINT] : [CROWD_CHEST, [0, CHEST_AT, 0]];
  return joints;
}

// How each bone is turned in the seat, from what it hangs from.
function turnsOf(hands) {
  const { lean, back, feet } = SEATED,
    trunk = lean + back,
    // the shoulders and what the hands reach for, from the hips
    shoulder = [
      -(CHEST_AT - HIPS) * Math.sin(lean) - (SHOULDERS - CHEST_AT) * Math.sin(trunk),
      (CHEST_AT - HIPS) * Math.cos(lean) + (SHOULDERS - CHEST_AT) * Math.cos(trunk),
    ],
    arm = solveTwoBone(
      [0, 0],
      UPPER_ARM,
      FOREARM + PALM,
      hands[0] - shoulder[0],
      hands[1] - shoulder[1],
      0.2,
      UPPER_ARM + FOREARM + PALM - 0.03,
    ),
    leg = solveTwoBone([0, 0], THIGH, SHANK, feet[0], feet[1], 0.4, THIGH + SHANK - 0.02, true),
    turns = { [ROOT]: turned(-lean), [CROWD_CHEST]: turned(-back), [HEAD]: turned(trunk * 0.86), [BELT]: turned(-leg[0] + lean) }; // (a skirt is sat on: its back goes with the thighs)
  for (const [side, upper, fore, hand, thigh, shin, ankle] of [
    [1, ARM_L, FORE_L, HAND_L, LEG_L, SHIN_L, ANKLES[0]],
    [-1, ARM_R, FORE_R, HAND_R, LEG_R, SHIN_R, ANKLES[1]],
  ]) {
    turns[upper] = turned(-arm[0] + trunk, side * 0.1);
    turns[fore] = turned(-arm[1], side * -0.16);
    turns[hand] = turned(-0.35);
    turns[thigh] = turned(-leg[0] + lean, side * 0.12);
    turns[shin] = turned(leg[1], side * -0.06);
    turns[ankle] = turned(leg[0] - leg[1] - 0.35);
  }
  return turns;
}

// Who rides a bicycle wears its helmet, and a child sits beside no wheel: neither is seated here.
const SITTERS = TODAY_LOOKS.filter(({ does, child }) => !child && !does.includes('cycle')).map(({ name }) => name);

/** How many different people {@link seatPerson} makes before they come again. */
export const SEATED_LOOKS = SITTERS.length;

let crowd = null, // the looks as the crowd wears them, and the maker of their bodies: made with the first who is seated
  buildBody = null;

/**
 * Seats a person.
 *
 * @param {number} number Which: the same number is the same person in the same clothes.
 * @param {object} [o]
 * @param {number[] | null} [o.hands] Where the hands hold a wheel, metres ahead of the hips and above them; in the lap if not said.
 * @returns {{ position: Float32Array, normal: Float32Array, color: Float32Array, index: Uint16Array | Uint32Array }} A figure facing +z with its
 *   hip joints at the origin, metres; its colours are linear.
 */
export function seatPerson(number, { hands = null } = {}) {
  crowd ??= todaysCrowd({ looks: TODAY_LOOKS });
  buildBody ??= todaysBodies();
  const random = mulberry32(number * 977 + 13),
    pick = list => list[Math.floor(random() * list.length)],
    looks = Object.fromEntries(crowd.looks),
    name = SITTERS[number % SEATED_LOOKS],
    [skin, hair] = crowd.pickSkinHair(null, null, number, (_i, _salt, list) => pick(list), name),
    look = { c1: CROWD_DYE, c2: CROWD_PANTS, shirt: CROWD_DYE, skin: 0xededed, hair: 0x0000e7, ...looks[name] },
    body = buildBody(look, 481 + number * 29, FAR),
    { position, normal, color, aPalette, aJoints, aWeight, index } = crowdArrays(body.parts, null, { hands: body.handSkin }),
    dyes = [null, rgb(pick(TODAY_TONES)), rgb(skin), rgb(hair)],
    joints = rigOf(body),
    turns = turnsOf(hands ? hands.map(value => value / SEATED.size) : LAP),
    bones = [];
  // each bone's turn and place, from the hips' joints outward
  const placed = i =>
    (bones[i] ??= (() => {
      const [up, at] = joints[i],
        turn = turns[i];
      if (up < 0) return { turn, at: moved(turn, [0, -HIPS, 0]), rest: at };
      const from = placed(up);
      return {
        turn: turn ? times(from.turn, turn) : from.turn,
        at: moved(
          from.turn,
          at.map((value, k) => value - from.rest[k]),
        ).map((value, k) => value + from.at[k]),
        rest: at,
      };
    })());
  const out = {
    position: new Float32Array(position.length),
    normal: new Float32Array(position.length),
    color: new Float32Array(position.length),
    index,
  };
  for (let i = 0; i < position.length; i += 3) {
    const v = i / 3,
      share = aWeight[v] / 255,
      dye = dyes[aPalette[v]];
    for (const [joint, weight] of [
      [aJoints[v * 2], share],
      [aJoints[v * 2 + 1], 1 - share],
    ]) {
      if (!weight) continue;
      const { turn, at, rest } = placed(joint),
        p = moved(turn, [position[i] - rest[0], position[i + 1] - rest[1], position[i + 2] - rest[2]]),
        n = moved(turn, [normal[i], normal[i + 1], normal[i + 2]]);
      for (let k = 0; k < 3; k++) {
        out.position[i + k] += (p[k] + at[k]) * weight * SEATED.size;
        out.normal[i + k] += (n[k] / 127) * weight;
      }
    }
    for (let k = 0; k < 3; k++) out.color[i + k] = (color[i + k] / 255) * (dye ? dye[k] : 1);
  }
  return out;
}
