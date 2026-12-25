/**
 * The joints of a falling body (motion/people/body-fall.js): seventeen weighted points, the bones between them, how far each joint goes, and the
 * muscles that pull on it. No Three.js here.
 *
 * The segments' shares of the weight are Dempster's, as Winter's Biomechanics and Motor Control of Human Movement gives them, from memory;
 * the limits are common ranges of motion, and the strengths estimates.
 * @module
 */
import { clamp, sstep } from '../../math/numbers/scalar.js';

/** The body's points, by name. */
export const JOINT = Object.freeze({
  waist: 0,
  hipL: 1,
  hipR: 2,
  shoulderL: 3,
  shoulderR: 4,
  neck: 5,
  head: 6,
  elbowL: 7,
  elbowR: 8,
  handL: 9,
  handR: 10,
  kneeL: 11,
  kneeR: 12,
  ankleL: 13,
  ankleR: 14,
  toeL: 15,
  toeR: 16,
});
/** How many points a body has. */
export const JOINTS = 17;

const { waist, hipL, hipR, shoulderL, shoulderR, neck, head, elbowL, elbowR, handL, handR, kneeL, kneeR, ankleL, ankleR, toeL, toeR } =
  JOINT;
/** Each point's share of the weight: the trunk's 0.497 over waist, hips, shoulders and neck, and of each limb's segment what
 * its centre of mass gives either end. */
export const MASS = [
  0.097, 0.157, 0.157, 0.106, 0.106, 0.02, 0.081, 0.025, 0.025, 0.0095, 0.0095, 0.0697, 0.0697, 0.0274, 0.0274, 0.0073, 0.0073,
];
/** How thick the body is about each point, metres at full size: where it meets the ground. */
export const THICK = [0.1, 0.095, 0.095, 0.09, 0.09, 0.07, 0.105, 0.045, 0.045, 0.035, 0.035, 0.055, 0.055, 0.05, 0.05, 0.03, 0.03];
/** How the air holds each point back: light limbs more than the trunk, for their weight, so they trail. */
export const DRAG = [0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 0.9, 1.8, 1.8, 3, 3, 1.3, 1.3, 2.2, 2.2, 3, 3];
/** The bones, from the trunk outwards; the trunk's two halves are stiff in themselves and joined at the waist. */
export const BONES = [
  [hipL, hipR],
  [waist, hipL],
  [waist, hipR],
  [shoulderL, shoulderR],
  [waist, shoulderL],
  [waist, shoulderR],
  [neck, shoulderL],
  [neck, shoulderR],
  [waist, neck],
  [neck, head],
  [shoulderL, elbowL],
  [shoulderR, elbowR],
  [elbowL, handL],
  [elbowR, handR],
  [hipL, kneeL],
  [hipR, kneeR],
  [kneeL, ankleL],
  [kneeR, ankleR],
  [ankleL, toeL],
  [ankleR, toeR],
];
// Parts that may not come nearer than this (metres at full size): a limb does not go through the trunk or through another limb.
const APART = [
  [kneeL, kneeR, 0.15],
  [ankleL, ankleR, 0.12],
  [kneeL, ankleR, 0.12],
  [kneeR, ankleL, 0.12],
  [elbowL, waist, 0.19],
  [elbowR, waist, 0.19],
  [handL, waist, 0.19],
  [handR, waist, 0.19],
  [handL, neck, 0.16],
  [handR, neck, 0.16],
  [handL, head, 0.15],
  [handR, head, 0.15],
  [handL, hipL, 0.15],
  [handL, hipR, 0.15],
  [handR, hipR, 0.15],
  [handR, hipL, 0.15],
  [handL, handR, 0.08],
  [head, waist, 0.44],
  [kneeL, waist, 0.3],
  [kneeR, waist, 0.3],
];
/** Joints' limits, radians: how far each may turn from the middle of its range (`of`, in the frame of the part that carries it: x to the body's right, y up its spine, z out of its chest). */
export const LIMITS = Object.freeze({
  trunk: { of: [0, 0.955, 0.296], within: 0.85 },
  head: { of: [0, 0.98, 0.2], within: 0.85 },
  arm: { of: [0.55, -0.35, 0.76], within: 1.92 },
  thigh: { of: [0.14, -0.78, 0.61], within: 1.2 },
  elbow: 2.5, // how far an elbow and a knee bend, and past straight not at all
  knee: 2.45,
  twist: 0.7, // the shoulders over the hips
});

