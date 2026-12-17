/**
 * The life of a crowd's people while they stand about: nobody idle stands like a post. Each holds their weight on one leg and
 * shifts it to the other every few seconds, the free knee eased; keeps their hands as people do (hanging, clasped behind,
 * folded, a hand on the hip, clasped before them) and changes that now and then; and looks about, holding each glance a moment.
 * One who talks takes turns: a beat spoken with a hand raised and turned, a nod, a lean in, then a beat listening.
 *
 * Everything is drawn from the figure's own phase `ph` and the clock, so the same person does the same at the same hour on every
 * visit, and nothing is kept between frames. Angles are radians on the crowd rig (`crowd-pose.js`): an arm's x raises it forward
 * when negative, its z swings it out from the side by `s` (-1 for the arm and leg at -x, 1 for those at +x); a forearm's x bends
 * the elbow when negative; a thigh's x swings the leg forward when negative and a shin's bends the knee when positive.
 * @module
 */

import { lerp, sstep } from '../math/scalar.js';

/** Roles whose people stand about at ease: those waiting and those talking. */
export const IDLE_ROLES = Object.freeze(['talk', 'wait']);

/** The weight's shift, the habits' and glances' spans, and talk's beats (metres, radians and seconds). */
export const IDLE = Object.freeze({
  hipShift: 0.032, // how far the hips go over the leg that bears the weight
  hipTilt: 0.045, // the free side's hip drops
  chestTilt: 0.05, // and the shoulders lean back against it
  weightHold: [6, 7], // seconds a weight is held on one leg: from the first, up to the first and second together
  kneeEase: 0.26, // the free knee's bend, its thigh forward and its heel's lift
  thighEase: 0.1,
  heelLift: 0.12,
  habitHold: [16, 18], // seconds a habit of the hands is kept
  habitTurn: 1.3, // seconds to change from one to the next
  glanceHold: [2.4, 3.2],
  glanceTurn: 0.45,
  glanceReach: 0.62, // the farthest a glance turns the head from where the body faces
  beat: [2.1, 1.4], // a spoken beat's length: from the first, up to the first and second together
  speaks: 0.42, // the share of a talker's beats they speak
  nod: 0.11,
  lean: 0.035,
});

// A habit of the hands, for each arm: [upper arm x, upper arm y, upper arm z out, forearm x, wrist x]; the y and z of the arm at
// -x are mirrored. `null` keeps the arm as the stance put it, hanging.
const HANG = null;
const HABITS = [
  [HANG, HANG], // hands hanging at the sides
  [
    [0.5, -0.5, 0, -0.7, 0.1],
    [0.5, -0.5, 0, -0.7, 0.1],
  ], // clasped behind the back
  [
    [-0.32, -0.62, -0.12, -1.75, 0],
    [-0.38, -0.66, -0.1, -1.68, 0],
  ], // arms folded
  [HANG, [0.3, -0.8, 0.7, -1.6, 0.2]], // a hand at the belt, elbow out
  [
    [-0.16, -0.48, -0.12, -1.02, -0.1],
    [-0.16, -0.48, -0.12, -1.02, -0.1],
  ], // hands clasped before the belt
];
// The hand that speaks: [upper arm x, y, z out, forearm x, wrist x], a gesture held through a spoken beat, and the swell's reach.
const GESTURES = [
  [-0.34, 0.2, 0.18, -1.24, -0.35], // a hand turned up, offered
  [-0.52, 0.32, 0.1, -1.0, -0.15], // a hand forward, making a point
  [-0.22, 0.12, 0.34, -1.4, -0.45], // a hand out to the side, an open shrug
];

const frac = v => v - Math.floor(v);
// A number in [0, 1) for a slot and a person, the same each time it is asked.
const pick = (slot, seed) => frac(Math.sin(slot * 12.9898 + seed * 78.233) * 43758.5453);

/** Whether someone with this focus stands about at ease; a walker halted on their way (`halted`) does too, unless busy. */
export function standsIdle(focus, halted) {
  return focus === 'talk' || focus === 'wait' || (halted && (focus === undefined || focus === 'walk'));
}

/**
 * Where their weight is at clock t: -1 on the leg at -x, 1 on the leg at +x, held for some seconds and shifted over about one.
 * @param {number} t Clock seconds.
 * @param {number} ph The figure's phase.
 * @returns {number}
 */
export function weightAt(t, ph) {
  const hold = IDLE.weightHold[0] + IDLE.weightHold[1] * frac(ph * 0.618),
    w = Math.sin(Math.PI * (t / hold + ph * 0.37)) * 2.6;
  return w > 1 ? 1 : w < -1 ? -1 : w;
}

/**
 * The habit of the hands at clock t, as two habit indices and the share of the second (eased): `into` is filled
 * with [from, to, share].
 */
export function habitAt(t, ph, into) {
  const hold = IDLE.habitHold[0] + IDLE.habitHold[1] * frac(ph * 0.43),
    u = t / hold + ph * 0.71,
    slot = Math.floor(u),
    seed = ph * 3.17,
    now = Math.floor(pick(slot, seed) * HABITS.length),
    was = Math.floor(pick(slot - 1, seed) * HABITS.length);
  into[0] = was;
  into[1] = now;
  into[2] = sstep(0, IDLE.habitTurn, (u - slot) * hold);
  return into;
}

