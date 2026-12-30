/**
 * The life of a crowd's people while they stand about: nobody idle stands like a post. Each holds their weight on one leg and
 * shifts it to the other now and then, as people were watched to (standing-weight.js), the free knee eased; keeps their hands as people do (hanging, clasped behind,
 * folded, a hand on the hip, clasped before them) and changes that now and then; and looks about, holding each glance a moment.
 * One who talks takes turns: a beat spoken, the hand made ready, brought down in a stroke and let sink again, with a nod and a
 * lean in, then a beat listening. Those of one knot share the turns (crowd-talk.js): one speaks and the others look at them.
 *
 * Everything is drawn from the figure's own phase `ph` and the clock, so the same person does the same at the same hour on every
 * visit, and nothing is kept between frames. Angles are radians on the crowd rig (`crowd-pose.js`): an arm's x raises it forward
 * when negative, its z swings it out from the side by `s` (-1 for the arm and leg at -x, 1 for those at +x); a forearm's x bends
 * the elbow when negative; a thigh's x swings the leg forward when negative and a shin's bends the knee when positive.
 *
 * ```js
 * const [from, to, share] = habitAt(seconds, 0.4, [0, 0, 0]); // from one of `HABITS` to another
 * ```
 *
 * @level part
 * @need people of a crowd who shift their weight, fold their arms and laugh
 * @module
 */

import { fraction, lerp, sstep } from '../../math/numbers/scalar.js';
import { speakerAt, talkGlance } from './crowd-talk.js';
import { standingWeight } from './standing-weight.js';
import { drawOf } from '../bodies/wander.js';

/** The weight's shift, the habits' and glances' spans, and talk's beats (metres, radians and seconds). */
export const IDLE = Object.freeze({
  hipShift: 0.042, // how far the hips go over the leg that bears the weight
  hipTilt: 0.07, // the free side's hip drops
  chestTilt: 0.1, // and the shoulders lean back against it
  kneeEase: 0.26, // the free knee's bend, its thigh forward and its heel's lift
  thighEase: 0.1,
  heelLift: 0.12,
  habitHold: [16, 18], // seconds a habit of the hands is kept
  habitTurn: 1.3, // seconds to change from one to the next
  glanceHold: [2.4, 3.2],
  glanceTurn: 0.45,
  glanceReach: 0.62, // the farthest a glance turns the head from where the body faces
  beat: [2.3, 1.4], // a spoken beat's length: from the first, up to the first and second together
  speaks: 0.42, // the share of a talker's beats they speak, when they share no talk (crowd-talk.js)
  inTurn: 0.88, // and of the beats of their own turn, when they do
  ready: 0.43, // seconds a speaking hand takes to be made ready, to come down, to stay and to sink back (speech-gesture.js)
  stroke: 0.27,
  held: 0.5,
  back: 0.7,
  nod: 0.11,
  lean: 0.035,
});

// A habit of the hands, for each arm: [upper arm x, upper arm y, upper arm z out, forearm x, wrist x, and how far the forearm and the wrist
// turn the palm]; the y and z of the arm at -x are mirrored. `null` keeps the arm as the stance put it, hanging.
const HANG = null;
/** The places in `HABITS` of hands that hang, are clasped behind or before, of folded arms and of a hand at the belt. */
export const HABIT = Object.freeze({ hanging: 0, behind: 1, folded: 2, atBelt: 3, before: 4 });
const WITH_BOTH = new Set([HABIT.behind, HABIT.folded, HABIT.before]); // those that take both hands: with something in the one, the other hangs
/** The habits, by their number: for either arm its row. A body that stands out farther than a slim one has its own (habits-clear.js). */
export const HABITS = [
  [HANG, HANG], // hands hanging at the sides
  [
    [0.51, -0.46, -0.12, -0.62, 0.14, -0.02, -0.05],
    [0.61, -0.57, -0.05, -0.58, 0.3, 0.03, 0.04],
  ], // clasped behind the back: the back of one hand in the palm of the other
  [
    [1.22, -1.47, 1.67, -1.5, -0.62, 0.13, 0.31],
    [0.51, -1.41, 0.98, -2.02, -0.27, 0.16, 0.35],
  ], // arms folded, both forearms along the body. Each elbow is swung in towards the middle, since a forearm alone cannot reach from one side to
  // the other, so that each hand lies at the other arm's elbow: the right one on the left arm above it, the left one under it
  [HANG, [0.6, -0.34, 0.5, -1.68, 0.5, 0.2, 0.17]], // a hand at the belt, elbow out
  [
    [0.52, -0.82, 0.65, -1.63, 0.55, 0.73, -0.62],
    [0.4, -0.59, 0.52, -1.75, 0.53, 0.55, -0.63],
  ], // hands clasped before the belt, the right one over the left
];
// The hand that speaks, made ready and at the end of its stroke: [upper arm x, y, z out, forearm x, wrist x]. The elbow stays by
// the side: people speak with their forearms.
const GESTURES = [
  [
    [-0.12, -0.35, 0.05, -1.5, 0.1],
    [-0.32, 0.05, 0.16, -1.05, -0.35],
  ], // a hand turned up, offered
  [
    [-0.32, -0.25, 0.03, -1.5, -0.2],
    [-0.2, -0.15, 0.07, -1.1, 0.1],
  ], // a hand coming down on a point
  [
    [-0.08, -0.3, 0.05, -0.9, 0],
    [-0.14, 0.12, 0.24, -1.0, -0.4],
  ], // a hand out to the side, an open shrug
];

