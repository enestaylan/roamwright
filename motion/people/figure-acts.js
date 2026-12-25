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
import { bodyActs } from './figure-body-acts.js';
import {
  ACT_PARTS,
  AT,
  GRASP,
  HAND_SHAPE,
  HAND_SHAPES,
  HAS_LEFT,
  HAS_RIGHT,
  HIPS_TURN,
  easeFrom,
  easeOf,
  momentParts,
  paces,
} from './figure-act-moments.js';
import { thingActs } from './figure-thing-acts.js';
import { isAway } from './figure-put-away.js';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { tellUnknown } from '../../runtime/kinds/check-options.js';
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

const _now = new Float32Array(ACT_PARTS);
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
 * @param {?[number, number, number]} [grasp] - [from, to, radius]: between these shares of the time the act's hand (the left
 *   for an act of the left arm alone, else the right) is closed on something of that radius (metres), which it lets go after.
 * @param {?{out: number, at: number[]}} [slide] - For an act that draws a blade out of its sheath along its length (out: 1)
 *   or puts it back (out: -1): when the hand reaches, has the hilt, has the blade out (or home) and is the act's own again, as
 *   shares of the time (at: [from, grip, out, free]; figure-blade-slide.js). A blade drawn only in part has `most`, the share of
 *   it that clears the scabbard, and `home`: [from, to], when it goes back in, the hand on the hilt all the while.
 * @param {?('open'|'flat'|'spread'|'point')} [handShape] - Optional empty-hand finger shape held during the act.
 * @returns {object} The act.
 */
function defineAct(seconds, arms, moments, cue, grasp, slide = null, handShape = null) {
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
    cue: cue || null,
    grasp: grasp || null,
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
function haltAct({ seconds = 2.8, left = false, high = 0.35, up = 0.4 } = {}) {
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
    null,
    null,
    'flat',
  );
}
// Both arms alike: upper arms to `arm`, elbows to `elbow`, out from the sides by `out`, turned in by `turn`.
const arms = (arm, elbow, out = 0, turn = 0) => ({ la: arm, ra: arm, fl: elbow, fr: elbow, lz: -out, rz: out, ly: turn, ry: -turn });
const GUARD = { ra: -0.42, fr: -1.25 }, // a blade held ready: before the belt, the elbow bent (the guard, figure-pose-table.js)
  // A load on the forearms, the trunk back against its weight.
  CRADLE = { ...arms(-0.48, -1.4), lean: -0.05, bend: -0.05, sink: -0.02 },
  // Down to something on the ground, a foot beside it: people left to themselves bend knees, hips and back all three, and
  // straighten the knees first (Burgess-Limerick, Abernethy, Neal and Kippers 1995, Human Factors 37, 395).
  STOOP = { ...arms(-0.62, -0.25), sink: -0.4, lean: 0.4, bend: 0.22, shift: -0.1, nod: -0.12, weight: -0.35, stepL: 0.14 },
  // and half up again with it, the knees nearly straight and the back still bent, the load drawn in to the body
  HEAVE = { ...arms(-0.35, -0.95), sink: -0.17, lean: 0.3, bend: 0.2, shift: -0.08, nod: 0.05, shrug: 0.25, weight: -0.2, stepL: 0.14 };
const unladen = a => {
    a.pose = 'idle';
    a.support = null;
  },
  bare = a => {
    a.drawn = false;
    unladen(a);
  },
  blade = a => {
    a.drawn = true;
    a.pose = 'guard';
  },
  laden = a => {
    a.support = null;
    a.pose = 'carry';
  };
const FIST = 0.006; // the radius of the nothing a fist closes on
/**
 * The acts any person can do, by name. A world adds its own through createFigurePose's `acts` (rows of defineAct's arguments).
 * An act named with `Bow`, `Back` or `Slung` after it is the one an archer, someone whose weapon is worn on the back, or someone
 * who slings there what they carry, does instead.
 * @type {Object<string, object>}
 */
