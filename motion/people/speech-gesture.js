/**
 * What the hands of someone speaking do. A gesture has a shape in time (Kendon 1980): the hand is made ready, comes down on
 * the stressed word in a stroke, stays there a moment, and either goes on into the next gesture or sinks back to rest. Its
 * stroke ends as the voice peaks (Loehr 2012, Laboratory Phonology 3, 71), so the whole of it is laid out ahead from the
 * syllables still to come (speech-cadence.js) and nothing in it follows a clock of its own.
 *
 * The body does not move all at once either: the trunk turns into it first, then the upper arm, the elbow and the forearm's
 * turn come after one another, and the wrist trails.
 *
 * @level part
 * @module
 */
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { FOREARM, UPPER_ARM } from '../../geometry/bodies/figure-bones.js';
import { handsFree, restOf } from './at-ease.js';
import { HABIT } from './crowd-idle.js';
import { FL, FR, HL, HR, LA, LEAN, LY, LZ, RA, RY, RZ, TL, TR, SHRUG, TWIST, WL, WR } from './gesture-parts.js';
import { nextSpeechStress } from './speech-cadence.js';
import { wander } from '../bodies/wander.js';

// Seconds. A performer's gestures in clips of two seconds (PMC6790953) took 0.43 to make ready, 0.83 for the stroke and the
// hold after it, and 0.40 to go back; the way back is given longer here, for people who are in no hurry: an estimate.
const READY = 0.43,
  STROKE = 0.27,
  HOLD = [0.4, 0.45], // from the first, up to the first and second together
  BACK = 0.7,
  JOINS = 0.07, // how long before the hand is ready the stroke begins, so that it swings back into it and does not stop
  APART = 0.87, // from one stroke to the next at the least (Shattuck-Hufnagel and Ren 2018, Frontiers in Psychology 9, 1514: 0.87 to 1.1)
  CHAINS = 1.5, // strokes no further apart than this go one into the other, the hand staying up between them
  AHEAD = 1.1, // how long before it comes a stressed word is known to the hands
  MARKED = 0.62; // the share of the stressed words that are marked by a hand: an estimate (some twenty gestures a minute)
const TURNS_IN = 0.06, // radians the trunk turns and leans into a gesture
  LEANS_IN = 0.035;
// How long after the trunk each part sets off, seconds: estimates of the order that every measured reach has.
const LAGS = { arm: 0.04, elbow: 0.09, turn: 0.13, hand: 0.16 },
  SPRING_LAG = 0.11; // the spring that carries the parts (figure-gestures.js) comes that much after what it is asked

// Each gesture as the right arm has it, at the end of making ready and of the stroke: [upper arm, elbow, out, turn, the palm's
// turn (more is up), 1]; the shrug with it; `both`: the other hand does the same. People speak with their forearms, the elbows by
// their sides: a hand lifted from the shoulder is a hand holding something up. Two hands that speak together are a hand's breadth apart or more, so
// both forearms turn in less than one alone does.
const SHAPES = [
  { ready: [-0.1, -1.5, 0.02, -0.5, 0.1, 1], stroke: [-0.3, -1.02, 0.12, -0.1, 0.75, 1] }, // the open hand offered
  { ready: [-0.3, -1.5, 0, -0.3, 0, 1], stroke: [-0.18, -1.08, 0.04, -0.22, -0.1, 1] }, // a point made, the hand coming down on it
  { ready: [-0.08, -1.35, 0.03, -0.18, 0.2, 1], stroke: [-0.2, -1.05, 0.2, -0.12, 0.6, 1], both: true }, // both hands, weighing
  { ready: [-0.12, -1.5, 0.08, -0.45, 0, 1], stroke: [-0.2, -1.92, 0.1, -0.78, -0.2, 1] }, // the hand to the chest
  { ready: [-0.02, -0.7, 0.02, -0.12, 0.2, 1], stroke: [-0.06, -0.92, 0.22, 0.1, 0.95, 1], shrug: 0.35, both: true }, // a shrug of the forearms
  { ready: [-0.03, -0.95, 0, -0.42, 0, 1], stroke: [-0.12, -0.72, 0.12, 0.02, 0.5, 1] }, // a turn of the hand, low
  { ready: [-0.18, -1.35, -0.06, -0.9, -0.2, 1], stroke: [-0.24, -0.95, 0.24, 0.05, 0.2, 1] }, // swept aside
  { ready: [-0.24, -1.3, 0.04, -0.06, 0.1, 1], stroke: [-0.16, -1.0, 0.05, 0, 0, 1], both: true }, // both brought down together
];
const SCALE = [0.82, 0.3], // how large each is made: from the first, up to the first and second together
  KINDS = 6, // values an arm
  DRIFTS = [0.03, 0.06, 0.02, 0.05, 0.1], // radians a hand that is held up wanders about its place, each value of the arm
  DRIFTS_EVERY = 0.7, // seconds
  CLEARS = 0.05, // figure units a seated speaker's hand is held over the lap at the least
  UP_BY = 1.6, // how soon on its way an arm is altogether up
  CLASPED = 0.55, // the share of people whose hands lie one on the other before them between two thoughts; the rest let them hang
  OWN_HAND = 0.78; // the share of one-handed gestures made by the hand they write with, which is the figure's R (body-side.js)