const NOTHING = Object.freeze({});
/** Whether someone with this focus stands about at ease; a walker halted on their way (`halted`) does too, unless busy. */
export function standsIdle(focus, halted) {
  return focus === 'talk' || focus === 'wait' || (halted && (focus === undefined || focus === 'walk'));
}

/**
 * Where their weight is at clock t: -1 on the leg at -x, 1 on the leg at +x, held for half a minute or so and shifted over about one second.
 * @param {number} t Clock seconds.
 * @param {number} ph The figure's phase.
 * @returns {number}
 */
export function weightAt(t, ph) {
  if (t !== _asked.t || ph !== _asked.ph) {
    _asked.w = standingWeight(t, ph * 0.37);
    _asked.t = t;
    _asked.ph = ph;
  }
  return _asked.w;
}
const _asked = { t: NaN, ph: NaN, w: 0 }; // the last answer: a frame asks twice for each, for the hips and for the rest

/**
 * The habit of the hands at clock t, as two habit indices and the share of the second (eased): `into` is filled
 * with [from, to, share].
 *
 * @param {number} ph The figure's own phase, so that no two do the same.
 * @returns {number[]} `into`.
 */
export function habitAt(t, ph, into) {
  const hold = IDLE.habitHold[0] + IDLE.habitHold[1] * fraction(ph * 0.43),
    u = t / hold + ph * 0.71,
    slot = Math.floor(u),
    seed = ph * 3.17,
    now = Math.floor(drawOf(slot, seed) * HABITS.length),
    was = Math.floor(drawOf(slot - 1, seed) * HABITS.length);
  into[0] = was;
  into[1] = now;
  into[2] = sstep(0, IDLE.habitTurn, (u - slot) * hold);
  return into;
}

// The head's turn from a glance held at clock t: where the last glance went eased into the next.
function glanceAt(t, ph) {
  const hold = IDLE.glanceHold[0] + IDLE.glanceHold[1] * fraction(ph * 0.29),
    u = t / hold + ph * 0.53,
    slot = Math.floor(u),
    seed = ph * 1.91,
    to = (drawOf(slot, seed) - 0.5) * 2 * IDLE.glanceReach * (drawOf(slot, seed + 5) < 0.35 ? 0.15 : 1),
    from = (drawOf(slot - 1, seed) - 0.5) * 2 * IDLE.glanceReach * (drawOf(slot - 1, seed + 5) < 0.35 ? 0.15 : 1);
  return lerp(from, to, sstep(0, IDLE.glanceTurn, (u - slot) * hold));
}

// scratch for a habit's index and share, and an arm's eased angles
const TURNS = 7,
  _habit = [0, 0, 0],
  _q = new Float64Array(TURNS);

function setArm({ side: s, upper: arm, fore, hand: wrist }, q, k) {
  arm.rotation.x = lerp(arm.rotation.x, q[0], k);
  arm.rotation.y = lerp(arm.rotation.y, s * q[1], k);
  arm.rotation.z = lerp(arm.rotation.z, s * q[2], k);
  fore.rotation.x = lerp(fore.rotation.x, q[3], k);
  wrist.rotation.x = lerp(wrist.rotation.x, q[4], k);
  fore.rotation.y = lerp(fore.rotation.y, s * (q[5] ?? 0), k);
  wrist.rotation.y = lerp(wrist.rotation.y, s * (q[6] ?? 0), k);
}

/**
 * The legs' share of standing about, before the legs are set: how far the hips go aside (metres, figure units) over the
 * bearing leg. The caller adds it to the hips' sway, which the legs' planting follows.
 *
 * @param {number} t Clock seconds.
 * @param {number} ph The figure's phase.
 * @param {number} idle How much they stand at ease, 0 to 1, more for one who rests further over than others.
 * @returns {number} Metres.
 */
