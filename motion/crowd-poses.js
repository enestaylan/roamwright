/**
 * Auxiliary bone poses and forward-kinematics solver for the 17-bone instanced crowd rig:
 * well windlass cranking, hanging, writhing, riding, melee combat, ready formation, fallen sprawl,
 * kneeling (including fire-tending), ground sitting, and zero-allocation Euler bone walking.
 * @module
 */

import { lerp, sstep, TAU } from '../math/scalar.js';
import { createHash } from '../math/random.js';
import { solveTwoBone } from '../math/two-bone.js';
import { ANKLE, BOOT_HEEL, BOOT_TOE, FOREARM, HIPS, PALM, SHANK, SHOULDERS, THIGH, UPPER_ARM } from './figure-bones.js';
import { solveBipedLeg } from './biped-leg.js';
import { CROWD_BONES } from '../geometry/crowd-weld.js';

const defaultHash = createHash(42);

/** Standard well crank axle height above ground (metres). */
export const WELL_CRANK = 1.45;
/** Standard well crank handle radius (metres). */
export const WELL_ARM = 0.25;
/** Distance (metres) a crowd figure stands in front of a well crank axle. */
export const WELL_STAND = 0.66;

const WELL_RAISE = 11;
const WELL_DROP = 3.5;
const WELL_TURNS = 7;
const wellState = { angle: 0, up: 0, turning: false };

/**
 * Evaluates a shared well windlass cycle (winding up over 11 s in 7 turns, then lowering over 3.5 s).
 * Returns a shared scratch object `{ angle, up, turning }`.
 *
 * @param {number} t Clock time in seconds.
 * @param {number} phase Per-well phase offset in seconds.
 * @returns {{ angle: number, up: number, turning: boolean }}
 */
export function windlass(t, phase) {
  const c = (t + phase) % (WELL_RAISE + WELL_DROP);
  if (c < WELL_RAISE) {
    const u = c / WELL_RAISE;
    wellState.angle = u * WELL_TURNS * TAU;
    wellState.up = u;
    wellState.turning = true;
  } else {
    const u = sstep(0, 1, (c - WELL_RAISE) / WELL_DROP);
    wellState.angle = (1 - u) * WELL_TURNS * TAU;
    wellState.up = 1 - u;
    wellState.turning = false;
  }
  return wellState;
}

// The arm as the crank solves it, in figure units: the upper arm, and the forearm to the middle of the palm on the handle.
const HAND_ON_HANDLE = FOREARM + PALM,
  crankReach = [0, 0];

/**
 * Solves a two-bone reach placing both hands on a rotating well crank handle in front of the figure.
 *
 * @param {object[]} b Crowd rig bones.
 * @param {object} head Head bone.
 * @param {number} t Clock time in seconds.
 * @param {number} phase Windlass phase in seconds.
 * @param {number} [wellStand=WELL_STAND] Distance from crank axle (metres).
 * @param {number} [wellArm=WELL_ARM] Crank radius (metres).
 * @param {number} [wellCrank=WELL_CRANK] Crank axle height (metres).
 * @param {number} [scale=1] The figure's size (its bones' figure units are metres at 1), so a smaller figure reaches up more.
 * @returns {boolean} True while actively turning the crank.
 */
export function crankPose(b, head, t, phase, wellStand = WELL_STAND, wellArm = WELL_ARM, wellCrank = WELL_CRANK, scale = 1) {
  const w = windlass(t, phase);
  if (!w.turning) return false;
  // the handle from the shoulder, in figure units of this figure's size
  const forward = (wellStand - wellArm * Math.cos(w.angle)) / scale,
    rise = (wellCrank + wellArm * Math.sin(w.angle)) / scale - SHOULDERS;
  solveTwoBone(crankReach, UPPER_ARM, HAND_ON_HANDLE, forward, rise, 0.15, UPPER_ARM + HAND_ON_HANDLE - 0.01);
  const swing = crankReach[0],
    bend = crankReach[1];
  b[0].rotation.x = 0.12 + 0.06 * Math.cos(w.angle);
  head.rotation.x = 0.2;
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;
    b[2 + i * 2].rotation.set(-swing, -s * 0.05, -s * 0.12);
    b[3 + i * 2].rotation.x = -bend;
    b[13 + i].rotation.set(-0.1, 0, 0);
  }
  return true;
}

/**
 * Suspended pose with arms spread and raised, head hanging, and legs straight.
 * @param {object[]} b Crowd rig bones.
 * @param {object} head Head bone.
 */
