/**
 * How high every place of the campus lies. The height file is smooth and knows no step, so the flights of steps, which are counted, and the places
 * known to be level hold, and the slopes between them share out what is left.
 * @module
 */
import { fillGap, inOneFall, leadToWays } from 'roamwright/geometry/ground/fitted-ways.js';
import { smoothRoads } from 'roamwright/geometry/ground/smooth-roads.js';
import { gradeRoads, roadHeights } from 'roamwright/geometry/ground/graded-roads.js';
import { gradeWays } from 'roamwright/geometry/ground/graded-ways.js';
import { flightsAlong } from 'roamwright/geometry/ground/outdoor-flight.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { createRasterGround } from 'roamwright/geometry/maps/map-heights.js';
import { sstep } from 'roamwright/math/numbers/scalar.js';
import { bentOutline } from 'roamwright/math/plane/curve.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { CAMPUS, COUNTRY, SURROUNDS } from './data/heights.js';
import { HOUSES } from './data/houses.js';
import { BEDS, LAWNS, PATHS, STEPS, WATERS } from './data/map.js';
import { NEAR_ROADS, roadSheet } from './outskirts.js';
import { PADS } from './stops.js';

const RISER = 0.155, // metres of a step
  LONG = 9, // metres past which a flight has landings, and climbs what the land does
  EDGE = 70, // metres inside the campus's heights over which they take over from the country's
  DOOR = 1.2, // metres from a wall at which a path ends at that house
  NEAR = 1.5, // metres the land may miss a ground floor by, for its paths to end on it
  STEEP = 0.13; // the slope from which on a path to a door has steps

/**
 * What lies between the beds from the forecourt of the library to the art faculty: paving, though the map has only the paths over it. Steps there go from
 * bed to bed.
 */
export const PRECINCT = readMapLine(
  '-19,-81.5 -2,-83.8 14,-92 27,-101.5 34.5,-104.5 74,-86 98,-75.5 101,-62 94,-60.5 37,-60 40.5,-38 38.8,5 36.5,28 33,33 13,32 12,48 19,55 29.6,57 28,66.5 0,65.4 -4.3,75.5 -5.6,104 -3,112.5 16,113.4 16,118.6 2.2,119 0.4,203.5 -4,206 -5.5,258 11.5,265.5 34,271 33.4,300 26.5,304 2,304.5 -3.5,322 -8,332 -16,342 -23,359 -41,361 -46,346 -44,300 -41.5,268 -35,228 -36.5,201 -34.8,188 -34,170 -46,166 -58.5,157 -66.5,146 -68.6,130.5 -73,125.3 -83,123.4 -81.6,115 -75,102 -59.6,91.5 -55.5,84.5 -54,65.8 -114,63 -114,55.4 -61,53.6 -60.5,45 -63.8,34 -71,25 -74,18 -100,-10.5 -98,-15 -72,8.6 -56,10.3 -55,0 -51.4,-9 -45.5,-15.8 -33.2,-21.6 -31.8,-57 -31,-66.5',
);

/** Places known to be level: the main square, the round terrace behind its pool, the planted walk and the science fountain's floor. Metres, the square is 0. */
export const LEVELS = [
  { name: 'square', y: 0, points: readMapLine('-53.5,11.5 -52.4,51.8 -10,51.4 -7.2,11.5') },
  {
    name: 'terrace',
    y: 1.24,
    points: bentOutline(readMapLine('-54,56 -54,64.6 -12,66 -12,56 -19.5,56 -19.6,48.6 -22.4,42.6 -30,37.9 -38,41.2 -42.2,48.4 -42.6,56'), {
      straight: 9.5,
    }),
  },
  { name: 'walk', y: 2.36, points: readMapLine('-36.6,67.8 -38,95 -28.6,95 -28,67.8') },
  { name: 'science', y: 3.5, points: readMapLine('-46.5,121 -20,121 -18.4,135 -20,150 -28,150 -46,143') },
];

const smooth = grid => createRasterGround(grid, { noise: null, shape: { relief: 0 } }).heightAt,
  // each grid with the ground it covers, the finest first
  grids = [CAMPUS, SURROUNDS, COUNTRY].map(grid => {
    const { x0, z0, columns, rows, spacing } = grid,
      [x1, z1] = [x0 + (columns - 1) * spacing[0], z0 + (rows - 1) * spacing[1]];
    return { heightAt: smooth(grid), x0, z0, x1, z1 };
  }),
  clampTo = (value, from, to) => Math.max(from + 1, Math.min(to - 1, value));

/**
 * The bare land as the height file has it: the campus's own grid, and from the edge of each on the next coarser one.
 * @param {number} x Metres east. @param {number} z Metres south.
 * @returns {number} Metres over the square.
 */
