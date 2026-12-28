/**
 * One person's build given to the body's forms (body-form.js): their breadth, their belly, how wasted they are, moved over any
 * mesh of a form (`shaped`); what moves each point (`shares`); and the poses between which such a mesh goes: held out as it was
 * sculpted, standing at ease, where cloth is draped, and hanging straight, where the skeleton binds it (`stood`, `hung`).
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import {
  ARM_L,
  ARM_R,
  CAPE_L,
  CAPE_R,
  FORE_L,
  FORE_R,
  HAND_L,
  HAND_R,
  HIPS,
  LEG_L,
  LEG_R,
  ROOT,
  SHIN_L,
  SHIN_R,
  SHOULDERS,
  THIGH,
  UPPER_ARM,
} from '../bodies/figure-bones.js';
import { ARM_OUT, HIP_AT, SHOULDER_AT } from './body-form.js';
import { armRelief, armpitFold, legRelief, trunkRelief } from './body-muscles.js';
import { armShareAt, trunkShares } from './body-proportions.js';

/**
 * Measures of a person's body, metres in the figure's own size. `WRIST` is how far down the arm from the shoulder's joint the wrist
 * lies; the others say how an arm hangs at ease and how much the skin gives at each joint.
 */
const WRIST = 0.645, // down the arm from the shoulder's joint
  AT_EASE = [0.1, 0.24], // how far out from the side an arm hangs at ease, and how far its elbow is bent (radians)
  // the plane between the arm and the ribs that the skin's give runs across: the way it faces, and how far to either side
  PIT = [0.94, 0.34, -0.045, 0.06],
  ELBOW_GIVES = 0.05,
  WRIST_GIVES = 0.022,
  KNEE_GIVES = 0.055,
  FORK = 0.035, // half the way across the middle over which the skin goes from one leg to the other
  // how much of a breadth goes to each height of the trunk: [height, across, in depth]
  BROAD = [
    [1.6, 0.15, 0.15],
    [1.54, 0.2, 0.2],
    [1.48, 0.42, 0.45],
    [1.43, 0.55, 0.6],
    [1.3, 0.72, 0.72],
    [1.1, 0.95, 0.85],
    [0.92, 0.72, 0.8],
    [0.75, 0.62, 0.7],
  ],
  PAUNCH = { at: 1.06, over: 0.2, under: 0.135, falls: 0.4, round: 2.7, side: [0.5, 0.2], back: 0.12 }, // where a belly is fullest, how far it goes up and down, and how far down cloth falls plumb from it, how full it stays, and its share at a man's sides and a woman's
  // the sides an arm at ease hangs clear of: [height, half the breadth of a man there, a woman's], and the room for the arm itself
  SIDES = [
    [1.1, 0.14, 0.12],
    [1.04, 0.148, 0.142],
    [0.97, 0.162, 0.166],
    [0.9, 0.169, 0.179],
  ],
  NECKED = [1.4, 1.6], // over which heights the shoulders pass into the neck, whose breadth is its own
  KEEPS = [1.24, 1.5], // over which heights a starved trunk passes into the neck, which carries the same head and keeps its bones' depth
  NECK_DEEP = 0.4, // how much of what a neck is thicker it is before and behind: muscle lies at its sides, over the same bones
  SQUARED = [0.085, 0.14, 1.28, 1.42, 0.2], // from where to where across, and up, the shoulders are lifted that stand squarer, and how far down the arm,
  NECK_HALF = 0.055, // half that breadth, and the shoulders beyond it are moved out no further
  THIGHS_APART = 0.05, // how much further apart the legs stand for each part that their girth is more: thicker thighs need the room
  BESIDE = 0.052,
  FILLED = { at: 1.1, over: 0.115, under: 0.1 }, // where a waist is fuller than the sculpted one, and how far up and down
  WASTED = [0.16, 0.42]; // how much a starved trunk and a starved limb lose

const [SIN, COS] = [Math.sin(ARM_OUT), Math.cos(ARM_OUT)];

function broadAt(y, out) {
  let i = 1;
  while (i < BROAD.length - 1 && BROAD[i][0] > y) i++;
  const [y0, a0, b0] = BROAD[i - 1],
    [y1, a1, b1] = BROAD[i],
    t = Math.min(1, Math.max(0, (y0 - y) / (y0 - y1)));
  out[0] = lerp(a0, a1, t);
  out[1] = lerp(b0, b1, t);
}

/**
 * How much of a point of the sculpted body is the arm's: 0 on the ribs, 1 down the arm.
 *
 * @param {number} x Across, metres; `y` up and `z` forward likewise.
 * @param {number} y
 * @param {0 | 1} fem 0 for a man's body, 1 for a woman's.
 * @returns {number} The share.
 */
