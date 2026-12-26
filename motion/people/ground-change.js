/**
 * How a person gets up from the ground and down to it by their own strength: the way of the hips, the trunk, the head, the hands
 * and the feet from one pose to the other, part by part as the limbs can carry the weight. From the back: the head and the
 * shoulders come first, over a hand set down behind; the feet are drawn in, and the body goes over them and up. From the face:
 * the hands push, the knees come under, a foot is set forward and the body goes up over it. Going down is the same way back.
 *
 * What is set down stays where it is until it is lifted, whatever the rest of the body does; nothing goes under the ground; and
 * where a limb cannot be as the way has it (a knee into the ground, an ankle bent past its limit) it gives, not the ground.
 *
 * No Three.js: it answers with the points and the lines of motion/people/body-segments.js, which figure-ground-change.js puts on a figure's
 * bones. Metres, seconds and radians; the tables (ground-ways.js) are in figure units (a person 1.8 m tall), so one of another
 * size goes as their own length has it.
 * @module
 */
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { JOINT, JOINTS } from './body-segments.js';
import { ANKLE, BALL } from '../../geometry/bodies/figure-bones.js';
import { AT, GROUND_WAYS, HIGH, LOW, OF_FOOT, OF_HAND, PARTS } from './ground-ways.js';
import { angleTo, anklePoints, footLine, goRound, leanTo, shank, shinLine, sideOf } from '../bodies/limb-lines.js';

/** The share of the way up at which the feet begin the steps back to the body's own place. */
export const OFF_THE_GROUND = 0.8;
const STEP_LIFTS = 0.06,
  DRAWN_UP = 0.76, // the share of the way up by which one who goes down onto their back has set a foot left behind beside the other
  PALM = 0.07, // from the wrist to the palm
  WRIST = 0.035, // how high a joint is over the ground it rests on: a wrist over a flat hand, an elbow, a knee, an ankle
  ELBOW = 0.045,
  KNEE = 0.05,
  ANKLE_LIES = 0.055,
  HEEL = 0.045,
  ANKLE_BENDS = 0.46, // how far a shin leans over a flat foot before its heel leaves the ground
  SHIN_STANDS = 0.45, // metres the knee is over the ankle where the foot carries the shin
  ON_THE_TOES = 1.2, // and how far up on its toes a foot goes for that
  ANKLE_POINTS = 0.85, // and how far a foot points down from its shin
  FOLDED = 0.24, // the least from hip to ankle and from shoulder to wrist
  STRAIGHT = 0.998,
  KNEES_OUT = 0.2,
  AS_IT_LAY = 0.22, // the share of the way up under which an elbow and a knee come to point where the pose it lies down in has them,
  AS_IT_STANDS = 0.8, // and from which, on the way up, they come to where the pose it stands up in has them
  SWINGS = 6, // radians a second an elbow or a knee goes round the line of its limb at the most
  HIPS_LOW = 0.4, // the share of the whole way up at which the hips begin to come over the feet
  TURNS_OVER = 0.24, // and by which the trunk has left the turn it lay with
  BENT = 0.03, // metres off the line of a limb from which its joint points to a side at all
  FLAT_FOOT = Math.atan2(ANKLE, BALL);

const slopeAt = (before, after, hBefore, hAfter) => {
  if (before * after <= 0) return 0;
  const a = 2 * hAfter + hBefore,
    b = hAfter + 2 * hBefore;
  return (a + b) / (a / before + b / after);
};
/**
 * The value of a part of a way: smooth through its keys and never past them, so that what holds still between two of them does.
 * @param {{ at: Float64Array, of: Float64Array }} part - Of `GROUND_WAYS`' `parts`.
 * @param {number} u - The share of the way up, 0 to 1.
 * @param {number} low - Its value lying.
 * @param {number} high - Its value off the ground.
 * @returns {number}
 */
