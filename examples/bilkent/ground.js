/**
 * The ground of the campus as `createLaidLand` takes it: lawns, woods, roads with their kerbs, car parks, paving, beds and steps, by the map's outlines.
 * @module
 */
import { GRASS_LITTER, KERB_STONES, OWN_EARTH } from 'roamwright/geometry/builder/city-surface.js';
import { groundAround } from 'roamwright/geometry/premises/around-house.js';
import { groundUnder } from 'roamwright/geometry/premises/building-plan.js';
import { doorsOut, laidBefore, placeBefore } from 'roamwright/geometry/premises/doors-out.js';
import { steppedPaving } from 'roamwright/geometry/ground/stepped-paving.js';
import { footOfDoor, landingSlabs, landingsOf, pastSteps, stairAprons } from 'roamwright/geometry/ground/fitted-ways.js';
import { roadHeights } from 'roamwright/geometry/ground/graded-roads.js';
import { crossingKerbs } from 'roamwright/geometry/ground/path-aprons.js';
import { roadMarks } from 'roamwright/geometry/ground/road-marks.js';
import { besideLine } from 'roamwright/geometry/ground/kerb-side.js';
import { flightsBeside } from 'roamwright/geometry/ground/outdoor-flight.js';
import { heldHeights, workedHeights } from 'roamwright/geometry/ground/ground-heights.js';
import { createNaturalCover } from 'roamwright/geometry/land/natural-cover.js';
import { createNotedAnswers } from 'roamwright/math/numbers/noted-answers.js';
import { insetPolygon, insidePolygon, polygonArea, polygonCentre } from 'roamwright/math/plane/polygon.js';
import { playYardLand } from 'roamwright/geometry/towns/play-yard.js';
import { turnedAbout } from 'roamwright/math/plane/turned.js';
import { ROADS_ALONE, WALKS_OPEN } from './data/worked.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { GREEN_UNMOWN, GREEN_WAYS, greenAreas, greenLevels, greenTable, tableSlopes } from './green/ground.js';
import { GREEN } from './green/layout.js';
import { BARE_FACES, VALLEY_TRACK, WEST_COVER, WEST_CUT, WEST_GRASS } from './around/west-bank.js';
import { COUNTRY } from './around/hold.js';
import { TERRACE, west } from './mosque/site.js';
import { forecourtMouths, gardenCover, lotGrade, overWays, underWays } from './mosque/way.js';
import { sideDriveAreas, stripMouths } from './around/side-drives.js';
import { DRIVE_STUFF, GATE_PARK } from './data/side-drives.js';
import { portalWalk, railFlights, yardGround } from './way-rails.js';
import { avenueAreas } from './center/avenue.js';
import { BARS_DOWNHILL, BARS_UPHILL } from './data/avenue.js';
import { junctionAreas } from './center/junctions.js';
import { centerGrounds } from './center/grounds.js';
import { islandAreas, wedgeCover } from './gate-circle-ground.js';
import { LIBRARY_PASSAGE } from './center/library-bed.js';
import { DRY, DRY_COVER, LAND, MOWN, SOUTH_FIELD, countryAreas, countryCover, isBeyond } from './country.js';
import { DRY_GROUND, PALE_ASPHALT, WORKS_GROUND } from './data/dry-ground.js';
import { LAID_BARE, SINCE_TRACKS, SITE_COVER } from './data/since-the-map.js';
import {
  BEDS,
  BEND_BED,
  COMMITTEE_PARK,
  LAWNS,
  LOWER_PARK,
  MARKET_PARK,
  PARKING,
  MOWN_GROVE,
  PINE_BEND,
  POINTS,
  RIDGE_ROWS,
  SPORTS_HALL_PARK,
  WALLS,
  WOODS,
  WORKS_PARK,
  PATHS,
} from './data/map.js';
import { coffeeGrounds } from './coffee-house/grounds.js';
import { CYPRESS_RETURN, RESEARCH_COURTS } from './data/research-courts.js';
import { VERGES } from './data/planting.js';
import { aboveCrossing, slopeAprons } from './dorms/crossings.js';
import { WALKED_INTO } from './dorms/index.js';
import { CAFE_CORNER, SOUTH_CORNER } from './dorms/new.js';
import { LEVEL_HERE, groundsHere } from './dorms/sports-ground.js';
import { LEVELS, PRECINCT, bareLand, gradeCampus } from './levels.js';
import { courtGround } from './lojmans/courts.js';
import { CLEARING, LOWER_COVER, LOWER_GRASS, LOWER_WALL } from './around/lower-bank.js';
import { SLOT } from './around/slot-path.js';
import { DRY_DITCH, VERGE_COVER, VERGE_GRASS } from './around/eastern-verge.js';
import { STEPPE_COVER } from './around/fields.js';
import { DORM_SLOPE_COVER } from './around/dorm-slope.js';
import { HILL_BARE, HILL_COVER, HILL_GRASS, HILL_TRACKS, OLD_TRACE } from './around/east-hill.js';
import { GARDEN_TRACKS } from './around/market-bank.js';
import { coveredGround, quarterCover } from './lojmans/cover.js';
import { PLAYGROUND } from './lojmans/playground.js';
import { schoolGround, schoolSteps } from './lojmans/school.js';
import { slopeGround } from './lojmans/slope.js';
import { BOULEVARD_SOUTH, FAR_ROADS, PAVED_LOTS, ROUND_ROADS, courts, lakes, roadSheet } from './outskirts.js';
import { clubAreas } from './estates/club.js';
import { estateCourts } from './estates/courts.js';
import { pathAreas } from './estates/paths.js';
import { pondAreas } from './estates/pond.js';
import { STREETS, streetAreas, streetMouths } from './estates/streets.js';
import { estateCover } from './estates/wood.js';
import { AT, FOOTPRINT, SHELF, landUnder, shelfAt } from './odeon/figures.js';
import { onRoads } from './roads.js';
import {
  ASPHALT,
  HEXAGONS,
  INTERLOCKED,
  KERB,
  KERB_WIDTH,
  PAINT,
  RESEARCH_VERGES,
  YELLOW,
  classOf,
  isMown,
  kerbSides,
  openParts,
  wayAt,
} from './road-looks.js';
import { ROUNDABOUT_BED, roundaboutRing } from './roundabout.js';
import { HOUSE_STEPS, besideRoad, staffAreas, staffGrades } from './staff-quarter.js';
import { PANELS, squareAreas, squareBasins } from './square.js';
import { shelterPads } from './stops.js';
import { GARDENS, WALK_LAWNS } from './data/promenade.js';
import { thingsInPaving } from './things.js';
import { WALKS } from './walks.js';

