/**
 * The ground of the campus as `createLaidLand` takes it: lawns, woods, roads with their kerbs, car parks, paving, beds and steps, by the map's outlines.
 * @module
 */
import { groundAround } from 'roamwright/geometry/premises/around-house.js';
import { groundUnder, readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { footOfDoor, landingsOf } from 'roamwright/geometry/ground/fitted-ways.js';
import { roadMarks } from 'roamwright/geometry/ground/road-marks.js';
import { wayGround } from 'roamwright/math/plane/polygon-cut.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { BEDS, LAWNS, PARKING, PATHS, POINTS, ROADS, WALLS, WOODS } from './data/map.js';
import { LEVELS, PRECINCT, bareLand, gradeCampus } from './levels.js';
import { squareAreas, squareBasins } from './square.js';
import { thingsInPaving } from './things.js';

const KERB = 0.13, // metres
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

// The doors of a house that lead out onto the land, in the world.
function doorsOut(plan) {
  const { doors, at, y, turn } = readBuilding(plan),
    [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return doors
    .filter(({ isOuter, barred, b }) => isOuter && !barred && b === null)
    .map(({ x, z, nx, nz, y: over, wide = 1.8 }) => ({
      ...{ x: at[0] + x * cos + z * sin, z: at[1] - x * sin + z * cos, nx: nx * cos + nz * sin, nz: nz * cos - nx * sin },
      ...{ y: y + over, width: Math.max(2.4, wide + 0.8) },
    }));
}

// A level place before each of them, for the land to come up to it where nothing is told to stand round that side of the house.
const PLACE = { half: 1.8, deep: 2.6, blend: 5 },
  placeOf = ({ x, z, nx, nz, y }) => ({
    points: [
      [-PLACE.half, 0],
      [PLACE.half, 0],
      [PLACE.half, PLACE.deep],
      [-PLACE.half, PLACE.deep],
    ].map(([along, out]) => [x + nx * out - nz * along, z + nz * out + nx * along]),
    ...{ y, blend: PLACE.blend },
  });

// What a house lays before its doors, as `footOfDoor` takes it: a flight is left at the end that is away from the door.
const laidBefore = ({ areas, flights }, { x, z }) => [
  ...areas.map(({ points, y }) => ({ points, y })),
  ...flights.map(({ from, to, y0, y1, width }) => ({
    ...{ points: wayGround([from, to], width).sides.flat(), width },
    y: Math.hypot(from[0] - x, from[1] - z) > Math.hypot(to[0] - x, to[1] - z) ? y0 : y1,
  })),
];

const CELL = 2; // metres between the points at which the land's height is held
const UP = 3; // metres over the land from which on a door is one to a roof or a balcony

/**
 * @param {object[]} plans The buildings that are walked into, each with what stands round it as `around`.
 * @returns {object} The options of `createLaidLand`.
 */
export function campusGround(plans) {
  const rounds = plans.map(plan => groundAround(plan, plan.around ?? {})),
    doors = plans.map(plan => doorsOut(plan).filter(({ x, z, y }) => y - bareLand(x, z) < UP)),
    { roads, paths, flights, steps } = gradeCampus({
      own: rounds.flatMap(round => round.flights),
      feet: doors.flatMap((each, i) => each.map(door => footOfDoor(door, laidBefore(rounds[i], door)))),
    }),
    graded = (rows, spare, blend) => rows.map(({ line, width }) => ({ line, width: width + spare, blend }));
  return {
    ...{ size: 832, cell: CELL, bound: 470, heightAt: bareLand },
    base: { surface: 'grass', colour: 0x7d8748, wear: 0.5, seed: 4 },
    grades: [
      ...graded(roads, 1.5, 9),
      ...graded(paths, 0.6, 6),
      ...landingsOf(flights, { cell: CELL }),
      ...LEVELS.map(({ points, y }) => ({ points, y, blend: 3 })),
      ...doors.flat().map(placeOf),
      ...rounds.flatMap(({ grades }) => grades),
    ],
    areas: [
      ...each(WOODS, FOREST),
      ...each(LAWNS, LAWN),
      ...paths.map(({ line, width, surface }) => ({
        ...PAVERS,
        ...STONES[surface],
        line: flat(line),
        width,
        edge: { width: 0.1, colour: 0x8d8981 },
      })),
      ...each(PARKING, { ...ASPHALT, colour: 0x5e5f61, seed: 0, edge: KERBSTONE }),
      ...roads.map(({ line, width, isLane }) => ({
        ...ASPHALT,
        colour: isLane ? 0x5a5b5e : 0x515255,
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
