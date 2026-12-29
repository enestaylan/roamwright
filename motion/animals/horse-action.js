/**
 * Scene cues laid over the ordinary quadruped gait: a rear, a founder, a stamp, a buck, a head toss and a start at a noise. Distances in a pose are
 * relative to the horse's leg length. A buck and a toss are laid over any pace, so a running herd's stallions can buck and fling
 * their heads as they go.
 *
 * ```js
 * const act = standingAct(0.4, seconds); // what a horse left standing does now: it shakes itself, scratches or does nothing
 * ```
 *
 * @level part
 * @need a horse that rears, stamps, bucks or shies at a noise
 * @module
 */
import { clamp, lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { BONE, LEGS } from './quadruped-rig.js';

/** Standing scene horse with no action cue. Its seed staggers the occasional forefoot stamp. */
export const SCENE_HORSE_IDLE = Object.freeze({ kind: 'idle', time: 0 });
/** Seconds from the start of a rear to all four hooves on the ground. */
export const HORSE_REAR_SECONDS = 2.1;
/** Seconds from the start of a stamp to the forefoot settling. */
export const HORSE_STAMP_SECONDS = 0.46;
/** Seconds from the start of a buck to the hind hooves back on the ground. */
export const HORSE_BUCK_SECONDS = 0.9;
/** Seconds from the start of a head toss to the head carried as before. */
export const HORSE_TOSS_SECONDS = 0.8;
/** Seconds from the start of a shy to the horse standing easy again. */
export const HORSE_SHY_SECONDS = 1.6;
/** Seconds a horse shakes itself, from the ears back. */
export const HORSE_SHAKE_SECONDS = 1.7;
/** Seconds a horse rubs its face on a foreleg. */
export const HORSE_SCRATCH_SECONDS = 4.4;
/** Seconds a horse takes to go down onto its folded legs; it stays there while the cue lasts. */
export const HORSE_LIE_SECONDS = 2.6;
/** Seconds it takes to get up again, forehand first. */
export const HORSE_RISE_SECONDS = 2.2;

const IDLE_ACTS = { every: 34, spread: 0.23, scratch: 0.35 }, // seconds between what a horse left standing does, more by its seed; how often it is a scratch
  idleAct = { kind: 'idle', time: 0 },
  LIE_DEPTH = 0.62, // how far a horse's back comes down when it lies on its breast, against its leg
  REAR_UP = 1,
  STAMP_PERIOD = 21,
  BUCK_TILT = 0.36, // radians the barrel pitches forward over the forehand at the height of a buck
  SHY_DOWN = 0.075, // how far a horse that starts drops over its braced feet and goes back from the noise, in leg lengths,
  SHY_BACK = 0.11,
  SHY_NECK = 0.62, // how far up its neck goes, radians, and how far each joint of it turns to the noise
  SHY_TURN = 0.24,
  TOSS_NECK = 0.95; // radians the neck is flung up and back at the height of a toss

/**
 * What a horse left standing with no rider does by itself: now and then it shakes, or rubs its face on a foreleg.
 * @param {number} seed Its rig's seed.
 * @param {number} t World time, seconds.
 * @returns {{ kind: string, time: number }} The cue for `horsePose`: one record, written again at the next call.
 */
export function standingAct(seed, t) {
  const every = IDLE_ACTS.every + seed * IDLE_ACTS.spread,
    clock = t + seed * 7.3,
    turn = Math.floor(clock / every),
    pick = Math.abs(Math.sin(turn * 12.9898 + seed) * 43758.5453) % 1;
  idleAct.time = clock - turn * every;
  const scratch = pick < IDLE_ACTS.scratch;
  idleAct.kind = idleAct.time > (scratch ? HORSE_SCRATCH_SECONDS : HORSE_SHAKE_SECONDS) ? 'idle' : scratch ? 'scratch' : 'shake';
  if (idleAct.kind === 'idle') idleAct.time = 0;
  return idleAct;
}

/**
 * Folds or lifts the appropriate feet before the quadruped IK pass. Writes into its reusable manner record.
 *
 * @param {object} manner Quadruped body offsets and four held-foot targets; `yaw` and `twist`, radians the neck is turned and rolled.
 * @param {object} rig The horse's quadruped rig.
 * @param {object} action The active cue, or `SCENE_HORSE_IDLE`; a `founder` brings its `fall` (motion/animals/horse-fall.js).
 * @param {number} timeSeconds World time for standing motion.
 * @param {number} still Standing weight, from 0 to 1.
 * @returns {number} How far the horse's body is lowered, in its own lengths.
 */
export function poseHorseAction(manner, rig, action, timeSeconds, still) {
  const time = action.time,
    length = rig.leg;
  if (action.kind === 'rear') {
    const lift = sstep(0, REAR_UP, time) * (1 - sstep(1.08, HORSE_REAR_SECONDS, time)),
      tilt = 0.78 * lift,
      root = rig.joints[BONE.root],
      hind = (rig.legs[2].fz + rig.legs[3].fz) / 2,
      shoulder = rig.joints[LEGS[0]],
      up = shoulder[1] - root[1],
      ahead = shoulder[2] - root[2];
    // Bring the barrel back over the two hind feet as they take its weight.
    manner.pitch = -tilt;
    manner.dz = (hind - root[2]) * (1 - Math.cos(tilt)) - 0.27 * length * lift;
    manner.dy += (root[2] - hind) * Math.sin(tilt) - root[1] * (1 - Math.cos(tilt)) - 0.14 * length * lift;
    manner.roll *= 1 - lift;
    for (let i = 0; i < 2; i++) {
      const foot = manner.legs[i],
        drawn = 1 - i * 0.22; // the off fore a little lower than the near
      // each hangs folded from the shoulder it is carried up by: the forearm out before it, the cannon and hoof under the knee
      foot.w = sstep(0, 0.34, lift);
      foot.y = root[1] + manner.dy + up * Math.cos(tilt) + ahead * Math.sin(tilt) - length * lerp(1, 0.64 - 0.14 * drawn, lift);
      foot.z = root[2] + manner.dz - up * Math.sin(tilt) + ahead * Math.cos(tilt) + length * 0.2 * drawn * lift;
      foot.a3 = 0.55 * drawn * lift;
      foot.a4 = 1.05 * lift;
    }
    for (let i = 2; i < 4; i++) manner.legs[i].w *= 1 - lift;
    return -0.51 * lift;
  }
  if (action.kind === 'buck') {
    // The weight goes onto the forehand, the rump is thrown up over it and both hinds lash out behind, then come down.
    const lift = sstep(0.1, 0.38, time) * (1 - sstep(0.5, HORSE_BUCK_SECONDS, time)),
      tilt = BUCK_TILT * lift,
      root = rig.joints[BONE.root],
      fore = (rig.legs[0].fz + rig.legs[1].fz) / 2;
    // The barrel turns about the fore hooves: the root rises as it swings up behind them.
    manner.pitch = tilt;
    manner.dz = (fore - root[2]) * (1 - Math.cos(tilt)) + 0.06 * length * lift;
    manner.dy += (fore - root[2]) * Math.sin(tilt) * 0.85 - root[1] * (1 - Math.cos(tilt));
    manner.roll *= 1 - lift;
    for (let i = 2; i < 4; i++) {
      const foot = manner.legs[i],
        kick = lift * (1 - (i - 2) * 0.1);
      foot.w = sstep(0, 0.3, lift);
      foot.y = 0.75 * length * kick;
      foot.z = rig.legs[i].fz - 0.62 * length * kick;
      foot.a3 = 0.55 * kick;
      foot.a4 = 0.25 * kick;
    }
    return 0.3 * lift;
  }
  if (action.kind === 'toss') {
    // The head flung up and back and carried down again, over whatever the legs are doing.
    const fling = sstep(0, 0.22, time) * (1 - sstep(0.3, HORSE_TOSS_SECONDS, time));
    return -TOSS_NECK * fling;
  }
  if (action.kind === 'shy') {
    // All at once it drops over its braced feet and back from the noise, its head up and turned to it, and only by degrees stands easy.
    const on = sstep(0, 0.16, time) * (1 - sstep(0.55, HORSE_SHY_SECONDS, time)) * (0.45 + 0.55 * action.hard),
      braced = on * still;
    manner.dy -= SHY_DOWN * length * braced;
    manner.dz -= SHY_BACK * length * braced;
    manner.pitch -= 0.05 * braced;
    manner.yaw = SHY_TURN * clamp(action.toward, -1, 1) * on;
    for (const leg of manner.legs) leg.w *= 1 - braced; // a hind leg it rested stands
    return -SHY_NECK * on;
  }
  if (action.kind === 'shake') {
    // Head low and level, the neck rolled from side to side faster than the eye follows, the shake running back into the body.
    const on = sstep(0, 0.25, time) * (1 - sstep(0.75, 1, time / HORSE_SHAKE_SECONDS)) * still;
    manner.twist = 0.42 * on * Math.sin(time * TAU * 4.2);
    manner.roll += 0.035 * on * Math.sin(time * TAU * 4.2 - 0.9);
    return 0.3 * on;
  }
  if (action.kind === 'scratch') {
    // One forefoot put forward and the face brought down and round to rub along that cannon.
    const on = sstep(0, 0.9, time) * (1 - sstep(0.78, 1, time / HORSE_SCRATCH_SECONDS)) * still,
      side = rig.seed < 50 ? 0 : 1,
      foot = manner.legs[side],
      rub = on > 0.95 ? Math.sin(time * TAU * 1.9) : 0;
    foot.w = on;
    foot.y = 0.02 * length;
    foot.z = rig.legs[side].fz + 0.3 * length * on;
    foot.a3 = -0.3 * on;
    foot.a4 = -0.1 * on;
    manner.yaw = (side ? 0.2 : -0.2) * on;
    manner.dy -= 0.03 * length * on;
    manner.pitch = 0.05 * on;
    return (1.55 + 0.07 * rub) * on;
  }
  if (action.kind === 'lie' || action.kind === 'rise')
    // cattle get up just as they went down, quarters first
    return lieDown(
      manner,
      rig,
      action.kind === 'lie' ? time : HORSE_LIE_SECONDS * (1 - time / HORSE_RISE_SECONDS),
      action.kind === 'rise' && !rig.o.quartersFirst,
    );
  if (action.kind === 'founder') return goDown(manner, rig, action.fall);
  if (still < 0.96 || Math.abs(rig.yawRate) > 0.25 || (action.kind !== 'idle' && action.kind !== 'stamp')) return 0;
  const clock = action.kind === 'stamp' ? time : (timeSeconds + rig.seed * 2.17) % (STAMP_PERIOD + rig.seed * 0.05);
  if (clock >= HORSE_STAMP_SECONDS || (action.kind === 'idle' && rig.stood < clock)) return 0; // (none is halfway as it comes to a stand)
  const beat = sstep(0, 0.25, clock) * (1 - sstep(0.25, HORSE_STAMP_SECONDS, clock)),
    index = rig.seed < 50 ? 0 : 1,
    foot = manner.legs[index];
  foot.w = beat;
  foot.y = 0.22 * length;
  foot.z = rig.legs[index].fz + 0.21 * length * beat;
  foot.a3 = -0.22 * beat;
  foot.a4 = -0.14 * beat;
  manner.roll += (index === 0 ? -0.035 : 0.035) * beat;
  return -0.035 * beat;
}

const NECK_LIES = 0.5; // radians the neck is let down as a fallen horse lies

// The horse as its fall has it (motion/animals/horse-fall.js): on its folded legs, then on its side with the legs come out from under it.
function goDown(manner, rig, fall) {
  const { fore, hind, loose, kick, neck, slack, t } = fall,
    folded = 1 - loose;
  letDown(manner, rig, fore, hind);
  manner.dy = -rig.leg * fall.lowered();
  manner.pitch *= folded;
  manner.roll = 0; // the whole horse is turned as it goes over
  for (let i = 0; i < 4; i++) {
    const foot = manner.legs[i],
      works = kick * Math.sin(t * 13 + i * 1.4), // it struggles
      { y, z, a3, a4, w } = foot;
    foot.w = Math.max(w, loose);
    looseLeg(foot, rig, i);
    foot.y = lerp(foot.y + manner.dy, y, folded);
    foot.z = lerp(foot.z, z, folded) + rig.leg * 0.14 * works;
    foot.a3 = lerp(foot.a3, a3, folded) + 0.3 * works;
    foot.a4 = lerp(foot.a4, a4, folded);
  }
  return NECK_LIES * (neck - slack); // a dead one's neck is let down by its bearing, as far as it is slack
}

/**
 * Where a leg of a horse fallen on its side lies, loosely bent: written into a held foot of the manner record, beside the standing body.
 * @param {object} foot
 * @param {object} rig
 * @param {number} k The leg: fore left and right, hind left and right.
 */
export function looseLeg(foot, rig, k) {
  const leg = rig.legs[k],
    [, y, z] = rig.joints[leg.bone],
    long = leg.len[0] + leg.len[1] + leg.len[2];
  foot.y = y - 0.78 * long;
  foot.z = z + ((leg.hind ? -0.3 : 0.34) + (k % 2 ? 0.1 : -0.06)) * long;
  foot.a3 = leg.hind ? 0.35 : 0.5;
  foot.a4 = 0.6;
}

// A horse going down to rest on its breast with its legs folded under it, `time` into it: the knees first, then the quarters let down to
// one side. Getting up is the same played back, but its forehand rises first and it heaves up on its hind legs.
function lieDown(manner, rig, time, rising) {
  const length = rig.leg,
    t = Math.max(0, time) / HORSE_LIE_SECONDS,
    fore = rising ? sstep(0.45, 1, t) : sstep(0.05, 0.55, t),
    hind = rising ? sstep(0, 0.6, t) : sstep(0.35, 1, t);
  letDown(manner, rig, fore, hind);
  // getting up, it first puts its forefeet out before it, one ahead of the other, and rises over them
  for (let i = 0; rising && i < 2; i++) {
    const foot = manner.legs[i],
      out = Math.sin(Math.PI * fore) * (0.62 - 0.14 * i),
      fold = fore ** 3;
    foot.w = Math.max(fore, sstep(0, 0.1, out));
    foot.z = lerp(rig.legs[i].fz, rig.joints[rig.legs[i].bone][2] - 0.2 * length, fold) + out * length;
    foot.y = length * 0.06 * fold;
    foot.a3 = 1.5 * fold - 0.75 * out;
    foot.a4 = 1.25 * fold - 0.4 * out;
  }
  return 0.25 * fore * (1 - hind) - 0.06 * hind;
}

// The body let down on its folded legs, `fore` of the way onto its knees and breast and `hind` of the way onto one haunch.
function letDown(manner, rig, fore, hind) {
  const length = rig.leg,
    side = rig.seed < 50 ? 1 : -1,
    joints = rig.joints;
  manner.dy -= length * (rig.o.lieDepth ?? LIE_DEPTH) * (0.435 * fore + 0.565 * hind);
  manner.pitch = 0.34 * (fore - hind);
  manner.roll = manner.roll * (1 - fore) + side * 0.2 * hind;
  for (let i = 0; i < 4; i++) {
    const foot = manner.legs[i],
      down = i < 2 ? fore : hind,
      top = joints[rig.legs[i].bone][2];
    foot.w = down;
    foot.y = length * 0.06;
    if (i < 2) {
      foot.z = lerp(rig.legs[i].fz, top - 0.2 * length, down);
      foot.a3 = 1.5 * down;
      foot.a4 = 1.25 * down;
    } else {
      foot.z = lerp(rig.legs[i].fz, top + 0.36 * length, down);
      foot.a3 = -1.3 * down;
      foot.a4 = -0.9 * down;
    }
  }
}

/**
 * Advances an accelerating horse toward a marked endpoint, with enough braking distance to settle there.
 * @param {object} path Mutable `{ x, z, yaw, speed, toX, toZ, pace }`. Speed and pace are metres per second.
 * @param {number} dt Seconds elapsed.
 * @param {number} acceleration Metres per second squared.
 * @param {number} turnRate Maximum radians per second while turning toward the mark.
 */
export function advanceHorsePath(path, dt, acceleration, turnRate) {
  const dx = path.toX - path.x,
    dz = path.toZ - path.z,
    distance = Math.hypot(dx, dz);
  if (distance < 0.035) {
    path.speed = 0;
    return;
  }
  const angle = Math.atan2(dx, dz) - path.yaw,
    turn = angle - Math.round(angle / TAU) * TAU,
    previous = path.speed,
    pace = Math.min(path.pace, Math.sqrt(2 * acceleration * distance)) * Math.max(0, Math.cos(turn));
  path.yaw += clamp(turn, -turnRate * dt, turnRate * dt);
  path.speed += clamp(pace - previous, -acceleration * dt, acceleration * dt);
  const stride = Math.min(distance, (previous + path.speed) * dt * 0.5);
  path.x += Math.sin(path.yaw) * stride;
  path.z += Math.cos(path.yaw) * stride;
}
