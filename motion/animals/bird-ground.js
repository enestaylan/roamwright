/**
 * What a bird does while it stands: it looks about in quick turns of the head with a stillness between them, draws its head down and rests, pecks two or three times, or draws its bill
 * through its feathers. Each bird has its own time and its own order of things.
 *
 * @level place
 * @module
 */

import { ROW } from './bird-rows.js';

const TURN = 0.13, // seconds a turn of the head takes: an estimate from filmed birds, whose heads turn in about a tenth of a second
  STROKE = 0.24, // a stroke of the bill through the feathers
  DAB = 0.16; // and a peck

/**
 * The state of a standing bird: two rows of its poses and how far it is from the first to the second.
 *
 * @param {() => number} random A number from 0 to 1.
 * @param {boolean} [ground=false] Whether it stands on the ground, where it also pecks, or on a perch.
 * @returns {object} The record {@link stand} moves on.
 */
export const standing = (random, ground = false) => ({
  from: ROW.stand,
  to: ROW.stand,
  since: 0,
  takes: TURN,
  until: random() * 3, // when it does something else
  left: 0, // strokes or pecks left
  ground,
  random,
});

function turnTo(stander, row, t, takes, stay) {
  stander.from = stander.to;
  stander.to = row;
  stander.since = t;
  stander.takes = takes;
  stander.until = t + takes + stay;
}

/**
 * Moves a standing bird on to the time t, in seconds. How far it is from its row `from` to its row `to` is then `turned(stander, t)`.
 *
 * @param {object} stander The bird's record ({@link standing}); changed.
 * @returns {void}
 */
export function stand(stander, t) {
  if (t < stander.since) stander.until = t; // the clock was set back
  if (t < stander.until) return;
  const { random } = stander;
  if (stander.left > 0) {
    stander.left--;
    // to and fro between the beginning and the end of a stroke
    if (stander.to >= ROW.preen)
      return turnTo(
        stander,
        stander.to % 2 === ROW.preen % 2 ? stander.to + 1 : stander.to - 1,
        t,
        STROKE * (0.8 + 0.5 * random()),
        random() * 0.1,
      );
    return turnTo(stander, stander.to === ROW.peck ? ROW.peck + 1 + (random() < 0.4 ? 1 : 0) : ROW.peck, t, DAB, random() * 0.12);
  }
  const chance = random();
  if (chance < (stander.ground ? 0.38 : 0.05)) {
    stander.left = 2 + 2 * Math.floor(random() * 3);
    turnTo(stander, ROW.peck, t, 0.34, 0.1);
  } else if (chance < (stander.ground ? 0.46 : 0.21)) {
    stander.left = 6 + Math.floor(random() * 10);
    turnTo(stander, ROW.preen + 2 * Math.floor(random() * 3), t, 0.45, 0.1);
  } else if (chance < (stander.ground ? 0.5 : 0.4)) turnTo(stander, ROW.low + Math.floor(random() * 2), t, 0.7, 2 + random() * 7);
  else {
    const row = ROW.stand + Math.floor(random() * ROW.looks);
    turnTo(stander, row, t, stander.to < ROW.low ? TURN : 0.4, 0.35 + random() * random() * 3.2);
  }
}

/**
 * How far it is from `from` to `to`, 0 to 1.
 *
 * @param {object} stander The bird's record.
 * @param {number} t The clock, seconds.
 * @returns {number} The share, eased.
 */
export function turned(stander, t) {
  const k = Math.min(1, Math.max(0, (t - stander.since) / stander.takes));
  return k * k * (3 - 2 * k);
}
