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
import { BEDS, LAWNS, PARKING, PATHS, POINTS, ROADS, WALLS, WOODS } from './data/map.js';
import { LEVELS, PRECINCT, bareLand, gradeCampus } from './levels.js';
import { squareAreas, squareBasins } from './square.js';
import { thingsInPaving } from './things.js';

const KERB = 0.13, // metres
  ASPHALT = { surface: 'asphalt', rise: -KERB, wear: 0.55, group: 'road' },
  KERBSTONE = { width: 0.18, surface: 'granite', colour: 0x9b978f, wear: 0.4 },
  FOREST = { surface: 'soil', colour: 0xa08a6c, wear: 0.7, seed: 5 }, // needles on dry earth: no grass under the pines,
  LAWN = { surface: 'grass', colour: 0x586046, wear: 0.5, seed: 3 },
  BED = {
    surface: 'grass',
    colour: 0x545d41,
    wear: 0.25,
    seed: 2,
    edge: { width: 0.16, rise: 0.09, surface: 'granite', colour: 0xaaa59b, wear: 0.4 },
  },
  PAVERS = { surface: 'setts', colour: 0xb5b4af, seed: 4, wear: 0.85, group: 'paving' },
  SLABS = { surface: 'flags', colour: 0xc6c5c4, seed: 3, wear: 0.55, group: 'paving' }, // the footways over the lawns of the north
  STONES = {
    sett: { surface: 'setts', colour: 0xb0afaa, seed: 2, wear: 0.85 },
    concrete: { surface: 'concrete', colour: 0xa29e96 },
    asphalt: { surface: 'asphalt', colour: 0xa5a29a },
  };

const NORTH = -60, // metres: from here on north the footways are of slabs
  flat = line => line.map(([x, , z]) => [x, z]),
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
  return {
    ...{ size: 832, cell: CELL, bound: 470, heightAt: bareLand },
    base: { surface: 'grass', colour: 0x666a4b, wear: 0.65, seed: 4 },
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
      ...paths.map(({ line, width, surface }) => ({
        ...(line.every(([, , z]) => z < NORTH) ? SLABS : PAVERS),
        ...STONES[surface],
        line: flat(line),
        width,
        edge: { width: 0.1, colour: 0x8d8981 },
      })),
      ...each(PARKING, { ...ASPHALT, colour: 0xa6a49b, seed: 0, edge: KERBSTONE }),
      ...roads.map(({ line, width, isLane }) => ({
        ...ASPHALT,
        colour: isLane ? 0xa5a29a : 0x9f9c96,
        seed: isLane ? 0 : 1,
        line: flat(line),
        width,
        edge: KERBSTONE,
      })),
      ...roadMarks(zebras()),
      { ...PAVERS, points: PRECINCT, edge: { width: 0.12, colour: 0x8d8981 } },
      ...each(BEDS, BED),
      ...squareAreas(),
      ...thingsInPaving(),
      ...rounds.flatMap(({ areas }) => areas),
    ],
    flights: [...flights, ...rounds.flatMap(round => round.flights)],
    holes: plans.map(groundUnder),
    basins: squareBasins(),
    round: { size: 3328, cell: 16, base: { surface: 'grass', colour: 0x8d8c55, wear: 0.6, seed: 4 }, hem: 5 },
    roads: [...ROADS, ...PATHS.map(row => ({ ...row, isPath: true }))].map(({ name, width, line, isPath }) => ({
      name,
      width,
      line: readMapLine(line),
      isPath,
    })),
    walls: WALLS.map(line => readMapLine(line)),
  };
}
