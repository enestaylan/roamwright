/**
 * What the roads and car parks of the campus carry: lines, bays, the iron of the drains, and leaves along their kerbs. The aisles of a car park are the lanes the map has in it.
 * @module
 */
import { wholeBeside } from 'roamwright/geometry/ground/beside-roads.js';
import { carPark } from 'roamwright/geometry/ground/car-park.js';
import { kerbIron } from 'roamwright/geometry/ground/drains.js';
import { lineDistance } from 'roamwright/geometry/ground/path-field.js';
import { roadMends } from 'roamwright/geometry/ground/road-mends.js';
import { besideLine } from 'roamwright/geometry/ground/kerb-side.js';
import { roundCorners } from 'roamwright/geometry/ground/smooth-roads.js';
import { roadMarks } from 'roamwright/geometry/ground/road-marks.js';
import { disabledBay } from 'roamwright/geometry/ground/road-symbols.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { insidePolygon, polygonArea } from 'roamwright/math/plane/polygon.js';
import { HOUSES } from './data/houses.js';
import { HOME_CAR } from './data/lojman-life.js';
import { STAFF_ROWS } from './data/staff-houses.js';
import {
  ARTS_PARK,
  BEDS,
  COMMITTEE_PARK,
  LOWER_PARK,
  MARKET_PARK,
  PARKING,
  RESEARCH_ROWS,
  RIDGE_ROWS,
  STAIR_PARK,
  WORKS_PARK,
} from './data/map.js';
import { STOPS } from './stops.js';
import { BAYS_FIT } from './data/worked.js';
import { LIBRARY_BAYS, ROUND_ROADS, roadSheet, campusRoute } from './outskirts.js';
import { LOT_ISLANDS } from './lojmans/slope.js';
import { WALKS } from './walks.js';
import { KERB, KERB_WIDTH, PAINT, YELLOW, isOfStaff, kerbSides, paintedOnRoads } from './road-looks.js';

// The twin masts stand on a narrow strip of paving, wider at both turns (north/33, around/44).
const refuge = roundCorners(
  readMapLine('234.2,-143.72 267.2,-162.77 270.45,-157.14 267.42,-155.39 264.88,-159.79 238.46,-144.54 241.0,-140.14 237.45,-138.09'),
  {
    closed: true,
    radius: i => (i === 4 || i === 5 ? 0.25 : 3.2),
  },
).points;

const REACH = 330, // metres from the campus's heart within which the roads are drawn in full
  // the campus's, and that of the dormitories
  HEARTS = [
    { at: [-30, 60], reach: REACH },
    { at: [-140, 530], reach: 270 },
  ];

// metres from the heart; about the lesser one all is so much nearer together
const farFrom = ({ at: [hx, hz], reach }, [x, z]) => (Math.hypot(x - hx, z - hz) / reach) * REACH,
  isNear = (place, reach = REACH) => HEARTS.some(heart => farFrom(heart, place) < reach),
  // and those of the staff's quarter, of the market and of the slope below it
  isWhole = point => isNear(point) || (point[0] > -60 && point[0] < 400 && point[1] < -330 && point[1] > -960),
  roads = ROUND_ROADS.filter(({ line }) => line.some(point => isWhole(point))),
  streets = ROUND_ROADS.filter(({ isLane }) => !isLane),
  houses = [...STAFF_ROWS, ...HOUSES].map(({ line }) => readMapLine(line)),
  blocks = [refuge, ...houses, ...BEDS.map(readMapLine), ...LOT_ISLANDS.map(({ points }) => points)];

const legsIn = (line, points) =>
  line.slice(1).some(([bx, bz], i) => {
    const [ax, az] = line[i];
    return [0.25, 0.5, 0.75].some(share => insidePolygon(points, ax + (bx - ax) * share, az + (bz - az) * share));
  });

