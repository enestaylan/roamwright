/**
 * The face, the head and the breath of a person's figure: the face eases into its mood, the eyes blink and wander, the jaw
 * works while its owner speaks (to the words of the caption being shown, if any); the head turns to whoever holds the stage
 * and the shoulders rise with each breath, harder after a run or a fight. Both steps read the frame's work record
 * (figure-pose.js). Angles are radians, lengths figure units.
 * @module
 */
import { clamp } from '../math/scalar.js';
import { createHash } from '../math/random.js';
import { naturalEyelidClosure } from './biped-posture.js';
import { sampleSpeechCadence } from './speech-cadence.js';
import { NOD, SHRUG, TILT, TURN } from './figure-gestures.js';
import { CHEST_AT } from './figure-bones.js';
import { LIE } from './figure-pose-table.js';

/**
 * Expressions, as how much of each of five movements of the face: [smile, anger (brows down and in), raised brows, grief
 * (inner brows up, mouth down), gape (the jaw hanging open, apart from speech)]. A scene sets one with a 'mood' step
 * (`a.mood`), in any pose, so a dead face may keep its mouth fallen open (slack) or a living one scream; otherwise a fighting
 * pose sets its own (POSE_MOOD), and a character may have a resting one (`a.def.look.mood`).
 * @type {Object<string, number[]>}
 */
const MOODS = {
  calm: [0, 0, 0, 0, 0],
  smile: [1, 0, 0.1, 0, 0],
  anger: [0, 1, 0, 0.1, 0],
  fear: [0, 0.15, 1, 0.45, 0],
  wonder: [0.15, 0, 0.9, 0, 0],
  grief: [0, 0, 0.15, 1, 0],
  focus: [0, 0.5, 0, 0, 0],
  grim: [0, 0.4, 0, 0.35, 0],
  wry: [0.45, 0.2, 0.2, 0, 0],
  slack: [0, 0, 0, 0.2, 1], // the jaw fallen open, as in death
  scream: [0, 0.45, 0.7, 0.8, 0.85],
};
/**
 * The mood a pose brings to the face, where a scene has set none.
 * @type {Object<string, string>}
 */
const POSE_MOOD = {
  strike: 'anger',
  guard: 'grim',
  cast: 'focus',
  reach: 'focus',
  dead: 'calm',
  cower: 'fear',
  slump: 'grim',
  wounded: 'grim',
  suspended: 'fear',
  bound: 'grim',
  crucified: 'grim',
  restrain: 'grim',
};
const SMILE = 0, // an expression's places
  ANGER = 1,
  RAISED = 2,
  GRIEF = 3,
  GAPE = 4,
  EXPRESSION_PARTS = 5;
const MOOD_RATE = 2.5, // how fast the face eases into a mood, a second
  BLINK_CLOSING = 0.05, // seconds a blink takes to close the lids, how long they stay shut, and when they are open again
  BLINK_SHUT = 0.12,
  BLINK_OPEN = 0.21,
  BLINK_OPENING = 0.09, // BLINK_OPEN less BLINK_SHUT
  DOUBLE_BLINK = 0.14, // the chance that one blink follows another at once
  JAW_SPEECH = 0.125, // how far the jaw drops at peak open vowel stress
  JAW_GAPE = 0.3; // how far a jaw hangs open at a full gape
const NO_CAPTION = () => null,
  SHARED_RANDOM = () => Math.random();
/**
 * The face and the head of a world's people.
 * @param {object} options
 * @param {function(object, number, number): {yaw: number, pitch: number}} options.lookOf - Where an actor's head turns
 *   (figure-gaze.js), for a frame whose work record has none.
 * @param {function(number, number, number=): number} [options.hash] - A repeatable hash in [0, 1) (math/random.js
 *   createHash), which moves the eyes from one point of what they look at to the next. Defaults to createHash(0).
 * @param {function(): ?string} [options.caption] - The words being spoken just now (a scene's caption), which a speaker in a
 *   scene shapes the mouth to; none by default.
 * @param {function(): number} [options.random] - Random numbers in [0, 1) for the time between blinks; Math.random by default.
 * @returns {{face: function(object, object, number, number): void, head: function(object, object, number, number, number): void}}
 *   face(a, w, dt, t): brows, lips, lids and jaw; head(a, w, i, dt, t): the breath, the shoulders, the head and the eyes.
 */