export function follow({ at, of }, u, low, high) {
  const last = at.length - 1;
  let i = 0;
  while (i < last - 1 && u >= at[i + 1]) i++;
  const value = k => (of[k] === LOW ? low : of[k] === HIGH ? high : of[k]),
    from = value(i),
    to = value(i + 1),
    h = at[i + 1] - at[i],
    s = clamp((u - at[i]) / h, 0, 1),
    slope = (to - from) / h,
    m0 = i > 0 ? slopeAt((from - value(i - 1)) / (at[i] - at[i - 1]), slope, at[i] - at[i - 1], h) : 0,
    m1 = i + 1 < last ? slopeAt(slope, (value(i + 2) - to) / (at[i + 2] - at[i + 1]), h, at[i + 2] - at[i + 1]) : 0,
    r = 1 - s;
  return from * r * r * (1 + 2 * s) + to * s * s * (3 - 2 * s) + h * s * r * (m0 * r - m1 * s);
}

const LIMBS = [
  [JOINT.shoulderL, JOINT.elbowL, JOINT.handL],
  [JOINT.shoulderR, JOINT.elbowR, JOINT.handR],
  [JOINT.hipL, JOINT.kneeL, JOINT.ankleL],
  [JOINT.hipR, JOINT.kneeR, JOINT.ankleR],
];
// The knee, the ankle and the ball of each foot, left and right, and how far an ankle goes.
const FEET = [
    [JOINT.kneeL, JOINT.ankleL, JOINT.toeL],
    [JOINT.kneeR, JOINT.ankleR, JOINT.toeR],
  ],
  ANKLE_GOES = { bends: ANKLE_BENDS, points: ANKLE_POINTS };
const _to = new Float64Array(3),
  _pole = new Float64Array(3),
  _side = new Float64Array(3),
  _line = new Float64Array(3),
  _hips = new Float64Array(3);
const footRests = angle => Math.max(ANKLE_LIES, angle >= 0 ? BALL * Math.sin(angle) + ANKLE * Math.cos(angle) : ANKLE * Math.cos(angle) - HEEL * Math.sin(angle)); // prettier-ignore

/**
 * One person's way up or down, from the pose they were in to the one they are given. `read` takes the pose at an end of the way,
 * `at` answers where the body is.
 */
export class GroundChange {
  constructor() {
    this.x = new Float64Array(3 * JOINTS);
    this.hinge = new Float64Array(12);
    this.hips = new Float64Array(9);
    this.chest = new Float64Array(9);
    this.behind = new Float64Array(2); // how far each foot was left behind the body as it began to go down
    this.palms = new Float64Array(2); // how far each hand lies flat on the ground, left and right,
    this.fingers = new Float64Array(2); // and which way its fingers then point, a heading
    this.low = new Float64Array(PARTS.length);
    this.high = new Float64Array(PARTS.length);
    this.now = new Float64Array(PARTS.length);
    this.goalSides = new Float64Array(12); // where the elbows and the knees point in the pose it goes to: left arm, right arm, left leg, right leg
    this.comes = 0; // and how far they are to point there already
    this.was = new Float64Array(12); // where they pointed a frame ago, nowhere for a limb that was straight as it began,
    this.ankles = new Float64Array(2); // how far down each foot points from its shin
    this.fromHips = new Float64Array(9); // the axes the hips and the chest had as it began
    this.fromChest = new Float64Array(9);
    this.goes = 0; // and how far round they may go in this one, radians
    this.place = { x: 0, z: 0, yaw: 0, ground: () => 0 };
  }

  /**
   * @param {object} how
   * @param {keyof GROUND_WAYS} how.way The way it goes.
   * @param {object} how.built The body's lengths in figure units: hips, waist, shoulders, neck (over the waist), halfHips,
   *   halfShoulders, thigh, shank, upper, fore.
   * @param {number} how.size Its scale.
   * @param {number} [how.first] -1 or 1: the side (toward the body's own x) whose foot goes first.
   * @param {number} [how.steps] Metres from where it stands up forward to its own place, which it then steps to.
   * @param {boolean} [how.sinks] Whether it goes down.
   * @param {number} [how.haste] 1 for one with nothing to hurry for; less is quicker.
   */
  begin({ way: name, built, size, first = 1, steps = 0, haste = 1, sinks = false }) {
    const { parts, seconds, share } = GROUND_WAYS[name];
    this.share = share;
    this.parts = parts;
    this.sinks = sinks;
    this.feetGo = name.startsWith('back') ? 1 : -1;
    this.drawsUp = sinks && name === 'back';
    this.behind.fill(0);
    this.built = built;
    this.size = size;
    this.first = first;
    this.held = name.startsWith('back') ? first : -first; // from the face the hand on the side of the foot that goes first leaves the ground first
    this.steps = Math.abs(steps) > 0.04 ? steps / size : 0;
    this.up = seconds * haste * Math.sqrt(size);
    this.seconds = this.up + (this.steps ? (0.3 + 0.55 * Math.abs(this.steps)) * haste : 0);
  }

