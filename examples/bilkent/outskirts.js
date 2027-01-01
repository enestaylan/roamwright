/**
 * What stands and lies round the campus's main buildings, plain and true to the map: staff housing, dormitories and works, the quarter before the gate, the city beyond, each house by its
 * outline and storeys, all of them shut; roads, car parks, woods, lakes and courts. A place that another file builds in full is taken out here by the map's number for it.
 *
 * To build one in full, add its `way` to {@link MADE}, and its houses' plans to `plans` (`buildings.js`) or to `closedPlans` (`bodies.js`). To have the ground of a place laid finely, with
 * kerbs and graded roads, add its outline to {@link FINE}.
 * @module
 */
import { roadsEndingOn } from 'roamwright/geometry/ground/road-mouths.js';
import { coveredBy, roadAreas, roadSurface } from 'roamwright/geometry/ground/road-surface.js';
import { smoothRoads } from 'roamwright/geometry/ground/smooth-roads.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { courtOnOutline } from 'roamwright/geometry/towns/court-on-outline.js';
import { playCourt } from 'roamwright/geometry/towns/play-court.js';
import { nearestOnLine } from 'roamwright/math/plane/along-line.js';
import { readPackedLines } from 'roamwright/math/plane/packed-lines.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { isOfGround } from './dorms/sports-ground.js';
import { CITY_PARKING, CITY_ROADS, CITY_WOODS, LAKES, PITCHES, SWIMMING, TRACKS } from './data/beyond.js';
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { AVENUE, MIDDLES } from './data/avenue.js';
import {
  CADDE_WEST,
  DRIVES as MOSQUE_DRIVES,
  GREENS as MOSQUE_GREENS,
  LODGE,
  LOT as MOSQUE_LOT,
  WAYS_HERE as MOSQUE_WAYS,
  WAY_ON,
} from './data/mosque-way.js';
import { CUT_SHORT, GATE_MIDDLE, GATE_PARK, UNMAPPED } from './data/side-drives.js';
import { PICKUP } from './extras/pickup.js';
import { PARKING, ROADS, RING_MIDDLE, STAIR_PARK } from './data/map.js';
import { WAYS_HERE as CENTER_WAYS } from './center/grounds.js';
import { STAFF_ROWS } from './data/staff-houses.js';
import { WAYS_HERE } from './coffee-house/grounds.js';
import { lojmanPlace, lojmanPlan } from './lojmans/houses.js';
import { CAMPUS_HOUSES, CITY_HOUSES } from './data/plain-houses.js';
import { BARE_SINCE, NEW_HOUSES } from './data/since-the-map.js';
import { KERBS, LOJMAN_GROUND } from './data/worked.js';
import { ROUNDABOUT_LOT } from './roundabout.js';
import { STANDS_FOR } from './dorms/numbers.js';
import { HALL_WAYS } from './estates/club.js';
import { isOwnCourt } from './estates/courts.js';
import { ESTATE_WAYS } from './estates/houses.js';
import { POND_WAYS } from './estates/pond.js';
import { STREET_WAYS } from './estates/streets.js';
import { isInEstates } from './estates/wood.js';
import { isTennis } from './lojmans/courts.js';

/** Houses, car parks and roads of the map that something else builds: the number of each. */
export const MADE = new Set([
  ...WAYS_HERE,
  ...ESTATE_WAYS,
  ...STREET_WAYS,
  ...HALL_WAYS,
  ...POND_WAYS,
  ...CENTER_WAYS,
  ...MOSQUE_WAYS,
  ...STAFF_ROWS.flatMap(({ way, ways = [way] }) => ways), // `staff-quarter.js` has the staff's houses
  // The divided road from the gate to the eastern drive, and the links across it.
  204495341,
  1537412234,
  89872645,
  90064701,
  89872629,
  19790698,
  1092054027,
  1092054029,
  225759966,
  225759965,
  848617129,
  53904661,
  848617144,
  1017341630,
  225525383,
  227268474,
  227268415,
  67817920,
  89872638,
  53904988,
  1092054028,
  1147410982,
  227268473,
  227268466,
  // The drives either side of the guardhouse.
  1499306836,
  217931048,
  848617140,
  1537464251,
  204495301,
  204495336,
  434686851,
  // The arms of both junctions.
  172496982,
  53904754,
  172496973,
  208807787,
  213088652,
  970895204,
  974771796,
  974974109,
  974974110,
  974974111,
  974974112,
  974974113,
  19790700,
  227268506,
  227268509,
  974771794,
  1537412233,
]);
/** Keep the outlines on the map, but only the detailed buildings on the ground. */
// The Odeon stands separately. The small south-west annex belongs to the Center's fashion house.
export const RAISED = new Set([423422561, 1233512109, ...CITY_HOUSES.filter(row => row.file).map(row => row.way), ...STANDS_FOR]);