function createFigureHead({ lookOf, hash = createHash(), caption = NO_CAPTION, random = SHARED_RANDOM }) {
  const _cadence = { jawOpen: 0, lipWidth: 0, lipRound: 0, browStress: 0, headNod: 0, speaking: 0 };
  let _talkOrigin = new Float32Array(512),
    _wasTalking = new Uint8Array(512);
  function ensureTalkCapacity(index) {
    if (index < _talkOrigin.length) return;
    let nextLen = _talkOrigin.length;
    while (nextLen <= index) nextLen *= 2;
    const nextOrigin = new Float32Array(nextLen),
      nextTalking = new Uint8Array(nextLen);
    nextOrigin.set(_talkOrigin);
    nextTalking.set(_wasTalking);
    _talkOrigin = nextOrigin;
    _wasTalking = nextTalking;
  }
  // The face as the mood and the words have it: brows, lips, lids and jaw.
  function face(a, w, dt, t) {
    const idx = w.i;
    ensureTalkCapacity(idx);
    const talkingNow = w.talking ? 1 : 0;
    if (talkingNow && !_wasTalking[idx]) _talkOrigin[idx] = t;
    _wasTalking[idx] = talkingNow;
    const speech = (a.speech += (talkingNow - a.speech) * w.easeK); // the jaw and lips work while they speak
    const cad =
      speech > 0.01
        ? sampleSpeechCadence(Math.max(0, t - _talkOrigin[idx]), a.seed, w.talking && a.inScene ? caption() : null, _cadence)
        : null;
    w.cadence = cad;
    if (a.face) {
      // the face eases into its mood; brows lift on stressed syllables or sudden startle
      const expression = a.expression,
        mood = MOODS[(a.inScene && a.mood) || POSE_MOOD[a.pose] || a.def.look?.mood] || MOODS.calm,
        ease = Math.min(1, dt * MOOD_RATE),
        f = a.face;
      for (let j = 0; j < EXPRESSION_PARTS; j++) expression[j] += (mood[j] - expression[j]) * ease;
      const smile = expression[SMILE],
        anger = expression[ANGER],
        grief = expression[GRIEF],
        raised = clamp(expression[RAISED] + (cad ? speech * 0.44 * cad.browStress : 0) + (w.listener ? w.listener.browRaise : 0), 0, 1.25),
        speechWidth = cad ? speech * (0.0038 * cad.lipWidth - 0.0028 * cad.lipRound) : 0,
        speechPurseZ = cad ? speech * (0.0032 * cad.lipRound - 0.0008 * Math.max(0, cad.lipWidth)) : 0,
        speechCornerY = cad ? -speech * 0.0012 * cad.lipRound : 0;
      for (let side = 0; side < 2; side++) {
        const sign = side ? 1 : -1,
          brow = f.brow[side];
        brow.position.set(
          sign * (f.browX - 0.0045 * anger),
          f.browY + 0.009 * raised + 0.004 * grief - 0.0075 * anger,
          f.browZ - 0.0015 * raised + 0.0012 * anger,
        );
        brow.rotation.z = -sign * (0.45 * grief - 0.32 * anger);
        // the lips widen on spread vowels, lift the cheek pad on smiles, and purse forward on rounded vowels
        f.corner[side].position.set(
          sign * (0.005 * smile - 0.001 * grief + speechWidth),
          0.0085 * smile - 0.005 * grief - 0.0025 * anger + speechCornerY,
          0.0016 * smile - 0.0012 * grief + speechPurseZ,
        );
      }
    }
    // the dead and the sleeping have their eyes shut; someone who lies flat to watch, or has been thrown down, keeps them open (awake)
    const eyesShut = a.pose === 'dead' || ((a.pose === 'lie' || a.pose === 'prone') && !a.awake) ? 1 : 0;
    a.unconscious += (eyesShut - a.unconscious) * Math.min(1, dt * 5);
    if (a.lid) {
      // natural resting upper-lid drape prevents wide-eyed close-up stares; alarm lifts the lids, smiles/glare/sleep close them
      let blink = 0;
      if (!w.still && a.unconscious < 0.85 && (a.blinkIn -= dt) < 0) {
        const p = -a.blinkIn;
        blink = p < BLINK_CLOSING ? p / BLINK_CLOSING : p < BLINK_SHUT ? 1 : p < BLINK_OPEN ? 1 - (p - BLINK_SHUT) / BLINK_OPENING : 0;
        if (p >= BLINK_OPEN) a.blinkIn = random() < DOUBLE_BLINK ? 0.1 : 2 + random() * 4;
      }
      const closed = naturalEyelidClosure({
        smile: a.expression[SMILE],
        anger: a.expression[ANGER],
        raised: clamp(a.expression[RAISED] + (w.listener ? w.listener.browRaise : 0), 0, 1.2),
        grief: a.expression[GRIEF],
        eyePitch: a.eyePitch,
        blink,
        unconscious: a.unconscious,
      });
      a.lid.rotation.x = -a.lidA * (1 - closed);
    }
    a.jaw.rotation.x =
      JAW_GAPE * a.expression[GAPE] +
      (a.inScene && a.mood === 'fear' ? 0.05 * a.expression[RAISED] : 0) +
      (cad ? speech * JAW_SPEECH * cad.jawOpen : 0);
  }
  const BREATHS = [1.2, 0.5], // radians a second of a breath at rest: the slowest breather's, and how much faster the quickest's
    BREATH_HARD = 2.4, // how much faster after a run or a fight, and how much deeper
    BREATH_DEEPER = 2.2,
    BREATH_IN = 0.45, // how much shorter drawing a breath is than letting it go (0: as long)
    BREATH_RISE = 0.004, // how far the ribs rise with a breath, in figure units, and widen and deepen, as shares of their size
    BREATH_WIDE = 0.006,
    BREATH_DEEP = 0.022,
    BREATH_BACK = 0.01, // radians the chest tips back as it fills, and the head tips forward to stay level
    BREATH_NOD = 0.008,
    SHRUG_RISE = 0.035, // how far a shrug lifts the shoulders
    FACE_ASIDE = 0.9, // someone face down turns the head to one side
    HEAD_TURN = 1; // the furthest the head turns from the trunk
  const NEW_LOOK = 0.18, // radians what is looked at must move for the eyes to go there first and the head to follow
    HEAD_WAITS = [0.1, 0.14], // seconds the head waits before it follows the eyes: the quickest person's, and how much longer the slowest's
    HEAD_PULL = 55, // how hard the head is drawn round to what is looked at, and how it comes to rest there without swinging past
    HEAD_DRAG = 2 * Math.sqrt(HEAD_PULL),
    LONGEST_STEP = 0.05, // seconds: a longer frame turns the head as this long
    EYE_SNAP = 30, // how fast the eyes jump to what is looked at, a second
    EYES_ASIDE = 0.5, // the furthest the eyes turn in the head, to the side, and up or down
    EYES_UP = 0.3,
    BLINK_LOOK = 0.4, // a look that goes further than this brings a blink with it,
    BLINK_SOON = 0.03, //  this many seconds on, unless one is under way or just over
    FIXES = [0.7, 1.3], // seconds the eyes rest on one point of what they look at, at the least, and how much longer for the steadiest
    FIX_ASIDE = 0.045, // radians from one such point to the next, to the side, and up or down
    FIX_UP = 0.028;
  // The head and eyes go to what is looked at: the eyes first, in a jump, and the head after them a moment later, drawn round
  // and coming to rest, while the eyes keep to the mark by turning back in the head. A look that goes far brings a blink with
  // it. Between looks the eyes rest on one point of what they see and then another.
  function turnGaze(a, look, i, dt, t) {
    const moved = Math.abs(look.yaw - a.lookYaw) + Math.abs(look.pitch - a.lookPitch);
    if (moved > NEW_LOOK) {
      a.headWait = HEAD_WAITS[0] + HEAD_WAITS[1] * a.seed;
      if (moved > BLINK_LOOK && a.blinkIn > BLINK_SOON) a.blinkIn = BLINK_SOON;
    }
    a.lookYaw = look.yaw;
    a.lookPitch = look.pitch;
    if (a.headWait > 0) a.headWait -= dt;
    else {
      const step = Math.min(dt, LONGEST_STEP);
      a.headYawV += (HEAD_PULL * (look.yaw - a.headYaw) - HEAD_DRAG * a.headYawV) * step;
      a.headPitchV += (HEAD_PULL * (look.pitch - a.headPitch) - HEAD_DRAG * a.headPitchV) * step;
      a.headYaw += a.headYawV * step;
      a.headPitch += a.headPitchV * step;
    }
    if (!a.face?.eye) return;
    const fix = Math.floor(t / (FIXES[0] + FIXES[1] * a.seed) + a.seed * 9),
      snap = Math.min(1, dt * EYE_SNAP);
    a.eyeYaw += (clamp(look.yaw - a.headYaw + (hash(fix, i, 41) - 0.5) * 2 * FIX_ASIDE, -EYES_ASIDE, EYES_ASIDE) - a.eyeYaw) * snap;
    a.eyePitch += (clamp(look.pitch - a.headPitch + (hash(fix, i, 42) - 0.5) * 2 * FIX_UP, -EYES_UP, EYES_UP) - a.eyePitch) * snap;
    const eyes = a.face.eye;
    eyes[0].rotation.set(-a.eyePitch, a.eyeYaw, 0);
    eyes[1].rotation.set(-a.eyePitch, a.eyeYaw, 0);
  }
  // The head turns to whoever holds the stage and stays on it while the trunk turns under it; the eyes go ahead; the chest
  // rises, widens and deepens with each breath, slowly at rest.
  function head(a, w, i, dt, t) {
    const { gesture, act, blow, drift, listener, groundConform, cadence } = w,
      pose = a.cur,
      look = w.look || lookOf(a, i, t),
      alive = a.pose === 'dead' || w.still ? 0 : 1,
      strained =
        a.pose === 'slump' ||
        a.pose === 'wounded' ||
        a.pose === 'cower' ||
        a.pose === 'bound' ||
        a.pose === 'crucified' ||
        a.pose === 'suspended',
      winded = blow || w.run > 0.3 || strained,
      hard = (a.effort += ((winded ? (strained ? 0.65 : 1) : w.go * 0.3) - a.effort) * Math.min(1, dt * (winded ? 0.6 : 0.15)));
    // each breathes at a rate of their own, so no two keep in step; the breath is counted on, never worked out from the clock, so
    // that breathing harder quickens it without a jump
    a.breath += dt * (BREATHS[0] + BREATHS[1] * a.seed + BREATH_HARD * hard);
    const breath = alive * Math.sin(a.breath + BREATH_IN * Math.sin(a.breath)) * (1 + BREATH_DEEPER * hard),
      chest = a.chest,
      wide = 1 + BREATH_WIDE * breath,
      deep = 1 + BREATH_DEEP * breath,
      recumbentShare = groundConform && groundConform.mode === 2 ? pose[LIE] : 0;
    chest.position.y = CHEST_AT + BREATH_RISE * breath;
    chest.rotation.x = (w.bend || 0) - BREATH_BACK * breath + (recumbentShare ? groundConform.chestPitch * recumbentShare : 0); // bent at the waist (a bow), and the breath
    chest.scale.set(wide, 1, deep);
    a.head.scale.set(a.headSize / wide, a.headSize, a.headSize / deep); // the head keeps its own size on the chest that carries it
    a.shoulders ||= a.armL.position.y;
    a.armL.position.y = a.armR.position.y =
      a.shoulders + SHRUG_RISE * ((gesture ? gesture[SHRUG] : 0) + (act ? act[SHRUG] : 0) + (listener ? listener.shoulderShrug : 0));
    if (!w.still) turnGaze(a, look, i, dt, t);
    const side = a.seed >= 0.5 ? 1 : -1,
      recumbentTurn =
        a.fall < 0
          ? FACE_ASIDE * pose[LIE]
          : a.pose === 'dead'
            ? (0.56 + 0.22 * a.seed) * side * pose[LIE]
            : a.pose === 'lie' && w.grounded
              ? 0.28 * side * pose[LIE]
              : 0,
      speechNod = cadence ? a.speech * (0.055 * cadence.headNod + Math.sin(t * 1.4 + i) * 0.02) : 0;
    a.head.rotation.y =
      clamp(a.headYaw - w.bodyTwist * 0.9, -HEAD_TURN, HEAD_TURN) +
      (gesture ? gesture[TURN] : 0) +
      (act ? act[TURN] : 0) +
      (drift ? drift.headTurn : 0) +
      (listener ? listener.headTurn : 0) +
      (blow ? blow.turn * blow.w : 0) +
      recumbentTurn;
    a.head.rotation.x =
      speechNod +
      (gesture ? gesture[NOD] : 0) +
      (act ? act[NOD] : 0) +
      (drift ? drift.headNod : 0) +
      (listener ? listener.headNod : 0) +
      (recumbentShare ? groundConform.headPitch * recumbentShare : 0) +
      (blow ? blow.nod * blow.w : 0) -
      w.tip * 0.8 -
      a.headPitch -
      BREATH_NOD * breath;
    a.head.rotation.z =
      -w.tilt * 0.8 +
      (cadence ? a.speech * Math.sin(t * 1.25 + i * 2.3) * 0.03 * cadence.speaking : 0) +
      (gesture ? gesture[TILT] : 0) +
      (act ? act[TILT] : 0) +
      (drift ? drift.headTilt : 0) +
      (listener ? listener.headTilt : 0) +
      (recumbentShare ? groundConform.headRoll * recumbentShare : 0);
  }

  return { face, head };
}

export { MOODS, POSE_MOOD, createFigureHead };