  /**
   * Tells it the body's own place, where it stands or will.
   * @param {number} x Metres,
   * @param {number} z and across.
   * @param {number} yaw The heading it faces there, radians.
   * @param {function(number, number): number} ground The ground's height at a place.
   */
  stand(x, z, yaw, ground) {
    const { place } = this;
    place.x = x;
    place.z = z;
    place.yaw = yaw;
    place.ground = ground;
  }

  /**
   * Reads a pose as an end of the way.
   * @param {Float64Array} out `low`, lying, or `high`, standing.
   * @param {ArrayLike<number>} x The body's points.
   * @param {ArrayLike<number>} hips The axes of its hips,
   * @param {ArrayLike<number>} chest and of its chest.
   */
  read(out, x, hips, chest) {
    const { place, size, first, held } = this,
      sin = Math.sin(place.yaw),
      cos = Math.cos(place.yaw),
      lies = out === this.low,
      over = lies ? this.steps : 0,
      ahead = j => ((x[3 * j] - place.x) * sin + (x[3 * j + 2] - place.z) * cos) / size + over,
      aside = j => ((x[3 * j] - place.x) * cos - (x[3 * j + 2] - place.z) * sin) / size,
      above = j => (x[3 * j + 1] - this.place.ground(x[3 * j], x[3 * j + 2])) / size,
      leans = (axes, i) => Math.atan2(axes[i] * sin + axes[i + 2] * cos, axes[i + 1]);
    const { hipL, hipR, neck, head } = JOINT;
    if (lies === this.sinks) for (let i = 0; i < 4; i++) sideOf(this.goalSides, 3 * i, x, LIMBS[i], BENT * size);
    else {
      for (let i = 0; i < 4; i++) sideOf(this.was, 3 * i, x, LIMBS[i], BENT * size);
      this.fromHips.set(hips);
      this.fromChest.set(chest);
      for (let i = 0; i < 2; i++) this.ankles[i] = anklePoints(x, FEET[i], hips, 0, ANKLE_GOES);
    }
    out[AT.hipAhead] = (ahead(hipL) + ahead(hipR)) / 2;
    out[AT.hipAside] = (aside(hipL) + aside(hipR)) / 2;
    out[AT.hipUp] = (above(hipL) + above(hipR)) / 2;
    out[AT.pelvis] = leans(hips, 3);
    out[AT.chest] = leans(chest, 3);
    out[AT.roll] = 0;
    out[AT.nod] = Math.atan2(ahead(head) - ahead(neck), above(head) - above(neck));
    for (let k = 0; k < 2; k++) {
      const side = k ? -first : first,
        toe = side < 0 ? JOINT.toeL : JOINT.toeR,
        ankle = side < 0 ? JOINT.ankleL : JOINT.ankleR,
        foot = AT.toeAhead0 + OF_FOOT * k;
      let angle = Math.atan2(above(ankle) - above(toe), ahead(toe) - ahead(ankle)) - FLAT_FOOT;
      if (angle < (lies && this.feetGo < 0 ? -1 : -2.2)) angle += 2 * Math.PI; // the toes stretched past straight, behind one who lies on their face
      out[foot] = ahead(toe);
      if (!lies && this.drawsUp) this.behind[k] = Math.max(0, -out[foot]);
      out[foot + 1] = aside(toe) * side;
      out[foot + 2] = Math.max(0, above(ankle) - footRests(angle));
      out[foot + 3] = angle;
    }
    for (let k = 0; k < 2; k++) {
      const side = k ? -held : held,
        palm = side < 0 ? JOINT.handL : JOINT.handR,
        elbow = side < 0 ? JOINT.elbowL : JOINT.elbowR,
        hand = AT.handAhead0 + OF_HAND * k,
        long = Math.hypot(x[3 * palm] - x[3 * elbow], x[3 * palm + 1] - x[3 * elbow + 1], x[3 * palm + 2] - x[3 * elbow + 2]) / size,
        back = PALM / Math.max(PALM, long);
      out[hand] = ahead(palm) + (ahead(elbow) - ahead(palm)) * back;
      out[hand + 1] = (aside(palm) + (aside(elbow) - aside(palm)) * back) * side;
      out[hand + 2] = Math.max(0, above(palm) + (above(elbow) - above(palm)) * back - WRIST);
      out[hand + 3] = 0;
    }
  }

