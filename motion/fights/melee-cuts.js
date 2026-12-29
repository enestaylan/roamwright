/**
 * Procedural melee cut keyframes: wind-up, contact, follow-through, parry, dodge, wound recoil,
 * and death-fall direction profiles for blades and polearms.
 * Writes directly into a figure's fight-state object with zero per-frame allocation.
 *
 * ```js
 * const kind = dodgeOf('overhead');
 * const [isForward, kneels] = deathOf('thrust'); // how whoever it kills goes down
 * ```
 *
 * @level part
 * @need a sword's blow from above, from the side or a thrust, and how it is dodged
 * @module
 */

import { lerp, sstep } from '../../math/numbers/scalar.js';
import { SPEAR_GUARD } from './figure-spear-shield.js';
import { sineHashOfThree } from '../../math/numbers/random.js';

// Row indices: right upper arm, right out, right elbow, wrist (or spear shaft pitch), trunk twist,
// trunk lean, hip sink, hip forward shift, plus optional left-arm indices for two-handed polearms.
const ARM = 0,
  OUT = 1,
  ELBOW = 2,
  WRIST = 3,
  TWIST = 4,
  LEAN = 5,
  SINK = 6,
  SHIFT = 7,
  ARM_L = 8,
  OUT_L = 9,
  ELBOW_L = 10;

// On-guard stance where one-handed cuts begin (matches the guard pose in figure-pose-table.js).
const READY = [-0.42, -0.12, -1.25, 0.3, 0, 0.02, -0.03, 0];

/**
 * Default melee cut definitions keyed by cut name. Each entry holds `wind`, `meet`, `thru`, and `parry`
 * pose rows, optional `ready` row for two-handed polearms, `dodge` evasion kind, and struck body `zone`.
 */
export const DEFAULT_CUTS = Object.freeze({
  overhead: {
    wind: [-2.85, -0.15, -1.65, 0.65, -0.5, -0.15, -0.05, -0.1],
    meet: [-1.32, 0.05, -0.14, 0, 0.4, 0.25, -0.12, 0.13],
    thru: [-0.35, 0.15, -0.3, -0.2, 0.55, 0.27, -0.16, 0.15],
    parry: [-2.65, 0.3, -1.25, 0.5, -0.18, -0.12, -0.1, -0.04],
    dodge: 'aside',
    zone: 'head',
  },
  diagonal: {
    wind: [-2.45, -0.9, -1.5, 0.5, -0.75, -0.1, -0.05, -0.09],
    meet: [-1.45, 0.25, -0.18, 0, 0.46, 0.18, -0.11, 0.12],
    thru: [-0.65, 0.8, -0.35, -0.1, 0.78, 0.28, -0.15, 0.14],
    parry: [-2.05, -0.5, -1.4, 0.35, -0.34, -0.09, -0.09, -0.05],
    dodge: 'aside',
    zone: 'shoulder',
  },
  flat: {
    wind: [-1.35, -1.25, -1.2, 0.2, -0.88, -0.05, -0.07, -0.08],
    meet: [-1.45, 0, -0.1, 0, 0.38, 0.12, -0.12, 0.11],
    thru: [-1.2, 0.95, -0.3, 0, 0.88, 0.15, -0.15, 0.12],
    parry: [-1.15, -0.7, -1.55, 0.15, -0.38, -0.06, -0.12, -0.05],
    dodge: 'duck',
    zone: 'flank',
  },
  thrust: {
    wind: [-0.75, -0.25, -2.0, 0.2, -0.44, -0.12, -0.07, -0.12],
    meet: [-1.52, 0.05, -0.04, -0.15, 0.36, 0.33, -0.19, 0.23],
    thru: [-1.55, 0.1, 0, -0.15, 0.4, 0.38, -0.22, 0.25],
    parry: [-1.35, 0.35, -0.9, 0.2, 0.28, -0.13, -0.08, -0.06],
    dodge: 'turn',
    zone: 'belly',
  },
  lunge: {
    ready: SPEAR_GUARD,
    wind: [0.35, -0.15, -0.8, -0.05, -0.55, -0.02, -0.07, -0.1, -0.3, -0.2, -0.5],
    meet: [-0.5, 0, -0.3, -0.15, 0.25, 0.3, -0.16, 0.2, -0.9, -0.3, -0.2],
    thru: [-0.6, 0.05, -0.2, -0.12, 0.32, 0.34, -0.19, 0.22, -1.0, -0.3, -0.15],
    parry: [-1.35, 0.35, -0.9, 0.2, 0.25, -0.12, -0.06, -0.05],
    dodge: 'turn',
    zone: 'shoulder',
  },
  low: {
    ready: SPEAR_GUARD,
    wind: [0.35, -0.15, -0.7, 0.2, -0.5, 0.05, -0.1, -0.1, -0.3, -0.2, -0.55],
    meet: [-0.35, 0, -0.35, 0.3, 0.25, 0.4, -0.22, 0.2, -0.7, -0.3, -0.3],
    thru: [-0.45, 0.05, -0.25, 0.28, 0.3, 0.44, -0.24, 0.22, -0.8, -0.3, -0.25],
    parry: [-1.15, -0.7, -1.55, 0.15, -0.35, -0.05, -0.11, -0.04],
    dodge: 'aside',
    zone: 'belly',
  },
  butt: {
    ready: SPEAR_GUARD,
    wind: [-0.2, -0.1, -0.7, 0.3, -0.45, -0.02, -0.06, -0.05, -0.7, -0.15, -0.6],
    meet: [0.55, 0.05, -0.05, 1.7, 0.45, 0.18, -0.12, 0.14, 0.2, 0.1, -0.5],
    thru: [0.7, 0.1, 0, 1.9, 0.5, 0.2, -0.13, 0.15, 0.25, 0.1, -0.45],
    parry: [-2.65, 0.3, -1.25, 0.5, -0.15, -0.1, -0.09, -0.03],
    dodge: 'duck',
    zone: 'head',
  },
});

