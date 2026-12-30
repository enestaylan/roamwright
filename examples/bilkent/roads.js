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
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { insidePolygon, polygonArea } from 'roamwright/math/plane/polygon.js';
import { HOUSES } from './data/houses.js';
import { HOME_CAR } from './data/lojman-life.js';
import { BEDS, PARKING } from './data/map.js';
import { STOPS } from './stops.js';
import { BAYS_FIT } from './data/worked.js';
import { LIBRARY_BAYS, ROUND_ROADS, roadSheet, campusRoute } from './outskirts.js';
import { LOT_ISLANDS } from './lojmans/slope.js';
import { KERB, PAINT, isOfStaff, kerbSides, paintedOnRoads } from './road-looks.js';

const HEART = [-30, 60],
  REACH = 330; // metres from the heart within which the roads are drawn in full

const isNear = ([x, z], reach = REACH) => Math.hypot(x - HEART[0], z - HEART[1]) < reach,
  // and those of the staff's quarter and of the slope below it
  isWhole = point => isNear(point) || (point[0] > -60 && point[0] < 400 && point[1] < -330 && point[1] > -960),
  roads = ROUND_ROADS.filter(({ line }) => line.some(point => isWhole(point))),
  streets = ROUND_ROADS.filter(({ isLane }) => !isLane),
  blocks = [...[...HOUSES.map(({ line }) => line), ...BEDS].map(readMapLine), ...LOT_ISLANDS.map(({ points }) => points)];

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
const fitting = BAYS_FIT.split(' '); // which bays of each lot have room, by `worked.js`
const layLots = isAnew =>
  PARKING.map((line, lot) => ({ lot, points: readMapLine(line), kerb: LIBRARY_BAYS.find(row => row.lot === lot)?.kerb }))
    .filter(({ points, kerb }) => kerb || points.some(point => isWhole(point)))
    .map(({ points, kerb, lot }, i) => {
      const aisles = roads.filter(({ isLane, line }) => isLane && legsIn(line, points)),
        others = (kerb ? ROUND_ROADS : roads).filter(road => !aisles.includes(road) && isBy(points, road)),
        near = blocksBy(points),
        isFree = (x, z) =>
          (!kerb || STOPS.every(stop => Math.hypot(stop.x - x, stop.z - z) > 3.5)) &&
          !near.some(block => insidePolygon(block, x, z)) &&
          !others.some(({ line, width }) => lineDistance(line, x, z) < width / 2);
      return carPark({
        points,
        // The two single spaces on the west side of 1608. Cadde share one street count.
        lot: lot === 29 || lot === 46 ? '1608-west' : lot,
        aisles,
        ...(kerb && { kerb, bay: [5.8, 2.3], paint: 0 }),
        isFree,
        under: PAINT.under,
        arrows: 23,
        isKept,
        rise: -KERB,
        fits: isAnew ? null : fitting[i],
      });
    });
const lots = layLots(false);
/** @returns {string} Which bays of each car park have room, worked out anew: for `worked.js`. */
export const workBays = () =>
  layLots(true)
    .map(({ fits }) => fits)
    .join(' ');

const isAsphalt = (x, z) => roadSheet().isOnRoad(x, z),
  CAR = [2.2, 0.9]; // half as long and as wide as one, metres
/** Where a car may stand: the bays of all car parks, but for those the round corner of one cuts off or an island lies in. */
export const BAYS = lots
  .flatMap(({ bays }) => bays)
  .filter(({ x, z, way: [wx, wz] }) =>
    [-1, -0.33, 0.33, 1].every(u =>
      [-1, 0, 1].every(v => {
        const [along, across] = [u * CAR[0], v * CAR[1]],
          at = [x + wx * along - wz * across, z + wz * along + wx * across];
        return isAsphalt(...at) && !LOT_ISLANDS.some(({ points }) => insidePolygon(points, ...at));
      }),
    ),
  );

// Between the noses of the cars, every so many bays: a young tree in a square cut out of the asphalt, and every few of these a lamp in its place.
const NOSE = 2.62, // metres from the middle of a bay to where its line ends
  EVERY = 11; // metres from one to the next
// A tree's bed lies whole within the asphalt or the tree stands on the grass beyond the kerb: where one so near the edge goes.
const BED = 0.6; // metres from its middle to its side
const between = [];
for (const { x, z, way, directed } of BAYS) {
  if (directed || (!isNear([x, z], 420) && !isWhole([x, z]))) continue;
  const at = [x + way[0] * NOSE + way[1] * 1.25, z + way[1] * NOSE - way[0] * 1.25];
  if (between.some(other => Math.hypot(other[0] - at[0], other[1] - at[1]) < EVERY)) continue;
  if (roads.some(({ line, width }) => lineDistance(line, ...at) < width / 2 + 1.2) || blocks.some(block => insidePolygon(block, ...at)))
    continue;
  const stood = wholeBeside(at, way, { isOn: isAsphalt, half: BED });
  if (stood) between.push([...stood, way]);
}
const isLamp = i => i % 4 === 2;
// a car park whose trees stand on islands has none between its bays
const withIslands = PARKING.map(readMapLine).filter(points => LOT_ISLANDS.some(({ trees: [{ x, z }] }) => insidePolygon(points, x, z))),
  VILLAS = { x: 255, z: -922, far: 8 }, // the few bays before the villa at the head of 2. Sokak have none either
  hasIslands = (x, z) => withIslands.some(points => insidePolygon(points, x, z)) || Math.hypot(x - VILLAS.x, z - VILLAS.z) < VILLAS.far;
/** The young trees of the car parks, and the lamps that stand between them, `way` the one the bays are driven into. */
export const LOT_TREES = between.filter(([x, z], i) => !isLamp(i) && !hasIslands(x, z)).map(([x, z]) => ({ x, z })),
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
  .map(({ x, z, way: [wx, wz] }, i) => ({ x: x - wz * 2.6, z: z + wx * 2.6, ax: wz, az: -wx, open: i % 3 === 1 ? 1.35 : 0 }));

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
export const PARKED_SHARE = [0.25, 0.5];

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
    // no line of a bay runs over the kerb where the corner of a car park is round
    ...lots.flatMap(({ marks }) => marks).filter(({ line, points = line }) => points.every(([x, z]) => isAsphalt(x, z))),
    ...LOT_TREES.filter(({ x, z }) => isAsphalt(x, z)).map(({ x, z }) => ({
      ...{ points: [[x - BED, z - BED], [x - BED, z + BED], [x + BED, z + BED], [x + BED, z - BED]], surface: 'soil', colour: 0x5a4836, wear: 0.5, rise: -KERB + 0.02 }, // prettier-ignore
      edge: { width: 0.12, rise: 0.06, surface: 'granite', colour: 0x9b978f },
    })),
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
    { line: besideLine(line, -0.12), each: 0.4, reach: 0.05, tall: 0.2 },
    { line: besideLine(line, 0.13), each: 0.7, reach: 0.08, tall: 0.3 },
  ]),
  seed: 29,
});