export function hangPose(b, head) {
  b[0].position.set(0, 0, 0);
  b[0].rotation.set(0.06, 0, 0);
  head.rotation.set(0.55, 0.25, 0.1);
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;
    b[2 + i * 2].rotation.set(0, 0, -s * 1.95);
    b[3 + i * 2].rotation.x = -0.12;
    b[13 + i].rotation.set(0.3, 0, 0);
    b[6 + i * 2].rotation.set(0.05, 0, 0);
    b[7 + i * 2].rotation.x = 0.12;
    b[15 + i].rotation.x = 0.55;
  }
}

const WRITHE_SLOW = 0.55;

/**
 * Bound-and-struggling pose with wrists raised above the head and asynchronous head/knee motion.
 * @param {object[]} b Crowd rig bones.
 * @param {object} head Head bone.
 * @param {number} t Clock time in seconds.
 * @param {number} ph Individual phase seed.
 */
export function writhePose(b, head, t, ph) {
  const lift = Math.max(0, Math.sin(t * WRITHE_SLOW + ph)) ** 2,
    strain = Math.sin(t * WRITHE_SLOW * 1.7 + ph * 1.3),
    knee = Math.max(0, Math.sin(t * WRITHE_SLOW * 0.8 + ph * 0.7));
  b[0].position.set(0, -0.02 - 0.03 * knee, 0);
  b[0].rotation.set(0.04 - 0.05 * lift, 0.09 * strain, 0.05 * strain);
  head.rotation.set(0.62 - 0.6 * lift, 0.35 * Math.sin(t * WRITHE_SLOW * 0.6 + ph * 2), 0.12 * strain);
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1,
      drawn = i ? knee : 0.3 * knee;
    b[2 + i * 2].rotation.set(0.08, 0, -s * (2.62 + 0.06 * s * strain));
    b[3 + i * 2].rotation.x = -0.25 - 0.15 * lift;
    b[13 + i].rotation.set(0.2, 0, 0);
    b[6 + i * 2].rotation.set(-0.5 * drawn, 0, s * 0.06);
    b[7 + i * 2].rotation.x = 0.1 + 0.9 * drawn;
    b[15 + i].rotation.x = 0.5 - 0.3 * drawn;
  }
}

/**
 * Seated-astride-a-mount pose rocked by the mount's stride pitch `rock` (radians).
 * @param {object[]} b Crowd rig bones.
 * @param {object} head Head bone.
 * @param {number} rest Idle breath sway.
 * @param {number} shift Idle look shift.
 * @param {number} rock Forward/back stride rock (radians).
 */
export function ridePose(b, head, rest, shift, rock) {
  b[0].position.set(0, -0.47, 0);
  b[0].rotation.set(0.07 + 0.02 * rest + rock, 0.05 * shift, 0);
  head.rotation.set(0.03 - 0.6 * rock, 0.22 * shift, 0);
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;
    b[6 + i * 2].rotation.set(-1.0, 0, s * 0.44);
    b[7 + i * 2].rotation.x = 1.2;
    b[15 + i].rotation.x = -0.12;
    b[2 + i * 2].rotation.set(-0.4, 0, -s * 0.1);
    b[3 + i * 2].rotation.x = -0.95;
    b[13 + i].rotation.set(-0.1, 0, 0);
  }
}

const BLOWS = 0.54;
const PARRY_END = 0.74;
const STRUCK = 0.1;

/**
 * Melee combat pose with four stances (shield-wall, heavy cut, point thrust, skirmisher) and
 * asynchronous strikes, parries, and struck recoils.
 *
 * @param {object[]} b Crowd rig bones.
 * @param {object} head Head bone.
 * @param {object} g Crowd figure (`ph`, `vary`).
 * @param {number} t Clock time in seconds.
 * @param {number} walking Walk blend `[0, 1]`.
 * @param {(x: number, y: number, salt?: number) => number} [hash] Seeded 2D hash returning `[0, 1)`.
 */
