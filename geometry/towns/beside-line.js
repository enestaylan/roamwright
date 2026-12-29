/**
 * Places beside a line: along a quay, a road or a wall, one every so many metres, each looking over the line; and things strewn there by chance. For `things` of a planned quarter,
 * birds on an edge, lamps, boats. Worker-safe.
 *
 * ```js
 * const kerb = [[0, 9], [40, 9], [60, 14]];
 * placesBeside([[0, 0], [60, 0]], 3, 9); // seats every 9 m, 3 m behind a quay's edge
 * strewBeside([[0, 0], [60, 0]], { kind: 'nets', every: 10, back: [1.4, 4.5], seed: 3 }); // rows for `planMappedQuarter({ things })`
 * strewBeside(kerb, { kind: 'bags', every: 14, back: [0.4, 0.6], turns: 0.2, taken: 0.4, seed: 8 });
 * ```
 *
 * @level part
 * @need things set or strewn along a quay, a road or a wall
 * @module
 */
import { createHash } from '../../math/numbers/random.js';

/**
 * Places so far behind a line, whose land lies to the left of who walks along it.
 * @param {number[][]} line `[x, z]`, metres. @param {number} back Metres from it to the left; below nought to the right. @param {number} every Metres from one to the next.
 * @param {number} [first] Metres to the first; half of `every` if not given.
 * @returns {number[][]} `[x, z, yaw]` of each: it looks over the line.
 */
export function placesBeside(line, back, every, first = every / 2) {
  const places = [];
  let left = first;
  for (let i = 0; i + 1 < line.length; i++) {
    const [[x0, z0], [x1, z1]] = [line[i], line[i + 1]],
      long = Math.hypot(x1 - x0, z1 - z0),
      [dx, dz] = [(x1 - x0) / long, (z1 - z0) / long];
    let at = left;
    for (; at < long; at += every) places.push([x0 + dx * at + dz * back, z0 + dz * at - dx * back, Math.atan2(-dz, dx)]);
    left = at - long;
  }
  return places;
}

/**
 * Things of one kind strewn along a line.
 * @param {number[][]} line As {@link placesBeside} takes it.
 * @param {object} o
 * @param {string} o.kind What `buildFitting` calls them. @param {number} o.every Metres from one place to the next. @param {number[]} o.back Between how many metres behind the line they lie.
 * @param {number} [o.taken=0.7] The share of the places that has one. @param {number} [o.turns=0.8] How far each is turned out of line at most, radians. @param {number} [o.seed=0]
 * @param {(own: (n: number) => number, i: number) => object} [o.more] What else each is told, by its own numbers from 0 to 1.
 * @returns {object[]} Rows for `placeThings` and `planMappedQuarter({ things })`.
 */
export function strewBeside(line, { kind, every, back, taken = 0.7, turns = 0.8, seed = 0, more = () => ({}) }) {
  const hash = createHash(seed);
  return placesBeside(line, 0, every).flatMap(([x, z, yaw], i) => {
    const own = n => hash(i, n, 0);
    if (own(1) >= taken) return [];
    const inland = back[0] + (back[1] - back[0]) * own(2);
    return [
      {
        kind,
        x: x - Math.sin(yaw) * inland,
        z: z - Math.cos(yaw) * inland,
        yaw: yaw + (own(3) * 2 - 1) * turns,
        pick: own(4),
        ...more(n => own(n + 10), i),
      },
    ];
  });
}
