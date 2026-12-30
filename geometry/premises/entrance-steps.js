/**
 * Steps at a raised doorway. The floor of the lower room stays level except immediately before the sill. Worker-safe.
 *
 * ```js
 * import { stepPrisms } from 'roamwright/geometry/premises/entrance-steps.js';
 *
 * const flight = { from: [0, 3], to: [0, 0], y0: 0, y1: 0.36, width: 5, steps: 3, returns: true, rail: {} };
 * const { floors, rails } = stepPrisms(flight);
 * ```
 *
 * @level part
 * @need a flight at a doorway with floors to walk on and solid rails
 * @module
 */
import { rectangleCorners } from '../../math/plane/rectangles.js';
import { cutBy } from '../../math/plane/polygon-cut.js';
import { polygonArea } from '../../math/plane/polygon.js';
import { layFlight } from '../ground/outdoor-flight.js';
import { SLAB } from './plan-rooms.js';

/**
 * @param {import('../ground/outdoor-flight.js').OutdoorFlight} flight As drawn by layFlight.
 * @returns {{ floors: object[], rails: object[], outline: number[][] }} Prisms for createPrismField in the flight's frame. Where steps overlap the highest stands first.
 */
export function stepPrisms(flight) {
  const { outline, foot, top, treads, solids } = layFlight(flight);
  return {
    outline,
    floors: treads()
      .reverse()
      .map(({ points, y }) => ({ points, y0: foot - SLAB, y1: y, floor: true })),
    rails: solids.map(({ x, z, hx, hz, rot }) => ({
      points: rectangleCorners(x, z, 2 * hx, 2 * hz, rot),
      y0: foot,
      y1: top + (flight.rail.high ?? 0.95),
    })),
  };
}

/**
 * @param {object} door Of readBuilding. The opening centre is at `x`, `z` in the plan, with sill height `y`. The wall normal `nx`, `nz`
 *   points towards room `b`. The `wall` thickness and `opening` width set the inner edge and minimum span. Its optional `steps` say `count`, `width`, `tread`, `landing` (depth including the last tread), `returns`, `rail`, `surface`, `colour` and `wear`.
 * @param {object} lower The room on the lower side.
 * @returns {object} The flight for layFlight with its stepPrisms and the sill through the lower half of the wall.
 */
export function entranceSteps(door, lower) {
  const { x, z, nx, nz, wall, y, opening, steps = {} } = door,
    {
      count = Math.max(1, Math.round((y - lower.y) / 0.16)),
      width = opening.wide + 0.6,
      tread = 0.32,
      landing = 1.2,
      returns,
      rail = {},
      surface,
      colour,
      wear,
    } = steps,
    run = tread * (count - 1) + landing,
    sign = lower.id === door.b ? 1 : -1,
    offset = wall.thick / 2,
    at = d => [x + nx * sign * d, z + nz * sign * d];
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    !(tread > 0 && landing >= tread && width >= opening.wide + (returns ? 2 * tread * (count - 1) : 0))
  )
    throw new RangeError(`${lower.where}: the top step must span the doorway and be at least one tread deep`);
  const flight = {
    from: at(offset + run),
    to: at(offset),
    y0: lower.y,
    y1: y,
    steps: count,
    width,
    returns,
    rail,
    surface,
    colour,
    wear,
    landings: [{ after: count, long: landing - tread }],
  };
  const { outline, floors, rails } = stepPrisms(flight);
  const covered = lower.parts.reduce((sum, part) => {
    const { inside } = cutBy(part, outline);
    return inside ? sum + polygonArea(inside) : sum;
  }, 0);
  if (lower.court || Math.abs(covered - polygonArea(outline)) > 1e-4)
    throw new RangeError(`${lower.where}: the entrance steps need level space in the lower room`);
  // A court begins at the outside face. Inside, carry the upper floor through to the landing.
  if (!lower.isSky) {
    const points = rectangleCorners(...at(offset / 2), opening.wide, offset, Math.atan2(nx, nz));
    floors.push({ points, y0: lower.y - SLAB, y1: y, floor: true });
  }
  return { flight, outline, floors, rails };
}
