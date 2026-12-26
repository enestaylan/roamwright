/**
 * The plots of a town's plan: a building set beside its street and turned to it, the ground each one keeps free of houses, and the ground a town
 * gained when a stretch of its wall was moved. Plain arithmetic with no state, so that a world's data hold the few measures and take the rest from here.
 * A plan's points are `[u, v]`, u east and v north; a building's `rot` turns it from facing south.
 *
 * ```js
 * import { groundGained, plotGround, plotOnStreet } from 'roamwright/math/plane/plots.js';
 *
 * const street = [[0, 0], [40, 60]];
 * const shrine = { id: 'shrine', ...plotOnStreet(street, { along: 30, side: 'left', back: 14 }), w: 12, d: 16, garden: [-30, 20, 14, 10] };
 * const kept = plotGround([shrine]); // its own ground, paved, and its garden's
 * const outline = [[0, 0], [90, 0], [90, 80], [0, 80]];
 * const strips = groundGained({ outline, earlier: [[90, 0], [70, 30], [90, 80]] }); // what the wall took in there
 * ```
 *
 * @level part
 * @need a temple or a guildhall set beside its street, and the ground of a town's plan that no house may take
 * @module
 */

import { cellRuns } from './cell-runs.js';

/**
 * Where a building stands that faces a street.
 *
 * @param {number[][]} street Its two ends, the one it is measured from first.
 * @param {object} told
 * @param {number} told.along Metres from that end.
 * @param {'left' | 'right'} told.side Which side of the street, for one who goes up it.
 * @param {number} told.back Metres from the street's middle to the building's: half the street, half the building and what lies between.
 * @returns {{ u: number, v: number, rot: number }}
 */
export function plotOnStreet(street, { along, side, back }) {
  const [[u0, v0], [u1, v1]] = street,
    way = Math.atan2(v1 - v0, u1 - u0),
    hand = side === 'left' ? -1 : 1;
  // a building turned by `rot` faces (sin rot, -cos rot)
  return {
    u: u0 + Math.cos(way) * along + hand * Math.sin(way) * back,
    v: v0 + Math.sin(way) * along - hand * Math.cos(way) * back,
    rot: way + (side === 'left' ? 0 : Math.PI),
  };
}

/**
 * The ground that buildings keep: an upright box round each turned plot, and their gardens'.
 *
 * @param {{ id: string, u: number, v: number, w: number, d: number, rot: number, garden?: number[] }[]} buildings `garden` is
 *   `[u, v, w, d]`.
 * @param {object} [how]
 * @param {string} [how.name='plot'] What a plot's id begins with, before the building's own.
 * @returns {object[]} `{ id, u, v, w, d }` each, `paved` or, a garden's, `garden`.
 */
export const plotGround = (buildings, { name = 'plot' } = {}) =>
  buildings.flatMap(({ id, u, v, w, d, rot, garden }) => {
    const c = Math.abs(Math.cos(rot)),
      s = Math.abs(Math.sin(rot)),
      plot = { id: `${name}-${id}`, u, v, w: w * c + d * s, d: w * s + d * c, paved: true };
    if (!garden) return [plot];
    const [gu, gv, gw, gd] = garden;
    return [plot, { id: `garden-${id}`, u: gu, v: gv, w: gw, d: gd, garden: true }];
  });

/**
 * The ground a town took in where a stretch of its wall was moved out, as strips a metre deep on the plan's grid: keep it, and the streets and houses
 * laid within the earlier line stay as they were.
 *
 * @param {object} told
 * @param {number[][]} told.outline The wall's corners now.
 * @param {number[][]} told.earlier The line it had there: its first and last points are corners of `outline`, in the same order.
 * @param {string} [told.name='gained'] What each strip's id begins with, before its number.
 * @returns {{ id: string, u: number, v: number, w: number, d: number }[]}
 */
export function groundGained({ outline, earlier, name = 'gained' }) {
  const cornerAt = ([u, v]) => outline.findIndex(corner => corner[0] === u && corner[1] === v),
    from = cornerAt(earlier[0]),
    to = cornerAt(earlier.at(-1)),
    moved = [...outline.slice(from, to + 1), ...earlier], // what was gained lies between the two
    us = moved.map(([u]) => u),
    vs = moved.map(([, v]) => v);
  if (from < 0 || to <= from) throw new Error('groundGained: the earlier line begins and ends at corners of the outline, in its order');
  return cellRuns({
    within: outline,
    without: [...outline.slice(0, from), ...earlier.slice(0, -1), ...outline.slice(to)],
    area: [Math.min(...us), Math.min(...vs), Math.max(...us), Math.max(...vs)],
  }).map(({ x, y, wide }, i) => ({ id: `${name}${i}`, u: x, v: y, w: wide, d: 1 }));
}
