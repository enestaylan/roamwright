/**
 * Places at even distances round an arc: the seats of a tier, the doors of a round hall, those who stand about a fire.
 *
 * ```js
 * import { placesOnArc } from 'roamwright/math/plane/arc-places.js';
 *
 * const seats = placesOnArc({ count: 14, radius: 11, from: Math.PI, to: 2 * Math.PI }); // fourteen, on the north half
 * ```
 *
 * @level part
 * @need seats, doors or guards at even distances round a hall or a fire
 * @module
 */

/**
 * Gives the places, each in the middle of its share of the arc.
 *
 * @param {object} told
 * @param {number} told.count
 * @param {number} told.radius Metres.
 * @param {number} [told.from=0] The bearing it begins at, radians from +x towards +z, and `to`, where it ends; a whole turn, if neither is said.
 * @param {number} [told.to]
 * @param {[number, number]} [told.middle=[0, 0]]
 * @returns {[number, number][]} Each `[x, z]`.
 */
export const placesOnArc = ({ count, radius, from = 0, to = from + 2 * Math.PI, middle: [x, z] = [0, 0] }) =>
  Array.from({ length: count }, (_, i) => {
    const bearing = from + ((i + 0.5) * (to - from)) / count;
    return [x + Math.cos(bearing) * radius, z + Math.sin(bearing) * radius];
  });