/**
 * Two-handed polearm shaft-block pose row (right hand low, left hand high across the body).
 */
export const SPEAR_PARRY = Object.freeze([-0.52, -0.2, -0.88, -0.45, -0.14, -0.08, -0.09, -0.04, -1.18, -0.22, -0.92]);

/**
 * Radians a blocking spear shaft turns across the body from pointing straight ahead.
 */
export const SPEAR_ACROSS = -1.2;

// What a weapon whose row names no cuts of its own is swung in, by turns.
const ANY_CUTS = ['diagonal', 'overhead', 'flat', 'thrust', 'diagonal', 'flat'];

const WIND = 0.3;

/**
 * Normalized strike phase `[0, 1]` at which weapon contact occurs.
 */
export const MELEE_MEET = 0.45;

/**
 * Normalized strike phase `[0, 1]` at which follow-through completes.
 */
export const MELEE_THRU = 0.6;

const BACK = 0.64,
  REBOUND = 0.3,
  OVERREACH = 1.18,
  OFF_HAND = [-0.4, 0.1, -0.1],
  // Fraction of cut lean, hip sink, and forward shift transferred to the body so strikes stay balanced.
  INTO_BLOW = [0.7, 0.5, 0.6],
  ONTO_BACK = 0.8, // how much of the weight a cut gathers over the back leg, and throws onto the front one: estimates
  ONTO_FRONT = 0.75;

const _row = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

/**
 * Picks the cut `actor` strikes its `strikeIndex`-th blow in: one of those its weapon's row names (`hold.cuts`, geometry/props/tool-kinds.js).
 * @param {{ seed?: number, hold?: object | null }} actor Who strikes.
 * @param {number} strikeIndex How many blows went before.
 * @param {(x: number, y: number, salt: number) => number} [hash] Deterministic `[0, 1)` hash function.
 * @returns {string} Cut key in {@link DEFAULT_CUTS}.
 */
export function pickCut(actor, strikeIndex, hash = sineHashOfThree) {
  const cuts = actor?.hold?.cuts ?? ANY_CUTS,
    seed = actor?.seed || 0;
  return typeof cuts === 'function'
    ? cuts(strikeIndex, seed)
    : cuts[Math.floor(hash(strikeIndex, seed * 97, 83) * cuts.length) % cuts.length];
}

// How soon the hips come round ahead of the shoulders in a cut, as a share of it: the hips, the trunk, the arm and the blade go one
// after the other (Putnam 1993, Journal of Biomechanics 26 Supplement 1, 125). How much is an estimate.
const HIPS_FIRST = 0.05;
/** The turn of the trunk in a cut at phase u, as swingRow has it. */
function turnAt(stroke, u) {
  if (u < WIND) return lerp((stroke.ready || READY)[TWIST], stroke.wind[TWIST], sstep(0, WIND, u));
  if (u < MELEE_MEET) return lerp(stroke.wind[TWIST], stroke.meet[TWIST], ((u - WIND) / (MELEE_MEET - WIND)) ** 2);
  const k = Math.min(1, (u - MELEE_MEET) / (MELEE_THRU - MELEE_MEET));
  return lerp(stroke.meet[TWIST], stroke.thru[TWIST], 1 - (1 - k) * (1 - k));
}