export function fightPose(b, head, g, t, walking, hash = defaultHash) {
  const cadence = 0.42 + 0.46 * ((g.ph * 7.31) % 1),
    at = t * cadence + g.ph,
    n = Math.floor(at),
    beat = at - n,
    pick = hash(n, (g.ph * 13) | 0, 91),
    blow = pick < BLOWS ? 1 : 0,
    parry = !blow && pick < PARRY_END ? Math.sin(Math.PI * sstep(0.08, 0.78, beat)) : 0,
    struck = pick > 1 - STRUCK ? Math.sin(Math.PI * sstep(0.1, 0.75, beat)) : 0,
    style = (g.ph * 5.71) % 1,
    shieldWall = style < 0.35,
    heavyCut = style >= 0.35 && style < 0.65,
    point = style >= 0.65 && style < 0.85,
    wind = blow * sstep(0.05, 0.42, beat) * (1 - sstep(0.48, 0.57, beat)),
    cut = blow * sstep(0.48, 0.57, beat) * (1 - sstep(0.72, 1, beat)),
    weave = (1 - blow) * Math.sin(t * (1.4 + 0.8 * g.vary) + g.ph * 5);

  const basePitch = shieldWall ? 0.16 : point ? 0.14 : 0.08;
  const baseTwist = shieldWall ? 0.42 : heavyCut ? 0.22 : point ? 0.35 : 0.28;
  b[0].rotation.x += basePitch + (point ? 0.3 : heavyCut ? 0.24 : 0.18) * cut - 0.1 * wind - 0.32 * struck + 0.08 * parry;
  b[0].rotation.y += baseTwist - (point ? 0.35 : heavyCut ? 0.65 : 0.48) * wind + (heavyCut ? 0.32 : 0.2) * cut - 0.18 * parry;
  head.rotation.set(0.05 + 0.08 * parry - 0.36 * struck, -baseTwist * 0.75 + 0.3 * wind, 0.15 * struck - 0.06 * parry);

  if (point) {
    b[4].rotation.set(-0.88 + 0.38 * wind - 0.72 * cut + 0.08 * weave + 0.12 * parry, 0.1, -0.15);
    b[5].rotation.x = -1.05 - 0.9 * wind + 1.0 * cut - 0.2 * parry;
    b[14].rotation.set(0.32 * wind - 0.28 * cut, 0, 0);
  } else if (shieldWall) {
    b[4].rotation.set(-0.62 - 0.85 * wind - 0.35 * cut + 0.06 * weave + 0.15 * parry, 0.22, -0.14 - 0.12 * wind);
    b[5].rotation.x = -0.95 - 0.55 * wind + 0.75 * cut - 0.25 * parry;
    b[14].rotation.set(-0.18 + 0.3 * wind - 0.18 * cut, 0, 0);
  } else if (heavyCut) {
    b[4].rotation.set(-0.78 - 1.95 * wind + 0.35 * cut + 0.09 * weave, 0.12, -0.22 - 0.38 * wind);
    b[5].rotation.x = -0.35 - 0.95 * wind + 0.15 * cut;
    b[14].rotation.set(-0.38 + 0.55 * wind - 0.12 * cut, 0, 0);
  } else {
    b[4].rotation.set(-0.92 - 1.25 * wind + 0.18 * cut + 0.16 * weave - 0.2 * parry, 0.18, -0.28 - 0.24 * wind);
    b[5].rotation.x = -0.62 - 0.65 * wind + 0.45 * cut - 0.3 * parry;
    b[14].rotation.set(-0.22 + 0.38 * wind, 0, 0);
  }

  const shieldLift = (shieldWall ? -0.78 : -0.52) - 0.38 * parry - 0.48 * struck + 0.12 * wind;
  const shieldAcross = (shieldWall ? 0.98 : 0.78) + 0.22 * parry - 0.2 * wind;
  b[2].rotation.set(shieldLift, shieldAcross, (shieldWall ? 0.05 : 0.14) + 0.38 * struck - 0.12 * parry);
  b[3].rotation.x = (shieldWall ? -1.48 : -1.24) + 0.2 * cut + 0.58 * struck - 0.16 * parry;

  if (walking > 0.5) return;
  const lunge = point ? cut : shieldWall ? 0.55 * cut : 0.45 * cut;
  const crouch = (shieldWall ? 0.09 : 0.055) + 0.055 * lunge + 0.045 * parry;
  b[0].position.y -= crouch;
  b[0].position.z += 0.09 * lunge - 0.065 * struck - 0.03 * parry;
  b[6].rotation.x = -0.42 - 0.12 * (shieldWall ? 1 : 0) - 0.32 * lunge - 0.12 * parry;
  b[7].rotation.x = 0.52 + 0.14 * (shieldWall ? 1 : 0) + 0.32 * lunge + 0.14 * parry;
  b[15].rotation.x = -0.1;
  b[8].rotation.x = 0.18 + 0.16 * lunge;
  b[9].rotation.x = 0.34 + 0.12 * lunge + 0.08 * parry;
  b[16].rotation.x = -0.48;
}