// what a lot may reach under, or a road beside it
const spanOf = (points, axis) => [Math.min(...points.map(point => point[axis])), Math.max(...points.map(point => point[axis]))],
  isBy = (points, { line, width = 0 }) =>
    [0, 1].every(axis => {
      const [[a, b], [c, d]] = [spanOf(points, axis), spanOf(line, axis)];
      return a < d + width / 2 && c - width / 2 < b;
    }),
  blocksBy = points => blocks.filter(line => isBy(points, { line }));

// Bays kept for the disabled: the two or three of a car park that are nearest to a door.
const KEPT = readMapLine(
    '-169.0,216.3 -166.5,216.6 -164.0,216.9 130.7,-209.6 131.0,-212.1 -62.0,377.2 47.6,21.4 50.1,21.4 146.7,177.2 149.2,177.2 151.7,177.3 -109.7,59.8 -109.8,62.3 124.3,-72.6 147.2,74.2 149.7,74.1 152.2,74.0 -217.8,198.3 -217.5,200.8 -218.1,195.9 -217.2,203.3 -218.4,193.4',
  ),
  isKept = ({ x, z }) => KEPT.some(([kx, kz]) => Math.hypot(kx - x, kz - z) < 1);
// Cars turn straight in from the lane. With no aisle inside these short strips, a lengthwise row loses half the places (dorms/01, 06, 10).
const DORM_ROWS = new Map([
  [PARKING[62], { line: readMapLine('-81.7,585 -82.55,595'), width: 6.6 }],
  [PARKING[74], { line: readMapLine('46.2,433.3 48.7,447.3'), width: 10 }],
  [PARKING[76], { line: readMapLine('-20.7,553.1 -21.94,563.1'), width: 6.7 }],
]);
function markingsOf(lot, isFree, aisles) {
  if (DORM_ROWS.has(lot)) return { aisles: [DORM_ROWS.get(lot)], bay: [2.5, 4.85], arrows: 0 };
  // The mapped aisle follows 7. Cadde. The short north row, the return beside the fence and the ranks before the sheds
  // have their own aisles. Leave room to turn in at either end of the return and drive through the south gate (around/43).
  if (lot === WORKS_PARK)
    return {
      aisles: [
        ...aisles,
        { line: readMapLine('-280,118.2 -244,118.8'), width: 6 },
        { line: readMapLine('-232.2,132 -221.6,218'), width: 6 },
        { line: readMapLine('-269,259 -268.6,275'), width: 6 },
        { line: readMapLine('-253,234 -252,275'), width: 6.5 },
        { line: readMapLine('-236,234 -235,275'), width: 6.5 },
      ],
      isFree: (x, z) => (x < -244 || z < 117 || (z > 126 && z < 220) || z > 228) && (z < 250 || z > 258) && isFree(x, z),
      paint: 0.12,
      wear: 0.22,
    };
  // The cars face the bank and the paved strip respectively, both to the north-west.
  if (lot === LOWER_PARK)
    return {
      isUsable: bay => bay.way[1] < 0 && isUsable(bay),
      aisles: [
        { line: readMapLine('237.35,-149.46 265.34,-165.99'), width: 6.65 },
        { line: readMapLine('242.92,-137.51 268.94,-152.53'), width: 6.3 },
      ],
      arrows: 0,
      wear: 0.22,
    };
  const rows = RIDGE_ROWS.get(lot);
  if (rows)
    return {
      aisles: rows.map(line => ({ line: readMapLine(line), width: 6.5 })),
      wear: 0.2,
    };
  // The approach comes in north of the middle. Cars turn west at the end, with the path between that row and the others (south-middle/56, 64).
  if (lot === ARTS_PARK)
    return {
      aisles: [
        { line: readMapLine('53.3,349.1 78.3,349.1'), width: 4.7 },
        { line: readMapLine('51.6,349.3 51.6,354.3'), width: 4.7 },
      ],
      bay: [2.5, 4.85],
      wear: 0.22,
    };
  // One bay, nose to the bank, clear of the white wall of the stair: the asphalt runs on under it (north/89).
  if (lot === STAIR_PARK) return { aisles: [{ line: readMapLine('192.6,-337.2 192.6,-334.65'), width: 3 }] };
  if (lot === COMMITTEE_PARK) return { parallel: true, colour: YELLOW };
  if (lot !== MARKET_PARK) return {};
  // Cars face the bank on the north and east edges. Keep the turn in from the road clear (north/26).
  return {
    isFree: (x, z) => (z < -402 || x > 212) && isFree(x, z),
    aisles: [
      { line: readMapLine('203.2,-400.2 208.25,-400.2'), width: 6 },
      { line: readMapLine('210.2,-404.6 211.3,-367.8'), width: 4.6 },
    ],
    wear: 0.21,
  };
}

