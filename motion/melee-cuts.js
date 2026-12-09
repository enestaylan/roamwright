/**
 * Procedural melee cut keyframes: wind-up, contact, follow-through, parry, dodge, wound recoil,
 * and death-fall direction profiles for blades and polearms.
 * Writes directly into a figure's fight-state object with zero per-frame allocation.
 * @module
 */

import { lerp, sstep } from '../math/scalar.js';
import { SPEAR_GUARD } from './figure-arms.js';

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

/**
 * Default weighted cut preferences per generic weapon kind. Worlds may merge custom weapon keys.
 */
export const DEFAULT_CUT_STYLES = Object.freeze({
  rapier: ['thrust', 'thrust', 'diagonal', 'thrust', 'flat'],
  daggers: ['thrust', 'diagonal', 'flat', 'thrust'],
  knife: ['diagonal', 'thrust', 'diagonal', 'flat'],
  scimitars: ['diagonal', 'flat', 'diagonal', 'thrust', 'flat'],
  broadswords: ['diagonal', 'overhead', 'flat', 'diagonal', 'thrust'],
  spear: ['lunge', 'low', 'lunge', 'butt'],
  axe: ['overhead', 'diagonal', 'diagonal', 'flat'],
  any: ['diagonal', 'overhead', 'flat', 'thrust', 'diagonal', 'flat'],
});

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
  INTO_BLOW = [0.7, 0.5, 0.6];

const _row = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