/**
 * Armed formation-ready stance with varied shield heights, weapon rests, and alert weight shifts.
 * @param {object[]} b Crowd rig bones.
 * @param {object} head Head bone.
 * @param {object} g Crowd figure (`ph`, `vary`).
 * @param {number} t Clock time in seconds.
 * @param {number} walking Walk blend `[0, 1]`.
 */
export function readyPose(b, head, g, t, walking) {
  if (walking > 0.45) {
    b[2].rotation.x = lerp(b[2].rotation.x, -0.42, walking);
    b[2].rotation.y = lerp(b[2].rotation.y, 0.45, walking);
    b[3].rotation.x = lerp(b[3].rotation.x, -0.85, walking);
    b[4].rotation.x = lerp(b[4].rotation.x, -0.25, walking);
    b[5].rotation.x = lerp(b[5].rotation.x, -0.55, walking);
    return;
  }
  const breath = Math.sin(t * (0.85 + 0.35 * g.vary) + g.ph),
    scan = Math.sin(t * (0.35 + 0.2 * g.vary) + g.ph * 2.3),
    stance = (g.ph * 4.13) % 1;
  const braced = stance < 0.38,
    relaxed = stance >= 0.72;
  b[0].position.y -= braced ? 0.045 : relaxed ? 0.01 : 0.025;
  b[0].rotation.x += (braced ? 0.07 : 0.03) + 0.018 * breath;
  b[0].rotation.y += (braced ? 0.24 : relaxed ? -0.08 : 0.12) + 0.04 * scan;
  head.rotation.set(0.02 + 0.04 * breath, 0.22 * scan - (braced ? 0.15 : 0), 0.02 * breath);

  b[2].rotation.set(braced ? -0.56 : relaxed ? -0.22 : -0.38, braced ? 0.76 : relaxed ? 0.28 : 0.52, braced ? 0.08 : -0.14);
  b[3].rotation.x = (braced ? -1.28 : relaxed ? -0.52 : -0.92) + 0.04 * breath;

  if (braced) {
    b[4].rotation.set(-0.62 + 0.04 * breath, 0.12, -0.18);
    b[5].rotation.x = -0.85;
    b[14].rotation.set(-0.12, 0, 0);
  } else if (relaxed) {
    b[4].rotation.set(-0.18 + 0.03 * breath, 0.05, 0.22);
    b[5].rotation.x = -0.36;
    b[14].rotation.set(0.08, 0, 0);
  } else {
    b[4].rotation.set(-0.92 + 0.05 * breath, 0.08, -0.12);
    b[5].rotation.x = -1.25;
    b[14].rotation.set(0.18, 0, 0);
  }

  const lead = braced ? 0.22 : 0.1;
  b[6].rotation.x = -lead;
  b[7].rotation.x = lead * 1.35;
  b[15].rotation.x = -lead * 0.35;
  b[8].rotation.x = lead * 0.55;
  b[9].rotation.x = lead * 0.65;
  b[16].rotation.x = -lead * 0.9;
}

const FALLEN_ARM = 0.07; // radians a fallen body's upper arms lie behind its trunk: on the ground it lies on
/**
 * Uneven fallen casualty sprawl blended onto the current pose as `g.fall` increases.
 * @param {object[]} b Crowd rig bones.
 * @param {object} head Head bone.
 * @param {object} g Crowd figure (`ph`, `vary`, `fall`).
 * @param {number} blend Sprawl blend weight `[0, 1]`.
 */