/** The ways of the boulevard from the eastern gate on to the south. */
export const BOULEVARD_SOUTH = [204495305, 204495340, 266740651];

/** Outlines, `x,z x,z ...`, in which the roads are laid as finely as the campus's own. */
export const FINE = [];

/** The way in from the eastern gate and the lanes that leave its circle, each with what lies at its kerbs: a walk before the fence, yellow lines round the islands (road/28 to 30). */
const GATE_LANES = new Map([
  [204495322, 'gate'],
  ...[848617139, 848617141, 848617142, 848617143, 1537464252].map(way => [way, 'gateLane']),
]);

const SEEN = 470, // metres from the square, within which one walks beside the kerbs
  EAST = 60, // and so much farther to the east, where the road bends down to the works,
  SOUTH = 320, // to the south,
  NORTH = 490; // and to the north, where the staff live
const fine = FINE.map(readMapLine),
  // those that the campus's own roads run into, too: no kerb goes across their mouths
  met = new Set([
    ...[722199556, 1296414797, 1537464255, 226055870, 208811971, 975620598, 975620599, 1181199101, 1181199102],
    ...[1181199103, 1181199104, 814086198, 975620597, 208807789, 848617134, 195649410, 195649412, 195649404, 195649409, 423118854],
    ...BOULEVARD_SOUTH,
  ]),
  isFine = ({ way, line }) => met.has(way) || line.some(([x, z]) => fine.some(outline => insidePolygon(outline, x, z))),
  read = rows => rows.filter(({ way }) => !MADE.has(way)).map(row => ({ ...row, line: readMapLine(row.line) })),
  told = [...CITY_ROADS.map(row => (CUT_SHORT.has(row.way) ? { ...row, line: CUT_SHORT.get(row.way) } : row)), ...UNMAPPED, WAY_ON].filter(
    ({ way }) => !MADE.has(way),
  ),
  cityRoads = read(told);

// What comes out on the boulevard is laid with it: round corners, one kerb, and the walk ends there. Then what comes out on such a drive before it has left the boulevard.
const boulevard = AVENUE.filter(({ leg }) => leg === 'south' || leg === 'north').map(({ line }) => ({ line: readMapLine(line) })),
  BY_BOULEVARD = 40, // metres
  mouths = roadsEndingOn(cityRoads, boulevard),
  forks = roadsEndingOn(cityRoads, mouths, {
    include: (x, z) => boulevard.some(({ line }) => nearestOnLine(line, x, z).away < BY_BOULEVARD),
  }),
  drives = new Set([...mouths, ...forks].map(({ way }) => way)),
  isLaid = road => drives.has(road.way) || GATE_LANES.has(road.way) || isFine(road);

/** The roads that are graded and have kerbs: the campus's own, those of a place in {@link FINE}, and what comes out on the boulevard, an `isDrive` on which nothing drives. Rows as `ROADS` has them. */
export const NEAR_ROADS = [
  ...ROADS,
  ...CADDE_WEST,
  ...MOSQUE_DRIVES,
  ...told
    .filter((_, i) => isLaid(cityRoads[i]))
    .map(row => (GATE_LANES.has(row.way) ? { ...row, isDrive: true, look: GATE_LANES.get(row.way) } : row))
    .map(row =>
      !row.look && drives.has(row.way) && !met.has(row.way) ? { ...row, isDrive: true, look: row.name ? 'outer' : 'drive' } : row,
    ),
];