  /**
   * Takes a point of the body's own frame to the world, over the ground that is there.
   * @param {Float64Array} out Takes the point, in metres,
   * @param {number} i from this place on.
   * @param {number} ahead How far before the body's own place it is, in figure units,
   * @param {number} aside how far toward the body's own x,
   * @param {number} up and how high over the ground.
   */
  set(out, i, ahead, aside, up) {
    const { place, size } = this,
      sin = Math.sin(place.yaw),
      cos = Math.cos(place.yaw),
      f = (ahead - this.steps) * size,
      s = aside * size;
    out[i] = place.x + f * sin + s * cos;
    out[i + 2] = place.z + f * cos - s * sin;
    out[i + 1] = this.place.ground(out[i], out[i + 2]) + up * size;
  }

  /**
   * The axes of a part of the trunk.
   * @param {Float64Array} out Takes them: across it, up it and out of its front.
   * @param {number} lean How far it leans forward, radians,
   * @param {number} roll and how far it is rolled about its own front.
   */
  axes(out, lean, roll) {
    const sy = Math.sin(this.place.yaw),
      cy = Math.cos(this.place.yaw),
      sinLean = Math.sin(lean),
      cosLean = Math.cos(lean),
      sr = Math.sin(roll),
      cr = Math.cos(roll);
    // upright: x across, y up; then turned about z
    out[0] = cr * cy + sr * sinLean * sy;
    out[1] = sr * cosLean;
    out[2] = -cr * sy + sr * sinLean * cy;
    out[3] = cr * sinLean * sy - sr * cy;
    out[4] = cr * cosLean;
    out[5] = cr * sinLean * cy + sr * sy;
    out[6] = cosLean * sy;
    out[7] = -sinLean;
    out[8] = cosLean * cy;
  }