const BASALT = { sett: 0.095, joint: 0.005, dark: 0.53, relief: 0.004, spread: 0.52, moss: 0.6 },
  STEPPE = { surface: 'grass', colour: SOUTH_FIELD.strawColour, wear: 0.65, seed: OWN_EARTH, covered: true }, // brown earth through dry grass, measured in photographs from the boulevard
  SLOPE = 2, // which of the map's greens is no lawn but the dry hills to the south-east, set with pines
  KERBSTONE = { width: KERB_WIDTH, surface: 'granite', colour: 0xae9d89, wear: 0.5, seed: KERB_STONES },
  LAWN = { surface: 'grass', colour: MOWN.grass, wear: 0.45, seed: GRASS_LITTER.leaves },
  BED = {
    surface: 'grass',
    colour: 0x59683a,
    wear: 0.25,
    seed: 2,
    edge: { width: 0.16, rise: 0.09, surface: 'granite', colour: 0xaaa59b, wear: 0.4 },
  },
  NORTH = -60, // the footways over the northern lawns are slabs
  SLABS = { surface: 'flags', colour: 0xc6c5c4, seed: 3, wear: 0.55, group: 'paving' },
  OUTSIDE = AT.x + 6, // west of it the Odeon stands in the slope, and no earth is heaped higher round it than the slope is
  ODEON_LAND = { surface: 'grass', colour: 0x606646, wear: 0.55, seed: 4 }, // laid as finely as a road is
  LANDING = { surface: 'granite', colour: 0x9a958c, wear: 0.5, group: 'paving' },
  STONES = {
    flags: { ...SLABS, colour: 0xd0c9b9 },
    paleFlags: { ...SLABS, colour: 0xd8d0c2 }, // the walks at Çatı (dorms/50, 28)
    sett: { surface: 'setts', colour: 0xb0afaa, seed: 4 },
    concrete: { surface: 'concrete', colour: 0xa29e96 },
    red: { surface: 'setts', colour: 0xb99a92, seed: 4 }, // small square ones with a pattern, faded
    asphalt: { surface: 'asphalt', colour: 0xb3b0a7 },
  };

