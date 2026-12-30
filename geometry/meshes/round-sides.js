/**
 * How many flat faces stand for a round one: a wine cask, a lamp post, a bough of a tree. All that is made round asks here, so that nothing near the
 * eye shows corners and nothing far off costs more than is seen of it.
 *
 * ```js
 * const sides = sidesFor(0.25, 0);
 * ```
 *
 * @need the number of sides for a round object at a given radius and detail
 * @level matter
 * @module
 */

// Near, across a room and far: how far, in metres, a flat face may lie from the round it stands for, and the fewest and the most faces there are.
const OFF_ROUND = [0.0005, 0.0025, 0.012],
  FEWEST = [8, 6, 5],
  BROAD = 0.4, // metres: the radius from which corners would be seen in twenty sides, as of a table one sits at
  MOST_BROAD = 34,
  MOST = [20, 10, 6];

/**
 * How many faces what is made round needs to look it: a wine cask more than an inkwell, and both fewer from across a room.
 *
 * @param {number} radius Metres.
 * @param {number} [detail=0] 0 near, 1 across a room, 2 far.
 * @returns {number} An even number, but far off.
 */
export function sidesFor(radius, detail = 0) {
  const wanted = Math.PI / Math.acos(1 - Math.min(1, OFF_ROUND[detail] / radius));
  const most = detail || radius < BROAD ? MOST[detail] : MOST_BROAD;
  return Math.min(most, Math.max(FEWEST[detail], 2 * Math.round(wanted / 2)));
}