export function bareLand(x, z) {
  let [height, left] = [0, 1];
  for (const { heightAt, x0, z0, x1, z1 } of grids.slice(0, -1)) {
    const share = sstep(0, EDGE, Math.min(x - x0, x1 - x, z - z0, z1 - z));
    if (share > 0) height += left * share * heightAt(x, z);
    left *= 1 - share;
    if (left <= 0) return height;
  }
  const { heightAt, x0, z0, x1, z1 } = grids.at(-1);
  return height + left * heightAt(clampTo(x, x0, x1), clampTo(z, z0, z1));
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

const OFF_LAND = { told: 1.8, guessed: 1.2 }; // metres
// How far a flight climbs from its first point to its last: its own steps, up or down as it is told or as the land goes.
function riseOf({ count, climbs, line }) {
  const land = bareLand(...line.at(-1)) - bareLand(...line[0]);
  if (!count) return land;
  // the land's heights are thirty metres apart, and miss a bank; but a flight that left it by more would end in a pit
  const spare = climbs ? OFF_LAND.told : OFF_LAND.guessed;
  return Math.max(land - spare, Math.min(land + spare, count * RISER * (climbs ?? (land < 0 ? -1 : 1))));
}

// Steps of the map that a house brings with it as well: the house's own are laid, and what leads to them ends at their height.
const SAME = 2; // metres from the middle of the one to the run of the other
const middleOf = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
  offOf = ([ax, az], [bx, bz]) => Math.hypot(ax - bx, az - bz),
  // the map's run may be the longer one or start a little beside: what counts is whether one lies in the other
  offRun = (point, from, to) => nearestTo([from, to], ...point),
  ownOf = (line, own) => {
    const [a, b] = [line[0], line.at(-1)];
    return own.find(({ from, to }) => Math.min(offRun(middleOf(a, b), from, to), offRun(middleOf(from, to), a, b)) < SAME);
  };

// Steps in the paving go from bed to bed, or up to a ramp beside them; where one side is open they are as broad as a place asks for.
const OPEN = 3.2, // metres to that side
  isPaved = ([x, z]) => insidePolygon(PRECINCT, x, z);
function broadSteps(stairs) {
  const outlines = [...BEDS, ...LAWNS.slice(0, 1), ...HOUSES.map(({ line }) => line), ...Object.values(WATERS)].map(line =>
    readMapLine(line),
  );
  return stairs.map(row => {
    const { line } = row;
    if (!row.count || line.length > 2 || !isPaved(middleOf(line[0], line[1]))) return row;
    return fillGap(row, { outlines, spare: 0.1, most: 7, open: Math.max(OPEN, row.width / 2) });
  });
}

/**
 * The ways of the campus, each with its line as `[x, y, z]`.
 * @param {object} [o]
 * @param {{ from: number[], to: number[], y0: number, y1: number }[]} [o.own=[]] The steps the houses bring with them.
 * @param {object[]} [o.feet=[]] Where one stands who has come out of each door that is open (`footOfDoor`): a path leads on from there, if none does.
 * @param {number[][][]} [o.level=[]] Outlines of what the houses have level before them: steps that would lie wholly on one lead nowhere, and are left out.
 * @returns {{ roads: object[], paths: object[], flights: object[], steps: object[] }} `flights` for `layGround`, `steps` their lines.
 */
export function gradeCampus({ own = [], feet = [], level = [] } = {}) {
  const read = (rows, more) => rows.map(row => ({ ...row, ...more, line: readMapLine(row.line) })),
    stairs = read(STEPS, { isFlight: true }),
    ends = stairs.flatMap(({ line }) => {
      const { from, to, y0, y1 } = ownOf(line, own) ?? {};
      return from ? [line[0], line.at(-1)].map(end => ({ x: end[0], z: end[1], y: offOf(end, from) < offOf(end, to) ? y0 : y1 })) : [];
    }),
    drawn = [...read(NEAR_ROADS, { isRoad: true }), ...read([...PATHS, ...PADS])],
    leadsOn = ({ line }) => !level.some(points => insidePolygon(points, ...line[0]) && insidePolygon(points, ...line.at(-1))),
    climbs = broadSteps(stairs.filter(row => leadsOn(row) && !ownOf(row.line, own))).map(row => ({ ...row, rise: riseOf(row) })),
    // where the paving is, one is on a way already
    led = leadToWays({
      doors: feet.filter(({ x, z }) => !isPaved([x, z])),
      ways: drawn,
      houses: HOUSES.map(({ line }) => readMapLine(line)),
    }),
    // the roads go first, and what comes up to them meets them where they lie
    streets = led.ways.filter(({ isRoad }) => isRoad),
    roads = smoothRoads(
      gradeRoads({ heightAt: bareLand, roads: streets, pins: pinsOf(streets) }).map(({ line }, i) => ({ ...streets[i], line })),
    ),
    onRoad = roadHeights(roads),
    { isOnRoad } = roadSheet(),
    ways = [
      ...led.ways.filter(({ isRoad }) => !isRoad),
      ...led.paths.map(path => ({ ...path, line: atKerbs(path.line, (x, z) => onRoad(x, z) !== null).map(({ at }) => at), isDoors: true })),
      ...climbs.flatMap(row => besideRoads(row, isOnRoad)),
    ],
    byRoad = [2.5, 3.5, 7].map(spare => roadHeights(roads, spare)), // a pavement along it too, and the foot of steps; and a car park's edge
    isByAsphalt = (x, z) => [-0.8, 0.8].some(off => isOnRoad(x + off, z) || isOnRoad(x, z + off)),
    kerbs = ways.flatMap(({ line, isFlight }) =>
      line.flatMap(([x, z]) => {
        const y = byRoad[+!!isFlight](x, z) ?? (isFlight && isByAsphalt(x, z) ? byRoad[2](x, z) : null);
        return y === null ? [] : [{ x, z, y }];
      }),
    ),
    pins = [...ends.filter(({ x, z }) => onRoad(x, z) === null), ...kerbs, ...feet, ...pinsOf(ways)],
    graded = gradeWays({ heightAt: bareLand, ways, pins }).map(({ line }, i) => ({ ...ways[i], line })),
    steps = graded.filter(({ isFlight }) => isFlight).map(row => offRoads(row, isOnRoad)),
    // a path to a door has steps where it is steep, and is a path between them
    legs = graded
      .filter(({ isDoors }) => isDoors)
      .flatMap(({ line, width }) => line.slice(1).map((to, i) => ({ line: [line[i], to], width }))),
    isSteep = ({ line: [[ax, ay, az], [bx, by, bz]] }) => Math.abs(by - ay) / Math.hypot(bx - ax, bz - az) > STEEP,
    steepLegs = legs.filter(isSteep),
    // the map has steps where none are
    flights = [...steps, ...steepLegs].flatMap(flightsOf).filter(({ y0, y1 }) => Math.abs(y1 - y0) > 0.05),
    isInPaving = ({ from, to }) => isPaved(middleOf(from, to));
  return {
    roads,
    paths: [...graded.filter(({ isFlight, isDoors }) => !isFlight && !isDoors), ...legs.filter(leg => !isSteep(leg))],
    steps: [...steps, ...steepLegs],
    flights: [...flights.filter(flight => !isInPaving(flight)), ...inOneFall(flights.filter(isInPaving), { heightAt: bareLand })],
  };
}

// The corners of a line, and between them the last places before each road it comes to and the first after it.
const STEP = 0.5; // metres
function atKerbs(line, isOn) {
  const places = line.flatMap(([bx, bz], i) => {
      if (!i) return [{ at: [bx, bz], isCorner: true }];
      const [ax, az] = line[i - 1],
        count = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / STEP));
      return Array.from({ length: count }, (_, k) => {
        const share = (k + 1) / count;
        return { at: [ax + (bx - ax) * share, az + (bz - az) * share], isCorner: k + 1 === count };
      });
    }),
    isOff = places.map(({ at }) => !isOn(...at));
  return places
    .map((place, i) => ({ ...place, isOff: isOff[i], isLast: isOff[i] && (isOff[i - 1] === false || isOff[i + 1] === false) }))
    .filter(({ isCorner, isLast }) => isCorner || isLast);
}

