/**
 * A court with a lower square and steps returning round its corners. The walks round it stay at the sills of the doors.
 * The flights are those of the open ground, but here they stand over a hole in the land, so their treads are floors too.
 *
 * ```js
 * import { sunkenCourt } from 'roamwright/geometry/premises/sunken-court.js';
 *
 * const yard = sunkenCourt({ area: [1, 1, 11, 9], depth: 0.36, steps: 3 });
 * yard.flights.length; // 4
 * ```
 *
 * @level part
 * @need stepped paving in an open court with level walks beside it
 * @module
 */
import { rectangleCorners } from '../../math/plane/rectangles.js';
import { layFlight } from '../ground/outdoor-flight.js';
import { SLAB } from './plan-rooms.js';

/**
 * @param {object} o
 * @param {number[]} o.area [x0, z0, x1, z1] to the outer edges of the top treads.
 * @param {number} o.depth Metres below the walks.
 * @param {number} o.steps Risers on each side.
 * @param {number} [o.tread=0.36] Metres.
 * @param {object} [o.rail] As for layFlight, at a tenth and nine tenths of the width unless told.
 * @param {string} [o.surface] @param {number} [o.colour] @param {number} [o.wear] Of the steps.
 * @param {number} [y=0] Height of the walks.
 * @returns {{ outline: number[][], bottom: number[][], flights: object[], floors: object[], rails: object[] }} Data in the plan's frame, fit for a worker.
 */
export function sunkenCourt({ area, depth, steps, tread = 0.36, rail = {}, surface, colour, wear }, y = 0) {
  const [x0, z0, x1, z1] = area,
    wide = x1 - x0,
    deep = z1 - z0,
    run = steps * tread;
  if (!(Number.isInteger(steps) && steps > 0 && depth > 0 && tread > 0 && Math.min(wide, deep) > 2 * run))
    throw new RangeError('A sunken court needs room between its flights and a positive rise and tread');
  const ring = inset => rectangleCorners((x0 + x1) / 2, (z0 + z1) / 2, wide - 2 * inset, deep - 2 * inset, 0),
    outline = ring(0),
    bottom = ring(run),
    low = y - depth,
    floors = [{ points: bottom, y0: low - SLAB, y1: low, floor: true }],
    rails = [],
    flights = outline.map((_, i) => {
      const j = (i + 1) % 4,
        middle = points => [(points[i][0] + points[j][0]) / 2, (points[i][1] + points[j][1]) / 2],
        widthTo = i % 2 ? wide : deep,
        words = {
          from: middle(bottom),
          to: middle(outline),
          width: widthTo - 2 * run,
          widthTo,
          y0: low,
          y1: y,
          steps,
          surface,
          colour,
          wear,
          rail: { at: [0.1, 0.9], ...rail },
        },
        flight = layFlight(words);
      for (const { x, z, hx, hz, rot } of flight.solids)
        rails.push({ points: rectangleCorners(x, z, 2 * hx, 2 * hz, rot), y0: low, y1: y + (rail.high ?? 0.95) });
      for (const { points, y: top } of flight.treads()) floors.push({ points, y0: low - SLAB, y1: top, floor: true });
      return words;
    });
  return { outline, bottom, flights, floors, rails };
}