const FIGURE_ACTS = {
  ...bodyActs(defineAct),
  ...thingActs(defineAct),
  // a bow: the trunk bends forward at the waist over legs that stay straight, the hips going back a little under it, the head
  // going down with it and the right hand laid flat on the breast. Tipped forward whole from the feet instead (a lean), the
  // figure fell forward like a plank, knees bent to catch it.
  bow: defineAct(2.8, 'right', [
    [0.34, { bend: 0.46, lean: 0.04, nod: 0.22, shift: -0.05, ra: -0.22, fr: -2.2, ry: -1.05, rz: 0.06 }],
    [0.6, { bend: 0.48, lean: 0.04, nod: 0.26, shift: -0.05, ra: -0.22, fr: -2.2, ry: -1.05, rz: 0.06 }],
  ]),
  nod: defineAct(1.1, 'none', [
    [0.25, { nod: 0.2 }],
    [0.5, { nod: 0.02 }],
    [0.72, { nod: 0.16 }],
  ]),
  shake: defineAct(1.5, 'none', [
    [0.2, { turn: 0.32 }],
    [0.45, { turn: -0.3 }],
    [0.7, { turn: 0.22 }],
  ]),
  shrug: defineAct(1.4, 'both', [
    [0.38, { ...arms(-0.15, -1.0, 0.12, -0.5), shrug: 1, tilt: 0.08 }],
    [0.62, { ...arms(-0.15, -1.0, 0.12, -0.5), shrug: 1, tilt: 0.08 }],
  ]),
  // starting back from something, hands thrown up between
  recoil: defineAct(1.4, 'both', [
    [0.18, { la: -0.9, fl: -1.5, ra: -1.1, fr: -1.4, lean: -0.24, sink: -0.05, nod: -0.1 }],
    [0.55, { la: -0.8, fl: -1.5, ra: -0.95, fr: -1.45, lean: -0.18, sink: -0.04, nod: -0.06 }],
  ]),
  flinch: defineAct(1, 'both', [
    [0.36, { la: -0.7, fl: -1.6, ra: -0.9, fr: -1.7, lean: -0.12, sink: -0.06, turn: 0.4, shrug: 0.6 }],
    [0.58, { la: -0.6, fl: -1.5, ra: -0.8, fr: -1.6, lean: -0.1, sink: -0.05, turn: 0.35, shrug: 0.4 }],
  ]),
  // a blade from the hip: the hand crosses to it, and it comes out and up to the ready
  draw: defineAct(
    0.95,
    'right',
    [
      [0.3, { ra: -0.35, fr: -1.5, ry: -1.1, twist: 0.2, nod: 0.08, sink: -0.03, weight: -0.45 }],
      [0.6, { ra: -0.95, fr: -0.6, ry: -0.3, twist: -0.2, sink: -0.02, weight: 0.45 }],
      [0.85, GUARD],
    ],
    [0.4, blade],
    null,
    { out: 1, at: [0.1, 0.4, 0.68, 0.86] },
  ),
  // and one carried on the back: the hand goes over the shoulder for it
  drawBack: defineAct(
    1.3,
    'right',
    [
      [0.42, { ra: -2.75, fr: -2.2, lean: 0.05, twist: -0.15, tilt: 0.1, nod: 0.08, weight: 0.4 }],
      [0.67, { ra: -2.0, fr: -0.9, lean: 0.08, twist: 0.2, sink: -0.04, weight: -0.35 }],
      [0.88, GUARD],
    ],
    [0.49, blade],
    null,
    { out: 1, at: [0.12, 0.49, 0.63, 0.82] },
  ),
  sheathe: defineAct(
    1.1,
    'right',
    [
      [0.27, GUARD],
      [0.45, { ra: -0.75, fr: -0.9, ry: -0.6 }],
      [0.7, { ra: -0.35, fr: -1.5, ry: -1.1, twist: 0.2, nod: 0.2, weight: -0.4 }],
    ],
    [0.62, bare],
    null,
    { out: -1, at: [0.15, 0.4, 0.62, 0.82] },
  ),
  sheatheBack: defineAct(
    1.2,
    'right',
    [
      [0.27, GUARD],
      [0.45, { ra: -2.0, fr: -0.9 }],
      [0.7, { ra: -2.75, fr: -2.2, lean: 0.05, twist: -0.12, tilt: 0.1, nod: 0.08, weight: 0.35 }],
    ],
    [0.66, bare],
    null,
    { out: -1, at: [0.15, 0.5, 0.66, 0.85] },
  ),
  // down to a load, and up with it on the forearms; and the other way
  lift: defineAct(
    2.0,
    'both',
    [
      [0.32, STOOP],
      [0.5, STOOP],
      [0.67, HEAVE],
      [0.88, CRADLE],
    ],
    [0.5, laden],
  ),
  setDown: defineAct(
    2.0,
    'both',
    [
      [0.12, CRADLE],
      [0.32, HEAVE],
      [0.52, STOOP],
      [0.66, STOOP],
    ],
    [0.6, unladen],
  ),
  // the hand held out with something in it, and the hand that takes it and draws it in
  give: defineAct(2.0, 'right', [
    [0.32, { ra: -1.25, fr: -0.35, lean: 0.08, nod: 0.05 }],
    [0.68, { ra: -1.25, fr: -0.3, lean: 0.08, nod: 0.05 }],
  ]),
  take: defineAct(1.9, 'right', [
    [0.3, { ra: -1.15, fr: -0.45, lean: 0.1 }],
    [0.52, { ra: -1.15, fr: -0.45, lean: 0.1 }],
    [0.8, { ra: -0.5, fr: -1.45, ry: -0.3, nod: 0.15 }],
  ]),
  reachDown: defineAct(1, 'right', [
    [0.33, { ra: -0.5, fr: -0.2, rz: -0.12, lean: 0.22, twist: 0.12, nod: 0.16, weight: -0.4 }],
    [0.51, { ra: -0.55, fr: -0.13, rz: -0.12, lean: 0.25, twist: 0.14, nod: 0.18, weight: -0.4 }],
  ]),
  halt: haltAct(),
  beckon: defineAct(1.7, 'right', [
    [0.25, { ra: -1.2, fr: -0.5 }],
    [0.45, { ra: -1.15, fr: -1.9 }],
    [0.62, { ra: -1.2, fr: -0.6 }],
    [0.8, { ra: -1.15, fr: -1.9 }],
  ]),
  // the weight goes over the leg on the throwing side as the arm gathers, the other foot steps out as it goes back over the
  // shoulder, and the hips, the trunk, the arm and the hand come round one after the other over that foot (the pelvis turns
  // fastest a third of the way from the foot's landing to the release, the trunk half way: Fleisig and others 1999, Journal of
  // Biomechanics 32, 1371); the arm goes on down across the body
  throw: defineAct(1.1, 'both', [
    [0.18, { ra: -0.35, fr: -1.5, la: -0.4, fl: -0.8, twist: -0.25, lean: -0.05, sink: -0.02, weight: 0.95 }],
    [0.38, { ra: -2.3, fr: -1.75, la: -1.05, fl: -0.3, twist: -0.55, lean: -0.13, sink: -0.05, weight: 0.6, stepL: 0.26 }],
    [0.5, { ra: -1.35, fr: -0.12, la: -0.35, fl: -1.0, twist: 0.38, lean: 0.2, sink: -0.05, shift: 0.07, weight: -0.7, stepL: 0.26 }],
    [
      0.68,
      {
        ra: -0.15,
        fr: -0.3,
        ry: -0.35,
        rz: -0.12,
        la: 0.12,
        fl: -0.8,
        twist: 0.6,
        lean: 0.24,
        bend: 0.12,
        sink: -0.06,
        shift: 0.09,
        weight: -0.95,
        stepL: 0.26,
      },
    ],
  ]),
  // both hands laid at the breast's height on something heavy and the whole body put behind them: a foot goes back and the trunk leans in over bent
  // arms, then the leg behind straightens and the arms after it
  push: defineAct(
    2.6,
    'both',
    [
      [0.2, { ...arms(-0.45, -1.75, 0.08), lean: 0.08, sink: -0.05, nod: -0.05, weight: -0.5, stepR: -0.24 }],
      [
        0.36,
        { ...arms(-0.85, -1.4, 0.06), lean: 0.16, bend: 0.14, sink: -0.1, shift: -0.06, nod: -0.2, shrug: 0.3, weight: 0.6, stepR: -0.24 },
      ],
      [
        0.72,
        {
          ...arms(-1.6, -0.35, 0.02),
          lean: 0.22,
          bend: 0.24,
          sink: -0.05,
          shift: 0.02,
          nod: -0.28,
          shrug: 0.35,
          weight: -0.5,
          stepR: -0.24,
        },
      ],
      [0.82, { ...arms(-1.25, -0.8, 0.04), lean: 0.14, bend: 0.1, nod: -0.1, weight: -0.5, stepR: -0.24 }],
    ],
    null,
    null,
    null,
    'flat',
  ),
  // a blow with the fist: cocked at the shoulder behind a raised guard, then straight out with the body behind it
  // (the other fist stays low before the chest: both hands thrown up beside the head read as a child's "boo"); the striking hand
  // is a fist from before it is cocked until it comes back
  punch: defineAct(
    0.85,
    'both',
    [
      [0.28, { ra: -0.45, fr: -2.05, la: -0.5, fl: -1.75, ly: 0.4, twist: -0.45, lean: -0.03, sink: -0.05, weight: 0.85 }],
      [
        0.5,
        {
          ra: -1.42,
          fr: -0.22,
          la: -0.42,
          fl: -1.8,
          ly: 0.4,
          twist: 0.52,
          lean: 0.12,
          sink: -0.03,
          shift: 0.07,
          weight: -0.7,
          stepL: 0.16,
        },
      ],
      [0.72, { ra: -0.9, fr: -1.4, la: -0.45, fl: -1.75, ly: 0.4, twist: 0.1, lean: 0.03, sink: -0.03, weight: -0.2, stepL: 0.16 }],
    ],
    null,
    [0.05, 0.9, FIST],
  ),
  // Brace on the rear foot, drive the shield with the shoulder and recover behind it.
  shieldDrive: defineAct(0.78, 'both', [
    [0.24, { la: -0.72, fl: -1.6, ly: -0.22, ra: -0.4, fr: -1.35, twist: 0.26, sink: -0.12, shift: -0.04, weight: 0.8 }],
    [0.48, { la: -1.24, fl: -0.78, ly: -0.14, ra: -0.28, fr: -1.22, twist: -0.44, lean: 0.16, shift: 0.12, weight: -0.7, stepL: 0.18 }],
    [0.76, { la: -1.04, fl: -1.18, ra: -0.56, fr: -1.28, twist: -0.16, lean: 0.08, sink: -0.05, weight: -0.4, stepL: 0.18 }],
  ]),
  // A short rising blow with the free left hand, the other arm tucked in.
  leftPalm: defineAct(
    0.68,
    'both',
    [
      [0.26, { la: -0.46, fl: -1.47, ra: -0.25, fr: -1.28, twist: 0.3, sink: -0.08, weight: 0.7 }],
      [0.49, { la: -1.62, fl: -0.23, ly: -0.2, ra: -0.2, fr: -1.25, twist: -0.47, lean: 0.1, shift: 0.09, weight: -0.7, stepL: 0.14 }],
      [0.77, { la: -1, fl: -0.84, ra: -0.25, fr: -1.2, twist: -0.14, lean: 0.07, weight: -0.3, stepL: 0.14 }],
    ],
    null,
    null,
    null,
    'flat',
  ),
  // a backhanded slap with the left hand, the back of it leading: the arm drawn across the chest to the far shoulder, the trunk
  // wound with it, then flung out across the other's face at its height and let fall (answered by `struck`)
  backhand: defineAct(
    0.9,
    'left',
    [
      [0.3, { la: -0.95, fl: -2.1, lz: 1.3, ly: -0.5, twist: 0.35, lean: -0.02, weight: 0.6 }],
      [0.48, { la: -1.35, fl: -0.35, lz: -0.7, ly: 0.35, twist: -0.35, lean: 0.06, shift: 0.04, weight: -0.6 }],
      [0.72, { la: -0.9, fl: -0.55, lz: -0.4, ly: 0.2, twist: -0.15, lean: 0.02, weight: -0.3 }],
    ],
    null,
    null,
    null,
    'flat',
  ),
  // a grab at someone across a table or a gap: lunged forward from the waist, both hands out and closed on their clothes at
  // the chest, held there, then let go slowly and the body drawn back upright (the arms raised past the bend of the waist, so
  // the hands come out at chest height rather than hanging)
  seize: defineAct(
    3.6,
    'both',
    [
      [0.1, { ...arms(-2.3, -0.2, -0.12, 0.1), bend: 0.95, lean: 0.1, shift: 0.08, nod: -0.42, shrug: 0.25 }],
      [0.78, { ...arms(-2.2, -0.35, -0.1, 0.1), bend: 0.92, lean: 0.08, shift: 0.06, nod: -0.38, shrug: 0.2 }],
      [0.95, { ...arms(-0.55, -0.9, 0, 0), bend: 0.25, nod: -0.1 }],
    ],
    null,
    [0.08, 0.8, 0.02],
  ),
  // and the one seized: pulled forward off balance toward the hands at their chest, their own hands up to the wrists that hold
  // them, the head drawn back from the face so close
  seized: defineAct(3.6, 'both', [
    [0.12, { ...arms(-1.0, -1.6, -0.08, 0.2), bend: 0.5, lean: 0.12, shift: 0.06, nod: -0.35, shrug: 0.45 }],
    [0.78, { ...arms(-1.05, -1.5, -0.08, 0.2), bend: 0.45, lean: 0.1, shift: 0.05, nod: -0.32, shrug: 0.4 }],
    [0.95, { ...arms(-0.4, -0.8, 0, 0), bend: 0.08, nod: -0.05 }],
  ]),
  // and the one it lands on: the head goes with it, the body after
  struck: defineAct(1.1, 'both', [
    [0.14, { turn: 0.7, tilt: 0.2, twist: 0.35, lean: -0.25, la: -0.5, fl: -0.6, ra: -0.3, fr: -0.5 }],
    [0.5, { turn: 0.3, tilt: 0.1, twist: 0.15, lean: -0.1, sink: -0.08, la: -0.9, fl: -1.7, ra: -0.2, fr: -0.4 }],
  ]),
  // something small held up to be looked at on a flat open palm, the head brought level to it
  behold: defineAct(
    3.2,
    'right',
    [
      [0.25, { ra: -0.9, fr: -1.25, ry: 0.25, nod: 0.3 }],
      [0.78, { ra: -0.94, fr: -1.22, ry: 0.22, nod: 0.32 }],
    ],
    null,
    null,
    null,
    'flat',
  ),
  // the cup to the mouth, the head going back with it
  drink: defineAct(2.4, 'right', [
    [0.3, { ra: -1.0, fr: -2.15, ry: -0.5, nod: -0.12 }],
    [0.6, { ra: -1.08, fr: -2.2, ry: -0.5, nod: -0.3, lean: -0.04 }],
  ]),
  // the cup brought to the lips and held there, not drunk: stayed by another's hand, and lowered at last
  raise: defineAct(6.8, 'right', [
    [0.12, { ra: -0.96, fr: -2.3, ry: -0.55, nod: -0.04 }],
    [0.875, { ra: -0.94, fr: -2.26, ry: -0.53, nod: -0.02 }],
  ]),
  // a bolt or an arrow loosed from a levelled weapon: the kick of it through the shoulders
  loose: defineAct(0.7, 'none', [
    [0.12, { lean: -0.08, sink: -0.015, nod: -0.06, shrug: 0.4 }],
    [0.4, { lean: -0.03 }],
  ]),
  // an archer's: the string leaves the fingers, and the hand flies back along the jaw before it comes down
  looseBow: defineAct(
    1.0,
    'right',
    [
      [0.24, { ra: -1.55, fr: -2.6, rz: -0.5, lean: -0.04, nod: -0.04 }],
      [0.45, { ra: -1.5, fr: -2.5, rz: -0.45 }],
      [0.8, { ra: -1.2, fr: -2.0, rz: -0.25 }],
    ],
    [
      0.04,
      a => {
        a.loosed = true;
      },
    ],
  ),
  // both arms thrown up
  cheer: defineAct(1.8, 'both', [
    [0.3, { ...arms(-2.8, -0.3, 0.25), lean: -0.06, nod: -0.15 }],
    [0.65, { ...arms(-2.9, -0.2, 0.3), lean: -0.06, nod: -0.15 }],
  ]),
  // the back of the hand across the brow
  wipe: defineAct(1.6, 'right', [
    [0.35, { ra: -1.6, fr: -2.1, ry: -0.55, rz: -0.1, nod: 0.1 }],
    [0.6, { ra: -1.6, fr: -2.15, ry: -0.3, rz: 0.1, nod: 0.1 }],
  ]),
  // losing footing under shock or a blow: knees buckle asymmetrically while the arms catch balance
  stumble: defineAct(1.35, 'both', [
    [0.24, { la: -0.85, fl: -0.55, lz: -0.32, ra: -0.45, fr: -1.05, rz: 0.28, lean: 0.34, twist: -0.28, sink: -0.18, nod: 0.18 }],
    [0.58, { la: -0.5, fl: -0.85, lz: -0.18, ra: -0.65, fr: -0.75, rz: 0.16, lean: 0.18, twist: 0.12, sink: -0.1, nod: 0.08 }],
  ]),
  // planting hands on a ship's rail or low wall, pitching torso over, and tucking into the drop beyond
  vault: defineAct(1.3, 'both', [
    [0.26, { la: -0.95, fl: -0.48, ra: -1.02, fr: -0.42, lean: 0.46, shift: 0.14, sink: -0.12, nod: 0.2 }],
    [0.56, { la: -0.35, fl: -0.85, lz: -0.22, ra: -0.4, fr: -0.8, rz: 0.22, lean: 0.32, shift: 0.18, sink: 0.16, nod: 0.12 }],
    [0.84, { la: -0.75, fl: -0.55, lz: -0.28, ra: -0.7, fr: -0.6, rz: 0.28, lean: 0.14, sink: -0.06, nod: 0.06 }],
  ]),
};
// A blow given or taken, and a grab at somebody, goes off at once, faster than any gesture may (tools/movement-sample.cjs asks).
for (const name of ['punch', 'shieldDrive', 'leftPalm', 'backhand', 'seize', 'struck']) FIGURE_ACTS[name].blow = true;
// a hand that throws goes as fast as one that strikes, and so do the kick of a shot and the fingers off a string: none is a jerk (tools/movement-sample.cjs)
for (const name of ['throw', 'loose', 'looseBow']) FIGURE_ACTS[name].hurls = true;

