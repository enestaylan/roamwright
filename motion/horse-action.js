/**
 * Scene cues laid over the ordinary quadruped gait: a rear, a founder, a stamp, a buck and a head toss. Distances in a pose are
 * relative to the horse's leg length. A buck and a toss are laid over any pace, so a running herd's stallions can buck and fling
 * their heads as they go.
 * @module
 */
import { clamp, lerp, sstep, TAU } from '../math/scalar.js';
import { BONE } from './quadruped.js';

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

const REAR_UP = 1,
  STAMP_PERIOD = 21,
  BUCK_TILT = 0.36, // radians the barrel pitches forward over the forehand at the height of a buck
  TOSS_NECK = 0.95; // radians the neck is flung up and back at the height of a toss

/**
 * Folds or lifts the appropriate feet before the quadruped IK pass. Writes into its reusable manner record.
 * @param {object} manner Quadruped body offsets and four held-foot targets.
 * @param {object} rig The horse's quadruped rig.
 * @param {object} action The active cue, or `SCENE_HORSE_IDLE`.
 * @param {number} timeSeconds World time for standing motion.
 * @param {number} still Standing weight, from 0 to 1.
 */
export function poseHorseAction(manner, rig, action, timeSeconds, still) {
  const time = action.time,
    length = rig.leg;
  if (action.kind === 'rear') {
    const lift = sstep(0, REAR_UP, time) * (1 - sstep(1.08, HORSE_REAR_SECONDS, time)),
      tilt = 0.78 * lift,
      root = rig.joints[BONE.root],
      hind = (rig.legs[2].fz + rig.legs[3].fz) / 2;
    // Bring the barrel back over the two hind feet as they take its weight.
    manner.pitch = -tilt;
    manner.dz = (hind - root[2]) * (1 - Math.cos(tilt)) - 0.27 * length * lift;
    manner.dy += (root[2] - hind) * Math.sin(tilt) - root[1] * (1 - Math.cos(tilt)) - 0.14 * length * lift;
    manner.roll *= 1 - lift;
    for (let i = 0; i < 2; i++) {
      const foot = manner.legs[i],
        stagger = 1 - i * 0.13;
      foot.w = sstep(0, 0.34, lift);
      foot.y = 0.92 * length * lift * stagger;
      foot.z = rig.legs[i].fz - 0.31 * length * lift;
      foot.a3 = -0.95 * lift;
      foot.a4 = -0.44 * lift;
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
  if (action.kind === 'founder') {
    const knees = sstep(0, 0.65, time),
      down = sstep(0.72, 1.6, time),
      kicks = sstep(0.84, 1.13, time) * (1 - sstep(1.38, 1.74, time));
    // The barrel keeps its depth as the body rolls, leaving room for its legs to fold against the ground.
    manner.dy -= (0.48 * knees + 0.16 * down) * length;
    manner.pitch = 0.4 * knees - 0.4 * down;
    manner.roll *= 1 - knees;
    for (let i = 0; i < 4; i++) {
      const foot = manner.legs[i],
        leg = rig.legs[i];
      if (i >= 2 && down === 0) continue;
      foot.w = i < 2 ? knees : down;
      const kick = kicks ? kicks * Math.sin(time * 21 + i * 1.4) : 0;
      // As the horse goes sideways, let the folded legs open past the barrel and stagger the hooves.
      foot.y = length * (lerp(0.08, i % 2 ? -0.3 : -0.22, down) + 0.11 * kick);
      foot.z = leg.fz - length * ((i < 2 ? lerp(0.43, 0.2, down) : -0.13) + (i % 2 ? 0.1 * down : 0) - 0.16 * kick);
      foot.a3 = (i < 2 ? lerp(-1.65, -1.18, down) : 0.45) + 0.31 * kick;
      foot.a4 = i < 2 ? -0.8 : 0.4;
    }
    return 0.29 * knees * (1 - 0.8 * down);
  }
  if (still < 0.96 || Math.abs(rig.yawRate) > 0.25 || (action.kind !== 'idle' && action.kind !== 'stamp')) return 0;
  const clock = action.kind === 'stamp' ? time : (timeSeconds + rig.seed * 2.17) % (STAMP_PERIOD + rig.seed * 0.05);
  if (clock >= HORSE_STAMP_SECONDS) return 0;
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