const fitting = BAYS_FIT.split(' '); // which bays of each lot have room, by `worked.js`
const isAsphalt = (x, z) => roadSheet().isOnRoad(x, z),
  CAR = [2.2, 0.9], // half as long and as wide as one, metres
  // whether a whole car stands on the asphalt there: the round corner of a car park cuts some off, and in some lies an island
  isUsable = ({ x, z, yaw }) => {
    const [ax, az] = [Math.sin(yaw) * CAR[0], Math.cos(yaw) * CAR[0]],
      [bx, bz] = [(az * CAR[1]) / CAR[0], (-ax * CAR[1]) / CAR[0]];
    return [-1, -0.33, 0.33, 1].every(u =>
      [-1, 0, 1].every(v => {
        const at = [x + ax * u + bx * v, z + az * u + bz * v];
        return isAsphalt(...at) && !LOT_ISLANDS.some(({ points }) => insidePolygon(points, ...at));
      }),
    );
  };
// The two single spaces on the west side of 1608. Cadde share one street count; the map's path begins in one of them.
const SINGLE_SPACES = [29, 46];
// The strips round one bend share a count too.
const rowOf = lot => RESEARCH_ROWS.get(PARKING[lot])?.lot ?? lot;
const layLots = isAnew => {
  // Path clearance is recorded in the fits, so a visitor need only find the aisles.
  const paths = isAnew ? WALKS.map(({ line, width }) => ({ line: readMapLine(line), width })) : [];
  return PARKING.map(readMapLine).map((points, lot) => {
    const kerb = LIBRARY_BAYS.find(row => row.lot === lot)?.kerb,
      isSingle = SINGLE_SPACES.includes(lot),
      row = RESEARCH_ROWS.get(PARKING[lot]), // a strip right beside its lane
      aisles = ROUND_ROADS.filter(({ isLane, line }) => isLane && legsIn(line, points)),
      others = isAnew
        ? [...ROUND_ROADS, ...(kerb || isSingle ? [] : paths)].filter(road => !aisles.includes(road) && isBy(points, road))
        : [],
      near = isAnew ? blocksBy(points) : [],
      beside = kerb || row ? 0 : 0.2,
      isFree = (x, z) =>
        (!kerb || STOPS.every(stop => Math.hypot(stop.x - x, stop.z - z) > 3.5)) &&
        !near.some(block => insidePolygon(block, x, z)) &&
        !others.some(({ line, width }) => lineDistance(line, x, z) < width / 2 + beside);
    return carPark({
      points,
      lot: isSingle ? '1608-west' : rowOf(lot),
      aisles,
      isFree,
      ...(row?.slant && { slant: row.slant }),
      isUsable,
      ...{ paint: 0.12, wear: 0.24 }, // the lines are plain to see, from above too (north/51)
      ...(kerb && { kerb, bay: [5.8, 2.3], paint: 0 }),
      ...markingsOf(PARKING[lot], isFree, aisles),
      rise: -KERB,
      under: PAINT.under,
      arrows: 23,
      isKept,
      fits: isAnew ? null : fitting[lot],
    });
  });
};
const lots = layLots(false);
/** @returns {string} Which bays of each car park have room, worked out anew: for `worked.js`. */
export const workBays = () =>
  layLots(true)
    .map(({ fits }) => fits)
    .join(' ');

