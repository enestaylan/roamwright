/**
 * The plan of the walls round a house, a yard or a precinct: one stretch from each corner of its outline to the next, and two where a door stands in
 * the middle of a side. What the walls are, courses of stone, planks or thorn, is for whoever builds them.
 *
 * ```js
 * import { rectangleCorners } from 'roamwright/math/plane/rectangles.js';
 * import { outlineWalls } from 'roamwright/math/plane/outline-walls.js';
 *
 * const shed = outlineWalls(rectangleCorners(0, 0, 6, 4, 0.2), { door: 1, gap: 1.4 }); // [{ from: [x, z], to: [x, z], side: 0 }, ...]
 * const jambs = shed.filter(({ jamb }) => jamb !== undefined); // the two pieces beside its door
 * ```
 *
 * @level matter
 * @need the walls round a house or a yard from its corners, with a gap for its door
 * @module
 */

/**
 * Plans the walls.
 *
 * @param {[number, number][]} corners `[x, z]` metres, in order round it.
 * @param {object} [options]
 * @param {number} [options.door=-1] Which side has the door: 0 from the first corner to the second. None at -1.
 * @param {number} [options.gap=1.2] How wide the door is, metres; where the side is no longer than that, all of it is left open.
 * @returns {{ from: [number, number], to: [number, number], side: number, jamb?: 0 | 1 }[]} Each stretch: the side it stands in and, beside the door,
 *   whether it comes before it (0) or after it (1).
 */
export function outlineWalls(corners, { door = -1, gap = 1.2 } = {}) {
  return corners.flatMap((from, side) => {
    const to = corners[(side + 1) % corners.length];
    if (side !== door) return [{ from, to, side }];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]),
      share = (long - gap) / 2 / long,
      at = way => [from[0] + (to[0] - from[0]) * way, from[1] + (to[1] - from[1]) * way];
    if (share <= 0) return [];
    return [
      { from, to: at(share), side, jamb: 0 },
      { from: at(1 - share), to, side, jamb: 1 },
    ];
  });
}