/** @param {string} surface As `surfaceAt` names it. @returns {boolean} Whether plants, posts and signs stand in it: whatever else is laid is walked or driven on, or lies in a house. */
export const isSoil = surface => surface === 'grass' || surface === 'soil' || surface === 'unpaved';
/** @param {string} surface As {@link isSoil} takes it. @returns {boolean} Whether it is a stair, a landing or the slabs at its foot. */
export const isSwept = surface => surface === 'stone' || surface === 'granite';
// what the map still has of beds where the plaza and its green were laid out anew
const BEDS_LEFT = BEDS.filter(
  line => !GARDENS.has(line) && !insidePolygon(GREEN, ...polygonCentre(readMapLine(line))) && !line.startsWith('41.3,-95.3'),
);

const flat = line => line.map(([x, , z]) => [x, z]),
  each = (rows, look) => rows.map(line => ({ ...look, points: readMapLine(line) }));

let crossed = null;
/** @returns {object[]} Every crossing the map has: as `roadAt` gives a place on a road, `half` from its middle to where the last bar ends. */
export const crossings = () =>
  (crossed ??= readMapLine(POINTS.crossings)
    .map(([x, z]) => wayAt(x, z, 2))
    .filter(Boolean)
    .map(here => ({ ...here, half: here.half - 0.3 })));
/** @returns {object[]} Those and the crossings of the west road, which are painted with it (`center/avenue.js`): wherever a driver has to see who crosses. */
export const everyCrossing = () => [
  ...crossings(),
  ...[...BARS_UPHILL, ...BARS_DOWNHILL].map(([x, z]) => wayAt(x, z, 2)).map(here => ({ ...here, half: here.half - 0.3 })),
];
// White bars over it.
const zebras = () =>
  crossings().map(({ x, z, over: [ox, oz], half }) => ({
    ...{ line: [[x - ox * half, z - oz * half], [x + ox * half, z + oz * half]], bars: { long: 3.4, wide: 0.5, gap: 0.5 }, ...PAINT }, // prettier-ignore
  }));
// At both its ends the kerb is lowered: the pavement runs down to the road.
const loweredKerbs = isOnRoad => {
  const LOW = [
      { line: [LIBRARY_PASSAGE.from, LIBRARY_PASSAGE.to], away: 3 }, // level with the road already
      { line: [[124, 208], [124.4, 212]], away: 0.8 }, // the head of a stair lies at the kerb
      { line: [[660, -1579], [680, -1579]], away: 6 }, // the landings of the two malls lie level with the road
      ...PATHS.filter(({ crossingWidth }) => crossingWidth).map(({ line }) => ({ line: readMapLine(line), away: 2 })), // with aprons of their own flags
    ], // prettier-ignore
    isIsland = (x, z) => Math.hypot(x - 133, z - 170) > 3, // the wall of the ramp stands behind this pavement
    include = (x, z) => !LOW.some(({ line, away }) => isBy(line, [x, z], away));
  return crossings().flatMap(crossing =>
    crossingKerbs(crossing, isOnRoad, { rise: ASPHALT.rise, flare: 0.9, paving: LANDING, include, isIsland }),
  );
};
const isBy = (line, [x, z], reach) =>
  line.some(([bx, bz], i) => {
    if (!i) return false;
    const [ax, az] = line[i - 1],
      [dx, dz] = [bx - ax, bz - az],
      along = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - ax - dx * along, z - az - dz * along) < reach;
  });

// Mown grass: strawy under the woods, and thin and trodden bare along the paths, most where they are narrow for all who come by; nobody waters
// the slopes at the campus's edge.
const CELL = STEPPE_COVER.held, // metres between the points at which the land's height is held
  TILE = 72; // and to a side of the squares it is drawn in: a third fewer draws over the whole campus than with 48