export function fallenPose(b, head, g, blend) {
  const s1 = Math.sin(g.ph * 3.17),
    s2 = Math.cos(g.ph * 5.43),
    faceDown = g.fall < 0;
  b[0].rotation.x = lerp(b[0].rotation.x, faceDown ? 0.08 : -0.05, blend);
  b[0].rotation.y = lerp(b[0].rotation.y, 0.28 * s1, blend);
  head.rotation.x = lerp(head.rotation.x, faceDown ? -0.25 : 0.22, blend);
  head.rotation.y = lerp(head.rotation.y, (0.55 + 0.35 * Math.abs(s2)) * (s1 >= 0 ? 1 : -1), blend);
  head.rotation.z = lerp(head.rotation.z, 0.18 * s2, blend);

  // The arms lie on the ground the body lies on, flung out from the sides by different amounts, the elbows barely bent: a little
  // behind the trunk on the back and before it on the face. (Forward of the trunk with the elbows bent, a body on its back held its
  // forearms up in the air.)
  const ground = faceDown ? -FALLEN_ARM : FALLEN_ARM;
  b[2].rotation.set(
    lerp(b[2].rotation.x, ground, blend),
    lerp(b[2].rotation.y, 0.25 * s2, blend),
    lerp(b[2].rotation.z, -0.3 - 0.95 * g.vary, blend),
  );
  b[3].rotation.x = lerp(b[3].rotation.x, -0.08 - 0.22 * Math.abs(s2), blend);
  b[4].rotation.set(
    lerp(b[4].rotation.x, ground * 1.3, blend),
    lerp(b[4].rotation.y, -0.2 * s1, blend),
    lerp(b[4].rotation.z, 0.25 + 1.05 * Math.abs(s1), blend),
  );
  b[5].rotation.x = lerp(b[5].rotation.x, -0.1 - 0.24 * g.vary, blend);

  const drawLeft = s1 > 0;
  const kneeBend = 0.35 + 0.75 * g.vary;
  b[6].rotation.set(
    lerp(b[6].rotation.x, drawLeft ? -kneeBend * 0.55 : -0.08, blend),
    0,
    lerp(b[6].rotation.z, -0.14 - 0.16 * g.vary, blend),
  );
  b[7].rotation.x = lerp(b[7].rotation.x, drawLeft ? kneeBend : 0.15, blend);
  b[8].rotation.set(
    lerp(b[8].rotation.x, drawLeft ? -0.1 : -kneeBend * 0.55, blend),
    0,
    lerp(b[8].rotation.z, 0.14 + 0.16 * Math.abs(s2), blend),
  );
  b[9].rotation.x = lerp(b[9].rotation.x, drawLeft ? 0.18 : kneeBend, blend);
}

const KNEEL = { thigh: 0.35, shin: 0.06, foot: 0.8, drop: 0.47, bow: 0.22, head: 0.32, cloak: 0.75 };
const FEED = { arm: [-0.9, 0.06], fore: -0.5, wrist: [0.15, 1.45] };

/**
 * Kneeling pose on open ground; when `firewood` is true, reaches forward with the right hand to tend a fire.
 * @param {object[]} b Crowd rig bones.
 * @param {object} head Head bone.
 * @param {object|null} cloak Cloak bone, if present.
 * @param {number} rest Idle breath sway.
 * @param {number} shift Idle look shift.
 * @param {boolean} [firewood=false] True to reach forward holding firewood.
 */
export function kneelPose(b, head, cloak, rest, shift, firewood = false) {
  const bow = KNEEL.bow + 0.03 * rest;
  b[0].position.set(0, -KNEEL.drop, 0.02);
  b[0].rotation.set(bow, 0.04 * shift, 0);
  head.rotation.set(KNEEL.head + 0.04 * rest, 0.08 * shift, 0);
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;
    b[6 + i * 2].rotation.set(-KNEEL.thigh - bow, 0, s * 0.06);
    b[7 + i * 2].rotation.x = Math.PI / 2 + KNEEL.thigh - KNEEL.shin;
    b[15 + i].rotation.x = KNEEL.foot;
    b[2 + i * 2].rotation.set(-0.3, -s * 0.1, -s * 0.12);
    b[3 + i * 2].rotation.x = -0.75 - 0.04 * rest;
    b[13 + i].rotation.set(-0.1, 0, 0);
  }
  if (firewood) {
    b[4].rotation.set(FEED.arm[0] + 0.05 * rest, 0, -FEED.arm[1]);
    b[5].rotation.x = FEED.fore;
    b[14].rotation.set(FEED.wrist[0], FEED.wrist[1], 0);
  }
  if (cloak) cloak.rotation.set(KNEEL.cloak, 0, 0);
}

/** Shared rigid-boot leg rig constants used by crowd gait and ground-sitting poses. */
export const CROWD_LEG_RIG = { thigh: THIGH, shin: SHANK, ankleHeight: ANKLE, heelOffset: BOOT_HEEL, ballOffset: BOOT_TOE };

const GROUND = { drop: 0.82, ankle: 0.42, lean: 0.3, splay: 0.16, cloak: 0.9 };
const GROUND_LEG = [0, 0];
solveBipedLeg(GROUND_LEG, CROWD_LEG_RIG, GROUND.ankle, GROUND.drop - (HIPS - ANKLE));

