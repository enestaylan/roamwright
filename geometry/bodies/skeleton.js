/**
 * A skeleton told by the names of its bones and the lengths between them, and nothing else of the body: what every movement
 * (motion/people/movement.js) and every pose of a crowd is told. A child, a giant, a puppet and somebody with four arms are each one such row.
 *
 * At rest the figure stands facing +z, its root on the ground under the hips, and every limb hangs straight down: that is the pose its
 * bones have with all their turns at nothing. The root carries the chest and the legs, the chest the head and the arms.
 *
 * ```js
 * import { bindBody, jointsOf, skeletonOf } from 'roamwright/geometry/bodies/skeleton.js';
 *
 * const fourArmed = skeletonOf({ high: 2.4, arm: 1.1, shoulders: [1.43, 1.2] }), // 2.4 m, longer arms, and two pairs of them
 *   joints = jointsOf(fourArmed); // { name, on, at }: what to make bones or groups of, and where each stands on the one that carries it
 * const body = bindBody(fourArmed); // the bones a movement turns; hand it yours: bindBody(fourArmed, name => group.getObjectByName(name))
 * ```
 *
 * @level part
 * @need a skeleton of my own proportions for a movement to turn: a child, a giant, a puppet, four arms
 * @module
 */
import {
  ANKLE,
  BALL,
  BOOT_HEEL,
  BOOT_TOE,
  CHEST_AT,
  FIGURE_HEIGHT,
  FOREARM,
  HEAD_JOINT,
  HIPS,
  PALM,
  SHANK,
  SHOULDERS,
  THIGH,
  UPPER_ARM,
} from './figure-bones.js';

const SHOULDER_OUT = 0.2, // metres from the middle to a common shoulder, and to a hip
  HIP_OUT = 0.1,
  LATER = 0.5; // how much later in its swing each further pair of arms goes, a share of the half stride an arm swings in

/**
 * @typedef {object} SkeletonLimb One limb, an arm or a leg.
 * @property {'arm' | 'leg'} does What it is for: an arm hangs from the chest, a leg stands on the ground.
 * @property {-1 | 1} side Which side of the body it is on, by the sign of x.
 * @property {string[]} bones The names of its bones: upper arm, forearm and hand, or thigh, shin, foot and (where they bend) toes.
 * @property {number[]} at Where its first joint is, [x, y, z] metres in the figure as it stands.
 * @property {number[]} long The lengths of its bones, metres: of an arm to the elbow, the wrist and the middle of the palm; of a leg to the knee and
 *   the ankle, and the ankle over the sole.
 * @property {number[]} [sole] Of a leg: how far the sole goes behind the ankle and before it to where it rolls over, metres.
 * @property {number} [phase] How much later it swings than the first pair, a share of a stride.
 *
 * @typedef {object} Skeleton
 * @property {{ root: string, chest: string, head: string }} trunk The names of the trunk's bones.
 * @property {number} chestAt The height of the small of the back, where the chest turns on the hips, metres.
 * @property {number[]} headAt Where the head turns, [x, y, z] metres.
 * @property {number} high How high the figure stands, metres.
 * @property {boolean} mirrored Whether the figure is modelled mirrored, its right hand toward +x: the engine's own people are, and are drawn turned over.
 * @property {SkeletonLimb[]} limbs Its limbs, the left one of a pair before the right one.
 */

/** The heights and lengths of a person's own skeleton (geometry/bodies/figure-bones.js), by the names an actor and a crowd's rig have. @type {Skeleton} */
export const PERSON_SKELETON = skeletonOf({ mirrored: true });