  /**
   * One limb from the joint that carries it to where its end should be (`_to`): its end comes as near as its bones let it, its middle
   * joint goes toward `_pole` and not under the ground.
   * @param {number} side Which one, by its place in `LIMBS`.
   * @param {number} upper Metres from the joint that carries it to its middle one,
   * @param {number} lower and from there to its end.
   * @param {number} front 1 where it bends with its middle joint ahead, a knee; -1 for an elbow.
   * @param {number} clear How high its middle joint stays over the ground, in figure units.
   */
  limb(side, upper, lower, front, clear) {
    const { x, hinge, size } = this,
      a = 3 * LIMBS[side][0],
      mid = 3 * LIMBS[side][1],
      tip = 3 * LIMBS[side][2];
    let dx = _to[0] - x[a],
      dy = _to[1] - x[a + 1],
      dz = _to[2] - x[a + 2];
    const least = FOLDED * size;
    if (side > 1 && Math.abs(dy) < least) {
      // a foot nearer than the leg folds is put out along the ground, before one who lay on their back and behind one on their face
      const sin = Math.sin(this.place.yaw),
        cos = Math.cos(this.place.yaw),
        lacks = this.feetNear * (Math.sqrt(least * least - dy * dy) - this.feetGo * (dx * sin + dz * cos));
      if (lacks > 0) {
        dx += this.feetGo * lacks * sin;
        dz += this.feetGo * lacks * cos;
      }
    }
    const far = Math.hypot(dx, dy, dz) || 1e-6,
      reach = clamp(far, least, STRAIGHT * (upper + lower));
    dx /= far;
    dy /= far;
    dz /= far;
    _line[0] = dx;
    _line[1] = dy;
    _line[2] = dz;
    x[tip] = x[a] + dx * reach;
    x[tip + 1] = x[a + 1] + dy * reach;
    x[tip + 2] = x[a + 2] + dz * reach;
    const along = (upper * upper + reach * reach - lower * lower) / (2 * reach),
      out = Math.sqrt(Math.max(0, upper * upper - along * along)),
      off = _pole[0] * dx + _pole[1] * dy + _pole[2] * dz;
    const p = Math.hypot(_pole[0] - off * dx, _pole[1] - off * dy, _pole[2] - off * dz) || 1e-6;
    _side[0] = (_pole[0] - off * dx) / p;
    _side[1] = (_pole[1] - off * dy) / p;
    _side[2] = (_pole[2] - off * dz) / p;
    if (this.comes > 0) goRound(_side, _line, this.comes * angleTo(_side, this.goalSides, 3 * side, _line));
    // the joint goes round the line of the limb until it is clear of the ground
    const cx = x[a] + dx * along,
      cy = x[a + 1] + dy * along,
      cz = x[a + 2] + dz * along,
      own = side & 1 ? 1 : -1; // its own side of the body
    // a joint swings round no faster than muscles take it, and past its own side, never across the other limb
    const at = 3 * side,
      { was } = this;
    if (was[at] || was[at + 1] || was[at + 2]) {
      const left = -angleTo(_side, was, at, _line);
      if (Math.abs(left) > this.goes) goRound(_side, _line, -left + clamp(left, -this.goes, this.goes));
    }
    let px = _side[0],
      py = _side[1],
      pz = _side[2];
    const rise = Math.sqrt(Math.max(0, 1 - dy * dy)), // the most the joint gains by going round to the top
      floor = this.place.ground(cx + px * out, cz + pz * out) + clear * size;
    if (out > 1e-5 && rise > 1e-3 && cy + py * out < floor) {
      const share = clamp((floor - cy) / (out * rise), -1, 1),
        ux = (-dy * dx) / rise,
        uy = rise,
        uz = (-dy * dz) / rise,
        vx = dy * uz - dz * uy,
        vy = dz * ux - dx * uz,
        vz = dx * uy - dy * ux,
        now = px * vx + py * vy + pz * vz, // on the side it is already, or, straight under the limb, to its own
        outward = Math.abs(now) > 0.1 ? now : own * (vx * Math.cos(this.place.yaw) - vz * Math.sin(this.place.yaw)),
        aside = Math.sqrt(1 - share * share) * (outward < 0 ? -1 : 1);
      px = ux * share + vx * aside;
      py = uy * share + vy * aside;
      pz = uz * share + vz * aside;
    }
    was[at] = px;
    was[at + 1] = py;
    was[at + 2] = pz;
    x[mid] = cx + px * out;
    x[mid + 1] = cy + py * out;
    x[mid + 2] = cz + pz * out;
    // the line it bends about: across the limb, with its front ahead
    hinge[at] = front * (dz * py - dy * pz);
    hinge[at + 1] = front * (dx * pz - dz * px);
    hinge[at + 2] = front * (dy * px - dx * py);
  }

