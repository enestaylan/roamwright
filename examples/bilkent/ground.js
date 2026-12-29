/**
 * The ground of the campus as `createLaidLand` takes it: lawns, woods, roads with their kerbs, car parks, paving, beds and steps, by the map's outlines.
 * @module
 */
import { groundAround } from 'roamwright/geometry/premises/around-house.js';
import { groundUnder } from 'roamwright/geometry/premises/building-plan.js';
import { doorsOut, laidBefore, placeBefore } from 'roamwright/geometry/premises/doors-out.js';
import { steppedPaving } from 'roamwright/geometry/ground/stepped-paving.js';
import { footOfDoor, landingSlabs, landingsOf, pastSteps } from 'roamwright/geometry/ground/fitted-ways.js';
import { roadMarks } from 'roamwright/geometry/ground/road-marks.js';
import { roadSurface } from 'roamwright/geometry/ground/road-surface.js';
import { heldHeights, workedHeights } from 'roamwright/geometry/ground/ground-heights.js';
import { createNaturalCover } from 'roamwright/geometry/land/natural-cover.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { LAND, countryAreas, isBeyond } from './country.js';
import { BEDS, LAWNS, PARKING, PATHS, POINTS, WALLS, WOODS } from './data/map.js';
import { LEVELS, PRECINCT, bareLand, gradeCampus } from './levels.js';
import { FAR_ROADS, NEAR_ROADS, courts, lakes } from './outskirts.js';
import { KERB, onRoads } from './roads.js';
import { besideRoad, staffAreas, staffGrades } from './staff-quarter.js';
import { squareAreas, squareBasins } from './square.js';
import { thingsInPaving } from './things.js';

const ASPHALT = { surface: 'asphalt', rise: -KERB, wear: 0.55, group: 'road' },
  KERBSTONE = { width: 0.18, surface: 'granite', colour: 0x9b978f, wear: 0.4 },
  LAWN = { surface: 'grass', colour: 0x7f8351, wear: 0.45, seed: 3 },
  BED = {
    surface: 'grass',
    colour: 0x59683a,
    wear: 0.25,
    seed: 2,
    edge: { width: 0.16, rise: 0.09, surface: 'granite', colour: 0xaaa59b, wear: 0.4 },
  },
  PAVERS = { surface: 'flags', colour: 0x9a948b, seed: 2, wear: 0.5, group: 'paving' },
  // the panels of setts between smooth bands that all the campus's walks have
  PANELS = { surface: 'setts', colour: 0x9c948b, seed: 5, wear: 0.45, turn: 0.055, group: 'paving' },
  LANDING = { surface: 'granite', colour: 0x9a958c, wear: 0.5, group: 'paving' },
  STONES = {
    sett: { surface: 'setts', colour: 0x8f8b86, seed: 4 },
    concrete: { surface: 'concrete', colour: 0xa29e96 },
    asphalt: { surface: 'asphalt', colour: 0x66676a },
  };

const flat = line => line.map(([x, , z]) => [x, z]),
  each = (rows, look) => rows.map(line => ({ ...look, points: readMapLine(line) }));

// White bars over a road at every crossing the map has, square to it.
function zebras() {
  const roads = NEAR_ROADS.filter(({ isLane }) => !isLane).map(({ line, width }) => ({ width, line: readMapLine(line) }));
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
    return [{ line: [[px - uz * half, pz + ux * half], [px + uz * half, pz - ux * half]], bars: { long: 3.4, wide: 0.5, gap: 0.5 }, rise: -KERB }]; // prettier-ignore
  });
}