// The head's turn from a glance held at clock t: where the last glance went eased into the next.
function glanceAt(t, ph) {
  const hold = IDLE.glanceHold[0] + IDLE.glanceHold[1] * frac(ph * 0.29),
    u = t / hold + ph * 0.53,
    slot = Math.floor(u),
    seed = ph * 1.91,
    to = (pick(slot, seed) - 0.5) * 2 * IDLE.glanceReach * (pick(slot, seed + 5) < 0.35 ? 0.15 : 1),
    from = (pick(slot - 1, seed) - 0.5) * 2 * IDLE.glanceReach * (pick(slot - 1, seed + 5) < 0.35 ? 0.15 : 1);
  return lerp(from, to, sstep(0, IDLE.glanceTurn, (u - slot) * hold));
}

// scratch for a habit's index and share, and an arm's eased angles
const _habit = [0, 0, 0],
  _q = [0, 0, 0, 0, 0];

function setArm(arm, fore, wrist, s, q, k) {
  arm.rotation.x = lerp(arm.rotation.x, q[0], k);
  arm.rotation.y = lerp(arm.rotation.y, s * q[1], k);
  arm.rotation.z = lerp(arm.rotation.z, s * q[2], k);
  fore.rotation.x = lerp(fore.rotation.x, q[3], k);
  wrist.rotation.x = lerp(wrist.rotation.x, q[4], k);
}

/**
 * The legs' share of standing about, before the legs are set: how far the hips go aside (metres, figure units) over the
 * bearing leg. The caller adds it to the hips' sway, which the legs' planting follows.
 * @param {number} t Clock seconds.
 * @param {number} ph The figure's phase.
 * @param {number} idle How much they stand at ease, 0 to 1.
 */
export function idleSway(t, ph, idle) {
  return idle > 0 ? IDLE.hipShift * weightAt(t, ph) * idle : 0;
}

/**
 * Lays the life of standing about over a stance the crowd poser has set: the free leg eased, the hips and shoulders tilted
 * against each other, the hands in their habit or speaking, the head glancing or nodding.
 *
 * @param {object[]} b The crowd rig's bones (`crowd-pose.js`), posed for standing.
 * @param {object} head The head bone.
 * @param {number} chest The chest bone's index.
 * @param {{ ph: number }} g The figure.
 * @param {number} t Clock seconds.
 * @param {number} idle How much they stand at ease, 0 (walking) to 1 (standing).
 * @param {boolean} talking Whether they are talking.
 * @param {boolean} handsFree Whether the hands are free (not carrying).
 */
export function idleLife(b, head, chest, g, t, idle, talking, handsFree) {
  if (idle <= 0) return;
  const ph = g.ph,
    w = weightAt(t, ph) * idle;
  b[0].rotation.z -= IDLE.hipTilt * w;
  b[chest].rotation.z += IDLE.chestTilt * w;
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1,
      free = Math.max(0, -s * w);
    b[6 + i * 2].rotation.x -= IDLE.thighEase * free;
    b[7 + i * 2].rotation.x += IDLE.kneeEase * free;
    b[15 + i].rotation.x -= (IDLE.kneeEase - IDLE.thighEase - IDLE.heelLift) * free;
  }
  let turn = glanceAt(t, ph),
    nod = 0,
    speaking = 0,
    hand = -1;
  if (talking) {
    const beat = IDLE.beat[0] + IDLE.beat[1] * frac(ph * 0.83),
      u = t / beat + ph * 0.61,
      slot = Math.floor(u),
      f = u - slot,
      spoken = pick(slot, ph * 2.3) < IDLE.speaks;
    speaking = spoken ? sstep(0, 0.22, f) * sstep(0, 0.3, 1 - f) * idle : 0;
    // a listener nods now and then; a speaker nods on the stress
    nod = spoken ? Math.sin(f * Math.PI * 3) * 0.6 : pick(slot, ph * 4.1) < 0.4 ? Math.max(0, Math.sin(f * Math.PI * 2)) : 0;
    hand = pick(Math.floor(ph * 7), 0.5) < 0.72 ? 1 : 0;
    turn *= 0.35; // a talker looks mostly at those they talk with
    b[chest].rotation.x += IDLE.lean * idle * (0.5 + speaking);
    if (speaking > 0 && handsFree) {
      const q = GESTURES[Math.floor(pick(slot, ph * 5.7) * GESTURES.length)],
        k = speaking * (0.85 + 0.15 * Math.sin(f * Math.PI * 4));
      setArm(b[2 + hand * 2], b[3 + hand * 2], b[13 + hand], hand ? 1 : -1, q, k);
    }
  }
  head.rotation.y = lerp(head.rotation.y, turn, idle);
  head.rotation.x += IDLE.nod * nod * idle;
  if (!handsFree) return;
  habitAt(t, ph, _habit);
  const from = HABITS[_habit[0]],
    to = HABITS[_habit[1]],
    k = _habit[2];
  for (let i = 0; i < 2; i++) {
    if (i === hand && speaking > 0) continue;
    const s = i ? 1 : -1,
      a = from[i],
      c = to[i],
      arm = b[2 + i * 2],
      fore = b[3 + i * 2],
      wrist = b[13 + i];
    // ease out of the last habit and into the next; a hanging arm is the stance's own
    if (a && c) {
      for (let j = 0; j < 5; j++) _q[j] = lerp(a[j], c[j], k);
      setArm(arm, fore, wrist, s, _q, idle * (1 - speaking));
    } else if (a || c) setArm(arm, fore, wrist, s, a || c, idle * (1 - speaking) * (a ? 1 - k : k));
  }
}
