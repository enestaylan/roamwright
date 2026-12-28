/**
 * Places by chance over a rectangle, none nearer another than it is told: wrecks over a battlefield, tents about a well, trees of an orchard gone wild.
 *
 * ```js
 * import { mulberry32, placesApart } from 'roamwright';
 *
 * const places = placesApart({ count: 20, wide: 700, deep: 500, apart: 34, random: mulberry32(7), keeps: (x, z) => Math.hypot(x, z) > 50 });
 * console.log(places.length); // 20: fewer where there is no room for so many
 * ```
 *
 * @level part
 * @need things strewn at random that must not lie on each other
 * @module
 */

/**
 * Draws them.
 *
 * @param {object} options Metres.
 * @param {number} options.count How many at most.
 * @param {number} options.wide How wide the rectangle is, about the middle; and `deep`.
 * @param {number} options.deep
 * @param {number} options.apart From any one to the next.
 * @param {() => number} options.random
 * @param {(x: number, z: number) => boolean} [options.keeps] Whether one may lie there.
 * @param {number} [options.tries=10] How often one that finds no room is drawn again.
 * @returns {[number, number][]} `[x, z]` of each.
 */
export function placesApart({ count, wide, deep, apart, random, keeps = () => true, tries = 10 }) {
  const places = [];
  for (let i = 0; places.length < count && i < count * tries; i++) {
    const x = (random() - 0.5) * wide,
      z = (random() - 0.5) * deep;
    if (keeps(x, z) && places.every(place => Math.hypot(place[0] - x, place[1] - z) >= apart)) places.push([x, z]);
  }
  return places;
}
