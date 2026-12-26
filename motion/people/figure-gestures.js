/**
 * Gestures: what the arms, the trunk and the head of a person's figure do in a pose beyond holding it. A pose
 * (figure-pose-table.js) is a stance; this gives it life: someone speaking marks their stressed words with their hands
 * (speech-gesture.js); hands that reach work at what they reach for; a load is
 * cradled on bent arms; a pointing arm goes out straight while the other hand rests; a crossbow is levelled, hands are held to
 * a fire, a page is read. Every channel moves on a damped spring with proximal-to-distal lag so shoulders lead elbows and
 * wrists in natural arcs. Angles are radians; lengths figure units (a figure of full size stands 1.8 m).
 *
 * @level part
 * @module
 */
import { stepGestureSprings } from '../bodies/action-dynamics.js';
import { createHash } from '../../math/numbers/random.js';
import { clamp } from '../../math/numbers/scalar.js';
import { armsAs, restHands } from './at-ease.js';
import { HABIT } from './crowd-idle.js';
import { speakingHands, speechDraws } from './speech-gesture.js';
import {
  BEND,
  FL,
  FR,
  LA,
  LEAN,
  LL,
  LR,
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
  TILT,
  TURN,
  TWIST,
  WL,
  WR,
} from './gesture-parts.js';

// Poses whose own gesture goes on while their figure moves (a load carried, hands and knees, a swim, a stoop); others walk.
const KEPT_WALKING = { carry: true, crawl: true, climb: true, guard: true, swim: true, stoop: true };

// Per-channel spring frequency multipliers: trunk leads, shoulders follow, elbows and forearm/wrist turns trail slightly.
const CHANNEL_SCALE = new Float32Array([
  0.98, // LA
  0.98, // RA
  0.96, // LZ
  0.96, // RZ
  0.84, // FL
  0.84, // FR
  1.08, // LEAN
  0.92, // NOD
  0.75, // LY
  0.75, // RY
  0.9, // TURN
  0.88, // TILT
  1.08, // TWIST
  1.05, // SINK
  1.05, // SHIFT
  0.95, // SHRUG
  0.95, // LL
  0.95, // LR
  1.0, // BEND
  0.9, // HL
  0.9, // HR
  0.8, // WL
  0.8, // WR
  1, // WEIGHT, STEP_L, STEP_R: an act's alone
  1,
  1,
  0.9, // TL
  0.9, // TR
]);

const FREQ = 10.2, // spring natural frequency (rad/s) for brisk gestures,
  FREQ_SPOKEN = 14, // one made while speaking, whose own way through time is laid out beforehand (speech-gesture.js),
  FREQ_HABIT = 4.4, // and a habit of someone at ease, which is in no hurry
  WRIST_TRAILS = 0.05, // radians the hand hangs back for each radian a second its elbow bends, and the most it does
  WRIST_MOST = 0.35,
  GUARD_WEAVE = 0.07, // how far a guard's arm drifts, up and down and at the elbow
  GUARD_ELBOW = -1.02; // and how far its elbow is bent beyond a hanging arm's
const NO_WORDS = () => null;
/**
 * The gestures of a world's people, which draw what each does when from a seeded hash.
 * @param {object} [options]
 * @param {function(number, number, number=): number} [options.hash] - A repeatable hash in [0, 1) of two integers and a seed
 *   (math/numbers/random.js createHash); the world's own makes its people's habits its own. Defaults to createHash(0).
 * @param {function(): ?string} [options.caption] - The words being spoken in a scene just now; none by default.
 * @returns {{gestureOf: function(object, number, number, boolean, boolean): Float32Array}} gestureOf(a, t, dt, other,
 *   walking): the gesture of actor a at time t (seconds), eased by dt: an array of PARTS values to add to its pose (kept on
 *   the actor as `a.ges`). `other` is true when the right hand is taken (a planted staff): the left then does what the right
 *   would; `walking` while it strides. The actor's `pose`, `seed`, `phase`, `inScene`, `mount`, `move`, `feet` and `hip` are
 *   read; `ges` and `gesDraw` are kept on it.
 */