function blend(from, to, k) {
  for (let j = 0; j < from.length; j++) _row[j] = from[j] + (to[j] - from[j]) * k;
  return _row;
}

/**
 * Evaluates interpolated strike joint targets into a shared scratch array at normalized phase `u` in `[0, 1]`.
 * @param {string} cut Cut name in `cuts`.
 * @param {number} u Normalized strike phase in `[0, 1]`.
 * @param {boolean} stopped True when stopped by a parry (springs back toward wind-up).
 * @param {boolean} missed True when cutting through air (overreaches slightly).
 * @param {Record<string, object>} [cuts] Cut definition table.
 * @returns {number[]} Shared scratch row array (do not retain across calls).
 */
export function swingRow(cut, u, stopped, missed, cuts = DEFAULT_CUTS) {
  const stroke = cuts[cut];
  if (u < WIND) return blend(stroke.ready || READY, stroke.wind, sstep(0, WIND, u));
  if (u < MELEE_MEET) {
    const k = (u - WIND) / (MELEE_MEET - WIND);
    return blend(stroke.wind, stroke.meet, k * k);
  }
  const k = Math.min(1, (u - MELEE_MEET) / (MELEE_THRU - MELEE_MEET)),
    out = 1 - (1 - k) * (1 - k);
  if (stopped) return blend(stroke.meet, stroke.wind, REBOUND * Math.sin(Math.PI * Math.min(1, k * 0.8)));
  if (!missed) return blend(stroke.meet, stroke.thru, out);
  blend(stroke.meet, stroke.thru, out * OVERREACH);
  return _row;
}

/**
 * Writes the attacker's pose channels into fight state `body` at normalized strike phase `u`.
 * @param {object} body Actor fight state object.
 * @param {string} cut Cut name in `cuts`.
 * @param {number} u Normalized strike phase in `[0, 1]`.
 * @param {boolean} stopped True when met by a parry.
 * @param {boolean} missed True when dodged.
 * @param {boolean} left True when striking with the left arm.
 * @param {Record<string, object>} [cuts] Cut definition table.
 */
export function swingBody(body, cut, u, stopped, missed, left, cuts = DEFAULT_CUTS) {
  const row = swingRow(cut, u, stopped, missed, cuts),
    off =
      u < WIND
        ? lerp(0, OFF_HAND[0], sstep(0, WIND, u))
        : u < MELEE_MEET
          ? lerp(OFF_HAND[0], OFF_HAND[1], sstep(WIND, MELEE_MEET, u))
          : OFF_HAND[2],
    turn = left ? -1 : 1,
    spear = !!cuts[cut].ready;
  body.ra = left ? off : row[ARM];
  body.la = spear ? row[ARM_L] : left ? row[ARM] : off;
  body.outR = left ? -0.15 : row[OUT];
  body.outL = spear ? row[OUT_L] : left ? -row[OUT] : 0.15;
  body.foreR = left ? -0.7 : row[ELBOW];
  body.foreL = spear ? row[ELBOW_L] : left ? row[ELBOW] : -0.7;
  body.lw = left || spear ? 1 : 0.7;
  body.across = 0;
  body.cover = 0;
  body.wrist = row[WRIST];
  body.tw = row[TWIST] * turn;
  body.lean = row[LEAN] * INTO_BLOW[0];
  body.sink = row[SINK] * INTO_BLOW[1];
  body.shift = row[SHIFT] * INTO_BLOW[2];
  body.nod = -0.1 * row[LEAN];
  body.lead = stopped ? 0 : (turnAt(cuts[cut], u + HIPS_FIRST) - turnAt(cuts[cut], u)) * turn;
  // gathered over the leg on the weapon's side, and thrown onto the other as the blow goes home
  body.weight = lerp(sstep(0, WIND * 0.7, u) * ONTO_BACK, -ONTO_FRONT, sstep(WIND * 0.9, MELEE_MEET, u)) * turn;
  body.w = Math.min(1, u * 9) * (1 - sstep(BACK, 1, u));
}