/** What an actor keeps of the gestures it makes as it speaks. Flat, for a scene that is wound back (cast-rewind.js). */
export const speechDraws = () => ({ began: NaN, stroke: NaN, holds: 0, shape: 0, right: 1, scale: 1, goesOn: 0, seen: 0, count: 0, upL: 0, upR: 0, from: new Float32Array(2 * KINDS) }); // prettier-ignore

// The least jerky way from 0 to 1 in time x (Flash and Hogan 1985, Journal of Neuroscience 5, 1688): slow, quick, slow.
const eased = x => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (10 + x * (6 * x - 15)));

// Value k of one arm at speech time `spoken`: from where it was, made ready, through the stroke and the hold, and back to `rest`.
function valueAt(draws, spoken, right, k, rest) {
  if (Number.isNaN(draws.stroke)) return rest;
  const shape = SHAPES[draws.shape],
    does = shape.both || right === !!draws.right,
    from = draws.from[(right ? KINDS : 0) + k],
    ready = does ? rest + (shape.ready[k] - rest) * draws.scale : rest,
    stroke = does ? rest + (shape.stroke[k] - rest) * draws.scale : rest,
    begins = spoken - draws.stroke + STROKE;
  let value = from + (ready - from) * eased((begins + READY) / READY) + (stroke - ready) * eased((begins + JOINS) / (STROKE + JOINS));
  if (!draws.goesOn) value += (rest - stroke) * eased((spoken - draws.stroke - draws.holds) / BACK);
  return value;
}

const _left = new Array(8).fill(0),
  _right = new Array(8).fill(0); // how either arm rests while its hand says nothing
/**
 * Sets the arms, the hands and the trunk of someone speaking.
 * @param {Float32Array} to - The gesture being made, in gesture-parts.js's places.
 * @param {object} a - The actor: `seed`, `talkOrigin` (when it began to speak), and what says its hands are taken.
 * @param {number} t - Clock seconds.
 * @param {object} draws - speechDraws(), kept on the actor.
 * @param {object} how
 * @param {string|null} how.words - What it says, if that is known (a scene's caption).
 * @param {function(number, number): number} how.hash - The world's hash, in [0, 1).
 * @param {number} how.only - 0 both hands are free, -1 only the left is, 1 only the right.
 * @param {boolean} how.seated - The hands rest on the lap or a table, which has them but for `draws.upL` and `draws.upR`, 0 to 1.
 */
export function speakingHands(to, a, t, draws, { words, hash, only, seated }) {
  if (draws.began !== a.talkOrigin) {
    draws.began = a.talkOrigin;
    draws.stroke = NaN;
    draws.seen = draws.count = draws.goesOn = 0;
  }
  const spoken = t - a.talkOrigin + SPRING_LAG,
    clasps = !only && !seated && handsFree(a) && hash(3, a.seed * 47) < CLASPED,
    restLeft = restOf(a, clasps ? HABIT.before : HABIT.hanging, false, _left),
    restRight = restOf(a, clasps ? HABIT.before : HABIT.hanging, true, _right);
  plan(a, spoken, words, draws, hash, only, clasps, restLeft, restRight);
  const heldL = (draws.upL = Math.min(1, UP_BY * valueAt(draws, spoken - LAGS.arm, false, 5, 0))),
    heldR = (draws.upR = Math.min(1, UP_BY * valueAt(draws, spoken - LAGS.arm, true, 5, 0))),
    drift = k => DRIFTS[k] * wander(t, a.seed + k * 0.13, DRIFTS_EVERY);
  to[LA] = valueAt(draws, spoken - LAGS.arm, false, 0, restLeft[0]) + heldL * drift(0);
  to[RA] = valueAt(draws, spoken - LAGS.arm, true, 0, restRight[0]) + heldR * drift(0);
  to[FL] = valueAt(draws, spoken - LAGS.elbow, false, 1, restLeft[1]) + heldL * drift(1);
  to[FR] = valueAt(draws, spoken - LAGS.elbow, true, 1, restRight[1]) + heldR * drift(1);
  to[LZ] = -valueAt(draws, spoken - LAGS.arm, false, 2, restLeft[2]) + heldL * drift(2);
  to[RZ] = valueAt(draws, spoken - LAGS.arm, true, 2, restRight[2]) + heldR * drift(2);
  to[LY] = -valueAt(draws, spoken - LAGS.turn, false, 3, restLeft[3]) + heldL * drift(3);
  to[RY] = valueAt(draws, spoken - LAGS.turn, true, 3, restRight[3]) + heldR * drift(3);
  to[HL] = -valueAt(draws, spoken - LAGS.hand, false, 4, restLeft[4]) + heldL * drift(4);
  to[HR] = valueAt(draws, spoken - LAGS.hand, true, 4, restRight[4]) + heldR * drift(4);
  to[WL] = restLeft[6] * (1 - heldL);
  to[WR] = restRight[6] * (1 - heldR);
  to[TL] = -restLeft[7] * (1 - heldL);
  to[TR] = restRight[7] * (1 - heldR);
  if (Number.isNaN(draws.stroke)) return;
  // the trunk goes with it: the shoulder of the hand that speaks comes forward, and the body leans in on the stroke
  const since = spoken - draws.stroke,
    into = sstep(-STROKE - READY, 0, since) * (1 - sstep(draws.holds, draws.holds + BACK, since)),
    shape = SHAPES[draws.shape];
  to[TWIST] = shape.both ? 0 : (draws.right ? -TURNS_IN : TURNS_IN) * into * draws.scale;
  to[LEAN] = LEANS_IN * into;
  to[SHRUG] = (shape.shrug || 0) * into;
}

