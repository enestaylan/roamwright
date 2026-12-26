/**
 * Which of its habits an animal that stands is about, and since when: its time goes in turns, and each turn draws one habit by the
 * shares they have.
 *
 * @level matter
 * @module
 */

/**
 * @typedef {object} Habit
 * @property {string} kind
 * @property {number} lasts Seconds.
 * @property {number} share How often it is the one, against the others.
 * @property {boolean} [eased] Whether only an animal at its ease does it.
 */

/** One record, written again at each call. */
const drawn = { act: null, time: 0, side: 1 };

/**
 * The shares of the habits together.
 *
 * @param {Habit[]} habits
 * @returns {number[]} Of an animal that is not at its ease, and of one that is.
 */
export const shareSums = habits =>
  [false, true].map(eased => habits.reduce((sum, habit) => sum + (habit.eased && !eased ? 0 : habit.share), 0));

/**
 * The habit of the turn an animal is in.
 *
 * @param {{ habits: Habit[], every: number, spread: number, whole: number[] }} round Its habits, the seconds of a turn, how much
 *   longer it is by the animal's seed, and the habits' `shareSums`.
 * @param {number} seed The animal's own, 0 to 1: its turns begin at a time and come in an order of their own.
 * @param {number} t Seconds of the clock.
 * @param {boolean} eased Whether it is at its ease.
 * @returns {{ act: Habit, time: number, side: number }} The habit, the seconds since its turn began, and the side it turns to, -1 or 1.
 *   The record is written again by the next call.
 */
export function drawHabit(round, seed, t, eased) {
  const every = round.every + round.spread * seed,
    clock = t + seed * 61.7, // no two animals of a herd begin together
    turn = Math.floor(clock / every),
    roll = Math.abs(Math.sin(turn * 12.9898 + seed * 78.233) * 43758.5453) % 1;
  let left = roll * round.whole[+eased],
    act = round.habits[0];
  for (const habit of round.habits) {
    if (habit.eased && !eased) continue;
    act = habit;
    left -= habit.share;
    if (left < 0) break;
  }
  drawn.act = act;
  drawn.time = clock - turn * every;
  drawn.side = Math.floor(roll * 1000) % 2 ? 1 : -1;
  return drawn;
}
