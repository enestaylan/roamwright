/**
 * Sitting, kneeling and riding for a person's figure: where the hips go and how the legs and seated arms reach the floor, the
 * seat or a table; and crawling and lying bodies fitted to the slope under them. An actor's `joints` hold what is solved here:
 * [left knee, right knee, left hand up, left hand forward, right hand up, right hand forward, left forearm on the table (0 to
 * 1), right forearm on the table], the hands in figure units from the shoulder. Lengths are figure units (a figure of full
 * size stands 1.8 m), seat and table heights metres; angles radians.
 *
 * @level part
 * @module
 */
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { orBefore, solveCrawlSlope, solveRecumbentSlope } from './biped-lie-ground.js';
import { restingPostureDrift } from './biped-posture.js';
import { solveTwoBone } from '../../math/people/two-bone.js';
import {
  ANKLE,
  FOREARM as WRIST_BELOW_ELBOW,
  HIPS as HIP_HEIGHT,
  PALM,
  SHANK,
  SHOULDERS as SHOULDER_HEIGHT,
  THIGH,
  UPPER_ARM,
} from '../../geometry/bodies/figure-bones.js';
import { POSE_HIPS, POSE_LIE, POSE_THIGH_L, POSE_THIGH_R, POSE_TRUNK, editable } from '../bodies/figure-pose-table.js';
import { acrossOf } from '../bodies/body-side.js';

const KNEE_L = 0,
  KNEE_R = 1,
  HAND_L_UP = 2,
  HAND_L_FWD = 3,
  HAND_R_UP = 4,
  HAND_R_FWD = 5,
  TABLE_L = 6,
  TABLE_R = 7;
// The figure's proportions, in figure units, as the seat solves them: the thigh, how high the hips and the
// shoulders stand and the upper arm are the bones' (figure-bones.js); the shin here is the knee to the sole (the bones'
// shank and the ankle's height), and the forearm the elbow to the middle of the hand (the bones' forearm and the palm).
const SHIN = 0.474,
  FOREARM = WRIST_BELOW_ELBOW + PALM;
const FLOOR_SEAT = 0.44, // the height of a seat where none is given, and of the hip joint above what it sits on
  HIP_ABOVE_SEAT = 0.092,
  LOW_SEAT_HIP = 0.38, // below this hip height (cushions, ground), knees rise above the hips so soles stay on the floor
  LOW_SHIN_COS = 0.72,
  KNEES_APART = 0.24, // how differently one person's knees splay from another's
  TABLE_ELBOW = 0.045, // metres an elbow rests above a table's top, and how much lower the wrist lies
  WRIST_DROP = 0.006,
  HAND_ON_TABLE = 0.362, // how far beyond the elbow the hand reaches along the table
  LIFTED_CUP = 0.035, // how much higher a hand holding something up is carried
  REINS_UP = 0.1, // how much higher and further forward than on the thighs a rider's hands hold the reins
  REINS_FORWARD = 0.12,
  BLADE_FIST = [0.3, -0.04], // a seat's blade: the fist over the knee, and before it
  BLADE_REACH = 1.05, // and the fist to the point of a one-handed blade
  BLADE_OUT = 0.2, // radians the arm holding it stands out from the side
  BOTH_FISTS_APART = 0.1, // a blade held in both fists: the left fist on the hilt this far over the right
  BOTH_FISTS_IN = 0.9; // and the most either upper arm turns in to bring its fist to the middle
// Sitting cross-legged (a seat's `cross`): the hips on the seat, each thigh forward and out with its knee a little above the
// seat, and the knees folded so the shins cross in front at the ankles, one shin over the other, the feet pointed and tucked
// under the other knee. In figure units from the middle of the hips (+x right, +y up, +z forward), with the left hip joint
// at -CROSS_HIP: where the left knee goes, and where each ankle goes, the front shin's and the back's.
const CROSS_HIP = 0.1,
  CROSS_KNEE = [-0.37, -0.02, 0.37],
  CROSS_ANKLE = { front: [0.01, -0.05, 0.31], back: [-0.01, -0.07, 0.21] },
  CROSS_FOOT = 1.0, // the feet pointed along their shins
  CROSS_THIGH = Math.PI / 2 - 0.05; // the thighs' rise as the pose table holds it: about level
