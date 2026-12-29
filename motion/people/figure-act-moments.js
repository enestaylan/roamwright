/**
 * The parts of an act at any moment of it. An act is a table of moments (figure-acts.js); between them the body goes the least
 * jerky way (Flash and Hogan 1985, Journal of Neuroscience 5, 1688): from rest to rest, and through a moment that lies on the
 * way of a stroke without a stop there. It does not go all at once: the hips lead, then the trunk, the upper arms and last the
 * forearms and hands (Putnam 1993, Journal of Biomechanics 26 Supplement 1, 125), and the head goes ahead of the hands, for the
 * eyes are on a thing about half a second before the hand is (Land, Mennie and Rusted 1999, Perception 28, 1311), unless it is
 * thrown about by a blow.
 *
 * ```js
 * const parts = new Float32Array(ACT_PARTS);
 * momentParts(parts, FIGURE_ACTS.nod, 0.5); // halfway through
 * ```
 *
 * @level part
 * @need to read where the arms are at one moment of a gesture
 * @module
 */
import { distalLagTime } from '../bodies/action-dynamics.js';
import { clamp, sstep } from '../../math/numbers/scalar.js';
import {
  BEND,
  FL,
  FR,
  HL,
  HR,
  LA,
  LEAN,
  LY,
  LZ,
  NOD,
  PARTS,
  RA,
  RY,
  RZ,
  SHIFT,
  SHRUG,
  SINK,
  STEP_L,
  STEP_R,
  TILT,
  TL,
  TR,
  TURN,
  TWIST,
  WEIGHT,
  WL,
  WR,
} from './gesture-parts.js';

const ARM_PARTS = [LA, RA, LZ, RZ, FL, FR, LY, RY], // the parts an act sets outright, for the arms it has; the rest it adds to
  IS_ARM = Uint8Array.from({ length: PARTS }, (_, p) => +ARM_PARTS.includes(p)),
  ADDED_PARTS = Array.from({ length: PARTS }, (_, p) => p).filter(p => !IS_ARM[p]);
/** Where a moment keeps its time, as a share of the act. */
const AT = PARTS;
/**
 * Where actOf's array says how far the act has each arm (0 to 1), the radius of what the right hand grasps, any empty-hand shape
 * index, and the trunk's turn as the hips make it, which are ahead of the shoulders (TWIST).
 */
const HAS_LEFT = PARTS,
  HAS_RIGHT = PARTS + 1,
  GRASP = PARTS + 2,
  HAND_SHAPE = PARTS + 3,
  HIPS_TURN = PARTS + 4,
  /** How long an array of an act's parts is. */
  ACT_PARTS = PARTS + 5,
  /** Empty-hand shape names indexed by `actOf(a, dt)[HAND_SHAPE]`. */
  HAND_SHAPES = ['open', 'flat', 'spread', 'point'];

// Which stretch of the body each part belongs to, by when it goes: seconds ahead of the upper arms. The legs and the trunk are
// under way 50 ms before an arm is lifted (Bouisset and Zattara 1987, Journal of Biomechanics 20, 735: 40 to 60); how much of
// that the hips are ahead of the shoulders, and the head's lead in so short an act, are estimates.
const HIPS = 0,
  TRUNK = 1,
  ARMS = 2,
  DISTAL = 3,
  HEAD = 4,
  LEADS = [0.08, 0.045, 0, 0, 0.12],
  MOST_LEAD = 0.12, // of an act's time, in one so short that the lead would be a large share of it
  STRETCH = new Uint8Array(PARTS).fill(TRUNK);
for (const p of [SHIFT, SINK, WEIGHT]) STRETCH[p] = HIPS;
for (const p of [LEAN, BEND, TWIST, SHRUG]) STRETCH[p] = TRUNK;
for (const p of [LA, RA, LZ, RZ]) STRETCH[p] = ARMS;
for (const p of [FL, FR, LY, RY, TL, TR, HL, HR, WL, WR]) STRETCH[p] = DISTAL;
for (const p of [NOD, TURN, TILT]) STRETCH[p] = HEAD;

