/**
 * What gathers where water falls: the mist off the places it strikes, and the boulders beside it and in its pool. Laid out by
 * `geometry/land/waterfall.js`. Plain arrays, worker-safe.
 *
 * @level part
 * @module
 */

import { clamp, lerp, TAU } from '../../math/numbers/scalar.js';

/**
 * @typedef {object} FallFoot
 * @property {{ from: number, to: number }} reach - The fall: metres along the river of its lip and its foot.
 * @property {{ at: (run: number) => { x: number, z: number, dx: number, dz: number }, length: number }} line - Reads the river's
 *   line at metres along it: the place and the way downstream.
 * @property {number} drop - How far the water falls, metres.
 * @property {number} width - How wide it lies above the lip.
 * @property {(x: number, z: number, channel: number) => number} noise - Seeded value noise, 0 to 1.
 * @property {number} channel - The fall's own first channel of it.
 * @property {number} pool - The height of the pool under it.
 */

/**
 * The puffs of mist: most where the water strikes the pool, some off the ledges it strikes on the way.
 * @param {FallFoot & { landings: number[], slides: number }} fall - With `landings`, where water struck rock: rows of x, y, z and its
 *   speed; and `slides`, how far it runs over rock all the way down, 0 to 1: then every other puff hangs at a ledge.
 * @returns {{ at: Float32Array, puff: Float32Array }} Each puff's place, and its size, force and own two numbers from 0 to 1.
 */
export function mistPuffs({ landings, reach, line, drop, width, noise, channel, pool, slides }) {
  const count = Math.round(clamp(6 + drop * 0.45 + width * 0.6, 8, 46)),
    at = new Float32Array(count * 3),
    puff = new Float32Array(count * 4),
    strikes = landings.length / 4;
  for (let i = 0; i < count; i++) {
    const pick = noise(i * 7.3, 0.5, channel + 6),
      aside = noise(i * 5.1, 8.5, channel + 7),
      own = noise(i * 3.7, 4.5, channel + 8);
    if (i % (slides > 0.5 ? 2 : 4) === 1 && strikes) {
      const k = Math.min(strikes - 1, Math.floor(pick * strikes)) * 4;
      at.set([landings[k], landings[k + 1], landings[k + 2]], i * 3);
      puff.set([clamp(0.8 + landings[k + 3] * 0.14, 1, 4), clamp(landings[k + 3] / 14, 0.25, 0.8), aside, own], i * 4);
      continue;
    }
    const p = line.at(reach.to + (pick - 0.55) * Math.min(width, 9)),
      side = (aside - 0.5) * width * 1.5;
    at.set([p.x - p.dz * side, pool, p.z + p.dx * side], i * 3);
    puff.set([clamp(1 + drop * 0.075, 1.2, 9) * lerp(0.6, 1.3, own), clamp(0.3 + drop / 60, 0.3, 1), aside, own], i * 4);
  }
  return { at, puff };
}

/**
 * The boulders: wedged along its edges, a few in the lip that part the water, and those that lie in the pool under it.
 * @param {FallFoot & { ground: (x: number, z: number) => number, parting: { x: number, z: number, size: number }[] }} fall - With
 *   `ground`, the rock's height at a place, and the rocks `parting` the water on its way down: each stands out of the wall.
 * @returns {number[]} Rows of `geometry/land/stream-banks.js`.
 */
export function fallStones({ line, reach, drop, width, ground, noise, channel, pool, parting }) {
  const stones = [],
    run = reach.to - reach.from,
    count = Math.round(clamp(8 + drop * 0.5 + width * 0.5, 10, 70));
  for (let i = 0; i < count; i++) {
    const pick = noise(i * 3.1, 1.5, channel + 9),
      aside = noise(i * 4.7, 6.5, channel + 10),
      own = noise(i * 6.9, 2.5, channel + 11),
      kind = i % 5, // two in five along the edges, two at the foot, one at the lip
      hand = i % 2 ? 1 : -1,
      along =
        kind < 2
          ? lerp(-2, run + 1, pick)
          : kind < 4
            ? run + lerp(-0.15, 0.9, pick) * Math.min(width, 12)
            : lerp(-0.5, 0.15, pick) * Math.min(width, 9),
      off = kind < 2 ? lerp(0.44, 0.78, aside) : kind < 4 ? lerp(0.05, 0.75, aside) : lerp(0.12, 0.6, aside),
      p = line.at(clamp(reach.from + along, 0, line.length)),
      side = hand * off * width * (kind < 2 ? 1 + (0.2 * drop * clamp(along / Math.max(run, 1), 0, 1)) / width : 1),
      x = p.x - p.dz * side,
      z = p.z + p.dx * side,
      size = lerp(0.35, clamp(0.9 + drop * 0.035 + width * 0.05, 1, 3.4), own ** 2) * (kind === 4 ? 0.7 : 1),
      rock = ground(x, z),
      steep = Math.max(Math.abs(ground(x + 1, z) - ground(x - 1, z)), Math.abs(ground(x, z + 1) - ground(x, z - 1))) / 2,
      deep = Math.max(0, (kind < 4 && along < run ? -Infinity : pool) - rock);
    if (deep > size || steep > 0.8) continue; // sunk out of sight, or on a wall no boulder rests on
    stones.push(
      x,
      rock - size * 0.22,
      z,
      size,
      pick * 17 * TAU,
      (aside - 0.5) * 0.9,
      off < 0.6 ? 1 : 0.6,
      lerp(0.75, 1.1, own),
      lerp(0.6, 0.95, aside),
    );
  }
  parting.forEach(({ x, z, size }, i) => {
    const own = noise(i * 5.9, 5.5, channel + 18);
    stones.push(
      x,
      ground(x, z) - 0.15 * size,
      z,
      size * 1.9,
      own * 23 * TAU,
      (own - 0.5) * 0.9,
      1,
      lerp(0.7, 0.95, own),
      lerp(0.95, 0.7, own),
    );
  });
  return stones;
}