const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]],
  dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2],
  cross3 = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]],
  unit = p => {
    const n = Math.hypot(p[0], p[1], p[2]);
    return [p[0] / n, p[1] / n, p[2] / n];
  };
/**
 * The left leg's turn at the hip (the bones' XYZ order) and bend at the knee that put its thigh along `thigh` and its shin
 * along `shin`, each a unit direction. A leg's bone hangs along its -y and bends its knee about its x, the shin going back.
 * @param {number[]} thigh - Hip to knee.
 * @param {number[]} shin - Knee to ankle.
 * @returns {{x: number, y: number, z: number, knee: number}} Radians.
 */
function legTurn(thigh, shin) {
  const down = [-thigh[0], -thigh[1], -thigh[2]],
    across = unit(cross3(thigh, shin)),
    forward = cross3(across, down);
  return {
    x: Math.atan2(-forward[1], forward[2]),
    y: Math.asin(clamp(forward[0], -1, 1)),
    z: Math.atan2(-down[0], across[0]),
    knee: Math.atan2(-dot(shin, forward), dot(shin, thigh)),
  };
}
const CROSSED = (() => {
  const thigh = unit(sub(CROSS_KNEE, [-CROSS_HIP, 0, 0])),
    leg = end => legTurn(thigh, unit(sub(CROSS_ANKLE[end], CROSS_KNEE)));
  return { front: leg('front'), back: leg('back') };
})();
/**
 * A cross-legged sitter's leg: its turn at the hip in the bones' XYZ order, its knee's bend and its foot's, radians. One
 * person's left shin crosses over the right, another's the other way (by `a.seed`); the right leg mirrors the left.
 * @param {{seed: number}} a - The actor.
 * @param {boolean} left - The left leg, or the right.
 * @returns {{x: number, y: number, z: number, knee: number, foot: number}}
 */
function crossedLeg(a, left) {
  const leg = CROSSED[left === a.seed < 0.5 ? 'front' : 'back'],
    side = left ? 1 : -1;
  return { x: leg.x, y: leg.y * side, z: leg.z * side, knee: leg.knee, foot: CROSS_FOOT };
}

/**
 * How far a rider's figure is lowered or lifted in the saddle from where it stands, in figure units.
 * @param {{y: number}} seat - The saddle (its height in metres).
 * @param {number} size - The figure's scale.
 * @returns {number} Figure units.
 */
const saddleHips = (seat, size) => seat.y / size + HIP_ABOVE_SEAT - HIP_HEIGHT;
const CHILD = 0.8, // the size of a figure under which it is a child's
  FLAT = () => 0,
  ANY_SEAT = () => true,
  NAMED_TABLE = (_, seat) => seat.table;
/**
 * The seat, the knee and the ground of a world's people.
 * @param {object} [options]
 * @param {function(number, number): number} [options.ground] - The ground's height (metres) at (x, z); flat at 0 by default.
 * @param {function(object): boolean} [options.seatHere] - Whether a seat an actor was given (`a.seat`: { y: its height in
 *   metres, table: the height of a table before it, if any, foot: the height of a footrest the feet are set on (a throne's
 *   footstool), if any, tuckRobe: whether to gather a long robe forward, cross: whether to sit cross-legged on it, the legs
 *   folded on the seat, blade: whether to hold a worn blade drawn in the right fist, point down by the right knee, or 'both' to
 *   hold it in both fists, the left over the right on its hilt, point down between the feet }) is in the
 *   place being shown; every seat is, by default.
 * @param {function(object, object): number} [options.tableAt] - The height in metres of the table an actor's forearms lie on from its
 *   seat, 0 for none: the one its seat names, by default.
 * @returns {object} seatTarget(a, w, t) and kneelTarget(a, w, footGround): the pose's targets for this frame on a seat (a
 *   stool, a horse: `a.mount`) or on one knee, with `a.joints` solved; groundUnderKnee(a, size): the ground under a kneeling
 *   figure's forward foot (and into `a.y` under its knee); crossedLeg(a, left): a cross-legged sitter's leg; seatedArms(a, w, lean, freeL, freeR) (freeL, freeR: each arm's share left to the seat, 1 by default; an act takes the rest); onTable(a, left); kneeOf(a, left);
 *   freeKnees(a, thighL, thighR); conformGroundPosture(a, w, target) and groundConformState(): a
 *   crawler's, a lying body's or a ground sitter's fit to the slope under it; groundSeatFit(x, z, yaw, y, size, out): a ground
 *   sitter's lift for its seat (figure units) and its legs' turn to its heels (radians), into out { hipOffset, legsTurn }.
 */
