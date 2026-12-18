/**
 * Acts: things a person does once and is done with, which a scene's script names (`act`): a bow, a nod, a shrug, a recoil,
 * drawing a blade, lifting a load, handing something over, a throw, a blow with the fist and what it does to the one struck,
 * something looked at in the hand, a drink. An act passes through moments with subtle anticipation, peak follow-through, and
 * shoulder-to-elbow-to-wrist lag while keeping exact cue, sheath, and grasp timing. Its moments name the parts of a gesture
 * (figure-gestures.js): angles in radians, the hips' sink and shift in figure units.
 * @module
 */
import { bodyActs } from './figure-body-acts.js';
import { actionSegmentCurve, distalLagTime } from './action-dynamics.js';
import { clamp, lerp, sstep } from '../math/scalar.js';
import { BEND, FL, FR, LA, LEAN, LY, LZ, NOD, PARTS, RA, RY, RZ, SHIFT, SHRUG, SINK, TILT, TURN, TWIST } from './figure-gestures.js';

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
  },
  ARM_PARTS = [LA, RA, LZ, RZ, FL, FR, LY, RY], // the parts an act sets outright, for the arms it has; the rest it adds to
  DISTAL_PARTS = new Uint8Array(PARTS),
  AT = PARTS; // where a moment keeps its time, as a share of the act
/** Where actOf's array says how far the act has each arm (0 to 1), the radius of what the right hand grasps, and any empty-hand shape index. */
const HAS_LEFT = PARTS,
  HAS_RIGHT = PARTS + 1,
  GRASP = PARTS + 2,
  HAND_SHAPE = PARTS + 3,
  /** Empty-hand shape names indexed by `actOf(a, dt)[HAND_SHAPE]`. */
  HAND_SHAPES = ['open', 'flat', 'spread', 'point'];

DISTAL_PARTS[FL] = DISTAL_PARTS[FR] = DISTAL_PARTS[LY] = DISTAL_PARTS[RY] = 1;
DISTAL_PARTS[NOD] = DISTAL_PARTS[TURN] = DISTAL_PARTS[TILT] = 1;

const _now = new Float32Array(PARTS + 4);

/**
 * An act, as a table of acts holds it.
 * @param {number} seconds - How long it takes.
 * @param {'left'|'right'|'both'|'none'} arms - The arms it has: those it sets outright (the rest of its parts it adds).
 * @param {Array<[number, Object<string, number>]>} moments - [share of the time, { part: value }], the parts named la, ra,
 *   lz, rz, fl, fr, ly, ry, lean, nod, turn, tilt, twist, sink, shift, shrug, bend (figure-gestures.js).
 * @param {?[number, function(object): void]} [cue] - [share of the time, what happens to the actor then].
 * @param {?[number, number, number]} [grasp] - [from, to, radius]: between these shares of the time the act's hand (the left
 *   for an act of the left arm alone, else the right) is closed on something of that radius (metres), which it lets go after.
 * @param {?{out: number, at: number[]}} [slide] - For an act that draws a blade out of its sheath along its length (out: 1)
 *   or puts it back (out: -1): when the hand reaches, has the hilt, has the blade out (or home) and is the act's own again, as
 *   shares of the time (at: [from, grip, out, free]; figure-blade-slide.js).
 * @param {?('open'|'flat'|'spread'|'point')} [handShape] - Optional empty-hand finger shape held during the act.
 * @returns {object} The act.
 */
function defineAct(seconds, arms, moments, cue, grasp, slide = null, handShape = null) {
  const precision = !!(slide || grasp),
    brisk = seconds <= 1.4,
    shapeIndex = handShape ? HAND_SHAPES.indexOf(handShape) : 0;
  return {
    slide,
    seconds,
    left: arms === 'both' || arms === 'left' ? 1 : 0,
    right: arms === 'both' || arms === 'right' ? 1 : 0,
    anticipation: precision ? 0 : brisk ? 0.052 : 0.036,
    overshoot: precision ? 0.025 : brisk ? 0.068 : 0.042,
    distalLag: precision ? 0.014 : brisk ? 0.036 : 0.028,
    moments: moments.map(([at, parts]) => {
      const m = new Float32Array(PARTS + 1);
      m[AT] = at;
      for (const name in parts) m[PART[name]] = parts[name];
      return m;
    }),
    cue: cue || null,
    grasp: grasp || null,
    handShape: shapeIndex > 0 ? shapeIndex : 0,
  };
}
// Both arms alike: upper arms to `arm`, elbows to `elbow`, out from the sides by `out`, turned in by `turn`.
const arms = (arm, elbow, out = 0, turn = 0) => ({ la: arm, ra: arm, fl: elbow, fr: elbow, lz: -out, rz: out, ly: turn, ry: -turn });
const GUARD = { ra: -0.42, fr: -1.25 }, // a blade held ready: before the belt, the elbow bent (the guard, figure-pose-table.js)
  CRADLE = { ...arms(-0.48, -1.4), lean: -0.05 }, // a load on the forearms
  STOOP = { ...arms(-0.5, -0.25), sink: -0.43, lean: 0.5, shift: -0.1, nod: -0.1 }; // down to something on the ground