/** Where a car may stand: the bays of all car parks, each with its `lot`. */
export const BAYS = lots.flatMap(({ bays }) => bays);

// Between the noses of the cars, every so many bays: a young tree in a square cut out of the asphalt, and every few of these a lamp in its place.
const NOSE = 2.62, // metres from the middle of a bay to where its line ends
  EVERY = 11; // metres from one to the next
// A tree's bed lies whole within the asphalt or the tree stands on the grass beyond the kerb: where one so near the edge goes.
const BED = 0.6; // metres from its middle to its side
// Two rows that meet at a corner have the noses of the one within the bays of the other.
const isInBay = (x, z) =>
  BAYS.some(bay => {
    const [dx, dz] = [x - bay.x, z - bay.z],
      [wx, wz] = bay.way;
    return Math.abs(dx * wx + dz * wz) < CAR[0] + 0.2 && Math.abs(dz * wx - dx * wz) < CAR[1] + 0.25;
  });
const STRIPS = new Set(PARKING.flatMap((line, lot) => (RESEARCH_ROWS.has(line) ? [rowOf(lot)] : []))); // whose cars stand along the road, with no tree between
const between = [];
for (const { x, z, way, directed, lot } of BAYS) {
  // The north and west edges at the arts faculties have their own barberry, birches and clusters of globes.
  if (PARKING[lot] === ARTS_PARK && way[1] <= 0) continue;
  // The trees at the works stand behind the fence, clear of the narrow return.
  if (PARKING[lot] === WORKS_PARK && x < -220 && z < 230) continue;
  // On 1598 only the head of the upper row has a tree. Farther down they grow on the bank behind the kerb.
  if (RIDGE_ROWS.has(PARKING[lot]) && z > -290) continue;
  if (directed || STRIPS.has(lot) || (!isNear([x, z], 420) && !isWhole([x, z]))) continue;
  const at = [x + way[0] * NOSE + way[1] * 1.25, z + way[1] * NOSE - way[0] * 1.25];
  if (PARKING[lot] === LOWER_PARK && lineDistance(refuge, ...at) < BED) continue;
  if (between.some(other => Math.hypot(other[0] - at[0], other[1] - at[1]) < EVERY)) continue;
  if (roads.some(({ line, width }) => lineDistance(line, ...at) < width / 2 + 1.2) || blocks.some(block => insidePolygon(block, ...at)))
    continue;
  const stood = wholeBeside(at, way, { isOn: isAsphalt, half: BED, most: PARKING[lot] === LOWER_PARK ? 2.6 : undefined });
  if (stood && !isInBay(...stood)) between.push([...stood, way]);
}
const isLamp = i => i % 4 === 2;
// a car park whose trees stand on islands has none between its bays
const withIslands = PARKING.map(readMapLine).filter(points => LOT_ISLANDS.some(({ trees: [{ x, z }] }) => insidePolygon(points, x, z))),
  VILLAS = { x: 255, z: -922, far: 8 }, // the few bays before the villa at the head of 2. Sokak have none either
  // the ground beyond the kerb may be a house's: nothing grows under its eaves
  isByHouse = (x, z) => houses.some(house => insidePolygon(house, x, z) || lineDistance([...house, house[0]], x, z) < 1.8),
  hasIslands = (x, z) => withIslands.some(points => insidePolygon(points, x, z)) || Math.hypot(x - VILLAS.x, z - VILLAS.z) < VILLAS.far;
/** The young trees of the car parks, and the lamps that stand between them, `way` the one the bays are driven into. */
export const LOT_TREES = between.filter(([x, z], i) => !isLamp(i) && !hasIslands(x, z) && !isByHouse(x, z)).map(([x, z]) => ({ x, z })),
  LOT_LAMPS = between.filter((_, i) => isLamp(i)).map(([x, z, way]) => ({ x, z, way }));

