/**
 * The ground of the campus as `createLaidLand` takes it: lawns, woods, roads with their kerbs, car parks, paving, beds and steps, by the map's outlines.
 * @module
 */
import { groundAround } from 'roamwright/geometry/premises/around-house.js';
import { groundUnder } from 'roamwright/geometry/premises/building-plan.js';
import { doorsOut, laidBefore, placeBefore } from 'roamwright/geometry/premises/doors-out.js';
import { steppedPaving } from 'roamwright/geometry/ground/stepped-paving.js';
import { footOfDoor, landingsOf, pastSteps } from 'roamwright/geometry/ground/fitted-ways.js';
import { roadMarks } from 'roamwright/geometry/ground/road-marks.js';
import { workedHeights } from 'roamwright/geometry/ground/ground-heights.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { avenueCorners, avenuePaint, avenueWalks } from './center/avenue.js';
import { junctionAreas } from './center/junctions.js';
import { BEDS, LAWNS, PARKING, PATHS, POINTS, ROADS, WALLS, WOODS } from './data/map.js';
import { LEVELS, PRECINCT, bareLand, gradeCampus } from './levels.js';
import { squareAreas, squareBasins } from './square.js';
import { thingsInPaving } from './things.js';

const HALF = 416, // metres from the square to the edge of the fine paving
  KERB = 0.13, // metres
  ASPHALT = { surface: 'asphalt', rise: -KERB, wear: 0.55, group: 'road' },
  KERBSTONE = { width: 0.18, surface: 'granite', colour: 0x9b978f, wear: 0.4 },
  FOREST = { surface: 'grass', colour: 0x5d6b39, wear: 0.7, seed: 5 },
  LAWN = { surface: 'grass', colour: 0x7f8649, wear: 0.45, seed: 3 },
  BED = {
    surface: 'grass',
    colour: 0x59683a,
    wear: 0.25,
    seed: 2,
    edge: { width: 0.16, rise: 0.09, surface: 'granite', colour: 0xaaa59b, wear: 0.4 },
  },
  PAVERS = { surface: 'flags', colour: 0x9a948b, seed: 2, wear: 0.5, group: 'paving' },
  STONES = {
    sett: { surface: 'setts', colour: 0x8f8b86, seed: 2 },
    concrete: { surface: 'concrete', colour: 0xa29e96 },
    asphalt: { surface: 'asphalt', colour: 0x66676a },
  };

const flat = line => line.map(([x, , z]) => [x, z]),
  each = (rows, look) => rows.map(line => ({ ...look, points: readMapLine(line) }));

// White bars over a road at every crossing the map has, square to it.
function zebras() {
  const roads = ROADS.filter(({ isLane }) => !isLane).map(({ line, width }) => ({ width, line: readMapLine(line) }));
  return readMapLine(POINTS.crossings).flatMap(([x, z]) => {
    let best = null;
    for (const { line, width } of roads)
      line.slice(1).forEach(([bx, bz], i) => {
        const [ax, az] = line[i],
          long = Math.hypot(bx - ax, bz - az),
          [ux, uz] = [(bx - ax) / long, (bz - az) / long],
          along = Math.max(0, Math.min(long, (x - ax) * ux + (z - az) * uz)),
          [px, pz] = [ax + ux * along, az + uz * along],
          away = Math.hypot(x - px, z - pz);
        if (away < 2 && (!best || away < best.away)) best = { away, px, pz, ux, uz, half: width / 2 - 0.3 };
      });
    if (!best) return [];
    const { px, pz, ux, uz, half } = best;
    return [{ line: [[px - uz * half, pz + ux * half], [px + uz * half, pz - ux * half]], bars: { long: 3.4, wide: 0.5, gap: 0.5 } }]; // prettier-ignore
  });
}

const CELL = 2; // metres between the points at which the land's height is held
const UP = 3; // metres over the land from which on a door is one to a roof or a balcony

/**
 * @param {object[]} plans The buildings that are walked into, each with what stands round it as `around`.
 * @returns {object} The options of `createLaidLand`.
 */
