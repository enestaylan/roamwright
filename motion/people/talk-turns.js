/**
 * How the word goes round among two to five who stand together: who speaks, for how long, to whom, what is asked of somebody and then answered by them, and what is
 * laughed at. No turn is as long as the last, whoever speaks may go on, and nothing comes round again. It is worked out from the clock and a seed alone, so it can be
 * asked for any moment and be wound back.
 *
 * ```js
 * import { createTurns } from 'roamwright/motion/people/talk-turns.js';
 *
 * const turns = createTurns(3, { seed: 0.4, shares: [2, 1, 1] }), // the first of them talks as much as the other two
 *   now = turns.at(12.5); // { speaker: 1, to: 0, voice: 1, since: 2.1, … }
 * turns.laughs(2, 12.5); // how far the third is into a laugh, 0 to 1
 * ```
 *
 * A crowd's knots, of which there are many, have a plainer one (crowd-talk.js).
 *
 * @level matter
 * @need to know who speaks, who is spoken to and who laughs in a group of people at any moment
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';
import { drawOf } from '../bodies/wander.js';

const LONG = 5.4, // seconds a turn takes, taken over many,
  LOOSE = 0.37, //   and the share of that by which each end of one comes earlier or later
  ANEW = 6, // turns after which the word goes to anybody, whoever was asked last
  ASKS = 0.4, // the share of turns that end in a question to whom they are said to
  TO_ALL = 0.4, // and of those that are said to everybody
  PAUSE = [0.15, 0.75], // seconds of silence before the next begins: the least, and how much more
  SETS_IN = 0.18, // seconds a voice takes to be there
  LAUGH = { share: 0.3, before: 0.4, long: [1.5, 1.7], after: 0.45, grows: 0.3 }; // how many turns end in one, how long before their end it begins, how long it lasts and how much later others are taken by it

/**
 * What goes on in a talk at a moment.
 * @typedef {object} TalkNow
 * @property {number} turn The number of the turn.
 * @property {number} speaker Whose it is: their place among the members.
 * @property {number} to Whom they speak to, or -1 for everybody.
 * @property {boolean} asks Whether it ends in a question to that one, who answers in the next.
 * @property {boolean} answers Whether they were asked in the turn before.
 * @property {number} since Seconds since it began.
 * @property {number} left Seconds until it ends.
 * @property {number} voice How far they are speaking, 0 in the pause at its end, to 1.
 */

/**
 * @param {number} count How many they are, two or more.
 * @param {object} [options]
 * @param {number} [options.seed=0.5] Which talk it is, 0 to 1.
 * @param {number[]} [options.shares] How much each of them says, against the others; alike without it.
 * @param {number} [options.long=5.4] Seconds a turn takes, taken over many.
 * @param {number} [options.funny=0.3] The share of turns that end in a laugh.
 * @returns {{ at: (seconds: number, out?: TalkNow) => TalkNow, laughs: (member: number, seconds: number) => number }}
 */
export function createTurns(count, { seed = 0.5, shares, long = LONG, funny = LAUGH.share } = {}) {
  const own = seed * 97.3 + 1,
    weights = Array.from({ length: count }, (_, i) => shares?.[i] ?? 1),
    all = weights.reduce((sum, weight) => sum + weight, 0),
    // the last turns that were asked for: a frame asks for the same few over and over
    kept = Array.from({ length: ANEW }, () => ({ turn: NaN, speaker: 0, to: -1, asks: false, answers: false })),
    now = { turn: 0, speaker: 0, to: -1, asks: false, answers: false, since: 0, left: 0, voice: 0 };

  const beginsAt = n => long * (n + LOOSE * (2 * drawOf(n, own) - 1));
  function drawn(n) {
    let left = drawOf(n, own + 1.3) * all;
    for (let i = 0; i < count; i++) if ((left -= weights[i]) < 0) return i;
    return count - 1;
  }
  function turn(n) {
    const place = ((n % ANEW) + ANEW) % ANEW,
      one = kept[place];
    if (one.turn === n) return one;
    const before = place ? turn(n - 1) : null,
      speaker = before?.asks ? before.to : drawn(n),
      other = Math.floor(drawOf(n, own + 2.7) * (count - 1));
    one.turn = n;
    one.speaker = speaker;
    one.answers = !!before?.asks;
    one.asks = place < ANEW - 1 && drawOf(n, own + 4.9) < ASKS; // (the first of the next few is anybody's)
    one.to = !one.asks && count > 2 && drawOf(n, own + 6.1) < TO_ALL ? -1 : other + (other >= speaker ? 1 : 0);
    return one;
  }
  function numberAt(t) {
    const n = Math.floor(t / long);
    if (t < beginsAt(n)) return n - 1;
    return t >= beginsAt(n + 1) ? n + 1 : n;
  }

  return {
    at(t, out = now) {
      const n = numberAt(t),
        { speaker, to, asks, answers } = turn(n);
      out.turn = n;
      out.speaker = speaker;
      out.to = to;
      out.asks = asks;
      out.answers = answers;
      out.since = t - beginsAt(n);
      out.left = beginsAt(n + 1) - t;
      out.voice = sstep(0, SETS_IN, out.since) * sstep(0, SETS_IN, out.left - PAUSE[0] - PAUSE[1] * drawOf(n, own + 8.3));
      return out;
    },
    laughs(member, t) {
      let most = 0;
      const last = numberAt(t);
      for (let n = last - 1; n <= last; n++) {
        if (drawOf(n, own + 11.9) >= funny) continue;
        const since = t - beginsAt(n + 1) + LAUGH.before - LAUGH.after * drawOf(n, own + 13 + member),
          lasts = LAUGH.long[0] + LAUGH.long[1] * drawOf(n, own + 15 + member),
          // whoever said it laughs less at it than the others
          deep = (turn(n).speaker === member ? 0.55 : 1) * (0.45 + 0.55 * drawOf(n, own + 17 + member));
        most = Math.max(most, deep * sstep(0, LAUGH.grows, since) * sstep(lasts, lasts * 0.5, since));
      }
      return most;
    },
  };
}