/** The same as they are driven, bent and not cornered: rows as {@link NEAR_ROADS}, `line` as `[x, z]` points. */
export const ROUND_ROADS = smoothRoads(NEAR_ROADS.map(({ line, ...row }) => ({ ...row, line: readMapLine(line) })));

/**
 * @param {(road:object)=>number} order The place of a stretch on the route, counting from one. Ignore the rest.
 * @returns {number[][]} The route in driving order, on the bends laid for the roads.
 */
export const campusRoute = order =>
  ROUND_ROADS.filter(road => order(road) > 0)
    .sort((a, b) => order(a) - order(b))
    .flatMap(({ line }, i) => (i ? line.slice(1) : line));

/** @param {object} road A mapped drive. @returns {boolean} Whether it belongs to the divided road from the library up to Engineering. */
export const byLibrary = ({ drive }) => drive >= 6 || (drive < 0 && drive >= -3);

/** Both carriageways, in the direction of travel, ending where the long hill begins. */
export const LIBRARY_DRIVE = {
  out: campusRoute(road => byLibrary(road) && road.drive),
  back: campusRoute(road => byLibrary(road) && -road.drive),
};

/** Outer kerbs of the narrow parking strips on the east side of the library road, in driving order. */
export const LIBRARY_BAYS = [
  { lot: 32, kerb: readMapLine(PARKING[32]).slice(1, 4) },
  { lot: 33, kerb: readMapLine(PARKING[33]).slice(1, 3) },
];

/** Paving for the marked lots and the pull-in, in map order, before the circular junctions. */
export const PAVED_LOTS = [
  ...PARKING.map(line => readMapLine(line)),
  PICKUP.points,
  ROUNDABOUT_LOT,
  readMapLine(RING_MIDDLE),
  readMapLine(MOSQUE_LOT.outline),
  readMapLine(MOSQUE_GREENS.yard),
  GATE_MIDDLE,
  GATE_PARK.points,
];
// the island in the mouth of EE's forecourt has close corners, and the first bay lies hard by the wall (north/88, 89)
const isForecourt = lot => lot === PARKING.indexOf(STAIR_PARK);
const SHEET = {
  lotCorner: lot => (isForecourt(lot) || PAVED_LOTS[lot] === GATE_PARK.points ? 2.2 : 4),
  lotRound: lot => (isForecourt(lot) ? 0.5 : 1.5),
  roads: ROUND_ROADS,
  lots: [...PAVED_LOTS, ...MIDDLES.map(({ line: [[x, z]], width }) => roundOutline(x, z, width / 2))],
};
let sheet = null;
/**
 * Roads and car parks as the one sheet of asphalt they are, with one kerb round it.
 *
 * @returns {{ areas: object[], kerbs: number[][][], isOnRoad: (x: number, z: number) => boolean }} As `roadSurface` gives them, and whether a place lies on it. The kerbs are written down (`worked.js`).
 */
export function roadSheet() {
  if (!sheet) {
    const kerbs = readPackedLines(KERBS);
    sheet = { areas: roadAreas(SHEET), kerbs, isOnRoad: coveredBy(kerbs) };
  }
  return sheet;
}
/** @returns {number[][][]} The kerbs worked out anew, which takes a second: for `worked.js`. */
export const workKerbs = () =>
  roadSurface({ ...SHEET, isFine: (x, z) => x > -SEEN && x < SEEN + EAST && z > -SEEN - NORTH && z < SEEN + SOUTH }).kerbs;

/** The others, `line` read: strips of asphalt on the land. */
export const FAR_ROADS = cityRoads.filter(road => !isLaid(road));

// The tower beside the gate of the east campus, as photographs show it: it is not on the map yet.
const TOWER = { way: 28, storeys: 28, kind: 'flats', line: '1492.8,-35.3 1519.6,-32.6 1517.2,-8.7 1490.4,-11.4' };