// each arm's own parts, and where the array says how far the act has that arm
const SIDES = [
  [[LA, LZ, FL, LY], HAS_LEFT],
  [[RA, RZ, FR, RY], HAS_RIGHT],
];

const EASE = [0.12, 0.3]; // seconds: an act has left the one before behind by its first moment, within these
/** How long act A takes to leave behind the act it broke off, in seconds. */
const easeOf = A => clamp(A.moments[0][AT] * A.seconds, EASE[0], EASE[1]);

const FASTEST = 2; // a part goes through a moment at no more than so many times the slower of the paces before and after it

/**
 * How fast each part goes through each moment of an act, a share of the act: not at all where it turns back, holds or ends, and
 * between the paces before and after where it goes on the same way.
 * @param {Float32Array[]} moments - The act's.
 * @returns {Float32Array[]}
 */
function paces(moments) {
  const through = moments.map(() => new Float32Array(PARTS)),
    last = moments.length - 1;
  for (let i = 0; i <= last; i++)
    for (let part = 0; part < PARTS; part++) {
      // the arms are taken over from the pose and given back to it (HAS_LEFT, HAS_RIGHT); the rest comes from nothing and goes to it
      if (IS_ARM[part] && (i === 0 || i === last)) continue;
      const at = moments[i][AT],
        value = moments[i][part],
        before = (value - (i ? moments[i - 1][part] : 0)) / Math.max(1e-6, at - (i ? moments[i - 1][AT] : 0)),
        after = ((i < last ? moments[i + 1][part] : 0) - value) / Math.max(1e-6, (i < last ? moments[i + 1][AT] : 1) - at);
      if (before * after <= 0) continue;
      const pace = (2 * before * after) / (before + after),
        most = FASTEST * Math.min(Math.abs(before), Math.abs(after));
      through[i][part] = clamp(pace, -most, most);
    }
  return through;
}

// The least jerky way over a stretch of time `span`, from `a` at pace `va` to `b` at pace `toSpeed`, at share x of it.
function between(a, b, va, toSpeed, span, x) {
  const d = b - a,
    v0 = va * span,
    v1 = toSpeed * span;
  return a + x * (v0 + x * x * (10 * d - 6 * v0 - 4 * v1 + x * (-15 * d + 8 * v0 + 7 * v1 + x * (6 * d - 3 * v0 - 3 * v1))));
}
const fromRest = x => between(0, 1, 0, 0, 1, clamp(x, 0, 1));
// The body goes back a little before it goes, and a little past where it is to stop: shares of the way, as shapes over a stretch.
const goesBack = x => (x < 0.45 ? 16 * x * x * (1 - x) ** 3 * (1 - 2.2 * x) : 0);
const goesPast = x => 37.8 * x * x * x * (1 - x) * (1 - x);

/** A part of act A at share u of it, on the way through its moments. */
function partAt(A, u, part) {
  const { moments } = A,
    last = moments.length - 1,
    arm = IS_ARM[part] === 1;
  let i = -1;
  while (i < last && moments[i + 1][AT] <= u) i++;
  if (arm && (i < 0 || i === last)) return moments[Math.max(0, i)][part];
  const from = i < 0 ? 0 : moments[i][part],
    to = i < last ? moments[i + 1][part] : 0;
  if (from === to) return from;
  const start = i < 0 ? 0 : moments[i][AT],
    span = (i < last ? moments[i + 1][AT] : 1) - start,
    x = (u - start) / span,
    paceTo = i < last ? A.paces[i + 1][part] : 0;
  let value = between(from, to, i < 0 ? 0 : A.paces[i][part], paceTo, span, x);
  if (i < 0 && A.anticipation) value -= (to - from) * A.anticipation * goesBack(x);
  if (!paceTo) value += (to - from) * A.overshoot * (i < last ? 0.65 : 0.45) * goesPast(x);
  return value;
}

// A time u of an act brought forward by up to `share` of it, both its ends kept.
const ahead = (u, share) => (u <= 0 || u >= 1 ? clamp(u, 0, 1) : u + share * Math.sin(Math.PI * u));
const _when = new Float32Array(LEADS.length);

