/**
 * Houses wall to wall along lanes that bend and climb, as an old town grew: each of its own breadth and depth, its front on the lane and square to it,
 * none standing in another, on another lane or outside the town, with plots left empty where you say. What stands on each plot is the caller's: rows of
 * `HOME_FIELDS`, `oldTownHouse`, a stall or a shed. Houses with gardens round them, in a village, are `standHousesAlong`.
 *
 * ```js
 * const lanes = [{ line: [[-60, 0], [-10, 8], [40, -4]], width: 3 }, { line: [[-10, 8], [-16, 60]], width: 2.5, stepped: true }];
 * const plots = planCloseRows({ lanes, empty: (x, z) => (z > 40 ? 0.5 : 0.1), seed: 7 });
 * const house = plots[0]; // { x, z, wide, deep, turn, lane, along, side }: the middle of its ground, its front towards its lane
 * ```
 *
 * @level place
 * @need close-set houses along crooked lanes, without a gap and without two in one place
 * @module
 */
import { spacedCurve } from '../../math/plane/curve.js';
import { rectangleCorners, rectanglesOverlap } from '../../math/plane/rectangles.js';
import { mulberry32 } from '../../math/numbers/random.js';

const STEP = 0.5, // metres between two points of a lane's curve
  NARROWER = 0.72, // of its breadth and depth, where the first does not fit
  CELL = 24, // metres of the squares neighbours are looked for in
  ACROSS = 2 ** 20; // more of them than any town has, so that a square is one number

/**
 * @typedef {object} ClosePlot
 * @property {number} x The middle of the house, metres.
 * @property {number} z
 * @property {number} wide Along the lane.
 * @property {number} deep Away from it.
 * @property {number} turn About the upright, radians: its front, +z of its own frame, looks at its lane.
 * @property {object} lane The lane's row.
 * @property {number} along How far along that lane, metres.
 * @property {1 | -1} side
 * @property {true} [isEmpty] Nobody has built on it (`keepEmpty`).
 */

/**
 * @param {object} options
 * @param {{ line: number[][], width?: number, houses?: boolean }[]} options.lanes Each lane's points `[x, z]` and its width, 3 m unless given; none stands
 *   on one that says `houses: false`, and none in its way. The first given are built up first.
 * @param {[number, number]} [options.wide=[6, 9]] The least and the most a house is broad, metres.
 * @param {[number, number]} [options.deep=[7, 10]] And deep.
 * @param {[number, number]} [options.gap=[0, 0.25]] Between two neighbours, metres.
 * @param {[number, number]} [options.setBack=[0.2, 0.7]] From the lane's edge to a front, metres.
 * @param {number | ((x: number, z: number) => number)} [options.empty=0] The share of plots left empty, or that share at a place.
 * @param {boolean} [options.keepEmpty=false] The plots left empty are given too, each with `isEmpty`, for a yard or a shed.
 * @param {(x: number, z: number) => boolean} [options.within] Whether a corner may lie there; everywhere unless given.
 * @param {{ x: number, z: number, reach: number }[]} [options.keepOff=[]] What stands there already, in circles.
 * @param {number} [options.seed=0]
 * @returns {ClosePlot[]}
 */
export function planCloseRows({
  lanes,
  wide = [6, 9],
  deep = [7, 10],
  gap = [0, 0.25],
  setBack = [0.2, 0.7],
  empty = 0,
  keepEmpty = false,
  within = () => true,
  keepOff = [],
  seed = 0,
}) {
  const chance = mulberry32(seed * 131 + 17),
    between = ([least, most]) => least + (most - least) * chance(),
    curves = lanes.map(lane => ({ lane, half: (lane.width ?? 3) / 2, points: spacedCurve(lane.line, STEP) })),
    plots = [],
    cells = new Map(),
    cellOf = (x, z) => Math.floor(x / CELL) * ACROSS + Math.floor(z / CELL),
    lanePoints = new Map();
  for (const { points, half } of curves)
    for (const [x, z] of points) {
      const cell = cellOf(x, z);
      if (!lanePoints.has(cell)) lanePoints.set(cell, []);
      lanePoints.get(cell).push([x, z, half]);
    }
  // whether something is so of any kept in the nine squares about a place
  function isAnyNear(kept, x, z, isSo) {
    for (let dx = -CELL; dx <= CELL; dx += CELL)
      for (let dz = -CELL; dz <= CELL; dz += CELL) if (kept.get(cellOf(x + dx, z + dz))?.some(isSo)) return true;
    return false;
  }
  function fits(plot, corners) {
    const { x, z } = plot,
      [sine, cosine] = [Math.sin(plot.turn), Math.cos(plot.turn)];
    const isNearer = (px, pz, reach) => {
      const across = Math.max(0, Math.abs((px - x) * cosine - (pz - z) * sine) - plot.wide / 2),
        along = Math.max(0, Math.abs((px - x) * sine + (pz - z) * cosine) - plot.deep / 2);
      return across * across + along * along < reach * reach;
    };
    if (keepOff.some(spot => isNearer(spot.x, spot.z, spot.reach))) return false;
    if (isAnyNear(lanePoints, x, z, point => isNearer(point[0], point[1], point[2]))) return false;
    if (isAnyNear(cells, x, z, other => rectanglesOverlap(corners, other.corners))) return false;
    return corners.every(([cx, cz]) => within(cx, cz)); // the caller's rule last, for what it costs nobody here knows
  }
  for (const { lane, half, points } of curves) {
    if (lane.houses === false) continue;
    for (const side of [1, -1]) {
      let at = chance() * 2;
      while (at < (points.length - 1) * STEP) {
        const breadth = between(wide),
          depth = between(deep),
          back = between(setBack);
        let taken = 0;
        for (const share of [1, NARROWER]) {
          const [broad, long] = [breadth * share, depth * share],
            middle = Math.round((at + broad / 2) / STEP);
          if (middle >= points.length) break;
          // square to the lane as it runs along this front, and not at one point of it
          const reach = Math.max(1, Math.round(broad / 2 / STEP)),
            [from, to] = [points[Math.max(0, middle - reach)], points[Math.min(points.length - 1, middle + reach)]],
            size = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1,
            [outX, outZ] = [(-(to[1] - from[1]) / size) * side, ((to[0] - from[0]) / size) * side],
            out = half + back + long / 2,
            plot = {
              ...{ x: points[middle][0] + outX * out, z: points[middle][1] + outZ * out, wide: broad, deep: long },
              ...{ turn: Math.atan2(-outX, -outZ), lane, along: middle * STEP, side },
            },
            corners = rectangleCorners(plot.x, plot.z, broad, long, plot.turn);
          if (!fits(plot, corners)) continue;
          taken = broad;
          const isEmpty = chance() < (typeof empty === 'function' ? empty(plot.x, plot.z) : empty);
          if (isEmpty && !keepEmpty) break;
          const cell = cellOf(plot.x, plot.z);
          if (!cells.has(cell)) cells.set(cell, []);
          cells.get(cell).push({ corners });
          plots.push(isEmpty ? { ...plot, isEmpty } : plot);
          break;
        }
        at += taken ? taken + between(gap) : 1;
      }
    }
  }
  return plots;
}