function createFigureSeat({ ground = FLAT, seatHere = ANY_SEAT, tableAt = NAMED_TABLE } = {}) {
  const _seatDrift = {
      trunkLean: 0,
      trunkTwist: 0,
      headNod: 0,
      headTurn: 0,
      headTilt: 0,
      handLeftUp: 0,
      handLeftForward: 0,
      handRightUp: 0,
      handRightForward: 0,
    },
    _crawlSlope = { pitch: 0, roll: 0, hipOffset: 0 },
    _recSlope = { baseY: 0, pitch: 0, roll: 0, kneeRelax: 0, legDrop: 0, chestPitch: 0, headPitch: 0, headRoll: 0 },
    _groundConform = { mode: 0, crawlPitch: 0, crawlRoll: 0, chestPitch: 0, headPitch: 0, headRoll: 0, kneeRelax: 0, legDrop: 0 };
  const SETTLED = 0.02; // a figure less seated than this takes its seated arms at once instead of easing to them
  const placedSeat = a => (a.seat && seatHere(a.seat) ? a.seat : null);
  // Settles a seated figure (on a seat, a stool, a horse) onto its seat: hips at seat height, thighs and shins solved so that
  // the soles reach the floor, the hands on the table or the thighs. Returns the pose's targets for this frame.
  function seatTarget(a, work, t) {
    const stance = work.stance,
      joints = a.joints,
      size = work.size,
      seat = a.mount || placedSeat(a),
      lean = stance[POSE_TRUNK],
      cosLean = Math.cos(lean),
      hipY = (seat ? seat.y / size : FLOOR_SEAT) + HIP_ABOVE_SEAT,
      // the legs reach down to a footrest when the seat has one (a throne's footstool), else to the floor
      legY = hipY - (seat && seat.foot ? seat.foot / size : 0);
    const low = legY < LOW_SEAT_HIP,
      crossed = !a.mount && seat && seat.cross;
    // On a low seat the shin tilts while the sole stays flat, so the ankle height stays vertical. Crossed legs lie on the seat.
    const thighCos = crossed
        ? Math.cos(CROSS_THIGH)
        : low
          ? clamp((legY - ANKLE - SHANK * LOW_SHIN_COS) / THIGH, -0.78, 0.07)
          : clamp((legY - SHIN) / THIGH, 0.07, 0.5),
      thighAngle = Math.acos(thighCos),
      belowKnee = legY - THIGH * thighCos,
      shinAngle = Math.acos(clamp(low ? (belowKnee - ANKLE) / SHANK : belowKnee / SHIN, 0.5, 1)),
      splay = low ? 0 : (a.seed - 0.5) * KNEES_APART;
    const target = editable(stance);
    target[POSE_HIPS] = hipY - HIP_HEIGHT * cosLean;
    target[POSE_THIGH_L] = target[POSE_THIGH_R] = -thighAngle - lean;
    if (crossed) {
      joints[KNEE_L] = crossedLeg(a, true).knee;
      joints[KNEE_R] = crossedLeg(a, false).knee;
    } else {
      joints[KNEE_L] = thighAngle - shinAngle - splay;
      joints[KNEE_R] = thighAngle - shinAngle + splay;
    }
    // hands: forearms on the table when there is one, otherwise resting on the thighs (figure-arms.js lifts those of a speaker from there)
    const shoulderY = target[POSE_HIPS] + SHOULDER_HEIGHT * cosLean,
      shoulderZ = SHOULDER_HEIGHT * Math.sin(lean),
      lapY = hipY - 0.26 * thighCos + 0.125 - shoulderY,
      lapZ = 0.3 - shoulderZ;
    let leftUp = lapY,
      leftFwd = lapZ,
      rightUp = lapY,
      rightFwd = lapZ,
      leftOnTable = 0,
      rightOnTable = 0;
    const table = seat && !a.mount ? tableAt(a, seat) : 0;
    if (table) {
      // a forearm on the table lies along the top: the elbow rests on it and the wrist a little lower, so the hand reaches as far as the arm allows
      const elbowY = (table + TABLE_ELBOW) / size - shoulderY,
        elbowCos = clamp(-elbowY / UPPER_ARM, 0.05, 1),
        y = elbowY - WRIST_DROP,
        z = UPPER_ARM * Math.sqrt(1 - elbowCos * elbowCos) + HAND_ON_TABLE;
      const small = size < CHILD; // a child leans on a table with both arms
      if (a.seed > 0.3 || small) {
        leftUp = y;
        leftFwd = z;
        leftOnTable = 1;
      }
      if (a.seed < 0.8 || small || work.talking || (a.hold && a.hold.up)) {
        rightUp = y;
        rightFwd = z;
        rightOnTable = 1;
      }
      if (a.hold && a.hold.up) rightUp += LIFTED_CUP;
    }
    if (a.mount) {
      // a rider's fists are carried low over the withers, the reins in them
      leftUp = rightUp = lapY + REINS_UP;
      leftFwd = rightFwd = lapZ + REINS_FORWARD;
    }
    work.seatBlade = !!(seat && seat.blade && !a.mount);
    work.bladeBoth = work.seatBlade && seat.blade === 'both';
    if (work.seatBlade) {
      // a drawn blade held point down by the right knee: the fist on the hilt just over the knee, the blade leaning forward from it
      // until its point rests on the floor the feet are on; held in both fists, the left closes on the hilt over the right
      const kneeY = hipY - THIGH * thighCos,
        fistY = kneeY + BLADE_FIST[0];
      rightUp = fistY - shoulderY;
      rightFwd = THIGH * Math.sin(thighAngle) + BLADE_FIST[1] - shoulderZ;
      if (work.bladeBoth) {
        leftUp = rightUp + BOTH_FISTS_APART;
        leftFwd = rightFwd;
      }
      work.bladeLean = Math.acos(clamp((fistY - (seat.foot ? seat.foot / size : 0)) / BLADE_REACH, 0, 1));
    }
    if (!work.still) {
      restingPostureDrift(t, a.seed, a.mount ? 'mounted' : 'seated', _seatDrift);
      leftUp += _seatDrift.handLeftUp;
      leftFwd += _seatDrift.handLeftForward;
      rightUp += _seatDrift.handRightUp;
      rightFwd += _seatDrift.handRightForward;
    }
    const ease = a.seated < SETTLED ? 1 : work.easeK;
    joints[HAND_L_UP] += (leftUp - joints[HAND_L_UP]) * ease;
    joints[HAND_L_FWD] += (leftFwd - joints[HAND_L_FWD]) * ease;
    joints[HAND_R_UP] += (rightUp - joints[HAND_R_UP]) * ease;
    joints[HAND_R_FWD] += (rightFwd - joints[HAND_R_FWD]) * ease;
    joints[TABLE_L] += (leftOnTable - joints[TABLE_L]) * ease;
    joints[TABLE_R] += (rightOnTable - joints[TABLE_R]) * ease;
    return target;
  }
  // The ground under a kneeling figure's forward foot, and (into a.y) under its knee, not only under the middle of the figure.
  const FOOT_AHEAD = 0.62, // how far ahead of the hips the forward foot is planted, and how far behind them the knee rests
    KNEE_BEHIND = 0.05;
  function groundUnderKnee(a, size) {
    const cosYaw = Math.cos(a.yaw),
      sinYaw = Math.sin(a.yaw),
      across = acrossOf(a) * a.lx * size;
    const foot = ground(a.x - cosYaw * across + sinYaw * FOOT_AHEAD * size, a.z + sinYaw * across + cosYaw * FOOT_AHEAD * size);
    const knee = ground(a.x + cosYaw * across - sinYaw * KNEE_BEHIND * size, a.z - sinYaw * across - cosYaw * KNEE_BEHIND * size);
    a.y += (knee - a.y) * a.legsOff; // as far as the body is down on it
    return foot;
  }
  // One knee and the toes behind it on the ground, the other foot planted flat in front, on the ground under that foot. Returns the pose's targets.
  const KNEE_UP = 0.07, // how high the knee on the ground holds the hips above it, before the thigh
    KNEELING_SHIN = 1.75; // the bend of the knee on the ground, less the angle of its thigh
  function kneelTarget(a, work, footGround) {
    const stance = work.stance,
      joints = a.joints,
      lean = stance[POSE_TRUNK],
      back = lean + stance[POSE_THIGH_R],
      hipY = KNEE_UP + THIGH * Math.cos(back),
      thighAngle = Math.acos(clamp((hipY - SHIN - clamp((footGround - a.y) / work.size, -0.3, 0.25)) / THIGH, -0.5, 0.75));
    const target = editable(stance);
    target[POSE_HIPS] = hipY - HIP_HEIGHT * Math.cos(lean);
    target[POSE_THIGH_L] = -thighAngle - lean;
    joints[KNEE_L] = thighAngle;
    joints[KNEE_R] = KNEELING_SHIN - back;
    return target;
  }
  // Two-bone reach in the fore-and-aft plane: from the shoulder to a target (forward, up) in figure units, giving the upper arm's
  // angle forward of straight down and the bend of the elbow.
  const reach = [0, 0],
    FULL_REACH = 0.995, // a target further than this share of the arm's length is brought in to it
    CLOSEST = 0.14; // and one nearer the shoulder than this is taken as this far
  const armIK = (forward, up) => solveTwoBone(reach, UPPER_ARM, FOREARM, forward, up, CLOSEST, (UPPER_ARM + FOREARM) * FULL_REACH);
  // A seated figure's arms reach for where its hands rest (seatTarget), as far as it is seated.
  function seatedArms(a, work, lean, freeL = 1, freeR = 1) {
    const joints = a.joints,
      // a trunk that leans further takes the shoulders forward and down: the hands stay where they lie
      further = a.mount ? 0 : work.lean,
      nearer = SHOULDER_HEIGHT * (Math.sin(lean + further) - Math.sin(lean)) - HIP_HEIGHT * Math.sin(work.change.lean),
      lower = SHOULDER_HEIGHT * (Math.cos(lean) - Math.cos(lean + further)) - work.change.lift,
      seatedL = work.seated * freeL,
      seatedR = work.seated * freeR,
      // both fists on a blade's hilt in the middle, between the knees: each upper arm turns in about its own line until the
      // forearm, standing forward of it as far as the elbow bends, brings the fist over the middle from its shoulder
      side = work.bladeBoth ? Math.abs(a.armR?.position.x || 0) : 0,
      inward = elbow => Math.asin(clamp(side / Math.max(FOREARM * Math.sin(elbow), side), 0, Math.sin(BOTH_FISTS_IN)));
    let solved = armIK(joints[HAND_L_FWD] - nearer, joints[HAND_L_UP] + lower);
    work.armL = lerp(work.armL, -solved[0] - lean - further, seatedL);
    work.foreL = lerp(work.foreL, -solved[1], seatedL);
    work.turnInL = work.bladeBoth ? inward(solved[1]) * seatedL : 0;
    solved = armIK(joints[HAND_R_FWD] - nearer, joints[HAND_R_UP] + lower);
    work.armR = lerp(work.armR, -solved[0] - lean - further, seatedR);
    work.foreR = lerp(work.foreR, -solved[1], seatedR);
    work.turnInR = work.bladeBoth ? inward(solved[1]) * seatedR : 0;
    if (work.seatBlade && !work.bladeBoth) work.outR = lerp(work.outR, BLADE_OUT, seatedR); // the fist beside the knee, the blade clear of the leg
  }
  // How far each seated forearm lies on the table (0 to 1).
  const onTable = (a, left) => a.joints[left ? TABLE_L : TABLE_R];
  // The bend of a knee that does not stand: a seated, kneeling, climbing or crawling figure's.
  const kneeOf = (a, left) => a.joints[left ? KNEE_L : KNEE_R];
  // Bends the knees of legs that do not stand (a climber's, a crawler's) under their thighs.
  function freeKnees(a, thighL, thighR) {
    a.joints[KNEE_L] = clamp(-thighL, 0, 1.6) * 1.05;
    a.joints[KNEE_R] = clamp(-thighR, 0, 1.6) * 1.05;
  }

  // Fits crawling (`crawl`) and recumbent (`dead`, `lie`, `prone`) limbs and spine to curved/sloped terrain under the figure,
  // and a figure sitting on the ground (`rest`) to the ground under its seat and its heels.
  const CRAWL_SPAN = 0.82,
    CRAWL_WIDTH = 0.28,
    UPRIGHT = 0.002, // and the share of its slope under which one who gets up from it is off it
    RECUMBENT_LENGTH = 1.7,
    RECUMBENT_WIDTH = 0.35,
    // Sitting on the ground, in figure units from the figure's origin along its facing: where the buttocks rest (behind) and
    // where the heels do (ahead); how far a slope may lift or drop the seat, and turn the legs down or up to the heels (radians).
    GROUND_SEAT_BACK = 0.2,
    GROUND_HEELS_AHEAD = 0.5,
    GROUND_SEAT_RISE = 0.3,
    GROUND_LEGS_TURN = 0.6;
  // How far a figure sitting on the ground (`rest`) is lifted for the ground under its seat, in figure units, and how far its
  // thighs turn down for the ground falling away under its heels (up for ground rising), radians: both 0 on flat ground.
  // Every length scales with the figure, so a tall figure sits like a short one.
  function groundSeatFit(x, z, yaw, y, size, out) {
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw),
      back = GROUND_SEAT_BACK * size,
      ahead = GROUND_HEELS_AHEAD * size,
      seatY = orBefore(ground(x - sin * back, z - cos * back), y),
      heelY = orBefore(ground(x + sin * ahead, z + cos * ahead), y);
    out.hipOffset = clamp((seatY - y) / size, -GROUND_SEAT_RISE, GROUND_SEAT_RISE);
    out.legsTurn = clamp(Math.atan2(seatY - heelY, back + ahead), -GROUND_LEGS_TURN, GROUND_LEGS_TURN);
    return out;
  }
  const _groundSeat = { hipOffset: 0, legsTurn: 0 };
  function conformGroundPosture(a, work, target) {
    _groundConform.mode = 0;
    _groundConform.crawlPitch = 0;
    _groundConform.crawlRoll = 0;
    _groundConform.chestPitch = 0;
    _groundConform.headPitch = 0;
    _groundConform.headRoll = 0;
    _groundConform.kneeRelax = 0;
    _groundConform.legDrop = 0;
    if (!work.human || !work.grounded) return null;
    const crawls = a.pose === 'crawl' ? 1 : 0;
    a.onHands = Number.isFinite(a.onHands) ? a.onHands + (crawls - a.onHands) * work.easeK : crawls;
    if (crawls || a.onHands > UPRIGHT) {
      solveCrawlSlope(ground, a, CRAWL_SPAN * work.size, CRAWL_WIDTH * work.size, _crawlSlope);
      if (crawls) {
        if (target === work.stance) target = editable(target);
        target[POSE_HIPS] += _crawlSlope.hipOffset / work.size;
      }
      _groundConform.mode = 1;
      _groundConform.crawlPitch = _crawlSlope.pitch * a.onHands;
      _groundConform.crawlRoll = acrossOf(a) * _crawlSlope.roll * a.onHands;
      if (crawls) return target;
    }
    if (a.pose === 'rest' && a.cur[POSE_LIE] < 0.2) {
      groundSeatFit(a.x, a.z, a.yaw, a.y, work.size, _groundSeat);
      if (target === work.stance) target = editable(target);
      target[POSE_HIPS] += _groundSeat.hipOffset;
      target[POSE_THIGH_L] += _groundSeat.legsTurn;
      target[POSE_THIGH_R] += _groundSeat.legsTurn;
      return target;
    }
    if (a.cur[POSE_LIE] > 0.2) {
      a.onHands = 0; // whoever lies has the slope from their lying
      solveRecumbentSlope(ground, a, RECUMBENT_LENGTH * work.size, RECUMBENT_WIDTH * work.size, _recSlope);
      _groundConform.mode = 2;
      _groundConform.chestPitch = _recSlope.chestPitch;
      _groundConform.headPitch = _recSlope.headPitch;
      _groundConform.headRoll = acrossOf(a) * _recSlope.headRoll;
      _groundConform.kneeRelax = _recSlope.kneeRelax;
      _groundConform.legDrop = _recSlope.legDrop;
    }
    return target;
  }

  function groundConformState() {
    return _groundConform.mode ? _groundConform : null;
  }

  return {
    conformGroundPosture,
    groundSeatFit,
    freeKnees,
    groundConformState,
    groundUnderKnee,
    kneeOf,
    kneelTarget,
    onTable,
    placedSeat,
    crossedLeg,
    seatTarget,
    seatedArms,
  };
}

export { createFigureSeat, saddleHips };