// Where a lane comes into a big car park, `[x, z]` and the way it runs there.
function gateOf(points) {
  for (const { line, isLane } of roads) {
    if (!isLane) continue;
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i], line[i + 1]],
        isIn = [a, b].map(point => insidePolygon(points, ...point));
      if (isIn[0] === isIn[1]) continue;
      let [out, within] = isIn[0] ? [b, a] : [a, b];
      const long = Math.hypot(within[0] - out[0], within[1] - out[1]),
        way = [(within[0] - out[0]) / long, (within[1] - out[1]) / long];
      for (let k = 0; k < 12; k++) {
        const middle = [(out[0] + within[0]) / 2, (out[1] + within[1]) / 2];
        if (insidePolygon(points, ...middle)) within = middle;
        else out = middle;
      }
      return { x: within[0] + way[0], z: within[1] + way[1], way };
    }
  }
  return null;
}
/** The booms before the big car parks: where the box of each stands, and which way its bar lies over the lane. */
export const BOOMS = PARKING.map(readMapLine)
  .filter(points => points.some(point => isNear(point)) && Math.abs(polygonArea(points)) > 1800)
  .map(gateOf)
  .filter(Boolean)
  .map(({ x, z, way: [wx, wz] }, i) => ({ x: x - wz * 2.6, z: z + wx * 2.6, ax: wz, az: -wx, open: i % 3 === 1 ? 1.35 : 0 }))
  .concat({ x: -188.45, z: 175.9, ax: 0.999, az: -0.045, long: 4.8, open: 0, box: 0xd96035 });

/** Those that are free for anybody's car: all but the two that the car which comes home drives to. */
export const FREE_BAYS = BAYS.filter(({ x, z }) => !HOME_CAR.bays.some(bay => Math.hypot(bay.x - x, bay.z - z) < 1));

/**
 * The avenue's two carriageways from the south of the campus up to the main gate, on the very bends that are laid there.
 * @returns {number[][][]} The line of each as it is driven, `[x, z]`: the one out, then the one back.
 */
export const carriageways = () =>
  ['out', 'back'].map((leg, i) => {
    const campus = campusRoute(({ drive }) => (i ? -drive : drive)),
      hill = ROUND_ROADS.find(road => road.leg === leg).line.filter(([x]) => x <= (i ? 340.8 : 430.9));
    return i ? [...hill, ...campus.slice(1)] : [...campus, ...hill.slice(1)];
  });

/** Share of the bays taken in each car park, from the quietest to the busiest. */
export const PARKED_SHARE = [0.25, 0.4];

/**
 * @param {object[]} crossings Where people cross, as `paintedOnRoads` takes them.
 * @returns {object[]} Areas over those of the roads: their lines (`road-looks.js`), bays, trees' beds, gullies and covers.
 */