/**
 * Fills an array with the parts of an act at a moment of it.
 * @param {Float32Array} parts - Filled in place: ACT_PARTS values.
 * @param {object} A - The act (define-act.js, defineAct).
 * @param {number} u - The share of its time, 0 to 1.
 */
function momentParts(parts, A, u) {
  const { moments } = A,
    first = moments[0][AT],
    last = moments[moments.length - 1][AT],
    wArm = u < first ? fromRest(u / first) : 1 - fromRest((u - last) / (1 - last));
  for (let s = 0; s < LEADS.length; s++) _when[s] = ahead(u, Math.min(MOST_LEAD, LEADS[s] / A.seconds));
  _when[DISTAL] = distalLagTime(u, A.distalLag);
  if (A.blow) _when[HEAD] = _when[DISTAL]; // whoever is struck, or strikes, has the head follow the trunk
  for (let p = 0; p < PARTS; p++) parts[p] = p === STEP_L || p === STEP_R ? 0 : partAt(A, _when[STRETCH[p]], p);
  if (u < first) {
    // an arm on its way from its pose to the first moment sets off the other way too, and swings past it
    const x = u / first,
      more = (A.overshoot * goesPast(x) - A.anticipation * goesBack(x)) * wArm * 0.65;
    for (const p of ARM_PARTS) parts[p] += moments[0][p] * more;
  }
  // a foot is set down where the next moment has it as soon as the weight is off it (biped-foot-weight.js)
  for (const moment of moments)
    if (u < moment[AT]) {
      parts[STEP_L] = moment[STEP_L];
      parts[STEP_R] = moment[STEP_R];
      break;
    }
  parts[HAS_LEFT] = wArm * A.left;
  parts[HAS_RIGHT] = wArm * A.right;
  parts[GRASP] = A.grasp && u >= A.grasp[0] && u < A.grasp[1] ? A.grasp[2] : 0;
  parts[HAND_SHAPE] = A.handShape && u >= first * 0.4 && u < 1 - (1 - last) * 0.3 ? A.handShape : 0;
  bodyBehind(parts);
  parts[HIPS_TURN] = parts[TWIST] - partAt(A, _when[TRUNK], TWIST) + partAt(A, _when[HIPS], TWIST);
}

// An arm held out before the body is about a twentieth of its weight, some 0.3 m out (Winter 2009, Biomechanics and Motor
// Control of Human Movement, 4th edition, table 4.1), and the hips go back by so much for each to keep the whole over the feet;
// and a hand sent far out takes its shoulder with it. Both amounts are estimates from that.
const HIPS_BACK = 0.013, // figure units
  SHOULDER_GOES = 0.13, // radians
  ELBOW_BENT = 1.4;
function bodyBehind(parts) {
  const out = (arm, elbow, has) => Math.max(0, Math.sin(-parts[arm])) * parts[has] * clamp(1 + parts[elbow] / (2 * ELBOW_BENT), 0.3, 1),
    left = out(LA, FL, HAS_LEFT),
    right = out(RA, FR, HAS_RIGHT);
  parts[SHIFT] -= HIPS_BACK * (left + right);
  parts[TWIST] += SHOULDER_GOES * (sstep(0.55, 1, right) - sstep(0.55, 1, left));
}

/**
 * Lays what an act broke off over the parts of the act that follows it.
 * @param {Float32Array} parts - The new act's parts, changed in place.
 * @param {Float32Array} was - The parts of the act broken off, as they stood.
 * @param {number} share - How much of it is left, 1 to 0.
 */
function easeFrom(parts, was, share) {
  for (const [arms, has] of SIDES) {
    const now = parts[has],
      before = was[has] * share;
    if (!before) continue;
    for (const p of arms) parts[p] = (parts[p] * now + was[p] * before) / (now + before);
    parts[has] = 1 - (1 - now) * (1 - before);
  }
  for (const p of ADDED_PARTS) parts[p] += was[p] * share;
  parts[HIPS_TURN] += was[HIPS_TURN] * share;
}

export { ACT_PARTS, AT, GRASP, HAND_SHAPE, HAND_SHAPES, HAS_LEFT, HAS_RIGHT, HIPS_TURN, easeFrom, easeOf, momentParts, paces };
