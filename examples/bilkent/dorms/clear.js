/**
 * What of the dormitories' slope is free for a tree, a lamp or whoever lies on the grass: clear of the houses, the roads, the car parks, the ways and all that is laid before the doors.
 * @module
 */
import { layFlight } from 'roamwright/geometry/ground/outdoor-flight.js';
import { layRamp } from 'roamwright/geometry/ground/outdoor-ramp.js';
import { lineDistance } from 'roamwright/geometry/ground/path-field.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { groundAround } from 'roamwright/geometry/premises/around-house.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { HOUSES } from '../data/houses.js';
import { PARKING, PATHS, STEPS } from '../data/map.js';
import { PLAIN, ROUND_ROADS } from '../outskirts.js';
import { DORMITORIES } from './index.js';
import { SLOPE } from './crossings.js';

const boxOf = points => [0, 1].flatMap(axis => [Math.min(...points.map(point => point[axis])), Math.max(...points.map(point => point[axis]))]), // prettier-ignore
  isHere = ([x0, x1, z0, z1]) => x1 > SLOPE[0] && x0 < SLOPE[2] && z1 > SLOPE[1] && z0 < SLOPE[3],
  boxed = rows => rows.map(row => ({ ...row, box: boxOf(row.line) })).filter(({ box }) => isHere(box)),
  round = points => [...points, points[0]];

/**
 * A place told in the frame of a house, in the world.
 * @param {object} plan The house. @param {number[]} plan.at Where its own `[0, 0]` stands, `[x, z]`. @param {number} plan.turn Radians about the upright.
 * @param {number[]} place `[x, z]` or `[x, z, turn]` in its own frame.
 * @returns {number[]} `[x, z, turn]` in the world.
 */
export function worldOf({ at, turn }, [x, z, yaw = 0]) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos, turn + yaw];
}

const areas = boxed([...HOUSES.map(({ line }) => readMapLine(line)), ...PLAIN.map(({ points }) => points)].map(line => ({ line }))),
  lots = boxed(PARKING.map(line => ({ line: readMapLine(line) }))),
  roads = boxed(ROUND_ROADS.map(({ line, width }) => ({ line, width }))),
  ways = boxed([...PATHS, ...STEPS].map(({ line, width }) => ({ line: readMapLine(line), width }))),
  laid = DORMITORIES.flatMap(plan => {
    // Use the built outlines, including the automatic landing between each flight and the door.
    const { areas, flights } = groundAround(plan, plan.around ?? {}),
      area = points => ({ line: round(points), points, width: 0 });
    return [
      ...areas.map(row => (row.points ? area(row.points) : row)),
      ...flights.flatMap(row => {
        const { outline, walls } = row.isRamp ? layRamp(row) : layFlight(row);
        return [area(outline), ...walls.map(wall => area(wall.outline))];
      }),
    ];
  });

const isBy = ([x0, x1, z0, z1], x, z, spare) => x > x0 - spare && x < x1 + spare && z > z0 - spare && z < z1 + spare,
  isOn = (rows, x, z, spare) =>
    rows.some(({ line, width = 0, box }) => (!box || isBy(box, x, z, spare + width / 2)) && lineDistance(line, x, z) < width / 2 + spare),
  isIn = (rows, x, z, spare) => rows.some(({ line, box }) => isBy(box, x, z, spare) && (insidePolygon(line, x, z) || lineDistance(round(line), x, z) < spare)); // prettier-ignore

/**
 * Whether a thing may stand at a place.
 * @param {number} x Metres. @param {number} z
 * @param {{ house?: number, road?: number, way?: number }} [o] How far it keeps from a wall, a kerb and the edge of a way, metres.
 * @returns {boolean}
 */
export const isClear = (x, z, { house = 1, road = 0.6, way = 0.5 } = {}) =>
  !isIn(areas, x, z, house) &&
  !isIn(lots, x, z, road) &&
  !isOn(roads, x, z, road) &&
  !isOn(ways, x, z, way) &&
  !isOn(laid, x, z, way) &&
  !laid.some(({ points }) => points && insidePolygon(points, x, z));
