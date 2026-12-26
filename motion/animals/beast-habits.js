/**
 * What a cat, a bear, an ape, a rat or a boar does by itself when it stands and nothing holds it (motion/animals/beast-bearing.js poses it): each kin has its own round of habits,
 * and each animal its own time and order of them.
 *
 * @level part
 * @module
 */
import { TAU, sstep } from '../../math/numbers/scalar.js';
import { drawHabit, shareSums } from './habit-draw.js';

// each habit: how long it lasts, how often it is the one, how long it takes to come and go; `eased`: only one at its ease does it. The times are estimates
// from watching the animals.
const ROUNDS = {
  cat: {
    every: 9,
    spread: 7,
    habits: [
      { kind: 'look', lasts: 4.2, share: 0.26, quick: 0.35 },
      { kind: 'sniff', lasts: 3.6, share: 0.12, quick: 0.6 },
      { kind: 'sit', lasts: 13, share: 0.3, quick: 0.9, eased: true },
      { kind: 'wash', lasts: 12, share: 0.2, quick: 0.9, eased: true },
      { kind: 'stretch', lasts: 4, share: 0.08, quick: 0.8 },
      { kind: 'yawn', lasts: 2.8, share: 0.1, quick: 0.7 },
    ],
  },
  bear: {
    every: 8,
    spread: 6,
    habits: [
      { kind: 'wind', lasts: 5.5, share: 0.3, quick: 1 },
      { kind: 'sniff', lasts: 6.5, share: 0.34, quick: 0.9 },
      { kind: 'look', lasts: 4, share: 0.2, quick: 0.8 },
      { kind: 'shake', lasts: 1.9, share: 0.08, quick: 0.3 },
      { kind: 'yawn', lasts: 3, share: 0.08, quick: 0.8 },
    ],
  },
  ape: {
    every: 10,
    spread: 8,
    habits: [
      { kind: 'look', lasts: 4, share: 0.2, quick: 0.5 },
      { kind: 'sit', lasts: 16, share: 0.32, quick: 1 },
      { kind: 'scratch', lasts: 8, share: 0.22, quick: 0.8 },
      { kind: 'eat', lasts: 14, share: 0.2, quick: 0.8 },
      { kind: 'yawn', lasts: 3, share: 0.06, quick: 0.7 },
    ],
  },
  swine: {
    every: 9,
    spread: 6,
    habits: [
      { kind: 'sniff', lasts: 8, share: 0.55, quick: 0.8 }, // it roots
      { kind: 'look', lasts: 3.5, share: 0.25, quick: 0.5 },
      { kind: 'shake', lasts: 1.6, share: 0.2, quick: 0.3 },
    ],
  },
  rat: {
    every: 4.2,
    spread: 3.4,
    habits: [
      { kind: 'sniff', lasts: 2.6, share: 0.36, quick: 0.18 },
      { kind: 'look', lasts: 1.6, share: 0.2, quick: 0.12 },
      { kind: 'rear', lasts: 3.2, share: 0.22, quick: 0.3 },
      { kind: 'wash', lasts: 4, share: 0.22, quick: 0.3 },
    ],
  },
};
for (const round of Object.values(ROUNDS)) round.whole = shareSums(round.habits);

/** One record, written again at each call. */
const habit = { kind: null, on: 0, side: 1, time: 0 };

/**
 * @param {'cat' | 'bear' | 'rat' | 'ape' | 'swine'} kin
 * @param {number} seed The animal's own, 0 to 1.
 * @param {number} t Seconds of the clock.
 * @param {boolean} eased Whether it is at its ease.
 * @returns {{ kind: string | null, on: number, side: number, time: number }} What it is about, how far it is into it (0 to 1 and back), which side it turns to,
 *   and for how many seconds it has been.
 */
function beastHabit(kin, seed, t, eased) {
  const round = ROUNDS[kin],
    { act, time, side } = drawHabit(round, seed, t, eased),
    lasts = Math.min(act.lasts, round.every + round.spread * seed - 0.1);
  habit.kind = time < lasts ? act.kind : null;
  habit.on = sstep(0, act.quick, time) * sstep(lasts, lasts - act.quick, time);
  habit.side = side;
  habit.time = time;
  return habit;
}

/**
 * A shake that rolls from the head to the tail: `lag` seconds after the nose.
 *
 * @param {number} time Seconds since the nose began.
 */
const shakeAt = (time, lag) => Math.sin((time - lag) * TAU * 3.9);

export { beastHabit, shakeAt };
