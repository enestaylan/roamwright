/**
 * Who is in a street: people going both ways along it, thicker over some stretches than over others, and those who stand at the stalls on either side.
 *
 * ```js
 * import { mulberry32 } from 'roamwright';
 * import { campWalker } from 'roamwright/geometry/towns/camp-primitives.js';
 * import { streetCrowd } from 'roamwright/motion/crowds/street-crowd.js';
 *
 * const folk = streetCrowd({
 *   ...{ from: [0, 0], to: [120, 0], wide: 9, walker: campWalker, random: mulberry32(3) },
 *   spans: [[0, 40, 6], [40, 90, 2], [90, 120, 6]], // a walker for every 6 m, and one for every 2 along the market
 *   stands: [{ from: 40, to: 90, every: 3, out: [2.4, 3.6] }],
 * });
 * ```
 *
 * @level place
 * @need people walking up and down a street, thick along its market, and buyers standing at the stalls
 * @module
 */

/**
 * Both ends of the street, how it is walked and by whom.
 *
 * @param {object} street
 * @param {[number, number]} street.from `[x, z]`, metres.
 * @param {[number, number]} street.to
 * @param {number} street.wide Metres across: nobody walks in its last metre on either side.
 * @param {[number, number, number][]} street.spans `[from, to, every]` each, metres along it: a walker for so many metres of it.
 * @param {{ from: number, to: number, every: number, out: [number, number] }[]} [street.stands] Where some stand, one for `every` so many metres, between
 *   `out` metres off its middle, on the one side or the other.
 * @param {[number, number]} [street.goes=[8, 34]] How far one goes before turning, metres.
 * @param {[number, number]} [street.pace=[0.55, 1.05]] Metres a second.
 * @param {(random: () => number, x: number, z: number, way: { dx: number, dz: number, pace: number }) => object} street.walker Makes one of them.
 * @param {() => number} street.random
 * @returns {object[]} What `walker` made, the walkers of all the spans first.
 */
export function streetCrowd({ from, to, wide, spans, stands = [], goes = [8, 34], pace = [0.55, 1.05], walker, random }) {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]),
    [ex, ez] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long],
    at = (along, side) => [from[0] + ex * along - ez * side, from[1] + ez * along + ex * side],
    between = ([least, most]) => least + random() * (most - least),
    folk = [];
  for (const [first, last, every] of spans)
    for (let along = first; along < last; along += every * (0.6 + random() * 0.8)) {
      const place = at(along, (random() - 0.5) * (wide - 2)),
        go = (random() < 0.5 ? -1 : 1) * between(goes);
      folk.push(walker(random, ...place, { dx: ex * go, dz: ez * go, pace: between(pace) }));
    }
  for (const { from: first, to: last, every, out } of stands)
    for (let along = first; along < last; along += every * (0.6 + random() * 0.8)) {
      const side = random() < 0.5 ? -1 : 1;
      folk.push(walker(random, ...at(along, side * between(out)), { dx: 0, dz: 0, pace: 0 }));
    }
  return folk;
}
