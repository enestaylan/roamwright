/**
 * Several troops told once: a battle line of like troops side by side, the orders they are given one after another, and the troops of one scene taken
 * over into another. What they give are the rows a scene's data holds (`troops`, and the events of its set).
 *
 * ```js
 * import { ordersInTurn, troopsInLine, troopsLike } from 'roamwright/motion/troops/troop-rows.js';
 *
 * const lanes = [-24, -8, 8, 24],
 *   wedges = troopsInLine('wedge', lanes, { x: -62, faceX: 300, standard: 2, like: { body: 'soldier', kind: 'trooper', n: 36, wide: 12 } }),
 *   events = ordersInTurn({ set: 'field', troop: 'wedge', lanes, at: 0.6, apart: 0.3, inTurn: 3, x: -18, seconds: 30, faceX: 300 }),
 *   hidden = troopsLike(wedges, { hide: true });
 * ```
 *
 * @level part
 * @need a battle line of many like troops, and their orders, in a few rows
 * @module
 */

/**
 * Troops side by side along z, named after their place in the line: `wedge1`, `wedge2`.
 *
 * @param {string} name
 * @param {number[]} lanes Each one's z, metres.
 * @param {object} told
 * @param {number} told.x Where they stand, and `faceX`, what they face: a point so far along x in their own lane.
 * @param {number} told.faceX
 * @param {number} [told.standard] Which of them carries the standard, from 0; none, if not said.
 * @param {object} told.like What a troop of a scene takes.
 * @returns {Record<string, object>} The troops by name.
 */
export const troopsInLine = (name, lanes, { x, faceX, standard = -1, like }) =>
  Object.fromEntries(lanes.map((z, i) => [`${name}${i + 1}`, { ...like, at: [x, z], face: [faceX, z], standard: i === standard }]));

/**
 * The same order to each of a line's troops, one after another: to go so far along x, each in its lane.
 *
 * @param {object} told
 * @param {string} told.set The scene's set that moves them.
 * @param {string} told.troop Their name, as `troopsInLine` had it.
 * @param {number[]} told.lanes
 * @param {number} told.at When the first is told, seconds.
 * @param {number} told.apart Seconds from one's order to the next one's, by their places in the line.
 * @param {number} [told.inTurn] After so many the seconds begin again.
 * @param {number[]} [told.only] Which of them are told, from 0; all, if not said.
 * @param {number} told.x Where they go, `seconds` how long they take, and `faceX` what they face then.
 * @param {number} told.seconds
 * @param {number} told.faceX
 * @param {number} [told.spread=1] How much further apart their lanes are there.
 * @param {Array<*>} [told.more=[]] What the order takes besides.
 * @returns {Array[]} The events: `[second, 'cue', set, 'go', troop, x, z, seconds, faceX, z, ...more]`.
 */
export const ordersInTurn = ({ set, troop, lanes, at, apart, inTurn = Infinity, only, x, seconds, faceX, spread = 1, more = [] }) =>
  (only ?? lanes.map((_, i) => i)).map(i => {
    const z = lanes[i] * spread;
    return [at + (i % inTurn) * apart, 'cue', set, 'go', `${troop}${i + 1}`, x, z, seconds, faceX, z, ...more];
  });

/**
 * Troops told elsewhere, with something of their own here.
 *
 * @param {Record<string, object>} troops
 * @param {object} own What each has instead or besides.
 * @param {[number, number]} [moved=[0, 0]] Metres they stand from their own places, `[dx, dz]`.
 * @returns {Record<string, object>}
 */
export const troopsLike = (troops, own, [dx, dz] = [0, 0]) =>
  Object.fromEntries(Object.entries(troops).map(([name, row]) => [name, { ...row, at: [row.at[0] + dx, row.at[1] + dz], ...own }]));
