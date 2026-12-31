/** The walks down to the kerbs on the dormitory slope, including the two zebras at Çatı (dorms/50, 99) and the turn by the hall (68). @module */
import { pathAprons } from 'roamwright/geometry/ground/path-aprons.js';
import { crossingApron } from 'roamwright/geometry/ground/road-marks.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { PATHS } from '../data/map.js';

/** The slope itself with the sports ground, `[x0, z0, x1, z1]`, metres. */
export const SLOPE = [-572, 396, 80, 736];
const here = (x, z) => x >= SLOPE[0] && x <= SLOPE[2] && z >= SLOPE[1] && z <= SLOPE[3],
  paths = PATHS.map(({ line, width, crossingWidth, surface }) => ({
    line: readMapLine(line),
    width: crossingWidth ?? width,
    surface,
  })).filter(({ line }) => line.some(([x, z]) => here(x, z)));

/** @param {{x:number,z:number}} crossing One zebra. @returns {boolean} The walks here and both halves of the crossing up to 51. */
export const onSlope = ({ x, z }) => here(x, z) || Math.hypot(x - 17.7, z - 393.4) < 1;

/** @param {object} flight Stair laid up to the road. @returns {object} Leave a level landing between the ramp and the first of the eleven steps up to 51. */
export function aboveCrossing(flight) {
  const {
    from: [x, z],
  } = flight;
  return Math.hypot(x - 27.6, z - 409.1) < 0.1 ? { ...flight, to: [24.65, 405.92] } : flight;
}

/** @param {Function} isOnRoad The asphalt sheet. @param {number} rise Asphalt against paving, metres.
 * @param {object} paving Finish of the walk. @param {object} stones Finishes of the named paths.
 * @returns {object[]} Footpaths and flared sides under the edges of the asphalt.
 */
export function slopeAprons(isOnRoad, rise, paving, stones) {
  return [
    // The white bars on the two flagged walks cross the street squarely, slightly off the path centre.
    ...paths.flatMap(({ line, width, surface }) =>
      pathAprons({ line, width }, isOnRoad, { rise, include: here, paving: stones[surface] ?? paving }),
    ),
    // The two carriageways run together below 51. Only the outside edges have a pavement.
    ...crossingApron({ from: [16.55, 391.6], to: [15, 388.7], width: 2.6, rise, paving }),
    ...crossingApron({ from: [22.35, 402.35], to: [23.88, 405.17], width: 2.6, rise, paving }),
  ];
}