// What happens to someone part of the way through an act: the blade is out and held ready, or away; the load is taken up, or let go.
const bare = a => {
    a.drawn = false;
    a.pose = 'idle';
  },
  blade = a => {
    a.drawn = true;
    a.pose = 'guard';
  },
  laden = a => {
    a.pose = 'carry';
  },
  unladen = a => {
    a.pose = 'idle';
  };
const FIST = 0.006; // the radius of the nothing a fist closes on
/**
 * The acts any person can do, by name. A world adds its own through createFigurePose's `acts` (rows of defineAct's arguments).
 * An act named with `Bow` or `Back` after it is the one an archer, or someone whose weapon is slung on the back, does instead.
 * @type {Object<string, object>}
 */
const FIGURE_ACTS = {
  ...bodyActs(defineAct),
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
  flinch: defineAct(0.8, 'both', [
    [0.25, { la: -0.7, fl: -1.6, ra: -0.9, fr: -1.7, lean: -0.12, sink: -0.06, turn: 0.4, shrug: 0.6 }],
    [0.5, { la: -0.6, fl: -1.5, ra: -0.8, fr: -1.6, lean: -0.1, sink: -0.05, turn: 0.35, shrug: 0.4 }],
  ]),
  // a blade from the hip: the hand crosses to it, and it comes out and up to the ready
  draw: defineAct(
    0.95,
    'right',
    [
      [0.3, { ra: -0.35, fr: -1.5, ry: -1.1, twist: 0.15 }],
      [0.6, { ra: -0.95, fr: -0.6, ry: -0.3, twist: -0.1 }],
      [0.85, GUARD],
    ],
    [0.4, blade],
    null,
    { out: 1, at: [0.1, 0.4, 0.68, 0.86] },
  ),
  // and one carried on the back: the hand goes over the shoulder for it
  drawBack: defineAct(
    1.1,
    'right',
    [
      [0.34, { ra: -2.75, fr: -2.2, lean: 0.05 }],
      [0.62, { ra: -2.0, fr: -0.9, lean: 0.08 }],
      [0.86, GUARD],
    ],
    [0.42, blade],
    null,
    { out: 1, at: [0.1, 0.42, 0.58, 0.8] },
  ),
  sheathe: defineAct(
    1.1,
    'right',
    [
      [0.12, GUARD],
      [0.45, { ra: -0.75, fr: -0.9, ry: -0.6 }],
      [0.7, { ra: -0.35, fr: -1.5, ry: -1.1, twist: 0.12, nod: 0.12 }],
    ],
    [0.62, bare],
    null,
    { out: -1, at: [0.15, 0.4, 0.62, 0.82] },
  ),
  sheatheBack: defineAct(
    1.2,
    'right',
    [
      [0.12, GUARD],
      [0.45, { ra: -2.0, fr: -0.9 }],
      [0.7, { ra: -2.75, fr: -2.2, lean: 0.05 }],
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
      [0.48, STOOP],
      [0.82, CRADLE],
    ],
    [0.5, laden],
  ),
  setDown: defineAct(
    2.0,
    'both',
    [
      [0.12, CRADLE],
      [0.5, STOOP],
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
    [0.33, { ra: -0.5, fr: -0.2, rz: -0.12, lean: 0.22, nod: 0.16 }],
    [0.51, { ra: -0.55, fr: -0.13, rz: -0.12, lean: 0.25, nod: 0.18 }],
  ]),
  beckon: defineAct(1.7, 'right', [
    [0.25, { ra: -1.2, fr: -0.5 }],
    [0.45, { ra: -1.15, fr: -1.9 }],
    [0.62, { ra: -1.2, fr: -0.6 }],
    [0.8, { ra: -1.15, fr: -1.9 }],
  ]),
  // back over the shoulder, the weight going back with it, then through and after it
  throw: defineAct(1.1, 'both', [
    [0.32, { ra: -2.5, fr: -1.7, la: -0.9, fl: -0.4, twist: -0.45, lean: -0.12 }],
    [0.5, { ra: -1.2, fr: -0.1, la: -0.3, fl: -0.6, twist: 0.4, lean: 0.22 }],
    [0.7, { ra: -0.2, fr: -0.2, la: 0.1, fl: -0.5, twist: 0.5, lean: 0.28 }],
  ]),
  // a blow with the fist: cocked at the shoulder behind a raised guard, then straight out with the body behind it
  // (the other fist stays low before the chest: both hands thrown up beside the head read as a child's "boo"); the striking hand
  // is a fist from before it is cocked until it comes back
  punch: defineAct(
    0.85,
    'both',
    [
      [0.28, { ra: -0.45, fr: -2.05, la: -0.5, fl: -1.75, ly: 0.4, twist: -0.42, lean: -0.03 }],
      [0.5, { ra: -1.42, fr: -0.22, la: -0.42, fl: -1.8, ly: 0.4, twist: 0.5, lean: 0.12, shift: 0.07 }],
      [0.72, { ra: -0.9, fr: -1.4, la: -0.45, fl: -1.75, ly: 0.4, twist: 0.1, lean: 0.03 }],
    ],
    null,
    [0.05, 0.9, FIST],
  ),
  // a backhanded slap with the left hand, the back of it leading: the arm drawn across the chest to the far shoulder, the trunk
  // wound with it, then flung out across the other's face at its height and let fall (answered by `struck`)
  backhand: defineAct(
    0.9,
    'left',
    [
      [0.3, { la: -0.95, fl: -2.1, lz: 1.3, ly: -0.5, twist: 0.35, lean: -0.02 }],
      [0.48, { la: -1.35, fl: -0.35, lz: -0.7, ly: 0.35, twist: -0.35, lean: 0.06, shift: 0.04 }],
      [0.72, { la: -0.9, fl: -0.55, lz: -0.4, ly: 0.2, twist: -0.15, lean: 0.02 }],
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
  // a flat open palm put out to stay or steady another, held there, and drawn back: low before the chest, the elbow out and the
  // hand come in to the middle, so on another a pace off it lies on their chest, or on their near upper arm if they stand
  // side-on, never at their face
  stay: defineAct(
    5.4,
    'right',
    [
      [0.2, { ra: -0.92, fr: -1.2, ry: -0.95, rz: 0.1, lean: 0.06 }],
      [0.85, { ra: -0.9, fr: -1.22, ry: -0.95, rz: 0.1, lean: 0.05 }],
    ],
    null,
    null,
    null,
    'flat',
  ),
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
      [0.1, { ra: -1.55, fr: -2.6, rz: -0.5, lean: -0.04, nod: -0.04 }],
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
/**
 * How far back an act carries the one who does it, in metres (a scene's director steps them back), and (ANSWER) what an act
 * done to somebody has them do in answer: [their act, seconds after].
 * @type {Object<string, number>}
 */
const STEP_BACK = { recoil: 0.7, struck: 0.32, flinch: 0.3, stumble: 0.65 },
  ANSWER = { punch: ['struck', 0.36], give: ['take', 0.3] };
// Poses that hold a figure to its place (a seat, the ground it kneels or lies on, the frame it hangs from): an act that would
// drive it back moves only its body there.
const ROOTED = new Set(['sit', 'sittalk', 'kneel', 'lie', 'dead', 'prone', 'crucified', 'suspended']);
/**
 * How far act `name` carries actor `a` back, in metres: STEP_BACK's distance, or none when `a` sits (on a seat or a horse),
 * kneels, lies or hangs, so that a seated figure flinches and recoils in place instead of walking out of its chair.
 * @param {object} a - The actor (`pose`, and `mount` when it rides).
 * @param {string} name - The act's name.
 * @returns {number} Metres (0 for an act that drives nobody back).
 */
const stepBackOf = (a, name) => (a.mount || ROOTED.has(a.pose) ? 0 : STEP_BACK[name] || 0);

/**
 * Starts act `name` for actor a, after `delay` seconds. A blade is drawn from where it is worn, and an archer looses an arrow.
 * @param {object} a - The actor: a person (`kind` 'human'); its `hold` says what it holds; `act` is set.
 * @param {string} name - The act's name in the table.
 * @param {number} [delay=0] - Seconds before it begins.
 * @param {Object<string, object>} [acts=FIGURE_ACTS] - The table of acts.
 * @returns {boolean} False if there is no such act, or the actor is not a person.
 */
function startAct(a, name, delay = 0, acts = FIGURE_ACTS) {
  const worn = a.hold && a.hold.bow ? name + 'Bow' : a.hold && a.hold.stow === 'back' ? name + 'Back' : name, // an archer looses an arrow, not a bolt
    A = acts[worn] || acts[name];
  if (!A || a.kind !== 'human') return false;
  a.act = { A, t: -delay, cued: false };
  return true;
}

function sampleMomentChannel(M, uSample, p, overshoot) {
  let i = 0;
  while (i < M.length - 2 && M[i + 1][AT] <= uSample) i++;
  const from = M[i],
    to = M[Math.min(i + 1, M.length - 1)];
  if (to === from) return from[p];
  const s = actionSegmentCurve(uSample, from[AT], to[AT], 0, overshoot * 0.65);
  return lerp(from[p], to[p], s);
}

/**
 * The act actor a is in the middle of (`a.act`, which must be set), moved on by dt seconds: its cue is run when its time
 * comes, and `a.act` is cleared when it is over.
 * @param {object} a - The actor.
 * @param {number} dt - Seconds since the last frame.
 * @returns {?Float32Array} Its parts as an array of PARTS + 3 values (the arms' as values to take, as far as HAS_LEFT and
 *   HAS_RIGHT say; the rest as amounts to add; GRASP the radius of what the right hand holds), shared by every call; or null
 *   if it is over or has not begun.
 */
function actOf(a, dt) {
  const run = a.act,
    A = run.A,
    M = A.moments;
  run.t += dt;
  if (run.t < 0) return null;
  const u = run.t / A.seconds;
  if (A.cue && !run.cued && u >= A.cue[0]) {
    run.cued = true;
    A.cue[1](a);
  }
  if (u >= 1) {
    a.act = null;
    return null;
  }
  const first = M[0][AT],
    last = M[M.length - 1][AT],
    uDistal = distalLagTime(u, A.distalLag),
    wEntry = u < first ? actionSegmentCurve(u, 0, first, A.anticipation, A.overshoot) : 1,
    wExit = u > last ? 1 - actionSegmentCurve(u, last, 1, 0, A.overshoot * 0.45) : 1,
    wRaw = u < first ? wEntry : wExit,
    wArm = clamp(u < first ? sstep(0, first, u) : u > last ? 1 - sstep(last, 1, u) : 1, 0, 1),
    wDistal =
      uDistal < first
        ? actionSegmentCurve(uDistal, 0, first, A.anticipation * 0.6, A.overshoot)
        : uDistal > last
          ? 1 - sstep(last, 1, uDistal)
          : 1;

  for (let p = 0; p < PARTS; p++) {
    const isDistal = DISTAL_PARTS[p] === 1,
      uEval = isDistal ? uDistal : u,
      wUse = isDistal ? wDistal : wRaw;
    _now[p] = sampleMomentChannel(M, uEval, p, A.overshoot) * wUse;
  }
  for (const p of ARM_PARTS) {
    const isDistal = DISTAL_PARTS[p] === 1,
      uEval = isDistal ? uDistal : u,
      baseVal = sampleMomentChannel(M, uEval, p, A.overshoot),
      followDelta = u < first ? (wRaw - wArm) * M[0][p] * 0.65 : 0;
    _now[p] = baseVal + followDelta;
  }
  _now[HAS_LEFT] = wArm * A.left;
  _now[HAS_RIGHT] = wArm * A.right;
  _now[GRASP] = A.grasp && u >= A.grasp[0] && u < A.grasp[1] ? A.grasp[2] : 0;
  _now[HAND_SHAPE] = A.handShape && u >= first * 0.4 && u < 1 - (1 - last) * 0.3 ? A.handShape : 0;
  return _now;
}

export { ANSWER, FIGURE_ACTS, GRASP, HAND_SHAPE, HAND_SHAPES, HAS_LEFT, HAS_RIGHT, STEP_BACK, actOf, defineAct, startAct, stepBackOf };
