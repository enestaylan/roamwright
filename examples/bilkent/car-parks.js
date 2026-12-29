/**
 * The cars that stand in the car parks of the campus: which bays have room between the lanes, the houses and the beds of the map, and how many of them are taken.
 * @module
 */
import { carPark } from 'roamwright/geometry/ground/car-park.js';
import { lineDistance } from 'roamwright/geometry/ground/path-field.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { HOUSES } from './data/houses.js';
import { BEDS, PARKING, PATHS, ROADS } from './data/map.js';

const spanOf = (points, axis) => [Math.min(...points.map(point => point[axis])), Math.max(...points.map(point => point[axis]))],
  isBy = (points, line, half = 0) =>
    [0, 1].every(axis => {
      const [[a, b], [c, d]] = [spanOf(points, axis), spanOf(line, axis)];
      return a < d + half && c - half < b;
    }),
  runsIn = (line, points) =>
    line.slice(1).some(([bx, bz], i) => {
      const [ax, az] = line[i];
      return [0.25, 0.5, 0.75].some(share => insidePolygon(points, ax + (bx - ax) * share, az + (bz - az) * share));
    });

const readWays = rows => rows.map(({ line, width, isLane }) => ({ line: readMapLine(line), width, isLane })),
  roads = readWays(ROADS),
  paths = readWays(PATHS),
  blocks = [...HOUSES.map(({ line }) => line), ...BEDS].map(readMapLine);

const lots = PARKING.map(readMapLine).map(points => {
  const aisles = roads.filter(({ isLane, line }) => isLane && runsIn(line, points)),
    kept = [...roads.filter(road => !aisles.includes(road)), ...paths].filter(({ line, width }) => isBy(points, line, width / 2)),
    near = blocks.filter(line => isBy(points, line));
  return carPark({
    points,
    aisles,
    isFree: (x, z) =>
      !near.some(block => insidePolygon(block, x, z)) && !kept.some(({ line, width }) => lineDistance(line, x, z) < width / 2 + 0.2),
  });
});

/** Where a car may stand: `x`, `z`, the `way` one drives in and the `yaw` of a car that did. */
export const BAYS = lots.flatMap(({ bays }) => bays);

const SQUARE = [-30, 60]; // what most people park for

/**
 * How likely a bay is taken: most by the faculties, fewer the farther one has to walk.
 *
 * @param {{ x: number, z: number }} bay
 * @returns {number} 0 to 1.
 */
export const takenAt = ({ x, z }) => Math.max(0.45, 0.88 - Math.hypot(x - SQUARE[0], z - SQUARE[1]) / 900);
