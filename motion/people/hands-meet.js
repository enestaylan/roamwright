/**
 * Two hands of one person that lie on one another, as clasped before the belt or behind the back, or each on the other arm: how far the one
 * goes for them to touch and not to pass into each other. A hand is told by balls here, in its flesh from the wrist to the fingers' ends, as
 * it hangs slack.
 *
 * ```js
 * const arm = side => ({ side, elbow: [0.3 * side, 1.1, 0], wrist: [0.05 * side, 1, 0.2], hand: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], large: 1 });
 * const over = outerHand([arm(-1), arm(1)], false); // 1: the right hand lies on the left
 * ```
 *
 * @level part
 * @need hands clasped before the belt or behind the back that touch and do not go into each other
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';
import { FOREARM, UPPER_ARM } from '../../geometry/bodies/figure-bones.js';
import { handOf, slackPose } from './figure-fingers.js';
import { FINGERS, chainOf } from '../../geometry/people/hand-bones.js';

const WRIST = -(UPPER_ARM + FOREARM),
  THUMB_CHAIN = FINGERS.usual,
  // balls from the knuckles to the wrist: how far on, how thick at either end, how much closer they lie there, and where that is
  PALM = { shares: [0, 0.2, 0.4, 0.6, 0.8, 1, 1.2], thick: [0.0128, 0.0175], narrows: 0.62, foot: [0.001, -0.655] },
  FINGER = [0.0098, 0.0072], // how thick a finger is at its root and its end,
  THUMB = [0.0158, 0.009], // and the thumb, with its ball
  HALVES = [0.25, 0.5, 0.75, 1], // where along a finger's bone its balls lie
  BROAD = 0.005, // metres of room beyond that: a broad hand is thicker, and no two people's fingers hang alike,
  TOUCH = 0.0005, // metres they may be off touching,
  TURNS = 60, // which they come to in as many small moves at the most,
  EASED = 0.7, // each of so much of what is still missing;
  RUN = 6, // numbers told of a run of balls (`boundsOf`)
  HAIR = 1e-9, // metres that no reckoning is off by
  NEARER = 0.03; // metres two hands are brought together at most: any farther apart are not meant to meet

let balls = null;
const handRuns = []; // where in them each half of the palm along a finger and each bone of one begins
// The balls of a slack right hand, in the frame of its bone: [x, y, z, how thick] one after the other.
function handBalls() {
  if (balls) return balls;
  const hand = handOf(),
    pose = slackPose(hand, 0.5),
    out = [],
    ball = ([u, v, z], thick) => out.push(-u, v - WRIST, z, thick);
  for (let chain = 0; chain <= THUMB_CHAIN; chain++) {
    const { first, bones } = chainOf(hand, chain),
      at = [...hand.root[chain]];
    if (chain < THUMB_CHAIN)
      for (const [n, share] of PALM.shares.entries()) {
        if (n % 4 === 0) handRuns.push(out.length);
        ball(
          [lerp(at[0], PALM.foot[0], share), lerp(at[1], PALM.foot[1], share), at[2] * lerp(1, PALM.narrows, share)],
          lerp(...PALM.thick, share),
        );
      }
    for (let i = first; i < first + bones; i++) {
      const way = pose.way.subarray(i * 3, i * 3 + 3);
      handRuns.push(out.length);
      for (const share of HALVES)
        ball(
          at.map((v, k) => v + way[k] * hand.length[i] * share),
          lerp(...(chain < THUMB_CHAIN ? FINGER : THUMB), (i - first + share) / bones),
        );
      for (let k = 0; k < 3; k++) at[k] += way[k] * hand.length[i];
    }
  }
  return (balls = out);
}

// Those balls where a hand is, as large as it is, and its forearm's, as thick as it is dressed.
function placed({ side, elbow, wrist, hand, large }, forearm = []) {
  const own = handBalls(),
    out = new Float64Array(own.length + forearm.length * 4);
  for (let i = 0; i < own.length; i += 4) {
    const [x, y, z] = [side * own[i] * large, own[i + 1] * large, own[i + 2] * large];
    for (let k = 0; k < 3; k++) out[i + k] = wrist[k] + hand[0][k] * x + hand[1][k] * y + hand[2][k] * z;
    out[i + 3] = own[i + 3] * large;
  }
  forearm.forEach(([share, thick], n) => out.set([...elbow.map((v, k) => lerp(v, wrist[k], share)), thick], own.length + n * 4));
  return { balls: out, runs: boundsOf(out, forearm.length ? [...handRuns, own.length] : handRuns) };
}

// The runs of balls that lie together, each in a ball of its own: [x, y, z, how far its own reach, the first of them, the one after the last].
function boundsOf(list, starts) {
  const out = new Float64Array(starts.length * RUN);
  starts.forEach((from, n) => {
    const to = starts[n + 1] ?? list.length,
      at = n * RUN;
    for (let i = from; i < to; i += 4) for (let k = 0; k < 3; k++) out[at + k] += (list[i + k] * 4) / (to - from);
    for (let i = from; i < to; i += 4)
      out[at + 3] = Math.max(
        out[at + 3],
        Math.hypot(list[i] - out[at], list[i + 1] - out[at + 1], list[i + 2] - out[at + 2]) + list[i + 3],
      );
    [out[at + 4], out[at + 5]] = [from, to];
  });
  return out;
}

// Where the one is deepest in the other, moved by `by`: `deep` metres (less than 0: how far apart they are), and the way out of it. As a hand moves
// little from one time to the next, the two that were deepest are asked first (`out.one`, `out.two`): whatever lies farther apart is passed over,
// whole runs of balls at once.
function deepest({ balls: one, runs: ones }, { balls: other, runs: others }, [bx, by, bz], out) {
  const { one: i0 = 0, two: k0 = 0 } = out,
    apart = Math.hypot(other[k0] + bx - one[i0], other[k0 + 1] + by - one[i0 + 1], other[k0 + 2] + bz - one[i0 + 2]);
  let deep = one[i0 + 3] + other[k0 + 3] + BROAD - apart - HAIR, // a hair less than those two: they are asked again in their turn
    [atOne, atOther] = [i0, k0];
  for (let r = 0; r < ones.length; r += RUN)
    for (let q = 0; q < others.length; q += RUN) {
      const near = ones[r + 3] + others[q + 3] + BROAD + HAIR - deep, // any farther apart than this are less deep
        dx = others[q] + bx - ones[r],
        dy = others[q + 1] + by - ones[r + 1],
        dz = others[q + 2] + bz - ones[r + 2];
      if (near < 0 || dx * dx + dy * dy + dz * dz > near * near) continue;
      for (let i = ones[r + 4]; i < ones[r + 5]; i += 4)
        for (let k = others[q + 4]; k < others[q + 5]; k += 4) {
          const x = other[k] + bx - one[i],
            y = other[k + 1] + by - one[i + 1],
            z = other[k + 2] + bz - one[i + 2],
            its = one[i + 3] + other[k + 3] + BROAD - Math.sqrt(x * x + y * y + z * z);
          // (of two as deep the first counts, in whichever order they are asked)
          if (its < deep || (its === deep && (i > atOne || (i === atOne && k > atOther)))) continue;
          deep = its;
          atOne = i;
          atOther = k;
        }
    }
  const [x, y, z] = [other[atOther] + bx - one[atOne], other[atOther + 1] + by - one[atOne + 1], other[atOther + 2] + bz - one[atOne + 2]];
  return Object.assign(out, { deep, x, y, z, far: Math.sqrt(x * x + y * y + z * z), one: atOne, two: atOther });
}

/**
 * @typedef {object} HeldArm An arm that holds its hand somewhere.
 * @property {number} side -1 for the left, 1 for the right.
 * @property {number[]} elbow
 * @property {number[]} wrist
 * @property {number[][]} hand The columns of the hand's turn.
 * @property {number} large How much larger than a man's of common build the hand is.
 */