export function campusGround(plans) {
  const rounds = plans.map(plan => groundAround(plan, plan.around ?? {})),
    doors = plans.map((plan, i) =>
      doorsOut(plan, { leaveOut: rounds[i].sunk, onDecks: false, houses: plans }).filter(({ x, z, y }) => y - bareLand(x, z) < UP),
    ),
    { roads, paths, flights } = gradeCampus({
      own: rounds.flatMap(round => round.flights),
      feet: doors.flatMap((each, i) => each.map(door => pastSteps(footOfDoor(door, laidBefore(rounds[i], door)), rounds[i].flights))),
    }),
    graded = (rows, spare, blend) => rows.map(({ line, width }) => ({ line, width: width + spare, blend })),
    // the paths of the map end at the paving, over which the ground runs from step to step, and at a court dug down, whose floor is no land
    apart = [PRECINCT, ...rounds.flatMap(({ sunk }) => sunk)],
    legs = paths
      .flatMap(({ line, width }) => line.slice(1).map((to, i) => ({ line: [line[i], to], width })))
      .filter(({ line: [a, b] }) => !apart.some(points => insidePolygon(points, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2))),
    fixed = [
      ...LEVELS.map(({ points, y }) => ({ points, y, blend: 3 })),
      ...doors.flat().map(door => placeBefore(door)),
      ...rounds.flatMap(({ grades }) => grades),
    ],
    around = [...graded(roads, 1.5, 9), ...graded(legs, 0.6, 6)];
  // A way that crosses the edge belongs on both grids. Keep the same line and grade on either side.
  const outside = ({ line, width }) => line.some(([x, z]) => Math.max(Math.abs(x), Math.abs(z)) + width / 2 >= HALF),
    inside = ({ line, width }) => line.some(([x, z]) => Math.max(Math.abs(x), Math.abs(z)) - width / 2 <= HALF),
    walks = paths.map(({ line, width, surface }) => ({
      ...PAVERS,
      ...STONES[surface],
      line: flat(line),
      width,
      edge: { width: 0.1, colour: 0x8d8981 },
    })),
    boulevard = { ...ASPHALT, wear: 0.36, colour: 0xa2a4a3, seed: 0, edge: { ...KERBSTONE, colour: 0xa8a5a3, nose: 0.018 } },
    streets = roads.map(({ line, width, isLane, isAvenue }) => ({
      ...(isAvenue ? boulevard : { ...ASPHALT, colour: isLane ? 0x5a5b5e : 0x515255, seed: isLane ? 0 : 1, edge: KERBSTONE }),
      line: flat(line),
      width,
    })),
    avenue = roads.flatMap(({ isAvenue, isOneWay, leg, arm, name, lanes, width }, i) =>
      isAvenue ? [{ isOneWay, leg, arm, name, lanes, width, line: streets[i].line }] : [],
    ),
    junctions = junctionAreas(avenue, boulevard),
    crossings = roadMarks(zebras());
  return {
    ...{ size: 2 * HALF, cell: CELL, bound: 2050, heightAt: bareLand },
    base: { surface: 'grass', colour: 0x7d8748, wear: 0.5, seed: 4 },
    grades: [
      ...around,
      steppedPaving({
        points: PRECINCT,
        first: [-160, -110],
        heightAt: workedHeights({ heightAt: bareLand, grades: [...around, ...fixed] }),
        flights,
        doors: doors.flat(),
        edges: rounds.flatMap(({ brinks, grades }) => [...brinks, ...grades.flatMap(({ points, y }) => points.map(([x, z]) => [x, z, y]))]),
      }),
      ...landingsOf(flights, { cell: CELL, blend: 5 }),
      ...fixed,
    ],
    areas: [
      ...each(WOODS, FOREST),
      ...each(LAWNS, LAWN),
      ...walks.filter(inside),
      ...each(PARKING, { ...ASPHALT, colour: 0x5e5f61, seed: 0, edge: KERBSTONE }),
      ...streets.filter(inside),
      ...crossings,
      { ...PAVERS, points: PRECINCT, edge: { width: 0.12, colour: 0x8d8981 } },
      ...each(BEDS, BED),
      ...squareAreas(),
      ...thingsInPaving(),
      ...rounds.flatMap(({ areas }) => areas),
    ],
    flights: [...flights, ...rounds.flatMap(round => round.flights)],
    holes: plans.map(groundUnder),
    basins: squareBasins(),
    round: {
      size: 4800,
      cell: 16,
      base: { surface: 'grass', colour: 0x858458, wear: 0.6, seed: 4 },
      hem: 5,
      areas: [
        ...walks.filter(outside),
        ...avenueWalks(avenue),
        ...junctions.islands,
        ...avenueCorners(avenue, boulevard),
        ...junctions.corners,
        ...streets.filter(outside),
        ...avenuePaint(avenue, boulevard, junctions.sweeps),
      ],
    },
    roads: [...ROADS, ...PATHS.map(row => ({ ...row, isPath: true }))].map(({ name, width, line, isPath }) => ({
      name,
      width,
      line: readMapLine(line),
      isPath,
    })),
    walls: WALLS.map(line => readMapLine(line)),
  };
}
