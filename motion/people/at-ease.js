/**
 * What the hands of someone who stands about do. Nobody lets both arms hang for long: now and then a hand goes to the belt, the
 * two are clasped before it or behind the back, the arms are folded, and after a while they hang again. When, for how long and
 * which is the person's own, and drawn for each time anew, so no two do it together and nothing comes round.
 *
 * Someone a scene has placed does only what stays close to the body and is out of nobody's way, and only with empty hands.
 *
 * @level part
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { HABIT, HABITS } from './crowd-idle.js';
import { FIGURE_POSES, POSE_OUT_L } from '../bodies/figure-pose-table.js';
import { FL, FR, HL, HR, LA, LY, LZ, NOD, RA, RY, RZ, TL, TR, WL, WR } from './gesture-parts.js';

const { hanging, behind, folded, atBelt, before } = HABIT,
  TO_CHIN = [-0.54, -0.86, 0.31, -2.46, 0, 0, 0]; // a hand at the chin, which only a cast does
// Each: the arms, the left one's habit and the right one's, or a row of their own; the nod with it, and how often it is taken against the others
// by one alone and by one in a scene.
const HABITS_AT_EASE = [
  { arms: [hanging, atBelt], nod: 0, alone: 3, scene: 3 },
  { arms: [before, before], nod: 0, alone: 3, scene: 4 },
  { arms: [behind, behind], nod: -0.03, alone: 3, scene: 3, behind: true },
  { arms: [folded, folded], nod: 0, alone: 2, scene: 0 },
  { arms: [atBelt, atBelt], nod: 0, alone: 1, scene: 0 },
  { arms: [hanging, TO_CHIN], nod: 0.07, alone: 1, scene: 0 },
];
const EVERY = [14, 14], // seconds from one habit to the next: the liveliest person's, and how much longer the most placid's
  HANGS = 0.22, // the share of the times that nothing comes of it
  BEGINS = 0.3, // the furthest into its time a habit begins, as a share of it,
  KEPT = [0.4, 0.3]; // and how long it is kept: from the first, up to the first and second together

/** Whether someone's hands are free for a habit: empty, held by nobody, and not in the middle of something. */
export const handsFree = a =>
  !(a.carryingProp || a.hosting || a.link || a.act || a.armed || a.shield || a.beside || (a.hold && !a.hold.stow));

// How far the elbow is bent already in an arm that does nothing, and how much more as the arm is lifted (figure-arms.js): a habit's own bend counts that in.
const SLACK = 0.14,
  LIFTED = 0.2,
  HANGS_IN = FIGURE_POSES.idle[POSE_OUT_L]; // and how far toward the body the arms of whoever stands are held already
/**
 * How far an elbow is bent in an arm that does nothing but hang, or is held forward.
 * @param {number} arm - How far forward the upper arm is held: less is further.
 * @returns {number} Radians; less is more bent.
 */
export const slackElbow = arm => -SLACK - clamp(-arm, 0, 2.4) * LIFTED;

// One arm (`side` -1 the left) as a habit has it, on this person's own body (habits-clear.js); `other`: as the other arm has it there.
function armAs(to, a, habit, side, other) {
  const rows = typeof habit === 'number' ? (a.habits ?? HABITS)[habit] : null,
    own = side > 0 !== other ? 1 : 0,
    row = rows ? (rows[own] ?? rows[1 - own]) : habit; // (a habit of one hand alone is either's)
  if (!row) return;
  const [armX, armY, armZ, bend, wrist, twist, palm] = row;
  to[side < 0 ? LA : RA] = armX;
  to[side < 0 ? LY : RY] = side * armY;
  to[side < 0 ? LZ : RZ] = side * (armZ + HANGS_IN);
  to[side < 0 ? FL : FR] = bend - slackElbow(armX);
  to[side < 0 ? WL : WR] = wrist;
  to[side < 0 ? TL : TR] = side * twist;
  to[side < 0 ? HL : HR] = side * palm;
}
/**
 * How an arm lies in a habit of the hands on this person's own body: upper arm, elbow, out from the side, turned in, the hand's turn,
 * how far it is up to speak (0), the wrist's bend, and the forearm's turn.
 * @param {object} a - The actor.
 * @param {number} habit - A number of `HABIT`.
 * @param {boolean} right - Which arm.
 * @param {number[]} out - Written to.
 * @returns {number[]} `out`; all 0 for an arm that hangs.
 */
export function restOf(a, habit, right, out) {
  const row = (a.habits ?? HABITS)[habit][right ? 1 : 0];
  if (!row) return out.fill(0);
  const [armX, armY, armZ, bend, wrist, twist, palm] = row;
  out[0] = armX;
  out[1] = bend - slackElbow(armX);
  out[2] = armZ + HANGS_IN;
  out[3] = armY;
  out[4] = palm;
  out[7] = twist;
  out[5] = 0;
  out[6] = wrist;
  return out;
}
/**
 * Has the arms of a gesture do what a habit of the hands has them do.
 * @param {Float32Array} to - The gesture being made, in gesture-parts.js's places.
 * @param {object} a - The actor: `habits`, the rows cleared of its own body, if it has them.
 * @param {number | number[]} left - A number of `HABIT`, or a row as crowd-idle.js has them.
 * @param {number | number[]} right
 * @param {boolean} [swapped=false] - Each arm does what the other one does in the table.
 */
export function armsAs(to, a, left, right, swapped = false) {
  armAs(to, a, left, -1, swapped);
  armAs(to, a, right, 1, swapped);
}

/**
 * Sets the arms of someone at ease to what they do with them at time t, if anything.
 * @param {Float32Array} to - The gesture being made, in gesture-parts.js's places.
 * @param {object} a - The actor: `seed`, `inScene`, `cloak` and what says its hands are taken.
 * @param {number} t - Clock seconds.
 * @param {{turn: number, habit: object|null, from: number, until: number}} draws - What the actor keeps of its last draw.
 * @param {function(number, number): number} hash - The world's hash, in [0, 1).
 */
export function restHands(to, a, t, draws, hash) {
  if (!handsFree(a)) return;
  const u = t / (EVERY[0] + EVERY[1] * a.seed) + a.seed * 5,
    n = Math.floor(u),
    turn = a.inScene ? -1 - n : n; // a scene draws its own, whatever went before it
  if (draws.turn !== turn) {
    draws.turn = turn;
    draws.from = BEGINS * hash(n, a.seed * 37);
    draws.until = draws.from + KEPT[0] + KEPT[1] * hash(n, a.seed * 43);
    draws.habit = hash(n, a.seed * 53) < HANGS ? null : takes(a, hash(n, a.seed * 71));
  }
  const { habit } = draws;
  if (!habit || u - n < draws.from || u - n > draws.until) return;
  // half of us use the one hand by itself, half the other
  const swapped = a.seed * 13.7 - Math.floor(a.seed * 13.7) >= 0.5;
  armsAs(to, a, habit.arms[swapped ? 1 : 0], habit.arms[swapped ? 0 : 1], swapped);
  to[NOD] = habit.nod;
}
// The habit a share `pick` of all the chances falls on, for this person where they are.
function takes(a, pick) {
  const chance = h => (h.behind && ((a.inScene && a.cloak) || a.sheaths?.kind === 'back') ? 0 : a.inScene ? h.scene : h.alone); // hands go behind a back, not into a cloak or a weapon slung there
  let left = 0;
  for (const h of HABITS_AT_EASE) left += chance(h);
  left *= pick;
  for (const h of HABITS_AT_EASE) if ((left -= chance(h)) < 0) return h;
  return null;
}
