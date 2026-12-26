/**
 * A one-off gesture or blow passes through moments with anticipation, follow-through, and
 * shoulder-to-elbow-to-wrist lag while keeping exact cue, sheath, and grasp timing. Its moments name the parts of a gesture
 * (figure-gestures.js): angles in radians, the hips' sink and shift in figure units.
 *
 * ```js
 * const nod = defineAct(1.2, 'right', [[0.4, { nod: 0.3 }]]);
 * // a person does it by its name, in a film and alone: defineKind('movement', 'nod', { title: 'Nod', act: nod })
 * ```
 *
 * @level part
 * @need a gesture of my own that a person does once
 * @module
 */
import { AT, HAND_SHAPES, paces } from './figure-act-moments.js';
import { clamp, lerp } from '../../math/numbers/scalar.js';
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

const PART = {
  la: LA,
  ra: RA,
  lz: LZ,
  rz: RZ,
  fl: FL,
  fr: FR,
  ly: LY,
  ry: RY,
  lean: LEAN,
  nod: NOD,
  turn: TURN,
  tilt: TILT,
  twist: TWIST,
  sink: SINK,
  shift: SHIFT,
  shrug: SHRUG,
  bend: BEND,
  weight: WEIGHT,
  stepL: STEP_L,
  stepR: STEP_R,
  tl: TL,
  tr: TR,
  wl: WL,
  wr: WR,
  hl: HL,
  hr: HR,
};

// How briskly an act throws the weight from leg to leg, a spring's rate a second: so that it is over by the first moment, within
// what a stander brings it over with for a step and a fifth of a second. An estimate.
const BEARS = 3,
  BEARS_FROM = [7.5, 14];

/**
 * An act, as a table of acts holds it.
 * @param {number} seconds - How long it takes.
 * @param {'left'|'right'|'both'|'none'} arms - The arms it has: those it sets outright (the rest of its parts it adds).
 * @param {Array<[number, Object<string, number>]>} moments - [share of the time, { part: value }], the parts named la, ra,
 *   lz, rz, fl, fr, ly, ry, lean, nod, turn, tilt, twist, sink, shift, shrug, bend, weight, stepL, stepR, and of an empty hand tl, tr (the
 *   forearm's turn), wl, wr (the wrist's bend) and hl, hr (the hand's turn): gesture-parts.js.
 * @param {?Array<number|function(object): void>} [cue] - [share of the time, what happens to the actor then], and as many as two
 *   more for a second.
 * @param {object} [hand] What the act's hand has to do with a thing, or the shape it is held in when it is empty.
 * @param {?[number, number, number]} [hand.grasp] - [from, to, radius]: between these shares of the time the act's hand (the left
 *   for an act of the left arm alone, else the right) is closed on something of that radius (metres), which it lets go after.
 * @param {?{out: number, at: number[]}} [hand.slide] - For an act that draws a blade out of its sheath along its length (out: 1)
 *   or puts it back (out: -1): when the hand reaches, has the hilt, has the blade out (or home) and is the act's own again, as
 *   shares of the time (at: [from, grip, out, free]; figure-blade-slide.js). A blade drawn only in part has `most`, the share of
 *   it that clears the scabbard, and `home`: [from, to], when it goes back in, the hand on the hilt all the while.
 * @param {?('open'|'flat'|'spread'|'point')} [hand.handShape] - Optional empty-hand finger shape held during the act.
 * @returns {object} The act.
 */
export function defineAct(seconds, arms, moments, cue = null, { grasp = null, slide = null, handShape = null } = {}) {
  const precision = !!(slide || grasp),
    brisk = seconds <= 1.4,
    shapeIndex = handShape ? HAND_SHAPES.indexOf(handShape) : 0,
    table = moments.map(([at, parts]) => {
      const moment = new Float32Array(PARTS + 1);
      moment[AT] = at;
      for (const name in parts) moment[PART[name]] = parts[name];
      return moment;
    });
  return {
    slide,
    seconds,
    left: arms === 'both' || arms === 'left' ? 1 : 0,
    right: arms === 'both' || arms === 'right' ? 1 : 0,
    anticipation: precision ? 0 : brisk ? 0.052 : 0.036,
    overshoot: precision ? 0.025 : brisk ? 0.068 : 0.042,
    distalLag: precision ? 0.014 : brisk ? 0.036 : 0.028,
    moments: table,
    paces: paces(table),
    bears: clamp(BEARS / (moments[0][0] * seconds), BEARS_FROM[0], BEARS_FROM[1]),
    cue,
    grasp,
    handShape: shapeIndex > 0 ? shapeIndex : 0,
  };
}

/**
 * An arm raised, its open palm to the front, held there and let down: stop, wait, no nearer.
 *
 * ```js
 * // a sentry's own, longer and with the shield arm: defineKind('movement', 'bar', { title: 'Bar the way', act: haltAct({ seconds: 5, left: true }) })
 * const halt = haltAct({ high: 1 });
 * ```
 *
 * @param {object} [how]
 * @param {number} [how.seconds=2.8] How long it all takes.
 * @param {boolean} [how.left=false] With the left hand.
 * @param {number} [how.high=0.35] How high the hand is held: 0 before the breastbone, to one or two who stand close by; 1 over the head, to a column.
 * @param {number} [how.up=0.4] Seconds it takes to raise it; the sharper, the sterner.
 * @returns {object} The act, as `defineAct` gives it.
 */
export function haltAct({ seconds = 2.8, left = false, high = 0.35, up = 0.4 } = {}) {
  const [a, side] = left ? ['l', -1] : ['r', 1],
    held = (sinks, more) => ({
      [`${a}a`]: lerp(-0.72, -2.35, high) + sinks,
      [`f${a}`]: lerp(-2.02, -0.86, high),
      [`t${a}`]: side * -1.2,
      [`h${a}`]: side * -0.4,
      ...more,
    });
  return defineAct(
    seconds,
    left ? 'left' : 'right',
    [
      [up / seconds, held(0, { nod: -0.03, lean: -0.02 })],
      [1 - 0.62 / seconds, held(0.05, { nod: -0.02, lean: -0.02 })],
    ],
    null,
    { handShape: 'flat' },
  );
}