const fromSquare = line => Math.hypot(line[line.length >> 1][0] + 30, line[line.length >> 1][1] - 60); // metres from the middle of the campus to that of a line
const LEAF_BED = { grass: 0x606646 };
// Both grids sample the same soil where a slope crosses their common edge.
const banks = [
  ...quarterCover(),
  ...DORM_SLOPE_COVER,
  ...HILL_COVER,
  ...[CLEARING, WEST_CUT].map(points => ({ points, soft: 3, dry: 0.3, tones: LEAF_BED })),
  LOWER_COVER,
];
// Paths continue onto the fine road tiles beyond the campus.
const wornWalks = WALKS.map(({ line, width }) => ({ line: readMapLine(line), width: width + 0.24, worn: width < 3 ? 0.74 : 0.52 })).filter(
  ({ line }) => !line.some(([x, z]) => insidePolygon(GREEN, x, z)),
);
// The outer woods run across both grids. Their litter thins gradually into open steppe.
const estateBeds = estateCover();
const woodBeds = WOODS.map(line => {
  const points = readMapLine(line);
  if (points.some(isBeyond)) return { points, soft: 12, dry: 0.23, damp: 0.12, worn: 0.3, tones: LEAF_BED };
  return {
    points,
    soft: 3.5,
    strays: line === PINE_BEND ? 0 : 4,
    damp: 0.05,
    ...(line === PINE_BEND
      ? { dry: 0.95, worn: 0.39, tones: { straw: 0xb89f80, earth: 0x998268 } }
      : { dry: 0.62, worn: 0.3, tones: LEAF_BED }),
  };
});
// Inside the bend between 1609 and 1610 the pines stand over pale needles, with only a little rough grass at the verge.
const grassOfCampus = () =>
  createNaturalCover({
    ...{ country: 'lawn', seed: 7, held: CELL, tones: MOWN },
    areas: [
      ...DRY_COVER,
      ...woodBeds,
      // The verge is worn to earth under the ash trees behind the uphill stop.
      { x: 5, z: -224, radius: 8, soft: 4, dry: 0.94, damp: 0.02, worn: 0.8 },
      // A dry, trampled nose at the turn, with straw left on the uphill side (around/44, 94).
      { x: 228, z: -153, radius: 6, soft: 3, dry: 0.98, damp: 0, worn: 0.73, stony: 0.18, tones: { earth: 0xb39570, straw: 0xc1a476 } },
      ...banks,
      ...estateBeds.filter(({ points }) => points.some(point => !isBeyond(point))),
      ...WEST_COVER,
      ...VERGE_COVER,
      ...SITE_COVER,
      ...DRY_GROUND.map(({ line, cover }) => ({ points: readMapLine(line), ...cover })),
      ...LAID_BARE.cover,
    ],
    unmown: [
      ...GREEN_UNMOWN,
      ...ROUND_ROADS.flatMap(road =>
        ((!road.isMown && VERGES[classOf(road)]) || []).flatMap(({ side, back, deep, tall, isOutside }) => {
          const line = besideLine(road.line, side * (road.width / 2 + back + deep / 2));
          if (isOutside && fromSquare(line) < fromSquare(road.line)) return [];
          return openParts(line, (x, z) => !isMown(x, z)).map(part => ({ line: part, width: deep, soft: 0.8, tall }));
        }),
      ),
      { line: readMapLine('225,-161 228,-157 231,-156'), width: 3.7, soft: 1, tall: 0.28 },
      ...HILL_GRASS,
      LOWER_GRASS,
      WEST_GRASS,
      ...VERGE_GRASS,
      ...DRY_GROUND.flatMap(({ unmown }) => (unmown ? [{ ...unmown, line: readMapLine(unmown.line) }] : [])),
    ],
    ways: [...wornWalks, ...GREEN_WAYS, ...GARDEN_TRACKS, ...HILL_TRACKS, ...SINCE_TRACKS, OLD_TRACE],
  });

let led = [];
/** @returns {{ x: number, z: number, nx: number, nz: number }[]} The doors that lead out of the houses one walks into, once the ground was laid (`campusGround`). */
export const doorsOfCampus = () => led;

let beside = [];
/** @returns {{ x: number, z: number, r: number }[]} What stands on the ground outside the houses one walks into (a bench, a cage for bags), once the ground was laid: nothing is planted within `r`. */
export const thingsByHouses = () => beside;

const UP = 3; // metres over the land from which on a door is one to a roof or a balcony

const OVERHEAD = 1.5, // metres over the ground floor from which on a thing hangs on a wall, and what grows may stand under it
  ELBOW = 1.6; // metres kept free round one that stands

// What of a house's outside things stands on the ground, each by its middle.
function standingBy({ at, turn = 0, around }) {
  const point = turnedAbout(...at, turn);
  return (around?.things ?? [])
    .filter(({ y = 0, places }) => places && y < OVERHEAD)
    .flatMap(({ wide = 0.6, places }) =>
      places.filter(Array.isArray).map(([along, across]) => {
        const [x, z] = point(along, across); // what stands on another thing's joint is no row of numbers, and stands where that does
        return { x, z, r: wide / 2 + ELBOW };
      }),
    );
}

