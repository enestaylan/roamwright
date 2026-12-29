/**
 * The nods of someone listening. People who listen nod some twelve times a minute, each nod a second or two long: half of them
 * go down and up once, a third twice and the rest three times or more, each time less far; one in four begins with the head going
 * up; and from its highest to its lowest a nod is 0.07 radians (arXiv 2607.12329, nods of listeners in talk between two).
 *
 * Worked out from the clock and the person alone: nothing is kept between frames, and no two people nod together.
 *
 * ```js
 * const down = nodAt(seconds, 0.4); // radians
 * ```
 *
 * @level part
 * @need somebody who nods now and then while another talks
 * @module
 */
import { drawOf } from '../bodies/wander.js';

const EVERY = 60 / 11.9, // seconds
  LASTS = [1.3, 1], // seconds a nod takes: from the first, up to the first and second together
  RANGE = [0.045, 0.05], // radians from its highest to its lowest, in the same way
  ONCE = 0.51, // the shares that go down and up once, and once or twice
  TWICE = 0.84,
  FROM_ABOVE = 0.24, // the share that begin with the head going up, by so much of their range
  UP_FIRST = 0.35,
  LESS = 0.6; // how much less far a nod's last turn goes than its first

/**
 * How far the head of someone listening is nodded down (radians, up is less) at time t.
 * @param {number} t - Clock seconds.
 * @param {number} seed - The person's own number.
 * @returns {number}
 */
export function nodAt(t, seed) {
  const u = t / EVERY + seed * 23.7,
    n = Math.floor(u),
    lasts = LASTS[0] + LASTS[1] * drawOf(n, seed + 1.3),
    progress = ((u - n) * EVERY - drawOf(n, seed + 2.9) * (EVERY - lasts)) / lasts;
  if (progress <= 0 || progress >= 1) return 0;
  const kind = drawOf(n, seed + 4.7),
    turns = kind < ONCE ? 1 : kind < TWICE ? 2 : 3,
    range = RANGE[0] + RANGE[1] * drawOf(n, seed + 6.1),
    s = Math.sin(Math.PI * turns * progress),
    down = range * (1 - LESS * progress * (turns > 1 ? 1 : 0)) * s * s;
  if (drawOf(n, seed + 8.3) >= FROM_ABOVE) return down;
  // up a little first, and then down
  const up = Math.sin(Math.PI * Math.min(1, progress * turns * 2));
  return (1 - UP_FIRST) * down * Math.min(1, progress * turns * 2) - UP_FIRST * range * up * up * (progress * turns < 0.5 ? 1 : 0);
}