function armShare(x, y, fem) {
  const across = (Math.abs(x) - SHOULDER_AT[fem]) * PIT[0] + (y - SHOULDERS) * PIT[1];
  return y < 0.8 ? 0 : sstep(PIT[2], PIT[3], across);
}
/**
 * How far down the arm from the shoulder's joint a point of the sculpted body is.
 *
 * @param {number} x Across, metres; `y` up and `z` forward likewise.
 * @param {number} y
 * @param {0 | 1} fem 0 for a man's body, 1 for a woman's.
 * @returns {number} Metres.
 */
const downArm = (x, y, fem) => (Math.abs(x) - SHOULDER_AT[fem]) * SIN - (y - SHOULDERS) * COS;

/**
 * What a point of the sculpted body follows: up to four bones and their shares, bone then share, the rest of the trunk's on ROOT.
 * @param {number} x
 * @param {number} y
 * @param {0|1} fem
 * @param {boolean} legs - Whether the legs are apart; closed, all below the arms is the trunk's.
 * @returns {number[]}
 */
function shares(x, y, fem, legs) {
  const left = x < 0,
    arm = armShare(x, y, fem);
  if (arm > 0) {
    const s = downArm(x, y, fem),
      fore = sstep(UPPER_ARM - ELBOW_GIVES, UPPER_ARM + ELBOW_GIVES, s),
      hand = sstep(WRIST - WRIST_GIVES, WRIST + WRIST_GIVES, s),
      out = [];
    if (hand < 1) out.push(left ? FORE_L : FORE_R, arm * fore * (1 - hand));
    if (fore < 1) out.push(left ? ARM_L : ARM_R, arm * (1 - fore));
    if (hand > 0) out.push(left ? HAND_L : HAND_R, arm * hand);
    if (arm < 1) out.push(ROOT, 1 - arm);
    return ordered(out);
  }
  if (!legs || y > HIPS + 0.05) return [ROOT, 1];
  const leg = sstep(HIPS + 0.05, HIPS - 0.13, y),
    shin = sstep(HIPS - THIGH + KNEE_GIVES, HIPS - THIGH - KNEE_GIVES, y);
  if (shin >= 1) return [left ? SHIN_L : SHIN_R, 1];
  if (shin > 0) return ordered([left ? LEG_L : LEG_R, 1 - shin, left ? SHIN_L : SHIN_R, shin]);
  const right = sstep(-FORK, FORK, x),
    out = [LEG_R, leg * right, LEG_L, leg * (1 - right)];
  if (leg < 1) out.push(ROOT, 1 - leg);
  return ordered(out);
}
// The largest share first, and none of nothing.
function ordered(list) {
  const pairs = [];
  for (let i = 0; i < list.length; i += 2) if (list[i + 1] > 1e-3) pairs.push([list[i], list[i + 1]]);
  pairs.sort((a, b) => b[1] - a[1]);
  return pairs.flat();
}

// A turn about a point as twelve numbers: about z by `out` (away from the body, on the side `s`), after about x by `bend`.
function turned([px, py, pz], out, bend, s) {
  const [c, n] = [Math.cos(out), Math.sin(out) * s],
    [cb, sb] = [Math.cos(bend), Math.sin(bend)],
    m = [c, -n * cb, n * sb, 0, n, c * cb, -c * sb, 0, 0, sb, cb, 0];
  for (let r = 0; r < 3; r++) m[r * 4 + 3] = [px, py, pz][r] - (m[r * 4] * px + m[r * 4 + 1] * py + m[r * 4 + 2] * pz);
  return m;
}
const times = (a, b) => {
  const m = new Array(12);
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 4; c++)
      m[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0);
  return m;
};
const _m = new Float64Array(12);
// The blend of the bones' moves a point follows, in _m; those not named stand still.
function blend(moves, bones) {
  _m.fill(0);
  for (let i = 0; i < bones.length; i += 2) {
    const m = moves.get(bones[i]),
      w = bones[i + 1];
    if (m) for (let k = 0; k < 12; k++) _m[k] += m[k] * w;
    else for (let k = 0; k < 12; k += 5) _m[k] += w;
  }
  return _m;
}