export function idleSway(t, ph, idle) {
  return idle > 0 ? IDLE.hipShift * weightAt(t, ph) * idle : 0;
}

const LAUGH = { every: 19, share: 0.45, long: 2.6, after: 0.22, back: -0.06, head: -0.16, shakes: 0.018, pace: 26 }; // seconds, radians

const _beat = { slot: 0, since: 0, share: 0, spoken: false };
/**
 * The beat of talk somebody is in at clock t: its number, the seconds since it began and the share of it that is gone, and whether
 * they speak in it. One record for all, written over by the next call.
 * @param {{ ph: number, talk?: object }} g The figure.
 * @param {number} t Clock seconds.
 * @returns {{ slot: number, since: number, share: number, spoken: boolean }}
 */
export function beatAt(g, t) {
  const { ph, talk } = g,
    beat = IDLE.beat[0] + IDLE.beat[1] * fraction(ph * 0.83),
    u = t / beat + ph * 0.61,
    slot = Math.floor(u),
    // the turn as the beat began, so that no gesture is cut short
    mine = !talk || speakerAt(talk, t - (u - slot) * beat) === talk.seat;
  _beat.slot = slot;
  _beat.share = u - slot;
  _beat.since = _beat.share * beat - 0.15 * drawOf(slot, ph * 3.3);
  _beat.spoken = mine && drawOf(slot, ph * 2.3) < (talk ? IDLE.inTurn : IDLE.speaks);
  return _beat;
}

const _speech = { hand: -1, speaking: 0, stroke: 0 };
/**
 * What the hand of somebody of a crowd who talks does at clock t. One record for all, written over by the next call.
 * @param {{ ph: number, talk?: object }} g The figure.
 * @param {number} t Clock seconds.
 * @returns {{ hand: number, speaking: number, stroke: number }} `hand`: which of theirs they speak with, 0 the left and 1 the right; `speaking`: how
 *   far it is up, 0 to 1; `stroke`: how far its stroke has come.
 */
export function speechAt(g, t) {
  const { since, spoken } = beatAt(g, t),
    struck = IDLE.ready + IDLE.stroke,
    sinks = struck + IDLE.held;
  _speech.speaking = spoken ? sstep(0, IDLE.ready, since) * sstep(sinks + IDLE.back, sinks, since) : 0;
  _speech.stroke = sstep(IDLE.ready - 0.07, struck, since);
  _speech.hand = drawOf(Math.floor(g.ph * 7), 0.5) < 0.72 ? 1 : 0;
  return _speech;
}

const _said = { turn: 0, nod: 0, speaking: 0, hand: -1 };
function silentAt(t, phase) {
  _said.turn = glanceAt(t, phase);
  _said.nod = _said.speaking = 0;
  _said.hand = -1;
  return _said;
}

/**
 * How far the people of a talk are into a laugh at clock t: now and then something is funny, and each is taken by it a little after the last.
 * @param {{ id: number, seat: number }} talk
 * @param {number} t Clock seconds.
 * @returns {number} 0 to 1.
 */
export function laughAt({ id, seat }, t) {
  const { every, share, long, after } = LAUGH,
    u = t / every + fraction(id * 0.271),
    slot = Math.floor(u),
    since = (u - slot) * every - after * seat;
  return drawOf(slot, id + 5.3) < share ? sstep(0, 0.35, since) * sstep(long, long * 0.55, since) : 0;
}

// Talking and listening: which way they look, how they nod, what their hand says and when they laugh. The hand and the back are set here, the head by
// whoever asks. One record for all, written over by the next call.
function talkOver(body, person, t, share, handsFree) {
  const { talk, ph: phase } = person,
    { chest, head } = body,
    said = silentAt(t, phase),
    { speaking, stroke, hand } = speechAt(person, t),
    { slot, since, share: gone, spoken } = _beat,
    struck = IDLE.ready + IDLE.stroke,
    laughs = talk ? laughAt(talk, t) * share : 0;
  said.speaking = speaking * share;
  said.hand = hand;
  // a listener nods now and then; a speaker nods on the stress
  if (spoken) said.nod = sstep(IDLE.ready, struck, since) * sstep(struck + 0.4, struck, since);
  else if (drawOf(slot, phase * 4.1) < 0.4) said.nod = Math.max(0, Math.sin(gone * Math.PI * 2));
  // a talker looks mostly at those they talk with
  said.turn = talk ? 0.2 * said.turn + talkGlance(talk, t, phase) : 0.35 * said.turn;
  chest.rotation.x += IDLE.lean * share * (0.5 + said.speaking);
  if (laughs > 0) {
    chest.rotation.x += laughs * (LAUGH.back + LAUGH.shakes * Math.sin(t * LAUGH.pace + phase));
    head.rotation.x += laughs * LAUGH.head;
  }
  if (said.speaking > 0 && handsFree) {
    const [ready, down] = GESTURES[Math.floor(drawOf(slot, phase * 5.7) * GESTURES.length)];
    for (let j = 0; j < TURNS; j++) _q[j] = lerp(ready[j] ?? 0, down[j] ?? 0, stroke);
    setArm(hand ? body.right : body.left, _q, said.speaking);
  }
  return said;
}