export function onRoads(crossings) {
  // no line runs across another road's mouth, and what follows a kerb ends where that turns off
  const boxes = new Map(
      streets.map(road => {
        const [xs, zs] = [0, 1].map(axis => road.line.map(point => point[axis]));
        return [road, [Math.min(...xs) - 10, Math.max(...xs) + 10, Math.min(...zs) - 10, Math.max(...zs) + 10]];
      }),
    ),
    isAlone = (road, spare) => (x, z) => {
      for (const [other, [x0, x1, z0, z1]] of boxes)
        if (other !== road && x > x0 && x < x1 && z > z0 && z < z1 && lineDistance(other.line, x, z) < other.width / 2 + spare)
          return false;
      return true;
    };
  return [
    // the old streets of the staff's houses are patched
    ...ROUND_ROADS.filter(({ line }) => line.every(isOfStaff)).flatMap((road, i) =>
      roadMends(road, { rise: -KERB, seed: i, every: 13, isOpen: isAlone(road, 0.8) }),
    ),
    ...paintedOnRoads(isAlone, crossings),
    // The blue bay on the right as one faces the committee house, its paint thin on the grain of the asphalt. Its yellow edge goes on to the kerb.
    ...disabledBay({
      ...{ x: 110.81, z: -431.44, way: [-0.6754, -0.7374], bay: [2.56, 5.78], wear: 0.12, rise: -KERB, under: PAINT.under },
      ...{ colour: 0x6f97a8, borderColour: 0x6f97a8, signColour: 0xdfe3de },
    }),
    ...roadMarks([
      { line: readMapLine('113.59,-430.19 115.79,-427.8'), width: 0.12, colour: YELLOW, wear: 0.15, rise: -KERB, under: PAINT.under },
    ]),
    // no line of a bay runs over the kerb where the corner of a car park is round
    ...lots.flatMap(({ marks }) => marks).filter(({ line, points = line }) => points.every(([x, z]) => isAsphalt(x, z))),
    ...LOT_TREES.filter(({ x, z }) => isAsphalt(x, z)).map(({ x, z }) => ({
      ...{ points: [[x - BED, z - BED], [x - BED, z + BED], [x + BED, z + BED], [x + BED, z - BED]], surface: 'soil', colour: 0x5a4836, wear: 0.5, rise: -KERB + 0.02 }, // prettier-ignore
      edge: { width: 0.12, rise: 0.06, surface: 'granite', colour: 0x9b978f },
    })),
    {
      points: refuge,
      surface: 'flags',
      seed: 1,
      colour: 0xf5f2e7,
      wear: 0.44,
      rise: 0,
      edge: { width: 0.19, surface: 'granite', colour: 0xb6afa3 },
    },
    ...LOT_ISLANDS.map(({ points }) => ({
      ...{ points, surface: 'soil', colour: 0x7d6a52, wear: 0.6, rise: -KERB + 0.05 },
      edge: { width: 0.24, rise: 0.13, surface: 'granite', colour: 0xb3aa9a },
    })),
    ...roads.flatMap((road, i) => {
      const isOpen = isAlone(road, 4.5);
      return kerbIron(road, { rise: -KERB, seed: i, every: road.isLane ? 34 : 22, isOpen: (x, z) => isNear([x, z], 220) && isOpen(x, z) });
    }),
  ];
}

// The kerbs near the middle, the road to the left of each.
const kerbsBy = reach =>
  kerbSides()
    .sides.map(({ line }) => line)
    .filter(line => line.some(point => isNear(point, reach)));
/** How the things along the roads are drawn: by squares, and none far off, where they are smaller than a dot. */
export const BY_ROADS = { square: 48, seenTo: 110 };

/** @returns {object} What the wind has driven along the kerbs, as `strewPaving` takes it, and oil under the cars that are not there. */
export const strewnByRoads = () => ({
  kerbs: kerbsBy(620).map(line => ({ line, each: 1.1, reach: 0.5, shape: 'plain', colours: [0x8a6a34, 0xa8863c, 0x6e5230, 0x7c7a3a] })),
  stains: BAYS.filter((bay, i) => i % 3 === 0 && isNear([bay.x, bay.z], 200)).map(({ x, z, way }) => ({
    x: x + way[0] * 1.2,
    z: z + way[1] * 1.2,
    reach: 0.5,
    dark: 0.35,
  })),
  seed: 23,
});

/** @returns {object} What came up in the joints of those kerbs, as `strewPaving` takes it: at their foot in the gutter, and behind the stone where the paving begins. */
export const weedsByRoads = () => ({
  weeds: kerbsBy(560).flatMap(line => [
    { line: besideLine(line, -0.03), each: 0.3, reach: 0.03, tall: 0.12 },
    { line: besideLine(line, KERB_WIDTH + 0.02), each: 0.45, reach: 0.02, tall: 0.16 },
  ]),
  seed: 29,
});