// Mown grass: strawy under the woods, and thin and trodden bare along the paths, most where they are narrow for all who come by.
const CELL = 2; // metres between the points at which the land's height is held
const grassOfCampus = () =>
  createNaturalCover({
    ...{ country: 'lawn', seed: 7, held: CELL, tones: { grass: 0x6a7343, straw: 0x94895c } },
    areas: WOODS.map(line => ({ points: readMapLine(line), soft: 2.5, dry: 0.62, damp: 0.05, worn: 0.3 })),
    ways: PATHS.map(({ line, width }) => ({ line: readMapLine(line), width: width + 0.24, worn: width < 3 ? 0.74 : 0.52 })),
  });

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
      level: rounds.flatMap(({ grades }) => grades.map(({ points }) => points)),
      feet: doors.flatMap((each, i) => each.map(door => pastSteps(footOfDoor(door, laidBefore(rounds[i], door)), rounds[i].flights))),
    }),
    graded = (rows, spare, blend) => rows.map(({ line, width }) => ({ line, width: width + spare, blend, bank: 2 })),
    // the paths of the map end at the paving, over which the ground runs from step to step, and at a court dug down, whose floor is no land
    apart = [PRECINCT, ...rounds.flatMap(({ sunk }) => sunk)],
    legs = paths
      .flatMap(({ line, width }) => line.slice(1).map((to, i) => ({ line: [line[i], to], width })))
      .filter(({ line: [a, b] }) => !apart.some(points => insidePolygon(points, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2))),
    open = lakes(bareLand),
    fixed = [
      ...LEVELS.map(({ points, y }) => ({ points, y, blend: 3 })),
      ...staffGrades(),
      ...doors.flat().map(door => placeBefore(door)),
      ...rounds.flatMap(({ grades }) => grades),
    ],
    around = [
      ...roads.flatMap(road => graded([road], besideRoad(road), 7)).map(road => ({ ...road, first: true })),
      ...graded(legs, 0.6, 5),
    ],
    grades = [
      ...around,
      steppedPaving({
        points: PRECINCT,
        first: [-160, -110],
        heightAt: workedHeights({ heightAt: bareLand, grades: [...around, ...fixed], cell: CELL }),
        flights,
        doors: doors.flat(),
        edges: rounds.flatMap(({ brinks, grades }) => [...brinks, ...grades.flatMap(({ points, y }) => points.map(([x, z]) => [x, z, y]))]),
      }),
      ...landingsOf(flights, { cell: CELL, blend: 5 }),
      ...fixed,
      ...open.grades,
    ],
    slabs = landingSlabs(flights, { heightAt: heldHeights(workedHeights({ heightAt: bareLand, grades, cell: CELL }), CELL) }).map(slab => ({
      ...slab,
      ...LANDING,
    })),
    // roads and car parks are one sheet of asphalt with one kerb round it
    { areas: sheet, kerbs } = roadSurface({ roads, lots: PARKING.map(line => readMapLine(line)) }),
    asphalt = sheet.map(({ road, lot, ...area }) => ({
      ...ASPHALT,
      ...(lot !== undefined
        ? { colour: 0x5e5f61, seed: 0 }
        : roads[road].isLane
          ? { colour: 0x5a5b5e, seed: 0 }
          : { colour: 0x515255, seed: 1 }),
      ...area,
      edge: false,
    })),
    ways = paths.map(({ line, width, surface }) => ({
      ...PAVERS,
      ...STONES[surface],
      line: flat(line),
      width,
      edge: { width: 0.1, colour: 0x8d8981 },
    })),
    isOver = ({ line, points = line }) => points.some(isBeyond),
    isInSquare = ({ points }) => insidePolygon(PRECINCT, ...points[0]);
  return {
    ...{ rect: LAND, cell: CELL, bound: 2050, heightAt: bareLand },
    base: { surface: 'grass', colour: 0x7c8250, wear: 0.5, seed: 4 },
    grades,
    areas: [
      ...each(WOODS, { surface: 'grass', colour: 0x757c49, wear: 0.55, seed: 4 }), // near to the lawns' own colour: where a wood ends the grass changes by its cover, softly
      ...each(LAWNS, LAWN),
      ...courts(),
      ...ways,
      ...staffAreas(),
      ...slabs.filter(slab => !isInSquare(slab)),
      ...asphalt,
      ...onRoads(),
      ...roadMarks(zebras()),
      { ...PANELS, points: PRECINCT, edge: { width: 0.12, colour: 0x8d8981 } },
      ...slabs.filter(isInSquare),
      ...each(BEDS, BED),
      ...squareAreas(),
      ...thingsInPaving(),
      ...rounds.flatMap(({ areas }) => areas),
    ],
    kerbs: kerbs.map(line => ({ ...KERBSTONE, line, group: 'road' })),
    flights: [...flights, ...rounds.flatMap(round => round.flights)],
    holes: plans.map(groundUnder),
    basins: [...squareBasins(), ...open.basins],
    fans: [{}, { panel: 2.2 }],
    water: { around: 0.2, foam: 1, dapple: 0.5, wind: 0.85 },
    cover: grassOfCampus(),
    round: {
      size: 4800,
      later: 900,
      cell: 16,
      base: { surface: 'grass', colour: 0x979064, wear: 0.65, seed: 4 },
      areas: [
        ...countryAreas(),
        ...each(
          WOODS.filter(line => readMapLine(line).some(isBeyond)),
          { surface: 'grass', colour: 0x757c49, wear: 0.55, seed: 4 },
        ),
      ],
      ways: [...courts(), ...ways, ...asphalt].filter(isOver),
      hem: 5,
    },
    roads: [...NEAR_ROADS, ...PATHS.map(row => ({ ...row, isPath: true }))]
      .map(({ name, width, line, isPath }) => ({
        name,
        width,
        line: readMapLine(line),
        isPath,
      }))
      .concat(FAR_ROADS),
    walls: WALLS.map(line => readMapLine(line)),
  };
}