/**
 * How far back an act carries the one who does it, in metres (a scene's director steps them back), and (ANSWER) what an act
 * done to somebody has them do in answer: [their act, seconds after].
 * @type {Object<string, number>}
 */
const STEP_BACK = { recoil: 0.7, struck: 0.32, flinch: 0.3, stumble: 0.65 },
  ANSWER = { punch: ['struck', 0.36], shieldDrive: ['struck', 0.36], leftPalm: ['struck', 0.32], give: ['take', 0.3] };
// Poses that hold a figure to its place (a seat, the ground it sits, squats, kneels or lies on, the wall it climbs, the frame it
// hangs from): an act that would drive it back moves only its body there.
const ROOTED = new Set('sit sittalk perch rest crouch kneel crawl climb swim lie dead prone bound crucified suspended'.split(' '));
/**
 * How far act `name` carries actor `a` back, in metres: STEP_BACK's distance, or none when `a` sits (on a seat or a horse),
 * squats, kneels, lies, climbs or hangs, so that a seated figure flinches and recoils in place instead of walking out of its chair
 * or, sitting on the ground, back into the wall behind it.
 * @param {object} a - The actor (`pose`, and `mount` when it rides).
 * @param {string} name - The act's name.
 * @returns {number} Metres (0 for an act that drives nobody back).
 */