/**
 * @param {object[]} plans As {@link campusGround} takes them.
 * @returns {{ rounds: object[], doors: object[][], asked: object }} What the houses bring with them of the ground, their doors out, and what both ask of the ways (`gradeCampus`).
 */
export function askedOfWays(plans) {
  const rounds = plans.map(plan => groundAround(plan, plan.around ?? {})),
    doors = plans.map((plan, i) =>
      doorsOut(plan, { leaveOut: rounds[i].sunk, onDecks: false, houses: plans }).filter(({ x, z, y }) => y - bareLand(x, z) < UP),
    );
  for (const plan of RESEARCH_COURTS) rounds.push(groundAround(plan, plan.around));
  led = doors.flat();
  beside = plans.flatMap(standingBy);
  rounds.push(schoolSteps()); // a closed house, whose doors lead nowhere
  return {
    ...{ rounds, doors },
    asked: {
      own: rounds.flatMap(round => round.flights),
      level: rounds.flatMap(({ grades }) => grades),
      // The theatre and mosque have their own paved approaches to the doors, and the dormitories have a walk before their steps already.
      feet: doors.flatMap((each, i) =>
        (WALKED_INTO.has(plans[i].name) ? [] : each)
          .filter(({ x, z }) => !insidePolygon(FOOTPRINT, x, z) && !insidePolygon(TERRACE.points, x, z))
          .map(door => pastSteps(footOfDoor(door, laidBefore(rounds[i], door)), rounds[i].flights)),
      ),
    },
  };
}

/** How the setts of the campus are laid, as `cityUniforms` takes it. */
export const FANS = [
  { ...BASALT, wide: 1.75, low: 0.3 },
  { ...BASALT, pattern: 'quarters', panel: 2, band: 0.35, trim: 0.24, pale: 1.09, rosy: 0.46 },
  { ...BASALT, pattern: 'rows' },
  { ...BASALT, pattern: 'hexagons', sett: 0.14, joint: 0.009, dark: 0.75, spread: 0.39, relief: 0.007 },
  HEXAGONS,
  INTERLOCKED,
];

/**
 * @param {object[]} plans The buildings that are walked into, each with what stands round it as `around`.
 * @param {boolean} [isAnew=false] Whether what is written down of it (`worked.js`) is worked out again.
 * @returns {object} The options of `createLaidLand`, and `noted`, the answers to what was asked of the roads.
 */