/** The outlines of all plain houses, `[x, z]` points. */
export const PLAIN = [
  ...read([...CAMPUS_HOUSES, ...NEW_HOUSES]),
  ...read([...CITY_HOUSES, TOWER, LODGE]).map(row => ({ ...row, isFar: true })),
].map(({ line, ...row }) => ({
  ...row,
  points: line,
}));

// what a row's `roof` says, where it is not flat and grey
const ROOFS = {
    red: { form: 'hipped', colour: 0xa65b41 },
    panels: { panels: true }, // to the sun
    white: { colour: 0xdad6cb, plantColour: 0xc9c6bd },
    maroon: { colour: 0x5d3f3d },
    tan: { colour: 0xb9a98a },
  },
  // how a house of each kind looks: its walls in turn, its windows as shares of bay and storey, how high a storey is
  LOOKS = {
    dormitory: { colours: [0xddd0b2, 0xe2dfd6, 0xd6c5a2], window: [0.42, 0.48], bay: 3.2 },
    flats: { colours: [0xdccdb0, 0xd3c19c, 0xe0d8c6, 0xcfb79a], window: [0.5, 0.5], bay: 3.6 },
    office: { colours: [0xcfc6b4, 0xc7c8c4, 0xd9d6cc, 0xb8b0a2], window: [1, 0.5], bay: 3.2, storey: 3.5, isOffice: true },
    plaza: { colours: [0xe8e6e0], window: [1, 0.48], bay: 3.2, storey: 3.5, isOffice: true },
    school: { colours: [0xd9c9a4, 0xcfc3a5, 0xd8d2c4], window: [0.7, 0.5], bay: 3.6, storey: 3.6, isOffice: true },
    works: { colours: [0xb9bcbc, 0xc9c6bd, 0xaeb4b8], window: [0.6, 0.24], bay: 5, storey: 4.4, isOffice: true },
    shed: { colours: [0xe4e2da], window: [0.5, 0.3], bay: 4.5, storey: 3.4, isOffice: true }, // the karting's
    hall: { colours: [0xe2dfd6], window: [0.8, 0.6], bay: 4, storey: 4.8, isOffice: true },
    mall: { colours: [0xd9d4c8], window: [0.7, 0.3], bay: 6, storey: 5, isOffice: true },
  },
  WHITE = /^(77|8[12])\. Yurt/;

/**
 * The staff's houses among them.
 *
 * @param {(x: number, z: number) => number} groundAt The bare land.
 * @returns {{ row: object, place: object }[]} Each with where it stands (`lojmanPlace`).
 */
export const staffHouses = groundAt => {
  const outlines = PLAIN.map(({ points }) => points);
  return PLAIN.map(row => ({ row, place: lojmanPlace(row, groundAt, outlines) })).filter(({ place }) => place);
};

/**
 * @param {(x: number, z: number) => number} groundAt
 * @returns {object[]} The plans of the plain houses, as `closedSquares` takes them.
 */
export const plainPlans = groundAt => {
  const known = readPackedLines(LOJMAN_GROUND, 1, 0.01),
    staffs = new Map(staffHouses(groundAt).map(({ row, place }, i) => [row, lojmanPlan(row, place, known[i].flat())]));
  return PLAIN.filter(({ way }) => !RAISED.has(way)).map(row => {
    if (staffs.has(row)) return staffs.get(row);
    const { way, name = '', storeys, kind, roof, points, isFar, colour: painted } = row,
      { colours, ...look } = LOOKS[kind],
      [x, z] = points.reduce((sum, point) => [sum[0] + point[0] / points.length, sum[1] + point[1] / points.length], [0, 0]);
    return {
      ...{ name, at: [x, z], cell: isFar ? 640 : 220 },
      plain: {
        ...{ ...look, points, storeys, y: groundAt(x, z), seed: way % 251 },
        colour: painted ?? (WHITE.test(name) ? 0xe2dfd6 : colours[way % colours.length]),
        roof: { ...ROOFS[roof], eave: isFar ? 0 : 0.6 },
        door: !isFar,
      },
    };
  });
};