/**
 * Writes the defender's parry or shield-block pose channels into fight state `body`.
 * @param {object} body Actor fight state object.
 * @param {string} cut Incoming cut name in `cuts`.
 * @param {number} u Normalized exchange phase in `[0, 1]`.
 * @param {number} jolt How far the blow drives the arms back (`0..1.45`).
 * @param {boolean} spear True when blocking with a two-handed polearm shaft.
 * @param {boolean} [hasShield] True when absorbing impact on a shield.
 * @param {Record<string, object>} [cuts] Cut definition table.
 * @param {number} [give] How far the trunk behind them has given (`0..1.45`): as far, by default.
 */
export function parryBody(body, cut, u, jolt, spear, hasShield = false, cuts = DEFAULT_CUTS, give = jolt) {
  const parry = spear ? SPEAR_PARRY : cuts[cut].parry;
  if (hasShield) {
    // Shield bearer turns their left shoulder into the blow, cocking the weapon arm clear to counter while absorbing shock.
    body.ra = -0.82 - 0.18 * jolt;
    body.outR = -0.35;
    body.foreR = -1.18 - 0.12 * jolt;
    body.la = -0.75 + 0.25 * jolt;
    body.outL = -0.18;
    body.foreL = -0.95 + 0.18 * jolt;
    body.lw = 0.9;
    body.across = 0;
    body.cover = 1;
    body.wrist = 0.25;
    body.tw = -0.42 - 0.22 * give;
    body.lean = -0.06 - 0.18 * give;
    body.sink = -0.14 - 0.06 * give;
    body.shift = -0.06 - 0.07 * give;
    body.nod = 0.15 * give;
  } else {
    body.ra = parry[ARM] + 0.44 * jolt;
    body.outR = parry[OUT] + 0.08 * jolt;
    body.foreR = parry[ELBOW] + 0.28 * jolt;
    body.la = spear ? parry[ARM_L] + 0.16 * jolt : -0.48 - 0.22 * jolt;
    body.outL = spear ? parry[OUT_L] : 0.22;
    body.foreL = spear ? parry[ELBOW_L] + 0.24 * jolt : -0.84;
    body.lw = spear ? 1 : 0.55;
    body.across = spear ? SPEAR_ACROSS : 0;
    body.cover = 1;
    body.wrist = parry[WRIST] - 0.12 * jolt;
    body.tw = parry[TWIST] - 0.2 * give;
    body.lean = parry[LEAN] - 0.16 * give;
    body.sink = parry[SINK] - 0.06 * give;
    body.shift = parry[SHIFT] - 0.07 * give;
    body.nod = 0.14 * give;
  }
  body.lead = 0;
  body.weight = 0.4 + 0.3 * Math.min(1, give); // driven back onto the leg behind
  body.w = sstep(0.16, 0.41, u) * (1 - sstep(0.68, 0.98, u));
}

const DODGE_ARMS = [-1.1, 0, -0.9, 0.2, 0, 0, 0, 0, -0.7, 0, -0.8];

/**
 * Writes the defender's dodge pose (sidestep, duck, or edge-on turn) into fight state `body`.
 * @param {object} body Actor fight state object.
 * @param {string} cut Incoming cut name in `cuts`.
 * @param {number} u Normalized exchange phase in `[0, 1]`.
 * @param {number} side Lateral dodge direction (`1` or `-1`).
 * @param {boolean} spear True when keeping a polearm in its two-handed guard.
 * @param {Record<string, object>} [cuts] Cut definition table.
 */
export function dodgeBody(body, cut, u, side, spear, cuts = DEFAULT_CUTS) {
  const how = cuts[cut].dodge,
    guard = spear ? SPEAR_GUARD : DODGE_ARMS;
  body.ra = guard[ARM];
  body.outR = guard[OUT];
  body.foreR = guard[ELBOW];
  body.wrist = guard[WRIST];
  body.la = guard[ARM_L];
  body.outL = guard[OUT_L];
  body.foreL = guard[ELBOW_L];
  body.lw = spear ? 1 : 0.7;
  body.across = 0;
  body.cover = 0;
  body.lead = body.weight = 0;
  body.nod = 0;
  if (how === 'duck') {
    body.lean = 0.45;
    body.sink = -0.3;
    body.tw = 0.2 * side;
    body.shift = -0.04;
    body.nod = 0.25;
  } else if (how === 'turn') {
    body.lean = -0.1;
    body.sink = -0.08;
    body.tw = 0.85 * side;
    body.shift = -0.06;
  } else {
    body.lean = 0.16;
    body.sink = -0.14;
    body.tw = 0.45 * side;
    body.shift = 0;
  }
  body.w = sstep(0.22, 0.42, u) * (1 - sstep(0.7, 1, u));
}