export function campusGround(plans, isAnew = false) {
  const noted = { alone: createNotedAnswers(isAnew ? '' : ROADS_ALONE), walks: createNotedAnswers(isAnew ? '' : WALKS_OPEN) },
    { rounds, doors, asked } = askedOfWays(plans),
    { roads, lots, paths, flights: drawn } = gradeCampus({ ...asked, isAnew }),
    // roads and car parks are one sheet of asphalt with one kerb round it, and steps end beside it
    { areas: sheet, kerbs, isOnRoad } = roadSheet(),
    flights = flightsBeside(drawn, isOnRoad, { most: 2, trim: true }).map(aboveCrossing),
    graded = (rows, spare, blend) => rows.map(({ line, width }) => ({ line, width: width + spare, blend, bank: 2 })),
    // the paths of the map end at the paving, over which the ground runs from step to step, and at a court dug down, whose floor is no land
    apart = [PRECINCT, ...rounds.flatMap(({ sunk }) => sunk)],
    legs = paths
      .flatMap(({ line, width }) => line.slice(1).map((to, i) => ({ line: [line[i], to], width })))
      .filter(({ line: [a, b] }) => !apart.some(points => insidePolygon(points, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2))),
    open = lakes(bareLand),
    // The road carries its grade across the market bays. The hillside drops away beyond the kerb (north/23, 26).
    marketRoad = roads.filter(({ line }) => isBy(flat(line), [203, -390], 3)),
    lowerRoad = roads.filter(({ line }) => isBy(flat(line), [239, -150.5], 3)),
    // The height grid takes in the hollow beyond Mescit's south-east kerb.
    // Carry the last aisle across its bays and let the grass bank take the fall.
    mescitAisle = roads.filter(({ line }) => isBy(flat(line), [246, 302], 3)),
    tennis = courtGround(bareLand),
    slope = slopeGround(bareLand),
    school = schoolGround(bareLand),
    play = playYardLand({ ...PLAYGROUND, y: bareLand(56, -706) }),
    // The triangles along a court take heights from the next grid points outside. Hold those too, ahead of estimated landings.
    terraces = LEVELS.filter(level => level.firm).map(({ points, y }) => ({
      points: insetPolygon(polygonArea(points) < 0 ? points.toReversed() : points, -CELL),
      y,
      firm: true,
      blend: 3,
    })),
    fixed = [
      { points: readMapLine(MARKET_PARK), y: roadHeights(marketRoad, 50), first: true, flat: 1.6, blend: 8, bank: 2 },
      { points: readMapLine(LOWER_PARK), y: roadHeights(lowerRoad, 55), first: true, flat: 1, blend: 9, bank: 2 },
      {
        points: readMapLine('232,302 270,301 270,310 232,310'),
        y: roadHeights(mescitAisle, 40),
        first: true,
        flat: CELL,
        blend: 6,
        bank: 2,
      },
      LOWER_WALL.grade,
      SLOT,
      DRY_DITCH,
      ...LEVELS.filter(level => !level.firm).map(({ name, ...level }) => ({ blend: 3, ...level })),
      ...staffGrades(),
      ...LEVEL_HERE.map(level => ({ blend: 7, ...level })),
      ...greenLevels(),
      ...doors.flat().map(door => placeBefore(door)),
      ...rounds.flatMap(({ grades }) => grades),
      ...estateCourts(bareLand).grades,
    ],
    // the ground is drawn from points a square apart: a car park is level as far beyond its kerb, so that the kerb runs even
    level = lots.map(lot => ({ ...lot, flat: CELL * Math.SQRT2 })),
    around = [
      ...roads.flatMap(road => graded([road], besideRoad(road), 7)).map(road => ({ ...road, first: true })),
      ...level,
      ...graded(legs, 0.6, 5),
    ],
    grades = [
      ...around,
      ...terraces,
      steppedPaving({
        points: PRECINCT,
        first: [-160, -110],
        heightAt: workedHeights({ heightAt: bareLand, grades: [...around, ...terraces, ...fixed], cell: CELL }),
        flights,
        doors: doors.flat(),
        edges: rounds.flatMap(({ brinks, grades }) => [...brinks, ...grades.flatMap(({ points, y }) => points.map(([x, z]) => [x, z, y]))]),
      }),
      ...landingsOf(asked.own, { feet: asked.feet, cell: CELL, blend: 5 }),
      ...landingsOf(flights, { cell: CELL, blend: 5 }),
      ...school.grades,
      ...fixed,
      CYPRESS_RETURN,
      ...open.grades,
      { points: SHELF, y: shelfAt, blend: 26 },
      { points: FOOTPRINT, y: (x, z) => Math.min(landUnder(x, z), x < OUTSIDE ? bareLand(x, z) : Infinity), blend: 1.5, firm: true },
      ...tennis.grades,
      ...slope.grades,
      ...play.grades,
      ...coffeeGrounds.grades,
      ...centerGrounds.grades,
      lotGrade,
      GATE_PARK,
      // Hold the planted bank beside the road until the walk reaches the verge.
      ...west.grades,
    ],
    laid = heldHeights(workedHeights({ heightAt: bareLand, grades, cell: CELL }), CELL),
    aprons = [...stairAprons(flights, { isOnRoad }), ...stairAprons(asked.own, { feet: asked.feet })].map(area => ({
      ...LANDING,
      ...area,
    })),
    slabs = [
      ...landingSlabs(flights, { heightAt: laid }),
      ...landingSlabs(asked.own, { heightAt: laid, feet: asked.feet, off: 0.015, blend: 0.6 }),
    ].map(slab => ({
      ...slab,
      ...LANDING,
    })),
    worn = new Map([
      [COMMITTEE_PARK, 0xb3b6b2],
      [MARKET_PARK, 0xcac3b6],
      [SPORTS_HALL_PARK, PALE_ASPHALT],
      [WORKS_PARK, 0xaaa398],
      [LOWER_PARK, 0xd0cbc1],
      [GATE_PARK.points, DRIVE_STUFF.gate.colour],
      ...Array.from(RIDGE_ROWS.keys(), line => [line, PALE_ASPHALT]),
    ]),
    avenue = ROUND_ROADS.filter(road => road.isAvenue),
    boulevard = { ...ASPHALT, wear: 0.36, colour: 0x8c8983, seed: 0, edge: false },
    junctions = junctionAreas(avenue, boulevard),
    { walks, pavement } = avenueAreas(avenue, boulevard, junctions.sweeps, isOnRoad),
    asphalt = sheet.flatMap(({ lot, points }) =>
      lot === undefined || lot >= PAVED_LOTS.length
        ? []
        : [{ ...ASPHALT, colour: worn.get(PARKING[lot] ?? PAVED_LOTS[lot]) ?? 0xb7b5ab, seed: 0, points, edge: false }],
    ),
    ways = paths
      .filter(path => !path.gradeOnly)
      .map(({ line, width, surface }) => ({
        ...(line.every(([, , z]) => z < NORTH) ? SLABS : PANELS),
        ...STONES[surface],
        line: flat(line),
        width,
        edge: { width: 0.1, colour: 0x8d8981 },
      })),
    beside = kerbSides(laid, noted.walks, isAnew),
    marked = [
      ...onRoads(crossings(), noted.alone),
      ...roadMarks(zebras()),
      ...roundaboutRing({ ...PAINT, colour: YELLOW, wear: 0.2 }),
      ...ROUNDABOUT_BED,
    ],
    sports = groundsHere(),
    ofHouses = rounds.flatMap(({ areas }) => areas),
    isOver = ({ line, points = line }) => points.some(isBeyond),
    // Both grids take the same strips across the north edge, including any stripe that straddles it.
    onCampus = ({ line, points = line, width = 0 }) => points.some(([x, z]) => z >= LAND.z0 - width / 2 && x < LAND.x1 + width / 2),
    pastCampus = ({ line, points = line, width = 0 }) => points.some(([x, z]) => z <= LAND.z0 + width / 2 || x >= LAND.x1 - width / 2),
    // Where a landing straddles the edge of the square, lay it over the paving on both sides.
    isInSquare = ({ points }) => points.some(point => insidePolygon(PRECINCT, ...point));
  return {
    ...{ rect: LAND, cell: CELL, tile: TILE, heightAt: bareLand, noted },
    base: { surface: 'grass', colour: 0x666a4b, wear: 0.5, seed: 4, covered: true },
    grades,
    areas: [
      ...each([...DRY, LAWNS[SLOPE]], { ...STEPPE, covered: true }), // up to the road, whose verge is mown
      { ...STEPPE, points: SOUTH_FIELD.verge },
      ...woodBeds.map(({ points }, i) => ({
        points,
        surface: 'grass',
        colour: LEAF_BED.grass,
        wear: 0.55,
        seed: WOODS[i] === PINE_BEND ? GRASS_LITTER.needles : GRASS_LITTER.leaves,
        covered: WOODS[i] !== MOWN_GROVE,
      })),
      ...each(LAWNS.toSpliced(SLOPE, 1), LAWN),
      ...DRY_GROUND.filter(({ turf }) => turf).map(({ line, turf }) => ({ ...turf, points: readMapLine(line) })),
      { ...STEPPE, points: CLEARING },
      { ...STEPPE, seed: 4, points: WEST_CUT },
      ...BARE_FACES.areas,
      ...WORKS_GROUND,
      coveredGround(),
      ...slope.areas,
      ...school.areas,
      ...play.areas,
      ...courts(),
      ...sports,
      ...aprons,
      ...tennis.areas,
      { ...SLABS, colour: 0xb9b4aa, points: CAFE_CORNER },
      ...beside.walks,
      { ...STONES.paleFlags, points: SOUTH_CORNER },
      ...LAID_BARE.areas,
      ...HILL_BARE,
      VALLEY_TRACK,
      ...ways,
      // The path from the car park widens between the hedges in L’s east court.
      {
        ...STONES.paleFlags,
        points: readMapLine('81.7,-18 84.2,-17.95 84.15,-15.5 85.1,-14.5 85,-7.8 83.94,-6.8 81.56,-6.85 80.6,-7.9 80.7,-14.6 81.65,-15.55'),
      },
      ...staffAreas(),
      ...slabs.filter(slab => !isInSquare(slab)),
      { ...PANELS, points: PRECINCT, edge: { width: 0.12, colour: 0x8d8981 } },
      ...greenAreas(),
      ...slabs.filter(isInSquare).map(slab => ({ ...slab, ...PANELS })),
      ...each(BEDS_LEFT, BED),
      // The footway meets this bed at its raised rim. Lay it over the walk like the other beds.
      { ...BED, covered: true, points: readMapLine(BEND_BED) },
      ...WALK_LAWNS,
      ...ofHouses.filter(({ line }) => line), // what leads to their doors ends at a road's kerb
      ...beside.islands,
      ...RESEARCH_VERGES,
      ...walks.filter(onCampus),
      ...shelterPads(laid, LAWN),
      ...slopeAprons(isOnRoad, ASPHALT.rise, PANELS, STONES),
      ...loweredKerbs(isOnRoad),
      ...stripMouths(isOnRoad, ASPHALT.rise).filter(onCampus),
      ...asphalt, // and with it the roads, over all that is told before them
      ...pavement.filter(onCampus),
      ...marked,
      greenTable(), // nothing is painted on it
      ...squareAreas(),
      ...thingsInPaving(),
      yardGround(),
      portalWalk(),
      ...ofHouses.filter(({ line }) => !line),
    ],
    kerbs: kerbs.map(line => ({ ...KERBSTONE, line, group: 'road', holds: ASPHALT })),
    flights: [...flights, HOUSE_STEPS, ...railFlights(), ...tableSlopes(laid, KERB), ...rounds.flatMap(round => round.flights)],
    holes: [...rounds.flatMap(round => round.holes), ...plans.map(groundUnder)],
    basins: [...squareBasins(), ...open.basins],
    fans: FANS,
    water: { color: 0x777043, clear: 0.18, skyShare: 0.16, around: 0.2, foam: 1, dapple: 0.5, wind: 0.85 },
    cover: grassOfCampus(),
    round: {
      rect: COUNTRY.hole,
      later: 900,
      cell: 16,
      fine: 4,
      base: STEPPE,
      areas: [
        ...countryAreas(),
        // The meadow continues beyond the courts, over the generated patches of farmland.
        { ...STEPPE, points: SOUTH_FIELD.straw },
      ],
      ways: [
        { ...ODEON_LAND, points: insetPolygon(FOOTPRINT, -9) ?? FOOTPRINT },
        ...[...courts(), ...sports, ...aprons, ...beside.walks, ...ways, ...slabs, ...beside.islands].filter(isOver),
        ...walks.filter(pastCampus),
        ...junctions.islands,
        ...islandAreas,
        ...centerGrounds.areas,
        ...underWays,
        ...ofHouses.filter(isOver),
        ...coffeeGrounds.areas, // its drive ends under the avenue
        ...streetAreas(),
        ...loweredKerbs(isOnRoad).filter(isOver),
        ...stripMouths(isOnRoad, ASPHALT.rise).filter(isOver),
        ...forecourtMouths(isOnRoad, ASPHALT.rise),
        ...asphalt.filter(isOver),
        ...ROUND_ROADS.filter(({ way }) => BOULEVARD_SOUTH.includes(way)).map(({ line, width }) => ({ ...boulevard, line, width })),
        ...sideDriveAreas(boulevard),
        ...overWays(boulevard),
        ...junctions.corners,
        ...pavement.filter(pastCampus),
        ...marked.filter(isOver),
        ...pathAreas(),
        ...pondAreas(),
        ...clubAreas(),
        ...estateCourts(bareLand).areas,
        ...streetMouths(roadSheet().isOnRoad),
      ],
      cover: createNaturalCover({
        ...STEPPE_COVER,
        ways: wornWalks.filter(isOver),
        areas: [
          ...countryCover(),
          ...woodBeds.filter(({ points }) => points.some(isBeyond)),
          ...banks.filter(({ x: cx, z: cz, radius, soft, points = [[cx + radius, cz - radius]] }) =>
            points.some(([x, z]) => x + soft >= LAND.x1 || z - soft <= LAND.z0),
          ),
          ...estateBeds,
          ...gardenCover,
          wedgeCover,
          ...centerGrounds.cover,
        ],
      }),
      hem: 5,
    },
    roads: [
      ...ROUND_ROADS.map(({ name, width, line }) => ({ name, width, line })),
      ...WALKS.map(({ name, width, line }) => ({ name, width, line: readMapLine(line), isPath: true })),
      ...FAR_ROADS,
      ...STREETS,
    ],
    walls: WALLS.map(line => readMapLine(line)),
  };
}
