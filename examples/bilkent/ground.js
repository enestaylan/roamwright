/**
 * The ground of the campus as `createLaidLand` takes it: lawns, woods, roads with their kerbs, car parks, paving, beds and steps, by the map's outlines.
 * @module
 */
import { groundAround } from 'roamwright/geometry/premises/around-house.js';
import { groundUnder, readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { footOfDoor, groundThrough, landingsOf } from 'roamwright/geometry/ground/fitted-ways.js';
import { roadMarks } from 'roamwright/geometry/ground/road-marks.js';
import { workedHeights } from 'roamwright/geometry/ground/ground-heights.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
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

// The heights the paving has to meet, `[x, z, y]`: what lies round it, both ends of each flight in it, the doors that open on it.
function knownInPaving({ flights, doors, grades }) {
  const heightAt = workedHeights({ heightAt: bareLand, grades }),
    isIn = ([x, z]) => insidePolygon(PRECINCT, x, z),
    rim = PRECINCT.flatMap(([ax, az], i) => {
      const [bx, bz] = PRECINCT[(i + 1) % PRECINCT.length],
        parts = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / EVERY));
      return Array.from({ length: parts }, (_, k) => [ax + ((bx - ax) * k) / parts, az + ((bz - az) * k) / parts]);
    });
  const steps = flights.filter(({ from, to }) => isIn(from) || isIn(to)),
    // where no steps are near, the land's own lie, taken far apart
    open = Array.from({ length: 24 * 24 }, (_, i) => [-160 + (i % 24) * SPARSE, -110 + Math.floor(i / 24) * SPARSE]).filter(
      ([x, z]) => isIn([x, z]) && steps.every(({ from }) => Math.hypot(from[0] - x, from[1] - z) > SPARSE),
    );
  return [
    ...[...rim, ...open].map(([x, z]) => [x, z, heightAt(x, z)]),
    ...steps.flatMap(({ from, to, width, y0, y1 }) => {
      const run = Math.hypot(to[0] - from[0], to[1] - from[1]),
        across = [-(to[1] - from[1]) / run, (to[0] - from[0]) / run];
      return [-0.4, 0, 0.4].flatMap(
        side =>
          [[from, y0], [to, y1]].map(([[x, z], y]) => [x + across[0] * width * side, z + across[1] * width * side, y]), // prettier-ignore
      );
    }),
    ...doors.filter(({ x, z }) => isIn([x, z])).map(({ x, z, y }) => [x, z, y]),
  ];
}
const EVERY = 5, // metres along its rim
  SPARSE = 18; // metres between the places within it

/**
 * @param {object[]} plans The buildings that are walked into, each with what stands round it as `around`.
 * @returns {object} The options of `createLaidLand`.
 */
export function campusGround(plans) {
  const rounds = plans.map(plan => groundAround(plan, plan.around ?? {})),
    doors = plans.map(plan => doorsOut(plan).filter(({ x, z, y }) => y - bareLand(x, z) < UP)),
    { roads, paths, flights } = gradeCampus({
      own: rounds.flatMap(round => round.flights),
      feet: doors.flatMap((each, i) => each.map(door => footOfDoor(door, laidBefore(rounds[i], door)))),
    }),
    graded = (rows, spare, blend) => rows.map(({ line, width }) => ({ line, width: width + spare, blend })),
    // the paths of the map end at the paving: over it the ground runs from step to step
    legs = paths
      .flatMap(({ line, width }) => line.slice(1).map((to, i) => ({ line: [line[i], to], width })))
      .filter(({ line: [a, b] }) => !insidePolygon(PRECINCT, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2)),
    fixed = [
      ...LEVELS.map(({ points, y }) => ({ points, y, blend: 3 })),
      ...doors.flat().map(placeOf),
      ...rounds.flatMap(({ grades }) => grades),
    ],
    around = [...graded(roads, 1.5, 9), ...graded(legs, 0.6, 6)];
  return {
    ...{ size: 832, cell: CELL, bound: 470, heightAt: bareLand },
    base: { surface: 'grass', colour: 0x7d8748, wear: 0.5, seed: 4 },
    grades: [
      ...around,
      { points: PRECINCT, y: groundThrough(knownInPaving({ flights, doors: doors.flat(), grades: [...around, ...fixed] })), blend: 3 },
      ...landingsOf(flights, { cell: CELL, blend: 5 }),
      ...fixed,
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