function createFigureGestures({ hash = createHash(), caption = NO_WORDS } = {}) {
  const _to = new Float32Array(PARTS),
    _how = { words: null, hash, only: 0, seated: false }; // what someone speaking has to go by this frame
  // The draws and spring velocities a gesture keeps on the actor (a.gesDraw) with zero per-frame allocations.
  const drawsOf = a => (a.gesDraw ??= { turn: NaN, habit: null, from: 0, until: 0, vel: new Float32Array(PARTS), speech: speechDraws() });

  // Both arms, mirrored: the upper arms to `arm`, out from the sides by `out`, the elbows to `elbow`, turned in by `turn`.
  function bothArms(arm, elbow, out = 0, turn = 0) {
    _to[LA] = _to[RA] = arm;
    _to[FL] = _to[FR] = elbow;
    _to[LZ] = -out;
    _to[RZ] = out;
    _to[LY] = turn;
    _to[RY] = -turn;
  }
  // The gesture of actor a at time t, eased by dt (see createFigureGestures).
  function gestureOf(a, t, dt, other, walking) {
    const gesture = (a.ges ??= new Float32Array(PARTS)),
      draws = drawsOf(a),
      pose = walking && !KEPT_WALKING[a.pose] ? 'walk' : a.pose;
    const fresh = a.feet === null && Number.isNaN(a.hip); // just set down here: found as they stand, not on the way to it
    let freq = FREQ;
    _to.fill(0);
    if (pose === 'talk' || pose === 'sittalk') {
      _how.words = a.inScene ? caption() : null;
      _how.only = other ? -1 : a.mount ? 1 : 0;
      _how.seated = a.pose === 'sittalk' || !!a.mount || a.support === 'sit';
      speakingHands(_to, a, t, draws.speech, _how);
      freq = FREQ_SPOKEN;
    } else if (pose === 'guard') {
      // on guard nobody stands still: the point weaves a little, the weight rides on bent knees, the shoulders turn to the foe
      const shift = a.seed * 40;
      // The sword hand is held before the belt with the elbow bent and the point up towards the foe's throat, the free hand back
      // by the hip: a blade held out at arm's length, with the other hand out beside it, is a child's guard, and puts two
      // fighters' hands almost together.
      _to[RA] = GUARD_WEAVE * Math.sin(t * 1.3 + shift);
      _to[FR] = GUARD_ELBOW + GUARD_WEAVE * Math.sin(t * 1.1 + shift * 0.7);
      _to[LA] = 0.5 * GUARD_WEAVE * Math.sin(t * 0.9 + shift * 1.3);
      _to[FL] = -0.55;
      _to[LY] = 0.3;
      _to[SINK] = -0.012 - 0.01 * Math.sin(t * 2.1 + shift);
      _to[TWIST] = -0.12 + 0.05 * Math.sin(t * 0.7 + shift * 0.4);
      _to[NOD] = 0.06;
      freq = FREQ_HABIT;
    } else if (pose === 'reach') {
      // one dominant hand reaches purposefully forward while the off-hand stays bent low as a counterbalance
      const shift = a.seed * 20,
        drift = Math.sin(t * 0.9 + shift);
      _to[RA] = -0.08 + 0.09 * drift;
      _to[FR] = -0.34 - 0.1 * Math.cos(t * 1.15 + shift);
      _to[RY] = -0.18;
      _to[LA] = 0.08 - 0.04 * drift;
      _to[FL] = -0.78;
      _to[LY] = 0.24;
      _to[TWIST] = 0.16 + 0.03 * drift;
      _to[LEAN] = 0.05 + 0.02 * drift;
      _to[NOD] = 0.14;
      if (other) {
        _to[LA] = -0.95 + 0.09 * drift;
        _to[FL] = _to[FR];
        _to[LY] = 0.18;
        _to[RA] = _to[FR] = _to[RY] = 0;
        _to[TWIST] = -_to[TWIST];
      }
    } else if (pose === 'cast') {
      // asymmetric sorcerous channeling: the lead hand shapes the working high while the off-hand anchors lower
      const s = a.seed * 29,
        weave = Math.sin(t * 0.95 + s),
        pulse = Math.cos(t * 1.35 + s * 0.7);
      _to[RA] = 0.14 * weave;
      _to[FR] = -0.58 - 0.16 * pulse;
      _to[RY] = -0.35 + 0.2 * weave;
      _to[LA] = 0.12 - 0.1 * pulse;
      _to[FL] = -1.05 + 0.14 * weave;
      _to[LY] = 0.42;
      _to[TWIST] = -0.14 + 0.06 * weave;
      _to[NOD] = -0.08 + 0.04 * pulse;
      freq = FREQ_SPOKEN;
    } else if (pose === 'strike') {
      // about to cut: the sword arm's elbow bent so the blade lies back over the shoulder, the body coiled away from the foe
      _to[FR] = -1.15;
      _to[FL] = -0.5;
      _to[TWIST] = -0.3;
      _to[NOD] = 0.05;
    } else if (pose === 'cower') {
      // asymmetric defensive cover: one forearm crossed high shielding brow and temple, the other guarding the ribs
      const s = a.seed * 31,
        side = a.seed >= 0.5 ? 1 : -1,
        tremor = Math.sin(t * 6.2 + s) * 0.025;
      _to[LA] = -0.18 + tremor;
      _to[FL] = -1.78;
      _to[LY] = 0.88;
      _to[RA] = 0.08 - tremor;
      _to[FR] = -1.54;
      _to[RY] = -0.66;
      _to[SHRUG] = 0.72;
      _to[TWIST] = 0.22 * side;
      _to[NOD] = 0.34;
      _to[TURN] = 0.32 * side;
      _to[TILT] = 0.14 * side;
    } else if (pose === 'slump' || pose === 'wounded') {
      // wounded or spent: one forearm clutched across the ribs, the other hanging slack, head bowed with heavy breaths
      const s = a.seed * 19,
        heave = Math.sin(t * 1.6 + s);
      _to[LA] = -0.08;
      _to[FL] = -1.58;
      _to[LY] = 0.95;
      _to[FR] = -0.34;
      _to[TWIST] = -0.12;
      _to[SINK] = -0.018 * heave;
      _to[NOD] = 0.28 + 0.04 * heave;
      _to[TILT] = 0.14;
      freq = FREQ_SPOKEN;
    } else if (pose === 'suspended') {
      // held off the ground by sorcery: arched spine, arms drawn out with slack elbows, legs hanging unevenly
      const s = a.seed * 23,
        sway = Math.sin(t * 1.15 + s),
        strain = Math.cos(t * 1.7 + s);
      _to[LA] = 0.1 * sway;
      _to[RA] = -0.08 * strain;
      _to[FL] = -0.58 + 0.1 * strain;
      _to[FR] = -0.44 - 0.1 * sway;
      _to[LL] = -0.22 + 0.08 * sway;
      _to[LR] = 0.08 - 0.07 * strain;
      _to[NOD] = -0.28 + 0.07 * sway;
      _to[TURN] = 0.16 * strain;
      _to[TWIST] = 0.08 * sway;
      freq = FREQ_SPOKEN;
    } else if (pose === 'bound' || pose === 'crucified') {
      // nailed or bound by the wrists along a crossbeam: head sunk on the chest, straining up only for a rare breath
      const s = a.seed * 37,
        lift = Math.max(0, Math.sin(t * 0.52 + s)) ** 3,
        strain = Math.sin(t * 0.85 + s * 1.3);
      _to[FL] = -0.18 - 0.1 * lift;
      _to[FR] = -0.22 - 0.1 * lift;
      _to[LL] = -0.12 - 0.12 * lift;
      _to[LR] = -0.24 - 0.08 * lift;
      _to[NOD] = 0.54 - 0.42 * lift;
      _to[TURN] = 0.22 * strain;
      _to[TILT] = 0.12;
      _to[SHRUG] = 0.45 - 0.2 * lift;
      freq = FREQ_HABIT;
    } else if (pose === 'search') {
      // rummaging through shelves, desks, or packs: one hand steadying while the other shifts and the eyes scan
      const s = a.seed * 27,
        scan = Math.sin(t * 0.95 + s),
        reach = Math.cos(t * 1.45 + s);
      _to[FL] = -0.68;
      _to[LY] = 0.32;
      _to[RA] = -0.16 + 0.22 * scan;
      _to[FR] = -0.84 + 0.26 * reach;
      _to[RY] = -0.28 + 0.2 * scan;
      _to[TWIST] = 0.14 * scan;
      _to[NOD] = 0.24 + 0.07 * reach;
      _to[TURN] = 0.28 * scan;
      freq = FREQ_SPOKEN;
    } else if (pose === 'restrain') {
      // braced lunge holding someone back by shoulder and chest
      const s = a.seed * 17,
        strain = Math.sin(t * 1.9 + s) * 0.04;
      _to[FL] = -0.58 + strain;
      _to[FR] = -0.76 - strain;
      _to[LY] = 0.36;
      _to[RY] = -0.42;
      _to[TWIST] = -0.14;
      _to[NOD] = 0.08;
    } else if (pose === 'lean') {
      // forearms resting along a rail, parapet, or table edge with unhurried weight shifts
      const shift = a.seed * 33,
        drift = Math.sin(t * 0.48 + shift);
      _to[FL] = -1.22;
      _to[FR] = -1.28;
      _to[LY] = 0.52;
      _to[RY] = -0.48;
      _to[TWIST] = 0.07 * drift;
      _to[NOD] = 0.06 + 0.03 * Math.cos(t * 0.62 + shift);
      _to[TILT] = 0.04 * drift;
      freq = FREQ_HABIT;
    } else if (pose === 'carry') {
      // a heavy load held close to the body: forearms bent and turned inward to grip its sides/underside,
      // chest counterbalancing back at the waist over braced knees and forward-shifted hips, with a slow weighted heave
      const s = a.seed * 23,
        heave = Math.sin(t * 1.4 + s);
      _to[LA] = _to[RA] = 0.66;
      _to[FL] = -1.22;
      _to[FR] = -1.24;
      _to[LY] = 0.28;
      _to[RY] = -0.28;
      _to[BEND] = -0.09 - 0.012 * heave;
      _to[LEAN] = -0.025;
      _to[SHIFT] = 0.03;
      _to[SINK] = -0.015 - 0.008 * heave;
      _to[SHRUG] = 0.22;
      _to[NOD] = 0.08;
    } else if (pose === 'point') {
      // the arm straight out to what is shown, the other hand resting at the belt
      _to[FR] = 0.22;
      _to[LA] = -0.12;
      _to[FL] = -0.85;
      _to[LZ] = -0.1;
      _to[LEAN] = 0.03;
    } else if (pose === 'aim') {
      // a crossbow levelled: the stock to the shoulder, the other hand under it, the head down to the sight
      _to[LA] = -1.15;
      _to[FL] = -0.75;
      _to[LY] = 0.5;
      _to[RA] = -1.02;
      _to[FR] = -1.4;
      _to[RY] = -0.35;
      _to[TWIST] = -0.28;
      _to[NOD] = 0.08;
      _to[TILT] = 0.08;
    } else if (pose === 'shoot') {
      // a bow drawn: the bow arm straight out, the string hand back at the jaw, the body side on to the mark
      _to[LA] = -1.5;
      _to[FL] = -0.04;
      _to[RA] = -1.5;
      _to[FR] = -2.35;
      _to[RZ] = -0.3;
      _to[TWIST] = -0.55;
      _to[LEAN] = -0.04;
    } else if (pose === 'read') {
      // a page held up in both hands, the head bent to it, the eyes going down it
      bothArms(-0.72, -1.5, 0, 0.35);
      _to[NOD] = 0.3 + 0.04 * Math.sin(t * 0.6 + a.seed * 9);
      _to[TURN] = 0.07 * Math.sin(t * 1.4 + a.seed * 9);
    } else if (pose === 'write') {
      // the page steadied with one hand, the other moving across it and back
      const line = (t * 0.45 + a.seed) % 1;
      _to[LA] = -0.62;
      _to[FL] = -1.05;
      _to[LY] = 0.5;
      _to[RA] = -0.66 + 0.02 * Math.sin(t * 13);
      _to[FR] = -1.08 + 0.03 * Math.sin(t * 17);
      _to[RY] = -0.42 + 0.3 * line;
      _to[LEAN] = 0.16;
      _to[NOD] = 0.34;
    } else if (pose === 'warm') {
      // the hands held out to a fire, turned and rubbed together now and then
      const rub = Math.max(0, Math.sin(t * 0.5 + a.seed * 30)) ** 4;
      bothArms(-1.02, -0.5, 0, 0.25);
      _to[FL] -= 0.5 * rub;
      _to[FR] -= 0.5 * rub;
      _to[LZ] += 0.08 * rub;
      _to[RZ] -= 0.08 * rub;
      _to[LY] += 0.5 * rub;
      _to[RY] -= 0.5 * rub;
      _to[FL] += 0.1 * rub * Math.sin(t * 9);
      _to[FR] -= 0.1 * rub * Math.sin(t * 9);
      _to[LEAN] = 0.1;
      _to[NOD] = 0.12;
    } else if (pose === 'fold') {
      // the arms folded across the chest, each hand tucked against the other arm at the elbow, the right forearm over the left
      armsAs(_to, a, HABIT.folded, HABIT.folded);
      _to[NOD] = 0.04;
      freq = FREQ_HABIT;
    } else if (pose === 'embrace') {
      // the arms round another, the head beside theirs
      bothArms(-1.25, -1.05, 0.1, 0.95);
      _to[RA] = -1.4;
      _to[LEAN] = 0.1;
      _to[TURN] = 0.35;
      _to[TILT] = 0.14;
      _to[NOD] = 0.1;
    } else if (pose === 'rest') {
      // sitting on the ground, the forearms on the raised knees
      bothArms(-0.95, -0.55, 0, 0.3);
      _to[NOD] = 0.08;
    } else if (pose === 'kneel') {
      // on one knee: the hand of the raised knee's side rests on that knee, the arm a little bent; the other hangs by the hip
      _to[FL] = -0.42;
      _to[LY] = 0.15;
      _to[FR] = -0.22;
      _to[NOD] = 0.06;
      freq = FREQ_HABIT;
    } else if (pose === 'crouch') {
      // down on the haunches, one hand to the ground
      _to[LA] = -0.5;
      _to[FL] = -0.3;
      _to[RA] = -0.75;
      _to[FR] = -1.2;
      _to[NOD] = -0.2;
    } else if (pose === 'swim') {
      // a breaststroke: both arms reach ahead and sweep out and back to the chest, the legs kick under; the head held up to
      // look ahead over the water
      const going = walking || a.move ? 1 : 0.35,
        beat = Math.sin(t * (1.6 + 0.8 * going) + a.seed * 9);
      _to[LA] = _to[RA] = 0.55 * beat * going + 0.2 * (1 - going);
      _to[LZ] = 0.35 + 0.25 * beat;
      _to[RZ] = -_to[LZ];
      _to[FL] = _to[FR] = -0.3 - 0.35 * Math.max(0, beat);
      _to[LL] = 0.3 * Math.sin(t * 5.2 + a.seed * 4);
      _to[LR] = -_to[LL];
      _to[NOD] = -0.85;
      freq = 12;
    } else if (pose === 'stoop') {
      // bent at the waist and the knees under a low ceiling, the head lifted to see ahead
      _to[BEND] = 1.2;
      _to[SINK] = -0.26;
      _to[NOD] = -0.5;
      _to[FL] = -0.2 * a.seed;
      _to[FR] = -0.2 * (1 - a.seed);
    } else if (pose === 'crawl' || pose === 'climb') {
      // hand over hand, and the opposite knee with each: over the ground, or up a wall, a ladder or a rope
      const going = walking || a.move ? 1 : 0,
        beat = Math.sin(a.phase * (pose === 'crawl' ? 0.45 : 0.6)) * going,
        up = pose === 'climb';
      _to[LA] = (up ? 0.45 : 0.34) * beat;
      _to[RA] = -_to[LA];
      _to[FL] = up ? -0.75 + 0.6 * beat : -0.1;
      _to[FR] = up ? -0.75 - 0.6 * beat : -0.1;
      _to[LL] = (up ? -0.55 : 0) + (up ? 0.5 : 0.3) * beat;
      _to[LR] = (up ? -0.55 : 0) - (up ? 0.5 : 0.3) * beat;
      _to[NOD] = up ? -0.3 : -0.55;
      freq = 16;
    } else if (pose === 'idle' || pose === 'walk') {
      // nobody's arms hang quite alike: a little more or less bend at each elbow
      _to[FL] = -0.16 * a.seed;
      _to[FR] = -0.16 * (1 - a.seed);
      if (pose === 'idle' && !a.mount) {
        restHands(_to, a, t, draws, hash);
        freq = FREQ_HABIT;
      }
    }
    if (fresh) {
      draws.vel.fill(0);
      gesture.set(_to);
    }
    // the hand hangs back at the wrist as the forearm is lifted, and comes over as it stops
    _to[WL] -= clamp(draws.vel[FL] * WRIST_TRAILS, -WRIST_MOST, WRIST_MOST);
    _to[WR] -= clamp(draws.vel[FR] * WRIST_TRAILS, -WRIST_MOST, WRIST_MOST);
    stepGestureSprings(gesture, draws.vel, _to, PARTS, dt, freq, CHANNEL_SCALE);
    return gesture;
  }
  // A gesture that has no place any more (they sit down) leaves the trunk by degrees, and is not found there when they rise.
  function letGo(a, dt) {
    if (a.ges) stepGestureSprings(a.ges, drawsOf(a).vel, _to.fill(0), PARTS, dt, FREQ, CHANNEL_SCALE);
    return a.ges;
  }
  return { gestureOf, letGo };
}

export { createFigureGestures };
