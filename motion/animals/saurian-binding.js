/**
 * What a saurian is measured for before it can move (saurian-pose.js): its legs, its tail, its jaws and how high it stands.
 *
 * ```js
 * const manner = Object.values(SAURIAN_MANNERS)[0];
 * const beast = createSaurianFigure({ build: THEROPOD, manner, material });
 * const state = bindSaurian(beast, saurianJoints(THEROPOD), { ...manner, stride: 1.1 }, THEROPOD.hip); // for `saurianPose`
 * ```
 *
 * @level part
 * @need a dinosaur or a dragon of my own measured so that it can walk
 * @module
 */

import { bindHockFoot, createPlantedGait } from './planted-limb.js';
import { createStance } from './saurian-stance.js';
import { bindWing } from './wing-beat.js';

/**
 * The state one saurian is moved from. Bind it to its bones as they stand at rest.
 * @param {object} figure `bones`. @param {Object<string, [number[], string | null]>} joints Its joints in metres (`saurianJoints`).
 * @param {SaurianManner} manner @param {number} hip Metres to its hip.
 * @param {Object<string, { open: number[], closed: number[] }>} [wings] Each wing bone's turn (a quaternion) spread and folded.
 * @returns {object} The state, which `saurianPose` moves on each frame: what it does now as shares from 0 to 1 (`fight`, `down`, `air` and the like), its
 *   gait, and the bones it turns. The caller sets `gape`, the angle in radians the jaw is sculpted open by.
 */
function bindSaurian({ bones }, joints, manner, hip, wings = null) {
  const gait = createPlantedGait({
      stride: manner.stride * hip,
      radius: Math.abs(joints.footR[0][0]),
      duty: manner.duty ?? 0.56,
      minimum: 0.22,
      slopeLimit: 0.35,
    }),
    side = suffix => {
      const parts = ['thigh', 'shank', 'hock', 'foot'].map(name => name + suffix);
      return {
        sign: suffix === 'L' ? -1 : 1,
        arm: bones['arm' + suffix],
        fore: bones['fore' + suffix],
        hand: bones['hand' + suffix],
        grip: bones['grip' + suffix],
        leg: [...parts.map(name => bones[name]), bones['toes' + suffix]],
        wing: wings && bindWing(bones, wings, suffix),
        place: bindHockFoot(
          gait,
          bones.hips,
          parts.map(name => joints[name][0]),
          parts.map(name => bones[name]),
          { rock: -0.9 / hip, raise: 1.3 / hip, limit: 0.16 * hip },
        ),
      };
    };
  return {
    bones,
    manner,
    hip,
    rest: joints.hips[0][1],
    middle: joints.hips[0][0],
    gait,
    stance: createStance(),
    left: side('L'),
    right: side('R'),
    tail: ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'].map(name => bones[name]),
    fight: 0,
    attack: 0,
    swing: 0,
    down: 0,
    fell: 1, // the side it goes over to
    thrash: 0,
    held: 0,
    roar: 0,
    reach: 0,
    hold: 0,
    hurl: 1,
    maimed: 0, // its left arm broken, hanging
    air: 0,
    beat: 0,
    power: 0,
    talons: 0,
    lookYaw: 0,
    lookPitch: 0,
    drag: 0, // how far the tail's end is behind the body's turning
    lean: 0,
  };
}

export { bindSaurian };