const stepBackOf = (a, name) => (a.mount || ROOTED.has(a.support || a.pose) ? 0 : STEP_BACK[name] || 0);

/** The ending of the way this actor does an act: an archer looses an arrow, not a bolt; what is worn on the back comes from there. */
function wayOf(a, name) {
  const { hold } = a;
  if (!hold) return '';
  if (hold.bow) return 'Bow';
  if (hold.stow === 'back') return 'Back';
  return hold.sling && (name === 'sheathe' ? !isAway(a) : name === 'draw' && isAway(a)) ? 'Slung' : '';
}

const missed = new Set(); // the names no act was found by: each is told once, not at every try

/**
 * Starts act `name` for actor a, after `delay` seconds. A blade is drawn from where it is worn, and an archer looses an arrow.
 * An act that breaks off another takes the body over from where that one has it. `a.act.drives` says whether it is a blow or a slip
 * that drives a body back.
 * @param {object} a - The actor: a person (`kind` 'human'); its `hold` says what it holds; `act` is set.
 * @param {string} name - The act's name in the table.
 * @param {number} [delay=0] - Seconds before it begins.
 * @param {Object<string, object>} [acts=FIGURE_ACTS] - The table of acts.
 * @returns {boolean} False if there is no such act (the console says so, once for a name), or the actor is not a person.
 */