  /**
   * Puts one leg and its foot where the way has them.
   * @param {number} k 0 for the foot that goes first, 1 for the other.
   * @param {number} u The share of the way up.
   * @param {number} step The share of the steps back to its own place, once it is up.
   */
  leg(k, u, step) {
    const { now, x, built, size, first } = this,
      side = k ? -first : first,
      which = side < 0 ? 0 : 1,
      i = OF_FOOT * k,
      [hip, knee, ankle] = LIMBS[which + 2],
      stepped = k ? sstep(0.45, 1, step) : sstep(0, 0.55, step),
      ahead = now[AT.toeAhead0 + i] + this.steps * stepped,
      aside = now[AT.toeOut0 + i] * side,
      lifted = now[AT.toeUp0 + i] + (this.steps ? STEP_LIFTS * Math.sin(Math.PI * stepped) : 0),
      sy = Math.sin(this.place.yaw),
      cy = Math.cos(this.place.yaw),
      out = KNEES_OUT * side * Math.min(1, 4 * u * (1 - u) + 0.2);
    let angle = now[AT.foot0 + i];
    // the heel leaves the ground where the shin leans further over the foot than an ankle bends
    for (let turn = 0; turn < 3; turn++) {
      const f = BALL * Math.cos(angle) - ANKLE * Math.sin(angle);
      this.set(_to, 0, ahead - f, aside, lifted + footRests(angle));
      // a knee points to the front of its leg, wherever the leg goes: ahead of one stood on, up from one stretched out before the
      // body and down from one behind it
      const fore = (_to[0] - x[3 * hip]) * sy + (_to[2] - x[3 * hip + 2]) * cy,
        up = _to[1] - x[3 * hip + 1],
        far = Math.hypot(fore, up) || 1;
      _pole[0] = (-up / far) * sy + out * cy;
      _pole[1] = fore / far;
      _pole[2] = (-up / far) * cy - out * sy;
      this.limb(which + 2, built.thigh * size, built.shank * size, 1, KNEE);
      const over = (x[3 * knee] - x[3 * ankle]) * sy + (x[3 * knee + 2] - x[3 * ankle + 2]) * cy,
        stands = Math.min(1, (x[3 * knee + 1] - x[3 * ankle + 1]) / SHIN_STANDS),
        leans = Math.min(ON_THE_TOES, Math.atan2(over, x[3 * knee + 1] - x[3 * ankle + 1]) - ANKLE_BENDS);
      if (leans <= angle + 1e-3 || stands <= 0) break;
      angle += (leans - angle) * stands;
    }
    // and the foot bends on its shin no further than an ankle does
    const over = (x[3 * knee] - x[3 * ankle]) * sy + (x[3 * knee + 2] - x[3 * ankle + 2]) * cy;
    let shin = Math.atan2(over, x[3 * knee + 1] - x[3 * ankle + 1]);
    if (shin < -Math.PI / 2) shin += 2 * Math.PI; // the ankle over the knee, of one who lies on their face
    const points = clamp(angle - shin, -ANKLE_BENDS, ANKLE_POINTS);
    this.foot(which, clamp(points, this.ankles[which] - this.goes, this.ankles[which] + this.goes));
  }

  /**
   * Puts the ball of a foot where its ankle's bend has it, and further down where it would be in the ground, as the foot of one who
   * lies on their face.
   * @param {number} which 0 for the left, 1 for the right.
   * @param {number} points Radians it points down from square to its shin.
   */
  foot(which, points) {
    const { x, size } = this,
      [knee, ankle, toe] = FEET[which];
    shank(x, knee, ankle, this.hinge, 3 * (which + 2));
    for (; ; points += 0.1) {
      const c = Math.cos(points),
        s = Math.sin(points),
        down = (ANKLE * c + BALL * s) * size,
        fore = (BALL * c - ANKLE * s) * size;
      for (let j = 0; j < 3; j++) x[3 * toe + j] = x[3 * ankle + j] + down * shinLine[j] + fore * footLine[j];
      if (points >= ANKLE_POINTS || footLine[1] > -0.9 || x[3 * toe + 1] > this.place.ground(x[3 * toe], x[3 * toe + 2])) return;
    }
  }

  /**
   * Puts one arm and its hand where the way has them.
   * @param {number} k 0 for the hand that holds the body up, 1 for the other.
   * @param {number} shift How far the body has stepped toward its own place, in figure units.
   */
  arm(k, shift) {
    const { now, built, size, held, chest, x } = this,
      side = k ? -held : held,
      which = side < 0 ? 0 : 1,
      i = OF_HAND * k,
      flat = now[AT.flat0 + i];
    this.set(_to, 0, now[AT.handAhead0 + i] + shift, now[AT.handOut0 + i] * side, now[AT.handUp0 + i] + WRIST);
    for (let j = 0; j < 3; j++) _pole[j] = -chest[6 + j] + (0.45 + 0.4 * flat) * side * chest[j];
    this.limb(which, built.upper * size, built.fore * size, -1, ELBOW);
    this.palms[which] = flat;
    // the fingers of a hand set down behind point away from the body, and of one before it ahead
    const behind = sstep(0.1, -0.2, now[AT.handAhead0 + i] - now[AT.hipAhead]);
    this.fingers[which] = this.place.yaw + side * (0.15 + 1.9 * behind);
    // from the wrist on to the palm, as the points of a body have it
    const a = 3 * LIMBS[which][1],
      e = 3 * LIMBS[which][2],
      on = PALM / built.fore;
    for (let j = 0; j < 3; j++) x[e + j] += (x[e + j] - x[a + j]) * on;
  }

