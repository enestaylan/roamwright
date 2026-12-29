/**
 * How a shoal goes: as one. Every fish goes the way the shoal goes, each in a place of its own in it that does not swing about as the shoal
 * turns: they turn where they are, the turn running through them from the fore side back, so none ever comes nearer another than when they
 * set out. Neighbours keep about a body's length apart, as herring and minnows do (an estimate).
 *
 * ```js
 * const shoal = createShoal({ count: 40, length: 0.2 });
 * ```
 *
 * @level whole
 * @need small fish that turn together as one shoal
 * @module
 */

import { TAU, clamp } from '../../math/numbers/scalar.js';
import { createHash } from '../../math/numbers/random.js';

const hash = createHash(41);

/**
 * A shoal that swims as one: each fish keeps its place in it, a little early or late in every turn.
 *
 * @param {object} options
 * @param {number} options.count How many fish.
 * @param {number} options.length A fish's length in metres.
 * @param {number} [options.apart=1.12] Lengths from one to the next: over 1, or one that turns across another would touch it.
 * @param {number[]} [options.shape] How the shoal is drawn out: across x, up, and along z.
 * @returns {object} `fish`, one record to each; `places`, where each keeps itself; and `reach`, the shoal's half size, metres.
 */
export function createShoal({ count, length, apart = 1.12, shape = [1, 0.5, 1.4] }) {
  // places thrown at random into an egg that grows as it fills, none nearer another than `apart`
  const places = [],
    room = (count * apart ** 3 * 0.42) / (shape[0] * shape[1] * shape[2]);
  for (let n = 0, wide = Math.cbrt(room); places.length < count; n++) {
    const a = hash(n, 1, 1) * TAU,
      up = hash(n, 2, 2) * 2 - 1,
      r = wide * Math.cbrt(hash(n, 3, 3)),
      flat = Math.sqrt(1 - up * up),
      p = [Math.cos(a) * flat * r * shape[0], up * r * shape[1], Math.sin(a) * flat * r * shape[2]];
    if (places.every(q => (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2 >= apart * apart)) places.push(p);
    wide *= 1.0004;
  }
  const reach = Math.max(...places.map(p => Math.hypot(...p))),
    here = [0, 0, 0],
    next = [0, 0, 0],
    last = [0, 0, 0],
    out = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, beat: 0, strength: 1, bend: 0, size: 1 };

  /**
   * Fish i at time t. `path(t, out)` gives the middle of the shoal; `speed` is about how fast it goes, metres a second, by which the
   * tails beat. The one object is used again.
   */
  function fish(i, t, path, speed) {
    const place = places[i],
      // word of a turn passes through the shoal at some twenty lengths a second
      late = ((place[0] * 0.6 + place[2] * 0.8 + reach) / 22) * (0.9 + 0.2 * hash(i, 4, 4)),
      when = t - Math.min(late, 0.35);
    path(t, here);
    path(when + 0.05, next);
    path(when - 0.05, last);
    const dx = next[0] - last[0],
      dy = next[1] - last[1],
      dz = next[2] - last[2],
      flat = Math.hypot(dx, dz),
      yaw = Math.atan2(dx, dz);
    path(when + 0.2, next);
    path(when + 0.1, last);
    const then = Math.atan2(next[0] - last[0], next[2] - last[2]),
      turn = Math.atan2(Math.sin(then - yaw), Math.cos(then - yaw)) / 0.15; // radians a second
    out.x = here[0] + place[0] * length;
    out.y = here[1] + place[1] * length;
    out.z = here[2] + place[2] * length;
    out.yaw = yaw + 0.05 * Math.sin(t * 1.1 + i * 2.4);
    out.pitch = -Math.atan2(dy, Math.max(flat, 1e-6)) * 0.8;
    out.roll = clamp(-turn * 0.22, -0.6, 0.6); // it leans into its turn, and its side flashes
    const beats = Math.max(1.2, (1.7 * speed) / length) * (0.92 + 0.16 * hash(i, 5, 5));
    out.beat = (t * beats + hash(i, 6, 6)) * TAU;
    out.strength = 0.55 + 0.45 * Math.min(1, speed / length / 2);
    out.bend = clamp((turn * length) / Math.max(speed, length * 0.5), -1.1, 1.1);
    out.size = length * (0.9 + 0.2 * hash(i, 7, 7));
    return out;
  }
  return { fish, places, reach: reach * length };
}