/**
 * Sitting on bare ground with knees drawn up and forearms resting over them.
 * @param {object[]} b Crowd rig bones.
 * @param {object} head Head bone.
 * @param {object|null} cloak Cloak bone, if present.
 * @param {number} rest Idle breath sway.
 * @param {number} shift Idle look shift.
 */
export function groundPose(b, head, cloak, rest, shift) {
  const lean = GROUND.lean + 0.03 * rest;
  b[0].position.set(0, -GROUND.drop, 0);
  b[0].rotation.set(lean, 0.05 * shift, 0);
  head.rotation.set(0.08 + 0.05 * rest, 0.16 * shift, 0.03 * rest);
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1;
    b[6 + i * 2].rotation.set(GROUND_LEG[0] - lean, 0, s * GROUND.splay);
    b[7 + i * 2].rotation.x = GROUND_LEG[1];
    b[15 + i].rotation.x = -GROUND_LEG[0] - GROUND_LEG[1];
    b[2 + i * 2].rotation.set(-0.55 - 0.04 * i, -s * 0.1, -s * 0.2);
    b[3 + i * 2].rotation.x = -0.85 - 0.06 * rest;
    b[13 + i].rotation.set(0.1, 0, 0);
  }
  if (cloak) cloak.rotation.set(GROUND.cloak, 0, 0);
}

const _local = new Float64Array(9);

/**
 * Evaluates world-space transforms (three basis columns + translation, 12 numbers per bone)
 * for all 17 bones of a crowd rig using plain XYZ Euler angles, writing into `out`.
 *
 * @param {{ bones: object[], parentOf: number[], order: number[], base: { elements: ArrayLike<number> } }} rig Crowd rig (`crowdRig`).
 * @param {Float64Array} out Output buffer of length at least `CROWD_BONES * 12`.
 */
export function walkBones(rig, out) {
  const { bones, parentOf, order, base } = rig,
    W = out,
    L = _local,
    P = base.elements;
  for (let n = 0; n < CROWD_BONES; n++) {
    const i = order[n],
      bone = bones[i],
      r = bone.rotation,
      p = bone.position,
      sc = bone.scale,
      a = r.x ? Math.cos(r.x) : 1,
      b = r.x ? Math.sin(r.x) : 0,
      c = r.y ? Math.cos(r.y) : 1,
      d = r.y ? Math.sin(r.y) : 0,
      e = r.z ? Math.cos(r.z) : 1,
      f = r.z ? Math.sin(r.z) : 0,
      ae = a * e,
      af = a * f,
      be = b * e,
      bf = b * f;
    L[0] = c * e * sc.x;
    L[1] = (af + be * d) * sc.x;
    L[2] = (bf - ae * d) * sc.x;
    L[3] = -c * f * sc.y;
    L[4] = (ae - bf * d) * sc.y;
    L[5] = (be + af * d) * sc.y;
    L[6] = d * sc.z;
    L[7] = -b * c * sc.z;
    L[8] = a * c * sc.z;
    const up = parentOf[i],
      o = i * 12;
    let x0, x1, x2, y0, y1, y2, z0, z1, z2, t0, t1, t2;
    if (up < 0) {
      x0 = P[0];
      x1 = P[1];
      x2 = P[2];
      y0 = P[4];
      y1 = P[5];
      y2 = P[6];
      z0 = P[8];
      z1 = P[9];
      z2 = P[10];
      t0 = P[12];
      t1 = P[13];
      t2 = P[14];
    } else {
      const q = up * 12;
      x0 = W[q];
      x1 = W[q + 1];
      x2 = W[q + 2];
      y0 = W[q + 3];
      y1 = W[q + 4];
      y2 = W[q + 5];
      z0 = W[q + 6];
      z1 = W[q + 7];
      z2 = W[q + 8];
      t0 = W[q + 9];
      t1 = W[q + 10];
      t2 = W[q + 11];
    }
    for (let col = 0; col < 3; col++) {
      const lx = L[col * 3],
        ly = L[col * 3 + 1],
        lz = L[col * 3 + 2],
        k = o + col * 3;
      W[k] = x0 * lx + y0 * ly + z0 * lz;
      W[k + 1] = x1 * lx + y1 * ly + z1 * lz;
      W[k + 2] = x2 * lx + y2 * ly + z2 * lz;
    }
    W[o + 9] = x0 * p.x + y0 * p.y + z0 * p.z + t0;
    W[o + 10] = x1 * p.x + y1 * p.y + z1 * p.z + t1;
    W[o + 11] = x2 * p.x + y2 * p.y + z2 * p.z + t2;
  }
}
