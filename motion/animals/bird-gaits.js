/**
 * What a bird does, as poses (bird-pose.js): it flaps, glides, soars, springs into the air, comes in to land on braking wings, stands and looks about, walks with its
 * head held still between thrusts, pecks and preens. Each writes a whole pose, so that any two mix. Those of the air stand about the middle of the
 * shoulders; those of the ground about the ground beneath it; a landing ends, and a spring begins, in the very pose of one that stands, seen from the shoulders.
 *
 * The wing's stroke follows what is filmed of birds in level flight (Tobalske, J. Exp. Biol. 210, 2007): the wing comes down held out and its tip bent up by the air, and goes
 * up flexed at elbow and wrist with the hand trailing. How wide the stroke is, is an estimate by mass between a pigeon's and a vulture's.
 *
 * ```js
 * const frame = birdFrame(birdKind('raven')),
 *   pose = new Float32Array(POSE.count);
 * flapPose(frame, pose, 0.25); // a quarter through a wingbeat
 * ```
 *
 * @level part
 * @need a bird that flaps, glides, lands or walks as its kind does
 * @module
 */

import { clamp, lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { wingbeat } from '../../geometry/animals/bird-kinds.js';
import { LEG, POSE, WING, levelPose, standPose } from './bird-pose.js';

const WINGS = [POSE.wing, POSE.wing + WING.count],
  LEGS = [POSE.leg, POSE.leg + LEG.count];

/**
 * Mixes two poses into a third: `k` 0 all of a, 1 all of b.
 *
 * @param {Float32Array} out Written to; may be one of the two.
 * @returns {Float32Array} `out`.
 */
export function mixPoses(a, b, k, out) {
  for (let i = 0; i < POSE.count; i++) out[i] = a[i] + (b[i] - a[i]) * k;
  return out;
}

/**
 * Half of the angle a wing sweeps through as the bird flies along, radians.
 *
 * @param {object} kind A row of `geometry/animals/bird-kinds.js`.
 */
export const strokeOf = kind => clamp(0.72 * kind.mass ** -0.12, 0.5, 0.95);

/**
 * Lays one wingbeat over a pose.
 *
 * @param {object} kind A row of `geometry/animals/bird-kinds.js`.
 * @param {Float32Array} pose Written to: its wings alone.
 * @param {number} phase 0, the wings at their highest, to 1, once round.
 * @param {number} size Half of the angle they sweep through, radians.
 * @param {number} up Where the middle of the stroke is, radians over level.
 */
export function beatWings(kind, pose, phase, size, up) {
  const swing = Math.cos(phase * TAU),
    down = Math.sin(phase * TAU), // 1 half way down, -1 half way up
    lag = Math.cos((phase - 0.09) * TAU),
    fall = sstep(-0.3, 0.6, down),
    lift = sstep(0.1, 0.9, -down);
  for (const offset of WINGS) {
    pose[offset + WING.shut] = 0;
    pose[offset + WING.flap] = up + size * swing;
    pose[offset + WING.hand] = size * 0.42 * (swing - lag) * -1 - 0.34 * size * lift + 0.05 * fall;
    pose[offset + WING.flex] = 0.03 + 0.4 * lift;
    pose[offset + WING.twist] = 0.22 * fall - 0.16 * lift;
    pose[offset + WING.load] = 0.42 * fall - 0.14 * lift;
    pose[offset + WING.sweep] = 0.1 * down * size;
  }
}

/**
 * Flapping along; `phase` 0 to 1 once round.
 *
 * @param {object} frame The bird's measures (`birdFrame`).
 * @param {Float32Array} pose Written to.
 * @returns {Float32Array} `pose`.
 */
export function flapPose(frame, pose, phase) {
  const { kind, r: radius } = frame;
  levelPose(frame, pose);
  beatWings(kind, pose, phase, strokeOf(kind), 0.1);
  // the trunk is lifted by the stroke down and sinks in the stroke up, and the head stays where it is
  pose[POSE.y] = -radius * 0.2 * Math.cos((phase - 0.16) * TAU);
  pose[POSE.lean] = 0.04 + 0.03 * Math.sin(phase * TAU);
  pose[POSE.tailPitch] = 0.05 * Math.cos((phase - 0.25) * TAU);
  pose[POSE.tailFan] = 0.08;
  return pose;
}

/**
 * On held wings. `spread` 0: drawn in a little, as it comes down fast; 1: at full stretch with its tail fanned, as it rides the rising
 * air.
 *
 * @param {object} frame The bird's measures (`birdFrame`).
 * @param {Float32Array} pose Written to.
 * @returns {Float32Array} `pose`.
 */
export function glidePose(frame, pose, spread) {
  const { kind } = frame;
  levelPose(frame, pose);
  for (const offset of WINGS) {
    pose[offset + WING.flap] = kind.dihedral * lerp(0.7, 1, spread);
    pose[offset + WING.hand] = -kind.droop * lerp(1.3, 1, spread);
    pose[offset + WING.flex] = lerp(0.2, 0.02, spread);
    pose[offset + WING.load] = lerp(0.14, 0.3, spread);
    pose[offset + WING.sweep] = lerp(-0.05, 0.06, spread);
  }
  pose[POSE.tailFan] = lerp(0.14, 0.62, spread);
  return pose;
}

// The same pose about the shoulders where it stood about the ground.
function fromShoulders(frame, pose) {
  const y = frame.stands.y;
  pose[POSE.y] -= y;
  pose[POSE.headY] -= y;
  for (const o of LEGS) pose[o + LEG.y] -= y;
}

const _a = new Float32Array(POSE.count),
  _b = new Float32Array(POSE.count);

/**
 * Wingbeats in a spring into the air, and in a landing, each made in this many seconds.
 *
 * @param {object} kind A row of `geometry/animals/bird-kinds.js`.
 */
export const riseSeconds = kind => clamp(0.75 + 0.09 * kind.mass, 0.75, 1.6);
/**
 * Seconds a landing takes, from the first braking beat to folded wings.
 *
 * @param {object} kind A row of `geometry/animals/bird-kinds.js`.
 */
export const landSeconds = kind => clamp(0.85 + 0.1 * kind.mass, 0.85, 1.8);
const beats = (kind, seconds) => Math.max(2, Math.round(wingbeat(kind) * 1.15 * seconds));

// Laid out for hard work in the air at low speed: the trunk steep, the tail spread, the wings beating wide.
function labour(frame, pose, phase, lean, legs) {
  const { kind, stands } = frame;
  levelPose(frame, pose);
  beatWings(kind, pose, phase, Math.min(1.15, strokeOf(kind) * 1.35), 0.22);
  pose[POSE.lean] = lean;
  pose[POSE.headY] += frame.neck * Math.sin(lean) * 0.8;
  pose[POSE.tailFan] = 0.9;
  pose[POSE.tailPitch] = -0.35;
  for (const [side, offset] of LEGS.entries()) {
    pose[offset + LEG.y] = lerp(pose[offset + LEG.y], -stands.y * 0.94, legs);
    pose[offset + LEG.z] = lerp(pose[offset + LEG.z], stands.foot[2] + kind.tarsus * 0.4, legs);
    pose[offset + LEG.x] = stands.foot[0] * (side ? 1 : 1);
    pose[offset + LEG.pitch] = lerp(pose[offset + LEG.pitch], 0.5, legs);
    pose[offset + LEG.curl] = 1 - legs * 0.9;
  }
  return pose;
}

/**
 * Where its wings are in their beat as it springs up (`risePose`), so that whoever goes on from there beats on in time.
 *
 * @param {object} kind A row of `geometry/animals/bird-kinds.js`.
 * @param {number} k 0 stands, 1 flaps along.
 * @returns {number} Beats since the first, whole and part; a whole number at the end.
 */
export const riseBeats = (kind, k) => Math.max(0, k - PUSHES) * (beats(kind, riseSeconds(kind)) / (1 - PUSHES));
const PUSHES = 0.14; // of the rise is over before the wings are open

/**
 * Springing up: `k` 0 stands, 1 flaps along.
 *
 * @param {object} frame The bird's measures (`birdFrame`).
 * @param {Float32Array} pose Written to.
 * @returns {Float32Array} `pose`.
 */
export function risePose(frame, pose, k) {
  const { kind, stands } = frame,
    beaten = riseBeats(kind, k);
  standPose(frame, _a);
  // it sinks at the heels, then drives itself off them
  const sink = sstep(0, 0.1, k) * (1 - sstep(0.1, 0.18, k));
  _a[POSE.y] -= stands.y * 0.22 * sink;
  _a[POSE.headY] -= stands.y * 0.18 * sink;
  _a[POSE.headZ] += stands.y * 0.12 * sink;
  fromShoulders(frame, _a);
  const air = sstep(0.1, 0.2, k),
    level = sstep(0.45, 1, k);
  labour(frame, _b, beaten, lerp(0.75, 0.3, level), 1 - sstep(0.25, 0.6, k));
  mixPoses(_a, _b, air, pose);
  if (level > 0) {
    flapPose(frame, _b, beaten % 1);
    mixPoses(pose, _b, level, pose);
  }
  for (const o of WINGS) pose[o + WING.shut] = k < 0.11 ? 1 : 0;
  return pose;
}

/**
 * Coming down on a perch: `k` 0 glides, 1 stands.
 *
 * @param {object} frame The bird's measures (`birdFrame`).
 * @param {Float32Array} pose Written to.
 * @returns {Float32Array} `pose`.
 */
export function landPose(frame, pose, k) {
  const { kind } = frame,
    n = beats(kind, landSeconds(kind));
  glidePose(frame, _a, 0.7);
  labour(frame, _b, 0.75 + k * n, lerp(0.35, 0.95, sstep(0.1, 0.5, k)), sstep(0.15, 0.6, k));
  mixPoses(_a, _b, sstep(0.02, 0.35, k), pose);
  standPose(frame, _a);
  fromShoulders(frame, _a);
  const down = sstep(0.78, 0.96, k);
  if (down > 0) {
    const shut = pose[WINGS[0] + WING.flex];
    mixPoses(pose, _a, down, pose);
    // the wings are drawn in from where they beat, and lie shut last of all
    for (const offset of WINGS) {
      pose[offset + WING.flex] = lerp(shut, 1, down);
      pose[offset + WING.flap] *= 1 - down;
      pose[offset + WING.shut] = k > 0.955 ? 1 : 0;
    }
  }
  return pose;
}

// Leans the trunk about its hips, which sink by `drop`.
function leanTo(frame, pose, lean, drop) {
  const { stands, hip } = frame,
    y0 = hip[1] * Math.cos(stands.lean) + hip[2] * Math.sin(stands.lean),
    z0 = hip[2] * Math.cos(stands.lean) - hip[1] * Math.sin(stands.lean);
  pose[POSE.lean] = lean;
  pose[POSE.y] = stands.y + y0 - drop - (hip[1] * Math.cos(lean) + hip[2] * Math.sin(lean));
  pose[POSE.z] = z0 - (hip[2] * Math.cos(lean) - hip[1] * Math.sin(lean));
}
const rootY = (frame, pose) => pose[POSE.y] + frame.neckRoot[1] * Math.cos(pose[POSE.lean]) + frame.neckRoot[2] * Math.sin(pose[POSE.lean]),
  rootZ = (frame, pose) => pose[POSE.z] + frame.neckRoot[2] * Math.cos(pose[POSE.lean]) - frame.neckRoot[1] * Math.sin(pose[POSE.lean]);

/**
 * Standing with its head turned: `yaw`, `pitch`, `tilt` in radians, `low` 0 upright to 1 with its head drawn down between its
 * shoulders.
 *
 * @param {object} frame The bird's measures (`birdFrame`).
 * @param {Float32Array} pose Written to.
 * @returns {Float32Array} `pose`.
 */
export function lookPose(frame, pose, yaw, pitch, tilt, low = 0) {
  const { neck, stands } = frame;
  standPose(frame, pose);
  leanTo(frame, pose, stands.lean - 0.12 * low, stands.y * 0.05 * low);
  pose[POSE.headYaw] = yaw;
  pose[POSE.headPitch] = pitch;
  pose[POSE.headRoll] = tilt;
  pose[POSE.headX] = Math.sin(yaw) * neck * 0.1;
  pose[POSE.headY] -= neck * 0.42 * low;
  pose[POSE.headZ] -= neck * 0.22 * low;
  return pose;
}

/**
 * With its bill at the ground, a length `ahead` of its feet; `k` 0 just over it to 1 at it.
 *
 * @param {object} frame The bird's measures (`birdFrame`).
 * @param {Float32Array} pose Written to.
 * @param {number} [yaw=0] How far to the side it pecks, radians.
 * @returns {Float32Array} `pose`.
 */
export function peckPose(frame, pose, k, yaw = 0) {
  const { kind, stands, neck } = frame,
    long = kind.head[0] * 0.95 + kind.bill.length,
    dip = 0.95,
    tipY = lerp(stands.y * 0.2, 0.002, k),
    ahead = stands.foot[2] + kind.toe * 0.9 + long * 0.4 + neck * 1.05;
  standPose(frame, pose);
  // it leans as far down as its neck needs to reach
  for (let i = 0; i <= 12; i++) {
    leanTo(frame, pose, lerp(stands.lean, -0.5, i / 12), stands.y * 0.16 * (i / 12));
    pose[POSE.headPitch] = -dip;
    pose[POSE.headY] = tipY + Math.sin(dip) * long;
    pose[POSE.headZ] = ahead - Math.cos(dip) * long;
    if (Math.hypot(pose[POSE.headY] - rootY(frame, pose), pose[POSE.headZ] - rootZ(frame, pose)) < neck * 1.75) break;
  }
  pose[POSE.headYaw] = yaw;
  pose[POSE.headX] = Math.sin(yaw) * long * 0.3;
  pose[POSE.arrive] = -0.2; // the neck comes down to the head from behind it
  pose[POSE.jaw] = 0.12 * k;
  pose[POSE.tailPitch] += 0.12;
  return pose;
}

/**
 * Settling where it stands; `k` 0 on its feet to 1 with its belly on the ground, its legs folded under it and its head drawn in.
 *
 * @param {object} frame The bird's measures (`birdFrame`).
 * @param {Float32Array} pose Written to.
 * @returns {Float32Array} `pose`.
 */
export function settlePose(frame, pose, k) {
  const { r, stands, neck } = frame;
  standPose(frame, pose);
  const down = stands.y - r * 0.95;
  leanTo(frame, pose, lerp(stands.lean, 0.06, k), down * k);
  pose[POSE.headY] -= down * k + neck * 0.3 * k;
  pose[POSE.headZ] -= neck * 0.25 * k;
  return pose;
}

/**
 * Drawing its bill through its feathers: `where` 0 the breast, 1 the shoulder, 2 beneath the wing; `k` 0 to 1 along the stroke.
 *
 * @param {object} frame The bird's measures (`birdFrame`).
 * @param {Float32Array} pose Written to.
 * @returns {Float32Array} `pose`.
 */
export function preenPose(frame, pose, where, k) {
  const { kind, r: radius, neck, stands } = frame;
  standPose(frame, pose);
  leanTo(frame, pose, stands.lean + 0.03, stands.y * 0.03);
  const y = rootY(frame, pose),
    z = rootZ(frame, pose),
    side = [0.35, 1, 0.9][where],
    out = Math.max(radius * 0.55, kind.head[1] * 1.3);
  pose[POSE.headX] = out * side;
  pose[POSE.headY] = y + neck * [0.75, 0.95, 0.6][where] - neck * 0.12 * k;
  pose[POSE.headZ] = z + neck * [0.5, 0.12, 0.05][where] - neck * 0.16 * k;
  pose[POSE.headYaw] = [0.5, 2.55, 2.2][where] + 0.12 * k;
  pose[POSE.headPitch] = [-1.35, -0.65, -1][where] - 0.12 * k;
  pose[POSE.headRoll] = [0, 0.3, 0.5][where];
  pose[POSE.arrive] = 0.9;
  pose[POSE.jaw] = 0.08 + 0.07 * Math.sin(k * TAU * 2);
  if (where === 2) pose[POSE.wing + WING.lift] = 0.22;
  return pose;
}

/**
 * Metres a bird goes in one whole stride, two steps, at an easy walk: about two and a half lengths of its leg (an estimate from filmed
 * pigeons and hens).
 *
 * @param {object} frame The bird's measures (`birdFrame`).
 * @returns {number} Metres.
 */
export const strideOf = frame => (frame.kind.tarsus + frame.shank) * 1.7;
const PLANTED = 0.62, // the share of a stride a foot is on the ground
  HELD = 0.62; // and of a step the head stays where it is in the world, while the trunk goes on beneath it

/**
 * Walking; `phase` 0 to 1 once round, both feet stepping. The head is thrust forward once a step and held still between (Frost, J.
 * Zool. 186, 1978).
 *
 * @param {object} frame The bird's measures (`birdFrame`).
 * @param {Float32Array} pose Written to.
 * @returns {Float32Array} `pose`.
 */
export function walkPose(frame, pose, phase) {
  const { kind, stands, neck } = frame,
    stride = strideOf(frame);
  standPose(frame, pose);
  for (const [side, offset] of LEGS.entries()) {
    const at = (phase + side * 0.5) % 1,
      reach = stride * PLANTED;
    if (at < PLANTED) pose[offset + LEG.z] = stands.foot[2] + reach * (0.5 - at / PLANTED);
    else {
      const t = (at - PLANTED) / (1 - PLANTED);
      pose[offset + LEG.z] = stands.foot[2] + reach * (-0.5 + sstep(0, 1, t));
      pose[offset + LEG.y] = kind.tarsus * 0.5 * Math.sin(t * Math.PI);
      pose[offset + LEG.pitch] = -0.9 * Math.sin(Math.min(1, t * 1.5) * Math.PI);
      pose[offset + LEG.curl] = 0.7 * Math.sin(t * Math.PI);
    }
    // narrower on the move, a foot nearly before the other
    pose[offset + LEG.x] = stands.foot[0] * 0.75;
  }
  const step = (phase * 2 + 0.1) % 1,
    drift = (stride / 2) * HELD,
    thrust = step < HELD ? 0.5 - step / HELD : -0.5 + sstep(HELD, 1, step),
    reach = Math.min(neck * 0.5, drift);
  pose[POSE.headZ] += thrust * reach;
  pose[POSE.headY] -= neck * 0.05 * Math.abs(thrust);
  pose[POSE.y] += stands.y * 0.012 * Math.cos(phase * 2 * TAU);
  pose[POSE.roll] = 0.05 * Math.sin(phase * TAU);
  pose[POSE.lean] -= 0.06;
  return pose;
}
