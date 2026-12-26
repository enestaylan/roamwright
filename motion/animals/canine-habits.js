/**
 * What a canine does by itself when it stands and nothing holds it (animal-canine-bearing.js poses it): it looks about, noses at the ground, pants,
 * shakes itself from the ears back; and one at its ease sits down for a while, scratches itself behind the ear with a hind foot, or stretches and yawns.
 *
 * @level part
 * @module
 */

import { TAU, sstep } from '../../math/numbers/scalar.js';
import { drawHabit, shareSums } from './habit-draw.js';

// each habit: how long it lasts, how often it is the one, and whether only an animal at its ease does it
const HABITS = [
  { kind: 'look', lasts: 3.6, share: 0.3 },
  { kind: 'sniff', lasts: 4.6, share: 0.24 },
  { kind: 'pant', lasts: 5.5, share: 0.14 },
  { kind: 'shake', lasts: 1.7, share: 0.12 },
  { kind: 'sit', lasts: 7.2, share: 0.16, eased: true },
  { kind: 'scratch', lasts: 6, share: 0.12, eased: true },
  { kind: 'stretch', lasts: 3.4, share: 0.1, eased: true },
];
const ROUND = { habits: HABITS, every: 7.5, spread: 5, whole: shareSums(HABITS) },
  SHAKES = 4.6, // times a second it rolls from side to side as it shakes,
  SCRATCHES = 5.2; // and its hind foot goes as it scratches

/**
 * @typedef {object} CanineHabit One record, written again at each call.
 * @property {string | null} kind
 * @property {number} on How far it is into it, 0 to 1 and back.
 * @property {number} beat What goes back and forth in it, -1 to 1: the roll of a shake, the nose of a sniff, the foot of a scratch.
 * @property {number} lift 0 to 1: how far the hind foot is up at the ear, once it has sat down to scratch.
 * @property {number} side Which side it turns to, -1 or 1.
 */
const habit = { kind: null, on: 0, beat: 0, lift: 0, side: 1 };

// Some quick strokes together and a pause between them.
const scratch = time => Math.sin(time * TAU * SCRATCHES) * sstep(-0.5, -0.1, Math.sin(time * 3.1));

/**
 * @param {number} seed The animal's own, 0 to 1.
 * @param {number} t Seconds of the clock.
 * @param {boolean} eased Whether it is at its ease.
 * @returns {CanineHabit}
 */
function canineHabit(seed, t, eased) {
  const { act, time, side } = drawHabit(ROUND, seed, t, eased);
  const quick = act.kind === 'shake' ? 0.25 : 0.7;
  habit.kind = time < act.lasts ? act.kind : null;
  habit.on = sstep(0, quick, time) * sstep(act.lasts, act.lasts - quick, time);
  habit.side = side;
  habit.lift = act.kind === 'scratch' ? sstep(1, 1.6, time) * sstep(act.lasts - 0.8, act.lasts - 1.4, time) : 0;
  habit.beat =
    act.kind === 'shake'
      ? Math.sin(time * TAU * SHAKES)
      : act.kind === 'scratch'
        ? scratch(time)
        : Math.sin(time * TAU * 1.3) * Math.sin(time * 1.9);
  return habit;
}

export { canineHabit };