// the same of the left arm and leg
const mirrored = ({ of: [x, y, z], within }) => ({ of: [-x, y, z], within }),
  LEFT = { arm: mirrored(LIMITS.arm), thigh: mirrored(LIMITS.thigh) };

const ANKLE_BENDS = 0.3, // twice the cosine of the sharpest angle between shin and foot: 81 degrees, a foot bent up about 30 under weight
  PRESSES = 0.012, // metres: how much of its overrun a joint takes back at a time, so that no limb snaps across
  SINEW = 16, // a second squared, how firmly a bent knee or elbow opens by itself
  TOES_ASIDE = 0.025, // metres the ball of a foot goes to a side of its shin,
  TOES_AHEAD = 0.04; // and at the least before it
const frames = 9;
const _p = new Float64Array(frames), // the hips' axes: x, y, z
  _c = new Float64Array(frames), // the chest's
  _limb = new Float64Array(frames),
  _want = new Float64Array(3),
  _way = new Float64Array(3); // how far a point is moved

// Axes of a part from a line across it (left to right) and a line up it.
function axes(out, ax, ay, az, ux, uy, uz) {
  const a = 1 / Math.hypot(ax, ay, az);
  ax *= a;
  ay *= a;
  az *= a;
  const along = ax * ux + ay * uy + az * uz;
  ux -= along * ax;
  uy -= along * ay;
  uz -= along * az;
  const u = 1 / Math.max(1e-9, Math.hypot(ux, uy, uz));
  ux *= u;
  uy *= u;
  uz *= u;
  out[0] = ax;
  out[1] = ay;
  out[2] = az;
  out[3] = ux;
  out[4] = uy;
  out[5] = uz;
  out[6] = ay * uz - az * uy;
  out[7] = az * ux - ax * uz;
  out[8] = ax * uy - ay * ux;
}

/**
 * The axes of a body's hips and of its chest (x to the right, y up the spine, z forward), nine numbers each.
 *
 * @param {ArrayLike<number>} x The body's points.
 * @param {Float64Array} hips Filled.
 * @param {Float64Array} chest Filled.
 */
export function trunkAxes(x, hips, chest) {
  const waistAt = 3 * waist;
  let leftAt = 3 * hipL,
    rightAt = 3 * hipR;
  axes(
    hips,
    x[rightAt] - x[leftAt],
    x[rightAt + 1] - x[leftAt + 1],
    x[rightAt + 2] - x[leftAt + 2],
    x[waistAt] - (x[leftAt] + x[rightAt]) / 2,
    x[waistAt + 1] - (x[leftAt + 1] + x[rightAt + 1]) / 2,
    x[waistAt + 2] - (x[leftAt + 2] + x[rightAt + 2]) / 2,
  );
  leftAt = 3 * shoulderL;
  rightAt = 3 * shoulderR;
  axes(
    chest,
    x[rightAt] - x[leftAt],
    x[rightAt + 1] - x[leftAt + 1],
    x[rightAt + 2] - x[leftAt + 2],
    (x[leftAt] + x[rightAt]) / 2 - x[waistAt],
    (x[leftAt + 1] + x[rightAt + 1]) / 2 - x[waistAt + 1],
    (x[leftAt + 2] + x[rightAt + 2]) / 2 - x[waistAt + 2],
  );
}

/**
 * What a body tries to do, in the frame of the part that carries each limb (x to the right, y up the spine, z out of the chest): where the
 * arms and thighs point, how far elbows and knees bend, how the trunk and the head bow. fall-acting.js fills one.
 * @returns {object} A new record, for one who goes down with no thought at all.
 */
const newAim = () => ({
  armL: [-0.3, -0.9, 0.2],
  armR: [0.3, -0.9, 0.2],
  elbowL: 0.4,
  elbowR: 0.4,
  thighL: [-0.05, -1, 0.1],
  thighR: [0.05, -1, 0.1],
  kneeL: 0.2,
  kneeR: 0.2,
  bow: 0.05, // the trunk's bend forward, and the head's
  nod: 0,
  hands: null, // a direction in the world both arms reach in, in place of armL and armR
  arms: 1, // how hard the arms and the legs work, of the body's whole strength
  legs: 1,
});

