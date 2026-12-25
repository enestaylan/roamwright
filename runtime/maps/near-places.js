/**
 * What lies near a place, and how far and which way it is: for a small map's words, a card, or a guide's answer. Plain numbers in, words of
 * the world's own language out.
 *
 * ```js
 * import { nearPlaces, wayBetween } from 'roamwright/runtime/maps/near-places.js';
 *
 * const quay = { id: 'quay', name: 'The Quay', place: { x: 0, z: 26 } },
 *   square = { id: 'square', name: 'Market Square', place: { x: 0, z: -18 } };
 * wayBetween(quay.place, square.place); // '44 m north'
 * nearPlaces({ nodes: [quay, square], at: quay.place, apart: [quay] }); // [{ node: square, at: { x: 0, z: -18 }, distance: 44 }]
 * ```
 *
 * @module
 * @level page
 * @need what lies near a place, in words
 */

/** The words of a way, in English; a world gives its own in their place. */
export const WAY_WORDS = Object.freeze({
  /** From the north round by the east. */
  compass: Object.freeze(['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']),
  /** What a scale bar calls a metre. */
  unit: 'm',
  distance: (/** @type {number} */ metres) =>
    metres < 1000 ? `${Math.round(metres)} m` : `${(metres / 1000).toFixed(metres < 10000 ? 1 : 0)} km`,
  way: (/** @type {string} */ distance, /** @type {string} */ compass) => `${distance} ${compass}`,
});

/**
 * How far a place is from another and which way.
 *
 * @param {{ x: number, z: number }} from In metres, x to the east and z to the south.
 * @param {{ x: number, z: number }} to
 * @param {Partial<typeof WAY_WORDS>} [words]
 * @returns {string} Such as `44 m north-west`.
 */
export function wayBetween(from, to, words = {}) {
  const say = { ...WAY_WORDS, ...words },
    turn = Math.atan2(to.x - from.x, from.z - to.z) / (Math.PI * 2),
    points = say.compass.length;
  return say.way(say.distance(Math.hypot(to.x - from.x, to.z - from.z)), say.compass[(Math.round(turn * points) + points) % points]);
}

/**
 * Where a node says it lies.
 *
 * @param {{ place?: { x?: number, z?: number } }} node An article, a node of a graph.
 * @returns {{ x: number, z: number } | null} Its `place`, in metres, or null where that is not a spot of the world.
 */
export const placeOfNode = ({ place }) => (Number.isFinite(place?.x) && Number.isFinite(place?.z) ? place : null);

/**
 * The places nearest to a spot.
 *
 * @template T
 * @param {object} options
 * @param {T[]} options.nodes What there is.
 * @param {{ x: number, z: number }} options.at The spot, in metres.
 * @param {T[]} [options.apart=[]] Those that are left out, such as the place itself.
 * @param {number} [options.most=6] How many, at the most.
 * @param {number} [options.within=Infinity] How far off, at the most, in metres.
 * @param {(node: T) => { x: number, z: number } | null} [options.whereOf] Where one lies; its `place` unless given.
 * @returns {{ node: T, at: { x: number, z: number }, distance: number }[]} The nearest first.
 */
export function nearPlaces({ nodes, at, apart = [], most = 6, within = Infinity, whereOf = placeOfNode }) {
  const found = [];
  for (const node of nodes) {
    const there = apart.includes(node) ? null : whereOf(node),
      distance = there ? Math.hypot(there.x - at.x, there.z - at.z) : Infinity;
    if (there && distance <= within) found.push({ node, at: there, distance });
  }
  return found.sort((a, b) => a.distance - b.distance).slice(0, most);
}