/**
 * Dodge displacement speeds in metres per second: `[acrossLine, backAlongLine]` per dodge kind.
 */
export const DEFAULT_DODGE_STEP = Object.freeze({
  aside: [2.7, 0.9],
  duck: [0.4, 1.2],
  turn: [1.4, 0.5],
});

// Struck reaction rows by zone: [armR, armL, elbowR, elbowL, twist, lean, sink, headNod, headTurn, backMps, asideMps].
const WOUNDS = {
  head: [-1.55, -1.8, -1.0, -1.1, 0.15, -0.5, -0.17, -0.55, 0.4, 0.85, 0.1],
  shoulder: [0.2, -1.0, -0.2, -2.0, -0.7, -0.3, -0.12, 0.1, 0.35, 0.6, 0.3],
  flank: [-0.75, -0.8, -1.85, -1.9, 0.55, 0.42, -0.15, 0.3, 0.1, 0.4, 0.5],
  belly: [-0.6, -0.7, -2.0, -2.05, 0.1, 0.58, -0.2, 0.4, 0, 0.4, 0],
};

// how far a wound has bent the body: from the moment `hit` on, whenever in the exchange the blow lands (a beast's comes later)
const woundWeight = (u, hit) => sstep(hit - 0.02, hit + 0.12, u) * (1 - sstep(hit + 0.12, 1, u));

/**
 * Writes a struck body's wound reaction pose channels into fight state `body`.
 * @param {object} body Actor fight state object.
 * @param {string} cut Struck cut name in `cuts`.
 * @param {number} u Normalized exchange phase in `[0, 1]`.
 * @param {number} side Side the blow arrived from (`1` or `-1`).
 * @param {object} [options]
 * @param {Record<string, object>} [options.cuts] Cut definition table.
 * @param {number} [options.hit] The phase at which the blow landed.
 */
export function woundBody(body, cut, u, side, { cuts = DEFAULT_CUTS, hit = MELEE_MEET } = {}) {
  const wound = WOUNDS[cuts[cut].zone];
  body.ra = wound[0];
  body.la = wound[1];
  body.foreR = wound[2];
  body.foreL = wound[3];
  body.outR = -0.25;
  body.outL = 0.25;
  body.lw = 1;
  body.wrist = 0;
  body.across = 0;
  body.cover = -1;
  body.tw = wound[4] * side;
  body.lean = wound[5] * 0.65;
  body.sink = wound[6] * 0.7;
  body.shift = -0.05;
  body.lead = body.weight = 0;
  body.nod = wound[7];
  body.turn = wound[8] * side;
  body.w = woundWeight(u, hit);
}

/**
 * Returns the wound reaction row whose indices 9 and 10 hold back and lateral stagger speeds (m/s).
 * @param {string} cut Cut name in `cuts`.
 * @param {Record<string, object>} [cuts] Cut definition table.
 * @returns {readonly number[]} Wound table row.
 */
export function woundDrive(cut, cuts = DEFAULT_CUTS) {
  return WOUNDS[cuts[cut].zone];
}

// A head blow starts the collapse at once. Other blows leave time for the defender to drop onto one knee.
const DEATHS = { head: [false, 0], shoulder: [false, 0.38], flank: [true, 0.55], belly: [true, 0.85] };

/**
 * Returns `[fallsForward, kneeHoldSeconds]` for a lethal blow of `cut`.
 * @param {string} cut Cut name in `cuts`.
 * @param {Record<string, object>} [cuts] Cut definition table.
 * @returns {[boolean, number]} Whether the body folds forward and seconds before collapsing.
 */
export function deathOf(cut, cuts = DEFAULT_CUTS) {
  return DEATHS[cuts[cut].zone];
}

/**
 * Returns the evasion kind (`'aside'`, `'duck'`, or `'turn'`) associated with `cut`.
 * @param {string} cut Cut name in `cuts`.
 * @param {Record<string, object>} [cuts] Cut definition table.
 * @returns {string} Key into {@link DEFAULT_DODGE_STEP}.
 */
export function dodgeOf(cut, cuts = DEFAULT_CUTS) {
  return cuts[cut].dodge;
}