/**
 * A skeleton of other proportions than a person's, or the same.
 *
 * @param {object} [of]
 * @param {number} [of.high] How high it stands, metres; the legs' and arms' own lengths come out of it.
 * @param {number} [of.leg=1] How long its legs are for a person of that build, times; a small child's 0.8, a long-legged giant's 1.15.
 * @param {number} [of.arm=1] And its arms.
 * @param {number[]} [of.shoulders] The heights of its shoulders, metres of a person 1.8 m high: a pair of arms at each. None for a body without arms.
 * @param {number} [of.shoulderOut] How far each shoulder is from the middle, and each hip, metres of the same.
 * @param {number} [of.hipOut]
 * @param {(name: string) => string} [of.named] What a bone is called: told `root`, `chest`, `head`, `armL`, `foreL`, `handL`, `legL`, `shinL`, `footL`,
 *   `toesL` and the same with R; of a second pair of arms `arm2L` and so on.
 * @param {boolean} [of.mirrored=false] Whether its right hand is toward +x ({@link Skeleton}).
 * @returns {Skeleton}
 */
export function skeletonOf({
  high,
  leg = 1,
  arm = 1,
  shoulders = [SHOULDERS],
  shoulderOut = SHOULDER_OUT,
  hipOut = HIP_OUT,
  named = name => name,
  mirrored = false,
} = {}) {
  const longer = (THIGH + SHANK) * (leg - 1),
    stands = FIGURE_HEIGHT + longer,
    size = high === undefined ? 1 : high / stands,
    left = mirrored ? -1 : 1,
    limbs = [];
  if (!(size > 0)) throw new Error(`A skeleton stands ${high} m high, and must stand on the ground`);
  const pair = (does, bones, at, long, more) => {
    for (const side of [left, -left])
      limbs.push({
        does,
        side,
        bones: bones.map(bone => named(bone + (side === left ? 'L' : 'R'))),
        at: [side * at[0] * size, at[1] * size, 0],
        long: long.map(v => v * size),
        ...more,
      });
  };
  pair('leg', ['leg', 'shin', 'foot', 'toes'], [hipOut, HIPS + longer], [THIGH * leg, SHANK * leg, ANKLE], {
    sole: [BOOT_HEEL * size, BOOT_TOE * size],
    ball: BALL * size,
  });
  shoulders.forEach((height, i) => {
    const which = i ? String(i + 1) : '';
    pair('arm', [`arm${which}`, `fore${which}`, `hand${which}`], [shoulderOut, height + longer], [UPPER_ARM * arm, FOREARM * arm, PALM], {
      phase: (i * LATER) / 2,
    });
  });
  return {
    trunk: { root: named('root'), chest: named('chest'), head: named('head') },
    chestAt: (CHEST_AT + longer) * size,
    headAt: [HEAD_JOINT[0] * size, (HEAD_JOINT[1] + longer) * size, HEAD_JOINT[2] * size],
    high: stands * size,
    mirrored,
    limbs,
  };
}

/**
 * The joints of a skeleton, for whoever makes bones or groups of them: each with the name of the one that carries it, which comes before it.
 *
 * @param {Skeleton} skeleton
 * @returns {{ name: string, on: string | null, at: number[] }[]} `at` is where it stands on that one, [x, y, z] metres.
 */
export function jointsOf({ trunk, chestAt, headAt, limbs }) {
  const joints = [
    { name: trunk.root, on: null, at: [0, 0, 0] },
    { name: trunk.chest, on: trunk.root, at: [0, chestAt, 0] },
    { name: trunk.head, on: trunk.chest, at: [headAt[0], headAt[1] - chestAt, headAt[2]] },
  ];
  for (const { does, bones, at, long, ball } of limbs) {
    const onChest = does === 'arm';
    joints.push({ name: bones[0], on: onChest ? trunk.chest : trunk.root, at: [at[0], at[1] - (onChest ? chestAt : 0), at[2]] });
    joints.push({ name: bones[1], on: bones[0], at: [0, -long[0], 0] });
    joints.push({ name: bones[2], on: bones[1], at: [0, -long[1], 0] });
    if (bones[3]) joints.push({ name: bones[3], on: bones[2], at: [0, -long[2], ball] });
  }
  return joints;
}