/**
 * Talking as one sits or lies: over the pose of whoever rests, the head turned to who speaks, a hand that speaks, a nod, a laugh.
 *
 * @param {import('../../geometry/bodies/skeleton.js').Body} body As it rests.
 * @param {{ ph: number, talk?: object }} person The figure.
 * @param {number} t Clock seconds.
 * @param {boolean} handsFree Whether a hand is free to speak with.
 * @param {number} [share=1] How far they are into it, 0 to 1.
 */
export function talkResting(body, person, t, handsFree, share = 1) {
  const { turn, nod } = talkOver(body, person, t, share, handsFree),
    { rotation } = body.head;
  rotation.y = lerp(rotation.y, turn, share);
  rotation.x += IDLE.nod * nod * share;
}

/**
 * Lays the life of standing about over a stance the crowd poser has set: the free leg eased, the hips and shoulders tilted
 * against each other, the hands in their habit or speaking, the head glancing or nodding.
 *
 * @param {import('../../geometry/bodies/skeleton.js').Body} body Posed as it stands (body-walk.js). Its `root` is shifted and all it carries turned.
 * @param {{ ph: number, talk?: object }} person The figure.
 * @param {object} now
 * @param {number} now.t Clock seconds.
 * @param {number} now.idle How much they stand at ease, 0 (walking) to 1 (standing).
 * @param {number} [now.rests=1] How far over onto one leg they rest, times what people do on the whole.
 * @param {boolean} now.talking Whether they are talking.
 * @param {boolean} now.handsFree Whether the hands are free (not carrying).
 * @param {boolean} [now.holds=false] Whether one hand holds something of its own (motion/crowds/held-things.js): the other then hangs where both would be clasped or folded.
 * @param {{ laden?: boolean, habits?: (number[] | null)[][] }} [now.look] Of their look: whether something is on their back, behind which no hands are
 *   clasped, and the habits that keep clear of their body.
 */
export function idleLife(body, person, now) {
  const { t, idle, rests = 1, talking, handsFree, holds = false } = now,
    { laden = false, habits = HABITS } = now.look ?? NOTHING;
  if (idle <= 0) return;
  const { root, chest, head, arms, legs } = body;
  const phase = person.ph,
    w = weightAt(t, phase) * idle * rests;
  root.rotation.z -= IDLE.hipTilt * w;
  chest.rotation.z += IDLE.chestTilt * w;
  for (const { side, thigh, shin, foot } of legs) {
    const free = Math.max(0, -side * w);
    thigh.rotation.x -= IDLE.thighEase * free;
    shin.rotation.x += IDLE.kneeEase * free;
    foot.rotation.x -= (IDLE.kneeEase - IDLE.thighEase - IDLE.heelLift) * free;
  }
  const { turn, nod, speaking, hand } = talking ? talkOver(body, person, t, idle, handsFree) : silentAt(t, phase);
  head.rotation.y = lerp(head.rotation.y, turn, idle);
  head.rotation.x += IDLE.nod * nod * idle;
  if (!handsFree) return;
  habitAt(t, phase, _habit);
  for (let i = 0; i < 2; i++) {
    if (holds && WITH_BOTH.has(_habit[i])) _habit[i] = HABIT.hanging;
    if (laden && _habit[i] === HABIT.behind) _habit[i] = HABIT.before;
  }
  const from = habits[_habit[0] % habits.length],
    to = habits[_habit[1] % habits.length],
    k = _habit[2];
  for (const arm of arms) {
    if (arm.phase) continue; // (a lower pair hangs: two pairs are not folded in one place)
    const i = arm === body.right ? 1 : 0,
      a = from[i],
      c = to[i];
    if (i === hand && speaking > 0) continue;
    // ease out of the last habit and into the next; a hanging arm is the stance's own
    if (a && c) {
      for (let j = 0; j < TURNS; j++) _q[j] = lerp(a[j] ?? 0, c[j] ?? 0, k);
      setArm(arm, _q, idle * (1 - speaking));
    } else if (a || c) setArm(arm, a || c, idle * (1 - speaking) * (a ? 1 - k : k));
  }
}