  /**
   * Puts the body where it is `seconds` after it began to get up; going down, tell it the seconds it still has.
   * @param {number} seconds
   * @param {number} dt Seconds since it was last asked.
   */
  at(seconds, dt) {
    const { parts, low, high, now, x, hips, chest, built, size, place, steps } = this,
      u = clamp(seconds / this.up, 0, 1),
      from = OFF_THE_GROUND * this.up,
      step = steps ? clamp((seconds - from) / (this.seconds - from), 0, 1) : 0,
      shift = steps * sstep(0.05, 0.92, step);
    const drawn = 1 - sstep(DRAWN_UP, 1, u);
    for (let i = 0; i < parts.length; i++) {
      const k = i === AT.toeAhead0 ? 0 : i === AT.toeAhead1 ? 1 : -1;
      now[i] = follow(parts[i], u, low[i], k < 0 ? high[i] : high[i] + this.behind[k] * drawn);
    }
    for (let k = 0; k < 2; k++) now[AT.toeUp0 + OF_FOOT * k] += Math.min(STEP_LIFTS, this.behind[k] / 4) * Math.sin(Math.PI * drawn);
    this.comes = this.sinks ? 1 - sstep(0, AS_IT_LAY, u) : sstep(AS_IT_STANDS, 1, u);
    this.goes = SWINGS * dt;
    this.feetNear = 1 - sstep(HIPS_LOW, HIPS_LOW + 0.15, u * this.share); // until the hips are up over the feet
    this.axes(hips, now[AT.pelvis], 0);
    this.axes(chest, now[AT.chest], now[AT.roll] * -this.held);
    const lies = 1 - sstep(0, TURNS_OVER, this.sinks ? 1 - u : u); // somebody who lay on their side turns onto back or face first
    if (lies > 0) {
      leanTo(hips, this.fromHips, lies);
      leanTo(chest, this.fromChest, lies);
    }
    // the hips go over the ground they came from and the feet's, not over each stone between
    this.set(_hips, 0, now[AT.hipAhead] + shift, now[AT.hipAside], now[AT.hipUp]);
    const { hipL, hipR, waist, neck, head, shoulderL, shoulderR } = JOINT,
      trunk = (built.waist - built.hips) * size,
      nod = now[AT.nod];
    for (let j = 0; j < 3; j++) {
      const across = hips[j] * built.halfHips * size,
        middle = _hips[j] + hips[3 + j] * trunk,
        wide = chest[j] * built.halfShoulders * size,
        high = middle + chest[3 + j] * built.shoulders * size;
      x[3 * hipL + j] = _hips[j] - across;
      x[3 * hipR + j] = _hips[j] + across;
      x[3 * waist + j] = middle;
      x[3 * neck + j] = middle + chest[3 + j] * built.neck * size;
      x[3 * shoulderL + j] = high - wide;
      x[3 * shoulderR + j] = high + wide;
    }
    x[3 * head] = x[3 * neck] + 0.14 * size * Math.sin(nod) * Math.sin(place.yaw);
    x[3 * head + 1] = x[3 * neck + 1] + 0.14 * size * Math.cos(nod);
    x[3 * head + 2] = x[3 * neck + 2] + 0.14 * size * Math.sin(nod) * Math.cos(place.yaw);
    for (let k = 0; k < 2; k++) {
      this.leg(k, u, step);
      this.arm(k, shift);
    }
    for (let i = 0; i < 2; i++) this.ankles[i] = anklePoints(x, FEET[i], this.hinge, 3 * (i + 2), ANKLE_GOES);
  }
}