function startAct(a, name, delay = 0, acts = FIGURE_ACTS) {
  const worn = name + wayOf(a, name),
    A = acts[worn] || acts[name];
  if (a.kind !== 'human') return false;
  if (!A) {
    if (!missed.has(name)) console.warn(`startAct: ${tellUnknown('act', name, Object.keys(acts))}`);
    missed.add(name);
    return false;
  }
  a.act = { A, t: -delay, cued: false, was: carriedOver(a.act), since: 0, drives: STEP_BACK[name] > 0 };
  return true;
}

/** What a new act takes over from the one it breaks off: that one's parts as they stand, or null if it had not begun. */
function carriedOver(run) {
  if (!run || !(run.t > 0 || run.was)) return null;
  return partsOf(run).slice();
}

/**
 * The act actor a is in the middle of (`a.act`, which must be set), moved on by dt seconds: its cue is run when its time
 * comes, and `a.act` is cleared when it is over.
 * @param {object} a - The actor.
 * @param {number} dt - Seconds since the last frame.
 * @returns {?Float32Array} Its parts as an array of ACT_PARTS values (the arms' as values to take, as far as HAS_LEFT and
 *   HAS_RIGHT say; the rest as amounts to add; GRASP the radius of what the right hand holds), shared by every call; or null
 *   if it is over or has not begun.
 */
