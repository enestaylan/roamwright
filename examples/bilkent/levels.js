/**
 * How high every place of the campus lies. The height file is smooth and knows no step, so the flights of steps, which are counted, and the places
 * known to be level hold, and the slopes between them share out what is left.
 * @module
 */
import { gradeWays } from 'roamwright/geometry/ground/graded-ways.js';
import { flightsAlong } from 'roamwright/geometry/ground/outdoor-flight.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { createRasterGround } from 'roamwright/geometry/maps/map-heights.js';
import { sstep } from 'roamwright/math/numbers/scalar.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { CAMPUS, COUNTRY } from './data/heights.js';
import { HOUSES } from './data/houses.js';
import { PATHS, ROADS, STEPS } from './data/map.js';
import { PADS } from './stops.js';

const RISER = 0.155, // metres of a step
  LONG = 9, // metres past which a flight has landings, and climbs what the land does
  EDGE = 70, // metres inside the campus's heights over which they take over from the country's
  DOOR = 1.2, // metres from a wall at which a path ends at that house
  NEAR = 1.5; // metres the land may miss a ground floor by, for its paths to end on it

/** Places known to be level: the main square, the round terrace behind its pool, the planted walk and the science fountain's floor. Metres, the square is 0. */
export const LEVELS = [
  { name: 'square', y: 0, points: readMapLine('-53.5,11.5 -52.4,51.8 -10,51.4 -7.2,11.5') },
  {
    name: 'terrace',
    y: 1.24,
    points: readMapLine('-54,56 -54,64.6 -12,66 -12,56 -19.5,56 -19.6,48.6 -22.4,42.6 -30,37.9 -38,41.2 -42.2,48.4 -42.6,56'),
  },
  { name: 'walk', y: 2.36, points: readMapLine('-36.6,67.8 -38,95 -28.6,95 -28,67.8') },
  { name: 'science', y: 3.5, points: readMapLine('-46.5,121 -20,121 -18.4,135 -20,150 -28,150 -46,143') },
];

const smooth = grid => createRasterGround(grid, { noise: null, shape: { relief: 0 } }).heightAt,
  inner = smooth(CAMPUS),
  outer = smooth(COUNTRY),
  [EAST, SOUTH] = [CAMPUS.x0 + (CAMPUS.columns - 1) * CAMPUS.spacing[0], CAMPUS.z0 + (CAMPUS.rows - 1) * CAMPUS.spacing[1]],
  clampTo = (value, from, to) => Math.max(from + 1, Math.min(to - 1, value));

/**
 * The bare land as the height file has it: the campus's own grid, and the coarser one of the country from its edge on.
 * @param {number} x Metres east. @param {number} z Metres south.
 * @returns {number} Metres over the square.
 */
export function bareLand(x, z) {
  const inside = Math.min(x - CAMPUS.x0, EAST - x, z - CAMPUS.z0, SOUTH - z),
    share = sstep(0, EDGE, inside),
    last = grid => [grid.x0 + (grid.columns - 1) * grid.spacing[0], grid.z0 + (grid.rows - 1) * grid.spacing[1]],
    far = () => outer(clampTo(x, COUNTRY.x0, last(COUNTRY)[0]), clampTo(z, COUNTRY.z0, last(COUNTRY)[1]));
  if (share >= 1) return inner(x, z);
  return share <= 0 ? far() : inner(x, z) * share + far() * (1 - share);
}

const nearestTo = (points, x, z) =>
  points.reduce((near, [bx, bz], i) => {
    const [ax, az] = points.at(i - 1),
      [dx, dz] = [bx - ax, bz - az],
      along = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.min(near, Math.hypot(x - ax - dx * along, z - az - dz * along));
  }, Infinity);

// What is known of the height of a point of a way: a level place, or the door of a house whose floor is known.
function pinsOf(ways) {
  const floors = HOUSES.filter(({ y }) => y !== undefined).map(({ y, line }) => ({ y, points: readMapLine(line) }));
  return ways.flatMap(({ line, isRoad }) =>
    line.flatMap(([x, z]) => {
      const level = LEVELS.find(({ points }) => insidePolygon(points, x, z)),
        floor =
          level || isRoad ? null : floors.find(({ y, points }) => Math.abs(bareLand(x, z) - y) < NEAR && nearestTo(points, x, z) < DOOR),
        y = level?.y ?? floor?.y;
      return y === undefined ? [] : [{ x, z, y }];
    }),
  );
}

const lengthOf = line => line.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - line[i][0], z - line[i][1]), 0);

// How far a flight climbs from its first point to its last: its own steps, up or down as it is told or as the land goes.
function riseOf({ count, climbs, line }) {
  const land = bareLand(...line.at(-1)) - bareLand(...line[0]);
  if (!count) return land;
  return count * RISER * (climbs ?? (land < 0 ? -1 : 1));
}

// Steps of the map that a house brings with it as well: the house's own are laid, and what leads to them ends at their height.
const SAME = 2; // metres between the middles of the two
const middleOf = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
  offOf = ([ax, az], [bx, bz]) => Math.hypot(ax - bx, az - bz),
  ownOf = (line, own) => own.find(({ from, to }) => offOf(middleOf(from, to), middleOf(line[0], line.at(-1))) < SAME);

/**
 * The ways of the campus, each with its line as `[x, y, z]`.
 * @param {{ from: number[], to: number[], y0: number, y1: number }[]} [own] The steps the houses bring with them.
 * @returns {{ roads: object[], paths: object[], flights: object[], steps: object[] }} `flights` for `layGround`, `steps` their lines.
 */
export function gradeCampus(own = []) {
  const read = (rows, more) => rows.map(row => ({ ...row, ...more, line: readMapLine(row.line) })),
    stairs = read(STEPS, { isFlight: true }),
    ends = stairs.flatMap(({ line }) => {
      const { from, to, y0, y1 } = ownOf(line, own) ?? {};
      return from ? [line[0], line.at(-1)].map(end => ({ x: end[0], z: end[1], y: offOf(end, from) < offOf(end, to) ? y0 : y1 })) : [];
    }),
    ways = [
      ...read(ROADS, { isRoad: true }),
      ...read([...PATHS, ...PADS]),
      ...stairs.filter(({ line }) => !ownOf(line, own)).map(row => ({ ...row, rise: riseOf(row) })),
    ],
    graded = gradeWays({ heightAt: bareLand, ways, pins: [...ends, ...pinsOf(ways)] }).map(({ line }, i) => ({ ...ways[i], line })),
    steps = graded.filter(({ isFlight }) => isFlight);
  return {
    roads: graded.filter(({ isRoad }) => isRoad),
    paths: graded.filter(({ isRoad, isFlight }) => !isRoad && !isFlight),
    steps,
    flights: steps.flatMap(flightsOf),
  };
}

function flightsOf({ line, count, width, rail }) {
  const look = {
    ...{ width, surface: 'granite', colour: 0x9a958c, wear: 0.5 },
    ...(width > 4 && { cheeks: { width: 0.3, rise: 0.08, colour: 0xb4aea3 } }),
    ...(rail && { rail: { at: [0.5], bars: 1 } }),
  };
  if (!count || line.length > 2 || lengthOf(line.map(([x, , z]) => [x, z])) > LONG) return flightsAlong(line, { riser: RISER, ...look });
  const [[x0, y0, z0], [x1, y1, z1]] = line;
  return [{ from: [x0, z0], to: [x1, z1], y0, y1, steps: Math.max(1, Math.round(Math.abs(y1 - y0) / RISER)), ...look }];
}