/** The points of a body and what holds them together; BodyFall gives them a world to fall through. */
export class BodyJoints {
  constructor() {
    this.x = new Float64Array(3 * JOINTS);
    this.v = new Float64Array(3 * JOINTS);
    this.length = new Float64Array(BONES.length);
    this.held = new Uint8Array(JOINTS);
    this.hinge = new Float64Array(12); // the axis each elbow and each knee bends about
    this.aim = newAim();
    this.size = 1;
    this.life = 1; // how much strength is in it: 0 limp
  }

  /** Elbows and knees bend about the chest's and the hips' own cross line until the figure tells its own. */
  setHinges() {
    this.frames();
    for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) this.hinge[3 * i + k] = (i < 2 ? _c : _p)[k];
  }

  // The hips' and the chest's axes as they now are.
  frames() {
    trunkAxes(this.x, _p, _c);
  }

  /** The hips' axes (x to the right, y up the spine, z forward), nine numbers, read into `out`; and the chest's. */
  axesOf(hips, chest) {
    this.frames();
    for (let k = 0; k < frames; k++) {
      hips[k] = _p[k];
      chest[k] = _c[k];
    }
  }

  /**
   * One muscle: pulls `point` towards the place a bone's length from `joint` in the direction of _want, by `strength`.
   * @param {number} damping How much of the point's speed it takes.
   * @param {number} step Seconds.
   */
  pull(point, joint, strength, damping, step, by) {
    const { x, v } = this,
      a = 3 * point,
      jointAt = 3 * joint,
      dx = x[a] - x[jointAt],
      dy = x[a + 1] - x[jointAt + 1],
      dz = x[a + 2] - x[jointAt + 2],
      length = Math.hypot(dx, dy, dz),
      size = length / Math.max(1e-9, Math.hypot(_want[0], _want[1], _want[2])),
      ma = MASS[point],
      mb = this.held[joint] ? 1e6 : by,
      shareA = mb / (ma + mb),
      shareB = ma / (ma + mb);
    let fx = strength * (_want[0] * size - dx) - damping * (v[a] - v[jointAt]),
      fy = strength * (_want[1] * size - dy) - damping * (v[a + 1] - v[jointAt + 1]),
      fz = strength * (_want[2] * size - dz) - damping * (v[a + 2] - v[jointAt + 2]);
    const most = 90 * length, // metres a second squared: what a joint's muscles can give the limb's end
      f = Math.hypot(fx, fy, fz),
      k = (f > most ? most / f : 1) * step;
    fx *= k;
    fy *= k;
    fz *= k;
    v[a] += fx * shareA;
    v[a + 1] += fy * shareA;
    v[a + 2] += fz * shareA;
    v[jointAt] -= fx * shareB;
    v[jointAt + 1] -= fy * shareB;
    v[jointAt + 2] -= fz * shareB;
  }

  /**
   * A direction told in a part's axes, in the world: into _want.
   * @param {ArrayLike<number>} frame The part's three axes.
   * @param {number} x The direction in them; `y` and `z` likewise.
   * @param {number} y
   * @param {number} z
   */
  want(frame, x, y, z) {
    for (let k = 0; k < 3; k++) _want[k] = frame[k] * x + frame[3 + k] * y + frame[6 + k] * z;
  }

  /**
   * The axes of an upper limb: y back along the bone, x the axis its lower half bends about.
   * @param {0 | 1} side Left or right.
   * @param {number} joint The shoulder or the hip.
   * @param {number} middleJoint The elbow or the knee.
   * @returns {ArrayLike<number>} The axes, in a record that is used again.
   */
  limb(side, joint, middleJoint) {
    const { x, hinge } = this,
      a = 3 * joint,
      b = 3 * middleJoint,
      s = 3 * side;
    axes(_flipped, x[a] - x[b], x[a + 1] - x[b + 1], x[a + 2] - x[b + 2], hinge[s], hinge[s + 1], hinge[s + 2]);
    // axes() keeps its first line whole and straightens the second: here the bone, then the hinge
    for (let k = 0; k < 3; k++) {
      _limb[3 + k] = _flipped[k];
      _limb[k] = _flipped[3 + k];
    }
    _limb[6] = _limb[1] * _limb[5] - _limb[2] * _limb[4];
    _limb[7] = _limb[2] * _limb[3] - _limb[0] * _limb[5];
    _limb[8] = _limb[0] * _limb[4] - _limb[1] * _limb[3];
    return _limb;
  }

  /**
   * What a joint does by itself, alive or not: a knee or an elbow bent hard opens again, a leg on its back does not stay folded.
   * @param {number} step Seconds.
   */
  sinews(step) {
    for (let i = 0; i < 2; i++) {
      this.want(this.limb(2 + i, hipL + i, kneeL + i), 0, -1, -0.25);
      this.pull(ankleL + i, kneeL + i, SINEW, 0.6, step, MASS[kneeL] + 0.1);
      this.want(this.limb(i, shoulderL + i, elbowL + i), 0, -1, 0.35);
      this.pull(handL + i, elbowL + i, SINEW / 2, 0.4, step, MASS[elbowL] + 0.05);
    }
  }

  /**
   * What the body does of its own will: each limb goes to where `aim` has it, as strongly as it can.
   * @param {number} step Seconds.
   */
  muscles(step) {
    const { aim, life } = this;
    this.sinews(step);
    if (life < 0.01) return;
    const arms = life * aim.arms,
      legs = life * aim.legs,
      whole = 0.5;
    // the trunk over the hips, the head on the neck
    this.want(_p, 0, Math.cos(aim.bow), Math.sin(aim.bow));
    this.pull(neck, waist, 260 * life, 18 * life, step, whole);
    this.want(_c, 0, Math.cos(aim.nod), Math.sin(aim.nod));
    this.pull(head, neck, 300 * life, 20 * life, step, whole);
    for (let i = 0; i < 2; i++) {
      const arm = i ? aim.armR : aim.armL,
        thigh = i ? aim.thighR : aim.thighL,
        shoulder = shoulderL + i,
        elbow = elbowL + i,
        hip = hipL + i,
        knee = kneeL + i,
        ankle = ankleL + i,
        reach = aim.hands;
      if (reach) {
        const m = _c[6] * reach[0] + _c[7] * reach[1] + _c[8] * reach[2] > -0.6 ? 1 : 0.25; // no arm reaches behind its back
        _want[0] = reach[0] + (i ? 0.25 : -0.25) * _c[0];
        _want[1] = reach[1] + (i ? 0.25 : -0.25) * _c[1];
        _want[2] = reach[2] + (i ? 0.25 : -0.25) * _c[2];
        this.pull(elbow, shoulder, 220 * arms * m, 13 * arms, step, whole);
      } else {
        this.want(_c, arm[0], arm[1], arm[2]);
        this.pull(elbow, shoulder, 170 * arms, 12 * arms, step, whole);
      }
      const bend = i ? aim.elbowR : aim.elbowL;
      this.want(this.limb(i, shoulder, elbow), 0, -Math.cos(bend), Math.sin(bend));
      this.pull(handL + i, elbow, 190 * arms, 12 * arms, step, MASS[elbow] + 0.05);
      this.want(_p, thigh[0], thigh[1], thigh[2]);
      this.pull(knee, hip, 190 * legs, 14 * legs, step, whole);
      const fold = i ? aim.kneeR : aim.kneeL;
      this.want(this.limb(2 + i, hip, knee), 0, -Math.cos(fold), -Math.sin(fold));
      this.pull(ankle, knee, 200 * legs, 14 * legs, step, MASS[knee] + 0.1);
    }
  }

  /**
   * Bones keep their lengths and parts their distance. `held` points give nothing.
   * @param {number} a One point.
   * @param {number} other The other.
   * @param {number} length Metres between them.
   * @param {number} [only] Above 0: keep them at least so far apart; below 0: at most; else exactly.
   */
  apart(a, other, length, only) {
    const { x, held } = this,
      i = 3 * a,
      j = 3 * other,
      dx = x[i] - x[j],
      dy = x[i + 1] - x[j + 1],
      dz = x[i + 2] - x[j + 2],
      distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if ((only > 0 && distance >= length) || (only < 0 && distance <= length) || distance < 1e-9) return;
    const ownShare = held[a] ? 0 : 1 / MASS[a],
      otherShare = held[other] ? 0 : 1 / MASS[other];
    if (ownShare + otherShare === 0) return;
    const k = (length - distance) / (distance * (ownShare + otherShare));
    x[i] += dx * k * ownShare;
    x[i + 1] += dy * k * ownShare;
    x[i + 2] += dz * k * ownShare;
    x[j] -= dx * k * otherShare;
    x[j + 1] -= dy * k * otherShare;
    x[j + 2] -= dz * k * otherShare;
  }

  /**
   * Keeps the bone from `joint` to `point` within an angle of a direction told in a part's axes.
   * @param {ArrayLike<number>} frame The part's three axes.
   * @param {{ of: number[], within: number }} limit The direction in them, and the angle.
   * @param {number} by How much of what is over the joint gives at once, 0 to 1.
   */
  cone(point, joint, frame, { of, within }, by) {
    const { x } = this,
      a = 3 * point,
      jointAt = 3 * joint;
    this.want(frame, of[0], of[1], of[2]);
    const n = Math.hypot(_want[0], _want[1], _want[2]),
      ux = _want[0] / n,
      uy = _want[1] / n,
      uz = _want[2] / n,
      dx = x[a] - x[jointAt],
      dy = x[a + 1] - x[jointAt + 1],
      dz = x[a + 2] - x[jointAt + 2],
      distance = Math.hypot(dx, dy, dz),
      along = (dx * ux + dy * uy + dz * uz) / distance;
    if (distance < 1e-9 || along >= Math.cos(within)) return;
    // the nearest direction on the cone's edge
    const sx = dx / distance - along * ux,
      sy = dy / distance - along * uy,
      sz = dz / distance - along * uz,
      reached = Math.hypot(sx, sy, sz);
    if (reached < 1e-6) return;
    const c = Math.cos(within) * distance,
      q = (Math.sin(within) * distance) / reached;
    _way[0] = ux * c + sx * q - dx;
    _way[1] = uy * c + sy * q - dy;
    _way[2] = uz * c + sz * q - dz;
    this.give(point, joint, by);
  }

  /**
   * Moves `point` by the way in _way, metres, its joint giving its share against it.
   * @param {number} by The weight of the joint's share.
   */
  give(point, joint, by) {
    const { x, held } = this,
      sx = _way[0],
      sy = _way[1],
      sz = _way[2],
      a = 3 * point,
      other = 3 * joint,
      ownMass = held[point] ? 1e6 : MASS[point],
      jointMass = held[joint] ? 1e6 : by,
      soft = 0.5 * Math.min(1, PRESSES / (Math.hypot(sx, sy, sz) + 1e-9)),
      shareA = (soft * jointMass) / (ownMass + jointMass),
      shareB = (soft * ownMass) / (ownMass + jointMass);
    x[a] += sx * shareA;
    x[a + 1] += sy * shareA;
    x[a + 2] += sz * shareA;
    x[other] -= sx * shareB;
    x[other + 1] -= sy * shareB;
    x[other + 2] -= sz * shareB;
  }

  /**
   * An elbow and a knee bend one way about one axis, which the upper bone carries with it and the lower one, once bent, tells.
   * @param {0 | 1 | 2 | 3} side The left arm or the right, the left leg or the right.
   * @param {number} joint The shoulder or the hip.
   * @param {number} middleJoint The elbow or the knee.
   * @param {number} end The hand or the foot.
   */
  bends(side, joint, middleJoint, end) {
    const { x, hinge } = this,
      frame = side < 2 ? _c : _p, // the axes of the part that carries it
      forward = side < 2 ? 1 : -1, // an elbow's forearm comes forward, a knee's shin goes back
      limb = this.limb(side, joint, middleJoint),
      a = 3 * end,
      middleAt = 3 * middleJoint,
      hingeAt = 3 * side,
      dx = x[a] - x[middleAt],
      dy = x[a + 1] - x[middleAt + 1],
      dz = x[a + 2] - x[middleAt + 2],
      across = dx * limb[0] + dy * limb[1] + dz * limb[2],
      ahead = (dx * limb[6] + dy * limb[7] + dz * limb[8]) * forward,
      distance = Math.hypot(dx, dy, dz);
    // past straight, or out of its plane: back into it
    const over = ahead < 0 ? -ahead : 0;
    if (over > 1e-4 || Math.abs(across) > 1e-4) {
      const k = 0.6;
      for (let i = 0; i < 3; i++) _way[i] = k * (limb[6 + i] * forward * over - limb[i] * across);
      this.give(end, middleJoint, MASS[middleJoint] + 0.05);
    }
    // the bone turns about its length towards where the lower one bends, and never far from the way the joint is made
    const bent = sstep(0.1, 0.5, ahead / distance);
    let hx = limb[0] + (limb[6] * forward * -across * bent * 0.35) / distance,
      hy = limb[1] + (limb[7] * forward * -across * bent * 0.35) / distance,
      hz = limb[2] + (limb[8] * forward * -across * bent * 0.35) / distance;
    const home = forward > 0 ? 0.01 : 0.05;
    hx += (frame[0] - hx) * home;
    hy += (frame[1] - hy) * home;
    hz += (frame[2] - hz) * home;
    const n = 1 / Math.hypot(hx, hy, hz);
    hinge[hingeAt] = hx * n;
    hinge[hingeAt + 1] = hy * n;
    hinge[hingeAt + 2] = hz * n;
  }

  /**
   * A foot points where its knee does, give or take what an ankle turns, and never backwards.
   * @param {0 | 1} side Left or right.
   * @param {number} toe The toes' point.
   */
  toesAhead(side, knee, ankle, toe) {
    const { x } = this,
      limb = this.limb(side, knee, ankle),
      a = 3 * toe,
      ankleAt = 3 * ankle,
      dx = x[a] - x[ankleAt],
      dy = x[a + 1] - x[ankleAt + 1],
      dz = x[a + 2] - x[ankleAt + 2],
      across = dx * limb[0] + dy * limb[1] + dz * limb[2],
      ahead = dx * limb[6] + dy * limb[7] + dz * limb[8],
      over = across - clamp(across, -TOES_ASIDE * this.size, TOES_ASIDE * this.size),
      short = Math.max(0, TOES_AHEAD * this.size - ahead);
    if (over === 0 && short === 0) return;
    const p = -1.6 * over,
      q = 1.6 * short;
    for (let i = 0; i < 3; i++) _way[i] = p * limb[i] + q * limb[6 + i];
    this.give(toe, ankle, MASS[ankle] + 0.05);
  }

  /** Brings every joint back into what a body can do: how far limbs swing, bend and turn, and that no part lies in another. */
  limits() {
    const { trunk, head: nods, arm, thigh } = LIMITS;
    this.frames();
    this.cone(neck, waist, _p, trunk, 0.41);
    this.cone(head, neck, _c, nods, 0.3);
    this.untwist();
    for (let i = 0; i < 2; i++) {
      this.cone(elbowL + i, shoulderL + i, _c, i ? arm : LEFT.arm, 0.3);
      this.cone(kneeL + i, hipL + i, _p, i ? thigh : LEFT.thigh, 0.35);
      this.bends(i, shoulderL + i, elbowL + i, handL + i);
      this.bends(2 + i, hipL + i, kneeL + i, ankleL + i);
      this.toesAhead(2 + i, kneeL + i, ankleL + i, toeL + i);
    }
  }

  // The shoulders turn over the hips so far and no further.
  untwist() {
    const { x } = this,
      across = _c[0] * _p[6] + _c[1] * _p[7] + _c[2] * _p[8],
      along = _c[0] * _p[0] + _c[1] * _p[1] + _c[2] * _p[2],
      turn = Math.atan2(across, along),
      over = Math.abs(turn) - LIMITS.twist;
    if (over <= 0) return;
    const waistAt = (0.5 * Math.min(over, 0.08) * Math.sign(turn) * this.length[3]) / 2;
    for (let k = 0; k < 3; k++) {
      x[3 * shoulderR + k] -= waistAt * _p[6 + k] * 0.6;
      x[3 * shoulderL + k] += waistAt * _p[6 + k] * 0.6;
      x[3 * hipR + k] += waistAt * _p[6 + k] * 0.4;
      x[3 * hipL + k] -= waistAt * _p[6 + k] * 0.4;
    }
  }

  // No part goes into another, and no joint folds further than it can.
  parts() {
    const { size } = this;
    for (let i = 0; i < APART.length; i++) this.apart(APART[i][0], APART[i][1], APART[i][2] * size, 1);
    for (let i = 0; i < 2; i++) {
      this.apart(shoulderL + i, handL + i, folded(this.length[10 + i], this.length[12 + i], LIMITS.elbow), 1);
      this.apart(hipL + i, ankleL + i, folded(this.length[14 + i], this.length[16 + i], LIMITS.knee), 1);
      const shin = this.length[16 + i],
        foot = this.length[18 + i];
      this.apart(kneeL + i, toeL + i, Math.sqrt(shin * shin + foot * foot - shin * foot * ANKLE_BENDS), 1);
      this.apart(kneeL + i, toeL + i, Math.sqrt(shin * shin + foot * foot + shin * foot * 1.85), -1);
    }
  }
}
const _flipped = new Float64Array(frames);
// How far the ends of two bones are apart with the joint between them bent as far as it goes.
const folded = (a, b, bend) => Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(bend));