/**
 * Which of two hands lies over the other: before the body the right one, as in crowd-idle.js's HABITS; behind it the one farther off.
 * @param {HeldArm[]} arms The left and the right.
 * @param {boolean} behind Whether they are behind the back.
 * @returns {number} Its number.
 */
export function outerHand([left, right], behind) {
  const middle = ({ wrist, hand }) => wrist[2] - 0.09 * hand[1][2];
  return !behind || middle(right) <= middle(left) ? 1 : 0;
}

/**
 * How far a hand goes to lie on the other arm: the shortest way out of it, never toward the body.
 *
 * @param {HeldArm} moves The arm whose hand it is.
 * @param {HeldArm} stays The other.
 * @param {number[][]} forearm How thick that one is as it is dressed: [how far on from the elbow, metres] for each place asked.
 * @param {boolean} behind Whether they are behind the back.
 * @param {boolean} [along=false] Whether it goes along the body alone, down or aside, and not off it: a hand under the other forearm.
 * @returns {number[] | null} The way; null for a hand that is too far off to be meant to lie there.
 */
export function wayOnto(moves, stays, forearm, behind, along = false) {
  const away = behind ? -1 : 1,
    outer = placed(moves),
    inner = placed(stays, forearm),
    by = [0, 0, 0],
    at = deepest(inner, outer, by, {});
  if (at.deep < -NEARER) return null;
  for (let turn = 0; turn < TURNS && Math.abs(at.deep) > TOUCH; turn++) {
    const share = (at.deep * EASED) / (at.far || 1);
    by[0] += at.x * share;
    by[1] += at.y * share;
    // (where the way out would lead into the body, it leads away from it)
    const aside = by[2] + at.z * share + (at.deep > 0 && at.z * away < 0 ? at.deep * away : 0);
    by[2] = along ? 0 : away * Math.max(0, aside * away);
    deepest(inner, outer, by, at);
  }
  return by;
}
