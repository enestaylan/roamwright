/**
 * What a limbed beast is measured for before it can move (limbed-pose.js): its limbs, its knuckles, its mouth, and how high it stands.
 *
 * ```js
 * const beast = createLimbedFigure({ build: PROWLER, manner: LIMBED_MANNERS.prowler, material });
 * const state = bindLimbed(beast, PROWLER, { ...LIMBED_MANNERS.prowler, stride: 0.8 }); // for `limbedPose`
 * ```
 *
 * @level part
 * @need a beast of my own build made ready to walk
 * @module
 */

import { fleshBone, limbBones, limbedJoints } from '../../geometry/animals/limbed-landmarks.js';
import { wingBones } from '../../geometry/animals/limbed-wing.js';
import { bindLimbChain } from '../bodies/limb-chain.js';
import { bindFlight } from './limbed-flight.js';
import { createLimbedGait } from './limbed-gait.js';
import { bindLegless } from './legless-pose.js';
import { grazeOf, neckOf } from './limbed-neck.js';

// where a dead limb's palm lies over the ground, in hip heights, and how far the limb is let out, of its length: a limp one is never quite straight
const ON_BREAST = ['hips', 'spine', 'chest'];

/** The line through a hand's knuckles, on one side: across the way its digits go and the way out of its back. */
function knuckles({ way = [0, 0, 1], up = [0, 1, 0] } = {}, side) {
  const across = [up[1] * way[2] - up[2] * way[1], up[2] * way[0] - up[0] * way[2], up[0] * way[1] - up[1] * way[0]],
    long = Math.hypot(...across),
    mirrored = side === 'L' ? -1 : 1;
  return [across[0] / long, (mirrored * across[1]) / long, (mirrored * across[2]) / long];
}

/** The front of a head's mouth, [x, y, z] from where the skull hangs. */
function mouthOf({ long, slope = 0 }, hip) {
  const size = long * hip,
    [up, along] = [-0.1, 0.92];
  return [0, (up * Math.cos(slope) - along * Math.sin(slope)) * size, (up * Math.sin(slope) + along * Math.cos(slope)) * size];
}

/**
 * The state one beast is moved from. Bind it to its bones as they stand at rest.
 *
 * @param {{ bones: Object<string, object> }} figure Its bones by name.
 * @param {import('../../geometry/animals/limbed-landmarks.js').LimbedBuild} build The beast as numbers: `hip`, the height of its hips in metres, and its lengths in shares of that.
 * @param {LimbedManner} manner How it moves.
 * @param {Object<string, { open: number[], closed: number[] }>} [folds] Its wings' turns, spread and shut (rendering/animals/wing-fold.js), if it has wings.
 * @returns {object} The state, which `limbedPose` moves on each frame: what it does now as shares from 0 to 1, its `gait`, and its `limbs`.
 */
function bindLimbed({ bones }, build, manner, folds = null) {
  const { hip } = build,
    joints = limbedJoints(build),
    limbs = [],
    feet = [];
  for (const limb of build.limbs)
    for (const side of limb.single ? [''] : ['L', 'R']) {
      const names = limbBones(limb, side),
        at = names.slice(0, 4).map((name, i) => {
          const [x, y, z] = limb.at[i];
          return [side === 'L' ? -x * hip : x * hip, y * hip, z * hip];
        }),
        chain = bindLimbChain(
          at,
          names.map(name => bones[name]),
        ),
        right = side === 'R',
        parent = joints[limb.on][0];
      if (!limb.hangs)
        feet.push({
          rest: at[3].map(v => v / hip),
          walk: (limb.phase ?? 0) + (right ? 0.5 : 0),
          run: (limb.run ?? limb.phase ?? 0) + (right ? (limb.lag ?? 0.12) : 0),
        });
      limbs.push({
        name: limb.name + side,
        on: limb.on,
        sign: side === 'L' ? -1 : 1,
        out: limb.single ? 0 : side === 'L' ? -1 : 1, // which way is out from the body
        chain,
        flesh: bones[fleshBone(limb, side)],
        hangs: !!limb.hangs,
        arm: (manner.arms ?? []).indexOf(limb.name),
        first: right || !!limb.single,
        foot: limb.hangs ? -1 : feet.length - 1,
        fore: limb.on !== 'hips',
        root: at[0].map((v, i) => v - parent[i]),
        long: chain.reach,
        // how far its palm can be from its root before the body has to give way: what stands on its toes has a long hand below the wrist
        far: Math.max(1.03 * chain.reach, 1.005 * Math.hypot(at[3][0] - at[0][0], at[3][1] + 0.05 * hip - at[0][1], at[3][2] - at[0][2])),
        rest: at[3].map((v, i) => (v - at[0][i]) / chain.reach),
        palm: at[3],
        across: knuckles(limb.digits, side), // what the digits close about
        grasps: manner.lie.grasp === limb.name + side,
        droop: limb.digits?.way ? Math.atan2(-limb.digits.way[1], limb.digits.way[2]) : 0, // how far down they point at rest, radians
        tip: hip * (limb.digits ? limb.digits.long + 0.6 * (limb.digits.claw ?? 0) : 0), // how far its digits reach before the palm
        offset: (limb.phase ?? 0) + (right ? 0.5 : 0),
      });
    }
  const offset = (name, from) => joints[name][0].map((v, i) => v - joints[from][0][i]);
  return {
    bones,
    build,
    manner,
    hip,
    rest: joints.hips[0],
    spineAt: offset('spine', 'hips'),
    chestAt: offset('chest', 'spine'),
    gape: build.head.gape,
    mouth: mouthOf(build.head, hip), // between its lips, metres in the frame of the head's bone
    gait: createLimbedGait(feet, { hip, stride: manner.stride, first: manner.first, lift: manner.lift }),
    limbs,
    tail: build.joints.tail1 ? ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'].map(name => bones[name]) : [],
    neck: neckOf(build).map(name => bones[name]),
    path: bindLegless(bones, build), // where one without legs has been
    grazing: grazeOf(build),
    lies: hip * Math.max(0, Math.min(...build.trunk.filter(row => ON_BREAST.includes(row[7])).map(row => row[0] - row[3])) - 0.03), // how far down it is to the ground
    ...bindFlight(bones, folds, (build.wings ?? []).map(wingBones)),
    fight: 0,
    attack: 0,
    swing: 0,
    low: 0,
    down: 0,
    fell: 1,
    thrash: 0,
    held: 0,
    roar: 0,
    reach: 0,
    hold: 0,
    maimed: 0,
    limp: 0,
    graze: 0,
    rests: 0,
    air: 0,
    climb: 0,
    climbed: 0,
    lookYaw: 0,
    lookPitch: 0,
    drag: 0,
    slope: 0,
    y: null,
    stood: null, // where it was in the last frame
  };
}

export { bindLimbed };