function defaultCutHash(x, y, salt) {
  const s = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Picks which cut keyframe `actor` executes on its `strikeIndex`-th blow using a deterministic `hash(a, b, salt)` function.
 * @param {object} actor Actor record with optional `seed` and `def.look.item`.
 * @param {number} strikeIndex Monotonic strike counter.
 * @param {(x: number, y: number, salt: number) => number} [hash] Deterministic `[0, 1)` hash function.
 * @param {Record<string, readonly string[]>} [styles] Weapon-to-cut preference table.
 * @returns {string} Cut key in {@link DEFAULT_CUTS}.
 */
export function pickCut(actor, strikeIndex, hash = defaultCutHash, styles = DEFAULT_CUT_STYLES) {
  const style = styles[actor?.def?.look?.item] || styles.any || DEFAULT_CUT_STYLES.any;
  return style[Math.floor(hash(strikeIndex, (actor?.seed || 0) * 97, 83) * style.length) % style.length];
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
  const C = cuts[cut];
  if (u < WIND) return blend(C.ready || READY, C.wind, sstep(0, WIND, u));
  if (u < MELEE_MEET) {
    const k = (u - WIND) / (MELEE_MEET - WIND);
    return blend(C.wind, C.meet, k * k);
  }
  const k = Math.min(1, (u - MELEE_MEET) / (MELEE_THRU - MELEE_MEET)),
    out = 1 - (1 - k) * (1 - k);
  if (stopped) return blend(C.meet, C.wind, REBOUND * Math.sin(Math.PI * Math.min(1, k * 0.8)));
  if (!missed) return blend(C.meet, C.thru, out);
  blend(C.meet, C.thru, out * OVERREACH);
  return _row;
}

/**
 * Writes the attacker's pose channels into fight state `X` at normalized strike phase `u`.
 * @param {object} X Actor fight state object.
 * @param {string} cut Cut name in `cuts`.
 * @param {number} u Normalized strike phase in `[0, 1]`.
 * @param {boolean} stopped True when met by a parry.
 * @param {boolean} missed True when dodged.
 * @param {boolean} left True when striking with the left arm.
 * @param {Record<string, object>} [cuts] Cut definition table.
 */
export function swingBody(X, cut, u, stopped, missed, left, cuts = DEFAULT_CUTS) {
  const r = swingRow(cut, u, stopped, missed, cuts),
    off =
      u < WIND
        ? lerp(0, OFF_HAND[0], sstep(0, WIND, u))
        : u < MELEE_MEET
          ? lerp(OFF_HAND[0], OFF_HAND[1], sstep(WIND, MELEE_MEET, u))
          : OFF_HAND[2],
    turn = left ? -1 : 1,
    spear = !!cuts[cut].ready;
  X.ra = left ? off : r[ARM];
  X.la = spear ? r[ARM_L] : left ? r[ARM] : off;
  X.outR = left ? -0.15 : r[OUT];
  X.outL = spear ? r[OUT_L] : left ? -r[OUT] : 0.15;
  X.foreR = left ? -0.7 : r[ELBOW];
  X.foreL = spear ? r[ELBOW_L] : left ? r[ELBOW] : -0.7;
  X.lw = left || spear ? 1 : 0.7;
  X.across = 0;
  X.cover = 0;
  X.wrist = r[WRIST];
  X.tw = r[TWIST] * turn;
  X.lean = r[LEAN] * INTO_BLOW[0];
  X.sink = r[SINK] * INTO_BLOW[1];
  X.shift = r[SHIFT] * INTO_BLOW[2];
  X.nod = -0.1 * r[LEAN];
  X.w = Math.min(1, u * 9) * (1 - sstep(BACK, 1, u));
}

/**
 * Writes the defender's parry or shield-block pose channels into fight state `X`.
 * @param {object} X Actor fight state object.
 * @param {string} cut Incoming cut name in `cuts`.
 * @param {number} u Normalized exchange phase in `[0, 1]`.
 * @param {number} jolt Impact recoil jolt magnitude (`0..1.45`).
 * @param {boolean} spear True when blocking with a two-handed polearm shaft.
 * @param {boolean} [hasShield] True when absorbing impact on a shield.
 * @param {Record<string, object>} [cuts] Cut definition table.
 */
export function parryBody(X, cut, u, jolt, spear, hasShield = false, cuts = DEFAULT_CUTS) {
  const p = spear ? SPEAR_PARRY : cuts[cut].parry;
  if (hasShield) {
    // Shield bearer turns their left shoulder into the blow, cocking the weapon arm clear to counter while absorbing shock.
    X.ra = -0.82 - 0.18 * jolt;
    X.outR = -0.35;
    X.foreR = -1.18 - 0.12 * jolt;
    X.la = -0.75 + 0.25 * jolt;
    X.outL = -0.18;
    X.foreL = -0.95 + 0.18 * jolt;
    X.lw = 0.9;
    X.across = 0;
    X.cover = 1;
    X.wrist = 0.25;
    X.tw = -0.42 - 0.22 * jolt;
    X.lean = -0.06 - 0.18 * jolt;
    X.sink = -0.14 - 0.06 * jolt;
    X.shift = -0.06 - 0.07 * jolt;
    X.nod = 0.15 * jolt;
  } else {
    X.ra = p[ARM] + 0.44 * jolt;
    X.outR = p[OUT] + 0.08 * jolt;
    X.foreR = p[ELBOW] + 0.28 * jolt;
    X.la = spear ? p[ARM_L] + 0.16 * jolt : -0.48 - 0.22 * jolt;
    X.outL = spear ? p[OUT_L] : 0.22;
    X.foreL = spear ? p[ELBOW_L] + 0.24 * jolt : -0.84;
    X.lw = spear ? 1 : 0.55;
    X.across = spear ? SPEAR_ACROSS : 0;
    X.cover = 1;
    X.wrist = p[WRIST] - 0.12 * jolt;
    X.tw = p[TWIST] - 0.2 * jolt;
    X.lean = p[LEAN] - 0.16 * jolt;
    X.sink = p[SINK] - 0.06 * jolt;
    X.shift = p[SHIFT] - 0.07 * jolt;
    X.nod = 0.14 * jolt;
  }
  X.w = sstep(0.16, 0.41, u) * (1 - sstep(0.68, 0.98, u));
}

const DODGE_ARMS = [-1.1, 0, -0.9, 0.2, 0, 0, 0, 0, -0.7, 0, -0.8];

/**
 * Writes the defender's dodge pose (sidestep, duck, or edge-on turn) into fight state `X`.
 * @param {object} X Actor fight state object.
 * @param {string} cut Incoming cut name in `cuts`.
 * @param {number} u Normalized exchange phase in `[0, 1]`.
 * @param {number} side Lateral dodge direction (`1` or `-1`).
 * @param {boolean} spear True when keeping a polearm in its two-handed guard.
 * @param {Record<string, object>} [cuts] Cut definition table.
 */
export function dodgeBody(X, cut, u, side, spear, cuts = DEFAULT_CUTS) {
  const how = cuts[cut].dodge,
    G = spear ? SPEAR_GUARD : DODGE_ARMS;
  X.ra = G[ARM];
  X.outR = G[OUT];
  X.foreR = G[ELBOW];
  X.wrist = G[WRIST];
  X.la = G[ARM_L];
  X.outL = G[OUT_L];
  X.foreL = G[ELBOW_L];
  X.lw = spear ? 1 : 0.7;
  X.across = 0;
  X.cover = 0;
  X.nod = 0;
  if (how === 'duck') {
    X.lean = 0.45;
    X.sink = -0.3;
    X.tw = 0.2 * side;
    X.shift = -0.04;
    X.nod = 0.25;
  } else if (how === 'turn') {
    X.lean = -0.1;
    X.sink = -0.08;
    X.tw = 0.85 * side;
    X.shift = -0.06;
  } else {
    X.lean = 0.16;
    X.sink = -0.14;
    X.tw = 0.45 * side;
    X.shift = 0;
  }
  X.w = sstep(0.22, 0.42, u) * (1 - sstep(0.7, 1, u));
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

const woundWeight = u => sstep(MELEE_MEET - 0.02, MELEE_MEET + 0.1, u) * (1 - sstep(MELEE_MEET + 0.1, 1, u));

/**
 * Writes a struck body's wound reaction pose channels into fight state `X`.
 * @param {object} X Actor fight state object.
 * @param {string} cut Struck cut name in `cuts`.
 * @param {number} u Normalized exchange phase in `[0, 1]`.
 * @param {number} side Side the blow arrived from (`1` or `-1`).
 * @param {Record<string, object>} [cuts] Cut definition table.
 */
export function woundBody(X, cut, u, side, cuts = DEFAULT_CUTS) {
  const W = WOUNDS[cuts[cut].zone];
  X.ra = W[0];
  X.la = W[1];
  X.foreR = W[2];
  X.foreL = W[3];
  X.outR = -0.25;
  X.outL = 0.25;
  X.lw = 1;
  X.wrist = 0;
  X.across = 0;
  X.cover = -1;
  X.tw = W[4] * side;
  X.lean = W[5] * 0.65;
  X.sink = W[6] * 0.7;
  X.shift = -0.05;
  X.nod = W[7];
  X.turn = W[8] * side;
  X.w = woundWeight(u);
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