function actOf(a, dt) {
  const run = a.act,
    A = run.A;
  run.t += dt;
  run.since += dt;
  if (run.was && run.since >= easeOf(A)) run.was = null;
  if (run.t < 0) return run.was ? partsOf(run) : null;
  const u = run.t / A.seconds;
  if (A.cue && !run.cued && u >= A.cue[0]) {
    run.cued = true;
    A.cue[1](a);
  }
  if (A.cue?.[3] && !run.ended && u >= A.cue[2]) {
    run.ended = true;
    A.cue[3](a);
  }
  if (u >= 1) {
    a.act = null;
    return null;
  }
  return partsOf(run);
}

/** The parts of an act under way at its time, in the shared array actOf gives, eased out of the act it broke off. */
function partsOf(run) {
  if (run.t < 0) _now.fill(0);
  else momentParts(_now, run.A, run.t / run.A.seconds);
  if (run.was) easeFrom(_now, run.was, 1 - sstep(0, easeOf(run.A), run.since));
  return _now;
}

export {
  ANSWER,
  FIGURE_ACTS,
  GRASP,
  HAND_SHAPE,
  HAND_SHAPES,
  HAS_LEFT,
  HAS_RIGHT,
  HIPS_TURN,
  STEP_BACK,
  actOf,
  defineAct,
  haltAct,
  startAct,
  stepBackOf,
};