/**
 * @typedef {{ x: number, y: number, z: number, set: (x: number, y: number, z: number) => void }} Turns
 * @typedef {{ position: Turns, rotation: Turns }} BodyBone A bone as a movement writes it: a three.js bone or group, or a plain record.
 * @typedef {{ side: number, phase: number, upper: BodyBone, fore: BodyBone, hand: BodyBone, long: number[], at: number[] }} BodyArm
 * @typedef {{ side: number, thigh: BodyBone, shin: BodyBone, foot: BodyBone, long: number[], at: number[] }} BodyLeg
 * @typedef {object} Body The bones of one figure, found by their names once, so that no frame looks for any.
 * @property {BodyBone} root
 * @property {BodyBone} chest
 * @property {BodyBone} head
 * @property {BodyArm[]} arms Those it has, the left one of a pair before the right one.
 * @property {BodyLeg[]} legs Its two, or none.
 * @property {BodyArm} left The first pair's left arm; one it does not have is written and never seen, so that no movement asks whether there is one.
 * @property {BodyArm} right
 * @property {object} rig Its legs' lengths as the stride takes them (motion/walking/biped-cycle.js).
 * @property {number} size How long its legs are against a person's.
 * @property {number} hand On which side of x its right hand is, 1 or -1.
 */

const turns = (order = '') => ({
  x: 0,
  y: 0,
  z: 0,
  order,
  set(x, y, z) {
    this.x = x;
    this.y = y;
    this.z = z;
  },
});
const plainBone = () => ({ position: turns(), rotation: turns('XYZ') });

/**
 * Finds a skeleton's bones, once, for the movements that turn them.
 *
 * @param {Skeleton} [skeleton]
 * @param {((name: string) => BodyBone | undefined) | Record<string, BodyBone>} [bones] Gives a bone by its name. Left out, the bones are plain records, for
 *   whoever reads the angles and draws them their own way.
 * @returns {Body}
 */
export function bindBody(skeleton = PERSON_SKELETON, bones = plainBone) {
  const find = typeof bones === 'function' ? bones : name => bones[name],
    boneOf = name => {
      const bone = find(name);
      if (!bone) throw new Error(`This figure has no bone "${name}", which its skeleton names`);
      if (bone.rotation.order && bone.rotation.order !== 'XYZ')
        throw new Error(`The bone "${name}" turns in the order ${bone.rotation.order}, not XYZ`);
      return bone;
    },
    { trunk, limbs, mirrored } = skeleton,
    hand = mirrored ? 1 : -1,
    arms = [],
    legs = [];
  for (const { does, side, bones: names, at, long, phase = 0 } of limbs)
    if (does === 'arm') {
      const [upper, fore, palm] = names.map(boneOf);
      arms.push({ side, phase, upper, fore, hand: palm, long, at });
    } else {
      const [thigh, shin, foot] = names.slice(0, 3).map(boneOf);
      legs.push({ side, thigh, shin, foot, long, at });
    }
  const spare = side => ({ side, phase: 0, upper: plainBone(), fore: plainBone(), hand: plainBone(), long: [UPPER_ARM, FOREARM, PALM], at: [side * SHOULDER_OUT, SHOULDERS, 0] }), // prettier-ignore
    first = limbs.find(limb => limb.does === 'leg'),
    hipHeight = first ? first.at[1] : skeleton.chestAt * (HIPS / CHEST_AT);
  return {
    root: boneOf(trunk.root),
    chest: boneOf(trunk.chest),
    head: boneOf(trunk.head),
    arms,
    legs,
    left: arms.find(arm => arm.side !== hand) ?? spare(-hand),
    right: arms.find(arm => arm.side === hand) ?? spare(hand),
    rig: {
      hipHeight,
      thigh: first ? first.long[0] : THIGH,
      shin: first ? first.long[1] : SHANK,
      ankleHeight: first ? first.long[2] : ANKLE,
      heelOffset: first ? first.sole[0] : BOOT_HEEL,
      ballOffset: first ? first.sole[1] : BOOT_TOE,
    },
    size: hipHeight / HIPS,
    hand,
    chestAt: skeleton.chestAt,
  };
}