// pale with sun and dust as the campus's own (`ASPHALT`), but for the one road that was laid anew not long ago
const STRIP = { surface: 'asphalt', colour: 0xc2bfb7, wear: 0.85, seed: 0 },
  FRESH = { ...STRIP, colour: 0x6d6c6b, wear: 0.4 },
  // tennis on violet blue in a green floor, as the satellite shows nearly all of them; what has no lines here is turf
  COURTS = {
    tennis: { floor: 0x64639a, surround: 0x6b9474, wear: 0.4 },
    basketball: { floor: 0x9a6a58, surround: 0x8f6252, wear: 0.5 },
    soccer: { surface: 'grass', colour: 0x5f7f3e, wear: 0.15 },
    american_football: { surface: 'grass', colour: 0x5a7a3a, wear: 0.15 },
  };

/** @returns {object[]} The tracks, car parks and roads past the campus, as areas; the later lie over the earlier. */
export const cityAreas = () => [
  ...TRACKS.map(line => ({ surface: 'unpaved', colour: 0xa99a7e, wear: 0.5, line: readMapLine(line), width: 3 })),
  ...read(CITY_PARKING).map(({ line }) => ({ ...STRIP, points: line })),
  ...FAR_ROADS.map(({ name, line, width }) => ({ ...(name === '1600. Cadde' ? FRESH : STRIP), line, width })),
];

/** @returns {object[]} Courts and pitches, as areas that want a fine ground; those by the dormitories are built in full (`dorms/sports-ground.js`). */
export const courts = () =>
  PITCHES.filter(row => !isOfGround(row)).flatMap(({ game, line }) => {
    const points = readMapLine(line);
    if (isOwnCourt(points[0]) || isTennis(points[0])) return [];
    return COURTS[game].floor ? playCourt({ ...courtOnOutline(points, game), ...COURTS[game] }).areas : [{ ...COURTS[game], points }];
  });

/** @returns {number[][][]} Where nothing grows of itself out there: the outlines of all courts, car parks and waters. */
export const openPlaces = () => [
  ...[...PITCHES, ...CITY_PARKING, ...LAKES].map(({ line }) => readMapLine(line)),
  ...SWIMMING.map(line => readMapLine(line)),
  ...BARE_SINCE,
];

/**
 * @param {(x: number, z: number) => number} heightAt The bare land.
 * @returns {{ grades: object[], basins: object[] }} The lakes and the pools in the open: the land made level round each, and its water.
 */
export function lakes(heightAt) {
  const sheets = [
    ...LAKES.map(({ line }) => ({
      line,
      blend: 16,
      rise: 0,
      depth: 1.6,
      full: 0.8,
      floor: { surface: 'soil', colour: 0x4c5138 },
      // the bare bank that a falling pond leaves, and water green with what lives in it
      rim: { width: 2.6, surface: 'unpaved', colour: 0x9a9077, wear: 0.6 },
      water: { color: 0x1d4b45, clear: 0.35 },
    })),
    ...SWIMMING.map(line => ({
      line,
      blend: 4,
      rise: 0.1,
      depth: 1.5,
      full: 0.9,
      floor: { surface: 'tile', colour: 0x7cc3cf, seed: 20 },
      water: { color: 0x2f97a6, clear: 2.4 },
    })),
  ].map(({ line, blend, ...basin }) => {
    const points = readMapLine(line);
    return { points, blend, basin, y: Math.min(...points.map(([x, z]) => heightAt(x, z))) };
  });
  return {
    grades: sheets.map(({ points, blend, y }) => ({ points, blend, y })),
    basins: sheets.map(({ points, basin, y }) => ({ ...basin, points, y })),
  };
}

/** The woods past the campus, outlines read, for whoever plants them; those of the estates are in `estates/wood.js`. */
export const farWoods = () => CITY_WOODS.map(readMapLine).filter(points => !points.every(isInEstates));