// Steps the map has right over a road: they end at its kerb and go on from the other.
function besideRoads(row, isOn) {
  const places = atKerbs(row.line, isOn),
    isOff = places.map(place => place.isOff);
  // a straight flight that begins on a road is moved off it whole, with all its steps: `offRoads`
  if (!places.some(({ isLast }) => isLast) || (row.line.length === 2 && isOff[0] !== isOff.at(-1))) return [row];
  const parts = [];
  places.forEach(({ at, isLast }, i) => {
    if (!isOff[i]) return;
    // from one kerb to the next one lies the road, corner or none
    if (!isOff[i - 1] || (isLast && places[i - 1].isLast && isOn(...middleOf(at, places[i - 1].at)))) parts.push([]);
    parts.at(-1).push(at);
  });
  return parts
    .filter(line => line.length > 1)
    .map(line => ({ ...row, line, count: undefined, rise: bareLand(...line.at(-1)) - bareLand(...line[0]) }));
}

// Steps the map has from the middle of a road begin at its edge: they are moved off it whole.
const OFF_ROAD = 0.3, // metres past the kerb
  MOST_MOVED = 4;
function offRoads(row, isOnRoad) {
  const [a, b] = [row.line[0], row.line.at(-1)],
    isOn = ([x, , z]) => isOnRoad(x, z);
  if (row.line.length > 2 || isOn(a) === isOn(b)) return row;
  const [from, to] = isOn(a) ? [a, b] : [b, a],
    long = Math.hypot(to[0] - from[0], to[2] - from[2]),
    way = [(to[0] - from[0]) / long, (to[2] - from[2]) / long];
  let moved = 0;
  while (moved < MOST_MOVED && isOn([from[0] + way[0] * moved, 0, from[2] + way[1] * moved])) moved += 0.1;
  moved += OFF_ROAD;
  return { ...row, line: row.line.map(([x, y, z]) => [x + way[0] * moved, y, z + way[1] * moved]) };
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
