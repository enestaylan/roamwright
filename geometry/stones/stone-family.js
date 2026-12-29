/**
 * Which shapes are stones, and which stones are of one family: a builder that is handed one stone of a family lays, at each place,
 * the one that belongs there, so that no two neighbours are the same stone and no caller has to choose.
 *
 * ```js
 * const others = [1, 2, 3].map(size => new THREE.IcosahedronGeometry(size / 6));
 * const stone = enterStone(new THREE.IcosahedronGeometry(0.4), 'gravel', others); // a builder that is handed it takes one of them at each place
 * ```
 *
 * @level matter
 * @need a heap of stones in which no two neighbours are the same
 * @module
 */

import { createHash } from '../../math/numbers/random.js';
import { viewSource } from '../meshes/geometry-view.js';

/** The kind of a piece of a mass of rock (`enterStone`): pieces are built into one body, so no one of them is let down into the ground. */
export const MASS_KIND = 'mass';

const families = new WeakMap(); // geometry -> { kind, kin }
const placeHash = createHash(5309);
// Places are told apart to a thirteenth of a metre, as the handovers between levels of detail are: far coarser than the rounding of
// a matrix, so that a worker and the page choose alike.
const PLACES_A_METRE = 13;
const noFamily = Object.freeze({ kind: null, kin: Object.freeze([]) });

/**
 * Enters a shape as a stone, and the others of its family with it.
 *
 * @param {import('three').BufferGeometry} geometry - The shape callers are handed.
 * @param {string} kind - What it is: `broken`, `worn`, `crag`, `outcrop`, or a name of the caller's own.
 * @param {() => import('three').BufferGeometry[]} [others] - Makes the other stones that may be laid where this one is asked for;
 *   called once, when a family is first wanted. Each fills about the same room, so that none stands higher or reaches further than
 *   was reckoned with.
 * @returns {import('three').BufferGeometry} The same geometry.
 */
export function enterStone(geometry, kind, others = null) {
  const family = {
    kind,
    get kin() {
      const kin = others ? [geometry, ...others()] : [geometry];
      Object.defineProperty(family, 'kin', { value: kin });
      for (const other of kin) families.set(other, family);
      return kin;
    },
  };
  families.set(geometry, family);
  return geometry;
}

/**
 * The family a shape, or a view of it (`geometryView`), was entered with.
 *
 * @param {import('three').BufferGeometry} geometry
 * @returns {{ kind: string | null, kin: readonly import('three').BufferGeometry[] }} Its kind and kin; null and none for a shape
 *   that is no stone.
 */
export function stoneFamily(geometry) {
  const own = families.get(geometry);
  if (own) return own;
  const source = viewSource(geometry);
  return (source && families.get(source)) ?? noFamily;
}

/**
 * Which stone of a family lies at a place: always the same one there, whoever asks, and no number drawn from a caller's own stream.
 *
 * @param {number} count - How many stones the family has.
 * @param {number} x - Metres, the place across.
 * @param {number} z - Metres, the place along.
 * @param {number} [salt=0] - Another number chooses anew at the same places: the height, for stones laid on one another.
 * @returns {number} The stone's index, from 0 to `count - 1`.
 */
export function stoneIndexAt(count, x, z, salt = 0) {
  return Math.floor(placeHash(Math.round(x * PLACES_A_METRE), Math.round(z * PLACES_A_METRE), Math.round(salt * PLACES_A_METRE)) * count);
}

const stonesIn = new WeakMap(); // the positions of a merged shape -> where each stone's numbers begin and end

/**
 * Notes where the stones are in the positions a builder hands on, for whoever lets them down once the shape has its place.
 *
 * @param {Float32Array} positions - Three numbers to a vertex.
 * @param {number[]} ranges - Two numbers to a stone: where its numbers begin and where they end.
 */
export function noteStones(positions, ranges) {
  stonesIn.set(positions, ranges);
}

/**
 * Where the stones are in a merged shape's positions ({@link noteStones}).
 *
 * @param {Float32Array | undefined} positions
 * @returns {number[] | null} Two numbers to a stone, or null where there is none or they were let down already.
 */
export function stonesNoted(positions) {
  return (positions && stonesIn.get(positions)) ?? null;
}

const looseIn = new WeakMap(); // the same, of every stone, whether it may still be let down or not

/**
 * Notes where all the stones are in the positions a builder hands on, the pieces of a mass and those let down already with them, for
 * whoever draws them otherwise than what they lie among (`geometry/stones/loose-stones.js`).
 *
 * @param {Float32Array} positions - Three numbers to a vertex.
 * @param {number[]} ranges - Two numbers to a stone, in the order they lie in.
 */
export function noteLooseStones(positions, ranges) {
  looseIn.set(positions, ranges);
}

/**
 * Where all the stones are in a merged shape's positions ({@link noteLooseStones}).
 *
 * @param {Float32Array | undefined} positions
 * @returns {number[] | null} Two numbers to a stone, or null where there is none.
 */
export function looseStones(positions) {
  return (positions && looseIn.get(positions)) ?? null;
}
