/**
 * Where many things stand on open ground: strewn over it by chance, round a middle or beside a way and thicker near it, or in the ragged rows of a town's plots. Each place has what chance gave it,
 * so that the thing that stands there can be turned, sized or left out by it.
 *
 * ```js
 * import { asPlaces, griddedPlaces, roundPlaces, scatteredPlaces } from 'roamwright/geometry/ground/scattered-places.js';
 *
 * const road = x => 4 * Math.sin(x / 20);
 * for (const { x, z, turn, share } of scatteredPlaces({ count: 60, area: [-50, -40, 50, 40], but: (x, z) => Math.abs(z - road(x)) < 5 }))
 *   console.log('a stone', x, z, 'turned', turn, 'and', 0.5 + share, 'm large');
 * const thicket = scatteredPlaces({ count: 90, round: { from: 6, to: 40, towards: 0.4 }, tries: 12, but: (x, z) => x > 20 }); // the sea to the east
 * const woods = scatteredPlaces({ count: 200, beside: { line: [[0, 0], [40, 90], [30, 200]], from: 12, to: 55, towards: 0.3 } }); // to its right
 * const plots = griddedPlaces({ columns: 9, rows: 5, apart: [16, 14], loose: [2, 3], kept: 0.9 });
 * // round a middle, and as the `places` of one part in a recipe (docs/make-a-house.md)
 * const heads = asPlaces(roundPlaces({ count: 12, inner: 1.5, outer: 4 }), ({ share }) => ({ up: 0.1 * share }));
 * ```
 *
 * @level part
 * @need where to stand many things by chance, or in rows, with the way between them kept free
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { along, wayThrough } from '../../math/plane/ways.js';

/**
 * One of them. `share` and `other` are what chance gave it, 0 to 1 each, and `seed` a number of its own.
 * @typedef {{ x: number, z: number, turn: number, share: number, other: number, seed: number }} ScatteredPlace
 */

// The place at `[x, z]` with its chances drawn, whether or not it is kept, so that one that is left out moves no other.
const placeAt = (x, z, chance, seed) => ({ x, z, turn: chance() * TAU, share: chance(), other: chance(), seed });

/**
 * Places strewn over an area, round a middle or beside a way.
 *
 * @param {object} options Metres.
 * @param {number} options.count How many are drawn; those in the way of `but` are left out.
 * @param {[number, number, number, number]} [options.area] From `[x, z]` to `[x, z]`.
 * @param {{ x?: number, z?: number, from?: number, to: number, towards?: number }} [options.round] In place of `area`: about `x, z`, no nearer than
 *   `from` and no further than `to`. `towards`, 0 to 1, is how much thicker they stand near it; at 0 they are as thick all over.
 * @param {{ line: number[][], from?: number, to: number, reach?: number, side?: 1 | -1 | 0, towards?: number }} [options.beside] In place of both:
 *   along the first `reach` metres of a line of `[x, z]` points, all of it if not said, `from` to `to` metres off it: on the right as it runs, on
 *   the left at -1, on both at 0. `towards` as round a middle.
 * @param {(x: number, z: number) => boolean} [options.but] Where none may be.
 * @param {number} [options.tries=1] How often one that is in the way is drawn anew before it is left out.
 * @param {number} [options.seed=1]
 * @returns {ScatteredPlace[]}
 * @throws {TypeError} Told neither an area nor what to stand round or beside.
 */
export function scatteredPlaces({ count, area, round, beside, but, tries = 1, seed = 1 }) {
  if (!area && !round && !beside)
    throw new TypeError('scatteredPlaces: say where: `area: [x0, z0, x1, z1]`, `round: { to }` or `beside: { line, to }`');
  const chance = mulberry32(seed),
    way = beside && wayThrough(beside.line),
    spot = () => {
      if (round) return spotRound(round, chance);
      if (beside) return spotBeside(beside, way, chance);
      return [area[0] + (area[2] - area[0]) * chance(), area[1] + (area[3] - area[1]) * chance()];
    },
    places = [];
  for (let i = 0; i < count; i++)
    for (let k = 0; k < tries; k++) {
      const place = placeAt(...spot(), chance, seed + i);
      if (but?.(place.x, place.z)) continue;
      places.push(place);
      break;
    }
  return places;
}

// By chance between the two rings: evenly over the ground where nothing towards them, evenly over the way out from the middle where all does.
function spotRound({ x = 0, z = 0, from = 0, to, towards = 0 }, chance) {
  const angle = chance() * TAU,
    power = 2 - towards,
    out = (from ** power + (to ** power - from ** power) * chance()) ** (1 / power);
  return [x + Math.sin(angle) * out, z + Math.cos(angle) * out];
}

// By chance along the way and to its side: as thick at every distance where nothing towards them.
function spotBeside({ from = 0, to, reach = Infinity, side = 1, towards = 0 }, way, chance) {
  const { x, z, dx, dz } = along(way, chance() * Math.min(reach, way.length), {}),
    hand = side || (chance() < 0.5 ? 1 : -1),
    off = (hand * (from + (to - from) * chance() ** (1 + towards))) / Math.hypot(dx, dz);
  return [x - dz * off, z + dx * off];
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

/**
 * Places strewn round a middle, as many near it as far from it: thickest at the inner edge.
 *
 * @param {object} options Metres.
 * @param {number} options.count How many are drawn; those in the way of `but` are left out.
 * @param {number} [options.inner=0] How far from the middle the nearest may be.
 * @param {number} options.outer And the furthest.
 * @param {number} [options.x=0] The middle; `z` likewise.
 * @param {number} [options.z=0]
 * @param {(x: number, z: number) => boolean} [options.but] Where none may be.
 * @param {number} [options.seed=1]
 * @returns {ScatteredPlace[]}
 */
export function roundPlaces({ count, inner = 0, outer, x = 0, z = 0, but, seed = 1 }) {
  const chance = mulberry32(seed),
    places = [];
  for (let i = 0; i < count; i++) {
    const angle = chance() * TAU,
      far = inner + (outer - inner) * chance(),
      place = placeAt(x + Math.sin(angle) * far, z + Math.cos(angle) * far, chance, seed + i);
    if (!but?.(place.x, place.z)) places.push(place);
  }
  return places;
}

/**
 * Places as the `places` of one part of a recipe takes them.
 *
 * @param {ScatteredPlace[]} places
 * @param {(place: ScatteredPlace) => object} [more] The part's own words that differ at one of them, by what chance gave it.
 * @returns {object[]}
 */
export const asPlaces = (places, more) => places.map(place => ({ aside: place.x, ahead: place.z, turn: place.turn, ...more?.(place) }));