/**
 * Whether the hands of someone seated who has stopped speaking are still on their way down to where they rest; takes them on.
 *
 * @param {object} a The figure.
 * @param {number} dt Seconds since the last frame.
 */
export function sinks(a, dt) {
  const draws = a.gesDraw?.speech;
  if (!draws || !(draws.upL > 0 || draws.upR > 0)) return false;
  draws.upL = Math.max(0, draws.upL - dt / BACK);
  draws.upR = Math.max(0, draws.upR - dt / BACK);
  return true;
}
// How far below the shoulder a hand hangs, and the elbow's bend with which it hangs no further than `most`.
const hangs = (arm, fore) => UPPER_ARM * Math.cos(arm) + FOREARM * Math.cos(arm + fore),
  keptUp = (arm, fore, most) => Math.min(fore, -Math.acos(clamp((most - UPPER_ARM * Math.cos(arm)) / FOREARM, -1, 1)) - arm);

/**
 * The arms of someone seated, lifted from the lap or the table to speak: each by its share. `trunk`: how far the seat leans it.
 *
 * @param {object} work What the figure's pose is worked out from this frame; changed.
 * @param {number} upL The left arm's share, 0 to 1.
 * @param {number} upR The right one's.
 */
export function liftToSpeak(work, trunk, upL, upR) {
  const said = work.speaks,
    lapL = hangs(work.armL + trunk, work.foreL), // a hand never goes lower than the lap or the table it lay on
    lapR = hangs(work.armR + trunk, work.foreR);
  work.armL = lerp(work.armL, said[LA] - trunk, upL);
  work.armR = lerp(work.armR, said[RA] - trunk, upR);
  work.foreL = keptUp(work.armL + trunk, lerp(work.foreL, said[FL], upL), lapL - CLEARS * upL);
  work.foreR = keptUp(work.armR + trunk, lerp(work.foreR, said[FR], upR), lapR - CLEARS * upR);
  work.outL += said[LZ] * upL;
  work.outR += said[RZ] * upR;
}

// Looks on to the next stressed word and decides whether, and how, a hand will mark it. `restLeft`, `restRight`: where the hands rest;
// `clasps`: whether they lie on one another there, the right one over the left (hands-meet.js: `outerHand`), which alone can lift off the other.
function plan(a, spoken, words, draws, hash, only, clasps, restLeft, restRight) {
  if (spoken < draws.stroke + APART - READY - STROKE || spoken < draws.seen - AHEAD) return;
  const from = Math.max(draws.seen, Number.isNaN(draws.stroke) ? READY + STROKE : draws.stroke + APART),
    at = nextSpeechStress(from, a.seed, words, AHEAD);
  if (Number.isNaN(at)) {
    // nothing to mark for a while: a hand that waited for it goes back
    draws.seen = Math.max(from, spoken) + 0.3;
    return;
  }
  if (at - spoken > READY + STROKE + 0.05) {
    // too far off to begin: a hand that is still up may wait for it
    if (at - draws.stroke < CHAINS && hash(draws.count, a.seed * 29) < MARKED) draws.goesOn = 1;
    return;
  }
  draws.seen = at + 0.3;
  const n = draws.count++;
  if (n && hash(n, a.seed * 29) >= MARKED) {
    // the first of them always: whoever begins to speak shows it
    draws.goesOn = 0;
    return;
  }
  for (let k = 0; k < KINDS; k++) {
    draws.from[k] = valueAt(draws, spoken, false, k, restLeft[k] ?? 0);
    draws.from[KINDS + k] = valueAt(draws, spoken, true, k, restRight[k] ?? 0);
  }
  draws.goesOn = 0;
  draws.stroke = Math.max(at, spoken + READY + STROKE);
  draws.holds = HOLD[0] + HOLD[1] * hash(n, a.seed * 31);
  let shape = Math.floor(hash(n, a.seed * 91) * SHAPES.length) % SHAPES.length;
  if (only) while (SHAPES[shape].both) shape = (shape + 1) % SHAPES.length;
  draws.shape = shape;
  draws.scale = SCALE[0] + SCALE[1] * hash(n, a.seed * 17);
  draws.right = only ? (only > 0 ? 1 : 0) : clasps || hash(n, a.seed * 23) < OWN_HAND ? 1 : 0;
}