/**
 * @param {{ w?: number, fem?: 0|1, belly?: number, waist?: number, gaunt?: number, neck?: number, room?: number, proportions?: ?object, muscle?: number, bony?: number }} build - `w` 1 is a middling breadth;
 *   `belly` metres; `waist` how much further out than the sculpted one it is all round, metres; `gaunt` 0 to 1; `neck` how many times a middling neck's breadth; `room` how far what is worn stands off the sides (metres), for the arms to hang clear of;
 *   `proportions` what the body names of its own (body-proportions.js, proportionsOf), or nothing; `muscle` how much of a bare man's muscles shows on it (body-muscles.js), and `bony` how much of his bones and ribs.
 */
function createBuild({
  w: breadth = 1,
  fem = 0,
  belly = 0,
  waist = 0,
  gaunt = 0,
  neck = 1,
  room = 0.015,
  proportions = null,
  muscle = 0,
  bony = muscle,
}) {
  const over = breadth - 1,
    { shoulders = 1, arms = 1, legs = 1, square = 0 } = proportions ?? {},
    sx = (SHOULDER_AT[fem] + 0.06 * over) * shoulders,
    lx = HIP_AT[fem] + 0.045 * over + THIGHS_APART * (legs - 1),
    arm = (1 + 0.55 * over) * (1 - WASTED[1] * gaunt) * arms,
    leg = (1 + 0.5 * over) * (1 - WASTED[1] * gaunt) * legs,
    _b = [0, 0],
    _own = [1, 1],
    _rise = [0, 0];

  /** Gives a point of the sculpted form this build; `spare`: how far off the body cloth there stands, and need not go out with a waist. */
  function shape(x, y, z, legs, out, spare = 0) {
    const side = x < 0 ? -1 : 1,
      a = armShare(x, y, fem);
    broadAt(y, _b);
    if (proportions) trunkShares(proportions, y, _own);
    const n = (neck - 1) * sstep(NECKED[0], NECKED[1], y),
      trunk = lerp(1 - WASTED[0] * gaunt, 1, sstep(KEEPS[0], KEEPS[1], y));
    let tx = (x * (1 + _b[0] * over) * _own[0] + n * clamp(x, -NECK_HALF, NECK_HALF)) * trunk,
      tz = (z * (1 + _b[1] * over) * _own[1] + n * NECK_DEEP * clamp(z, -NECK_HALF, NECK_HALF)) * trunk;
    // squarer shoulders stand higher at their ends, over a joint that stays where it is
    const ty = square ? y + square * sstep(SQUARED[0], SQUARED[1], Math.abs(x)) * sstep(SQUARED[2], SQUARED[3], y) : y;
    if (belly) {
      const up = y - PAUNCH.at,
        l = Math.hypot(tx, tz) || 1,
        front = tz / l,
        // before someone cloth falls plumb from it, and at their sides goes in to the hips
        down = legs ? PAUNCH.under : lerp(PAUNCH.under, PAUNCH.falls, sstep(0, 0.8, front)),
        e = Math.exp(-((Math.abs(up) / (up > 0 ? PAUNCH.over : down)) ** PAUNCH.round));
      const full = belly * e * (front > 0 ? lerp(PAUNCH.side[fem], 1, front) : lerp(PAUNCH.side[fem], PAUNCH.back, -front));
      tx += (tx / l) * full;
      tz += (tz / l) * full;
    }
    if (waist) {
      const up = y - FILLED.at,
        full = Math.max(0, waist * Math.exp(-((up / (up > 0 ? FILLED.over : FILLED.under)) ** 2)) - spare),
        l = Math.hypot(tx, tz) || 1;
      tx += (tx / l) * full;
      tz += (tz / l) * full;
    }
    // under clothes, where he has no `bony`, only his limbs show any: a breastplate or a jerkin spans the hollows of the trunk
    if (muscle && bony && a < 1) {
      trunkRelief([x, y, z], muscle, bony, _rise);
      tx += _rise[0];
      tz += _rise[1];
    }
    if (a > 0) {
      const s = downArm(x, y, fem),
        dx = Math.abs(x) - SHOULDER_AT[fem],
        off = dx * COS + (y - SHOULDERS) * SIN,
        thick = arms === 1 ? arm : (arm / arms) * armShareAt(arms, s),
        fuller = muscle ? 1 + armRelief(s, Math.atan2(z, off), muscle) / Math.max(0.02, Math.hypot(off, z)) : 1,
        ax = side * (sx + SIN * s + COS * off * thick * fuller),
        ay = SHOULDERS - COS * s + SIN * off * thick * fuller + (square && square * sstep(SQUARED[4], 0, s)),
        az = z * thick * fuller;
      tx = lerp(tx, ax, a);
      out[1] = lerp(ty, ay, a);
      tz = lerp(tz, az, a) + (muscle && bony && muscle * armpitFold(a, y, z));
    } else out[1] = ty;
    if (legs && y < HIPS) {
      const l = sstep(HIPS, HIPS - 0.2, y),
        beside = x - side * HIP_AT[fem],
        fuller = muscle ? 1 + legRelief(y, Math.atan2(z, side * beside), muscle) / Math.max(0.03, Math.hypot(beside, z)) : 1;
      tx = lerp(tx, side * lx + beside * leg * fuller, l);
      const foot = 1 + 0.2 * over,
        deep = proportions && proportions.legs !== 1 ? lerp(foot, leg, sstep(0.05, 0.16, y)) : y < 0.09 ? foot : leg;
      tz = lerp(tz, z * deep * fuller, l);
    }
    out[0] = tx;
    out[2] = tz;
    return out;
  }
  const _p = [0, 0, 0],
    clear = SIDES.reduce((most, [y, ...half]) => {
      const out = shape(half[fem], y, 0, false, _p)[0] + room + BESIDE * arm - sx;
      return Math.max(most, Math.asin(Math.min(0.6, Math.max(0, out / (SHOULDERS - y)))) - AT_EASE[0]);
    }, 0);
  function moved(at, bones, moves, back = false) {
    const out = new Float64Array(at.length);
    for (let i = 0; i < at.length; i += 3) {
      const m = blend(moves, bones[i / 3]),
        [x, y, z] = [at[i], at[i + 1], at[i + 2]];
      if (!back) {
        for (let r = 0; r < 3; r++) out[i + r] = m[r * 4] * x + m[r * 4 + 1] * y + m[r * 4 + 2] * z + m[r * 4 + 3];
        continue;
      }
      // the blend undone: what it brings to the place given
      const [a, b, c, tx, d, e, f, ty, g, h, k, tz] = m,
        [px, py, pz] = [x - tx, y - ty, z - tz],
        [c0, c1, c2] = [e * k - f * h, f * g - d * k, d * h - e * g],
        det = a * c0 + b * c1 + c * c2;
      out[i] = (c0 * px + (c * h - b * k) * py + (b * f - c * e) * pz) / det;
      out[i + 1] = (c1 * px + (a * k - c * g) * py + (c * d - a * f) * pz) / det;
      out[i + 2] = (c2 * px + (b * g - a * h) * py + (a * e - b * d) * pz) / det;
    }
    return out;
  }
  // the bones' moves from the sculpted pose to the one at ease, and from the one they are bound in
  const toEase = new Map(),
    fromBind = new Map();
  for (const [s, upper, fore, hand, cape] of [
    [-1, ARM_L, FORE_L, HAND_L, CAPE_L],
    [1, ARM_R, FORE_R, HAND_R, CAPE_R],
  ]) {
    const joint = [s * sx, SHOULDERS, 0],
      elbow = [s * sx, SHOULDERS - UPPER_ARM, 0],
      ease = turned(joint, AT_EASE[0] + clear, 0, s),
      bent = times(ease, turned(elbow, 0, -AT_EASE[1], s)),
      hang = turned(joint, -ARM_OUT, 0, s);
    fromBind.set(upper, ease).set(cape, ease).set(fore, bent).set(hand, bent);
    toEase.set(upper, times(ease, hang)).set(fore, times(bent, hang)).set(hand, times(bent, hang));
  }
  return {
    fem,
    muscle,
    /** Whether it has proportions of its own. */
    apart: !!proportions,
    sx,
    lx,
    arm,
    leg,
    /** How much further out than another's the arms hang at ease (radians). */
    clear,
    /** How far out they hang so (radians), which a cloak hung over them stays by. */
    eased: AT_EASE[0] + clear,
    shape,
    /** A form's points given this build; `spare`: of cloth, how far off the body each stands. */
    shaped(at, legs, spare = null) {
      const out = new Float64Array(at.length),
        p = [0, 0, 0];
      for (let i = 0; i < at.length; i += 3) out.set(shape(at[i], at[i + 1], at[i + 2], legs, p, spare ? Math.max(0, spare[i / 3]) : 0), i);
      return out;
    },
    /** From the sculpted pose to standing at ease. */
    stood: (at, bones) => moved(at, bones, toEase),
    /** Back again. */
    unstood: (at, bones) => moved(at, bones, toEase, true),
    /** From standing at ease to the pose the skeleton binds, so that a figure standing at ease shows it as it was draped. */
    hung: (at, bones) => moved(at, bones, fromBind, true),
    /** The bones' moves from the pose bound to standing at ease. */
    fromBind,
  };
}

export { WRIST, armShare, createBuild, downArm, shares };
