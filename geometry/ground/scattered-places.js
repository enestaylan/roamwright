/**
 * Where many things stand on open ground: strewn over it by chance, or in the ragged rows of a town's plots. Each place has what chance gave it,
 * so that the thing that stands there can be turned, sized or left out by it.
 *
 * ```js
 * import { griddedPlaces, scatteredPlaces } from 'roamwright/geometry/ground/scattered-places.js';
 *
 * const road = x => 4 * Math.sin(x / 20);
 * for (const { x, z, turn, share } of scatteredPlaces({ count: 60, area: [-50, -40, 50, 40], but: (x, z) => Math.abs(z - road(x)) < 5 }))
 *   console.log('a stone', x, z, 'turned', turn, 'and', 0.5 + share, 'm large');
 * const plots = griddedPlaces({ columns: 9, rows: 5, apart: [16, 14], loose: [2, 3], kept: 0.9 });
 * ```
 *
 * @level part
 * @need where to stand many things by chance, or in rows, with the way between them kept free
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';

/**
 * One of them. `share` and `other` are what chance gave it, 0 to 1 each, and `seed` a number of its own.
 * @typedef {{ x: number, z: number, turn: number, share: number, other: number, seed: number }} ScatteredPlace
 */

// The place at `[x, z]` with its chances drawn, whether or not it is kept, so that one that is left out moves no other.
const placeAt = (x, z, chance, seed) => ({ x, z, turn: chance() * TAU, share: chance(), other: chance(), seed });

/**
 * Places strewn over an area.
 *
 * @param {object} options Metres.
 * @param {number} options.count How many are drawn; those in the way of `but` are left out.
 * @param {[number, number, number, number]} options.area From `[x, z]` to `[x, z]`.
 * @param {(x: number, z: number) => boolean} [options.but] Where none may be.
 * @param {number} [options.seed=1]
 * @returns {ScatteredPlace[]}
 */
export function scatteredPlaces({ count, area: [x0, z0, x1, z1], but, seed = 1 }) {
  const chance = mulberry32(seed),
    places = [];
  for (let i = 0; i < count; i++) {
    const place = placeAt(x0 + (x1 - x0) * chance(), z0 + (z1 - z0) * chance(), chance, seed + i);
    if (!but?.(place.x, place.z)) places.push(place);
  }
  return places;
}

/**
 * Places in rows and columns round a middle, each strayed a little from its own.
 *
 * @param {object} options Metres.
 * @param {number} options.columns How many along x.
 * @param {number} options.rows How many along z.
 * @param {[number, number]} options.apart From one column to the next, and from one row to the next.
 * @param {[number, number]} [options.loose=[0, 0]] The breadth each may stray over, along x and along z.
 * @param {number} [options.x=0] Their middle; `z` likewise.
 * @param {number} [options.z=0]
 * @param {number} [options.kept=1] The share of them that is there.
 * @param {(x: number, z: number) => boolean} [options.but] Where none may be.
 * @param {number} [options.seed=1]
 * @returns {ScatteredPlace[]} Row by row.
 */
export function griddedPlaces({ columns, rows, apart, loose = [0, 0], x = 0, z = 0, kept = 1, but, seed = 1 }) {
  const chance = mulberry32(seed),
    places = [];
  for (let i = 0; i < columns * rows; i++) {
    const across = ((i % columns) - (columns - 1) / 2) * apart[0] + (chance() - 0.5) * loose[0],
      along = (Math.floor(i / columns) - (rows - 1) / 2) * apart[1] + (chance() - 0.5) * loose[1],
      place = placeAt(x + across, z + along, chance, seed + i);
    if (chance() < kept && !but?.(place.x, place.z)) places.push(place);
  }
  return places;
}
