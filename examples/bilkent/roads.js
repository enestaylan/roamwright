/**
 * What the roads and car parks of the campus carry: lines, bays, the iron of the drains, and leaves along their kerbs. The aisles of a car park are the lanes the map has in it.
 * @module
 */
import { carPark } from 'roamwright/geometry/ground/car-park.js';
import { kerbIron } from 'roamwright/geometry/ground/drains.js';
import { roadMarks } from 'roamwright/geometry/ground/road-marks.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { insidePolygon, polygonArea } from 'roamwright/math/plane/polygon.js';
import { HOUSES } from './data/houses.js';
import { STAFF_ROWS } from './data/staff-houses.js';
import { BEDS, PARKING, ROADS } from './data/map.js';

const HEART = [-30, 60],
  REACH = 330, // metres from the heart within which the roads are drawn in full
  YELLOW = 0xc9a03a;

/** Metres a kerb stands over the road; all roads and car parks lie so much lower than the land. */
export const KERB = 0.13;

// the quarter of the staff and the market, x and z it lies between, is as full
const QUARTER = [24, -660, 262, -330];

const isNear = ([x, z], reach = REACH) =>
    Math.hypot(x - HEART[0], z - HEART[1]) < reach || (x > QUARTER[0] && z > QUARTER[1] && x < QUARTER[2] && z < QUARTER[3]),
  roads = ROADS.map(({ line, ...row }) => ({ ...row, line: readMapLine(line) })).filter(({ line }) => line.some(point => isNear(point))),
  blocks = [...STAFF_ROWS.map(({ line }) => line), ...HOUSES.map(({ line }) => line), ...BEDS].map(readMapLine);

const offLine = (line, x, z) =>
  line.slice(1).reduce((near, [bx, bz], i) => {
    const [ax, az] = line[i],
      [dx, dz] = [bx - ax, bz - az],
      along = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.min(near, Math.hypot(x - ax - dx * along, z - az - dz * along));
  }, Infinity);

const legsIn = (line, points) =>
  line.slice(1).some(([bx, bz], i) => {
    const [ax, az] = line[i];
    return [0.25, 0.5, 0.75].some(share => insidePolygon(points, ax + (bx - ax) * share, az + (bz - az) * share));
  });

const lots = PARKING.map(readMapLine)
  .filter(points => points.some(point => isNear(point)))
  .map(points => {
    const aisles = roads.filter(({ isLane, line }) => isLane && legsIn(line, points)),
      others = roads.filter(
        road => !aisles.includes(road) && road.line.some(([x, z]) => Math.hypot(x - points[0][0], z - points[0][1]) < 160),
      ),
      isFree = (x, z) =>
        !others.some(({ line, width }) => offLine(line, x, z) < width / 2) && !blocks.some(block => insidePolygon(block, x, z));
    return carPark({ points, aisles, isFree, rise: -KERB });
  });

/** Where a car may stand: the bays of all car parks. */
export const BAYS = lots.flatMap(({ bays }) => bays);

// Between the noses of the cars, every so many bays: a young tree in a square cut out of the asphalt, and every few of these a lamp in its place.
const NOSE = 2.62, // metres from the middle of a bay to where its line ends
  EVERY = 11; // metres from one to the next
const between = [];
for (const { x, z, way } of BAYS) {
  if (!isNear([x, z], 420)) continue;
  const at = [x + way[0] * NOSE + way[1] * 1.25, z + way[1] * NOSE - way[0] * 1.25];
  if (between.some(other => Math.hypot(other[0] - at[0], other[1] - at[1]) < EVERY)) continue;
  if (roads.some(({ line, width }) => offLine(line, ...at) < width / 2 + 1.2) || blocks.some(block => insidePolygon(block, ...at)))
    continue;
  between.push(at);
}
const isLamp = i => i % 4 === 2;
/** The young trees of the car parks, and the lamps that stand between them, `[x, z]`. */
export const LOT_TREES = between.filter((_, i) => !isLamp(i)).map(([x, z]) => ({ x, z })),
  LOT_LAMPS = between.filter((_, i) => isLamp(i));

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

/**
 * The avenue's two carriageways, each driven one way from end to end: a car every so often, a bus among them.
 * @returns {import('roamwright/motion/towns/line-traffic.js').TrafficLine[]} As `createLineRoad` takes them.
 */
export function avenue() {
  const ways = [
    ['-54.4,434.6', '-158.4,368.3', '-166.9,337.9', '-5.2,-119.5', '-3.4,-259.3', '-8.8,-391.4', '-10.3,-419.3', '430.9,-1266.2'],
    ['340.8,-1233.6', '-24.6,-417.6', '-23.3,-412.6', '-12.7,-259.1', '-21.5,-110.9', '-179.5,344.4'],
  ];
  const drives = ROADS.filter(({ width }) => width === 7).map(({ line }) => readMapLine(line)),
    same = ([ax, az], [bx, bz]) => Math.hypot(ax - bx, az - bz) < 0.2;
  return ways.map((stops, i) => {
    const line = stops.slice(1).flatMap((stop, k) => {
      const [from, to] = [readMapLine(stops[k])[0], readMapLine(stop)[0]],
        own = drives.find(each => same(each[0], from) && same(each.at(-1), to));
      return own ?? [from, to];
    });
    return {
      line: line.filter((point, k) => !k || !same(point, line[k - 1])),
      ...{ out: 1.6, kinds: ['saloon', 'hatch', 'saloon', 'van', 'hatch', 'bus'], every: 9 + 2 * i, pace: 11 },
    };
  });
}

/**
 * How likely a bay is taken: nearly all by the faculties, few at the campus's edge.
 * @param {{ x: number, z: number }} bay Metres. @param {number} bay.x East. @param {number} bay.z South.
 * @returns {number} 0 to 1.
 */
export const takenAt = ({ x, z }) => 0.86 - 0.5 * Math.min(1, Math.hypot(x - HEART[0], z - HEART[1]) / REACH);

/** @returns {object[]} Areas over those of the roads: a line between two lanes, yellow along the kerbs where nobody may stop, bays, gullies and covers. */
export function onRoads() {
  const open = roads.filter(({ isLane }) => !isLane),
    // no line runs across another road's mouth
    isAlone = road => (x, z) => !open.some(other => other !== road && offLine(other.line, x, z) < other.width / 2 + 0.6);
  return [
    ...open.flatMap(road => {
      const { line, width, isOneWay } = road,
        rows = roadMarks([
          ...(width >= 6 ? [{ line, width: 0.12, dash: [3, 5], wear: 0.45, rise: -KERB }] : []),
          ...(isOneWay ? [{ line, at: [-(width / 2 - 0.25)], width: 0.1, dash: [12, 0.01], colour: YELLOW, wear: 0.55, rise: -KERB }] : []),
        ]);
      return rows.filter(({ line: own }) => own.every(([x, z]) => isNear([x, z], REACH + 40) && isAlone(road)(x, z)));
    }),
    ...lots.flatMap(({ marks }) => marks),
    ...LOT_TREES.map(({ x, z }) => ({
      ...{ points: [[x - 0.6, z - 0.6], [x - 0.6, z + 0.6], [x + 0.6, z + 0.6], [x + 0.6, z - 0.6]], surface: 'soil', colour: 0x5a4836, wear: 0.5, rise: -KERB + 0.02 }, // prettier-ignore
      edge: { width: 0.12, rise: 0.06, surface: 'granite', colour: 0x9b978f },
    })),
    ...roads.flatMap((road, i) =>
      kerbIron(road, { rise: -KERB, seed: i, every: road.isLane ? 34 : 22, isOpen: (x, z) => isNear([x, z], 220) && isAlone(road)(x, z) }),
    ),
  ];
}

/** @returns {object} What the wind has driven along the kerbs, as `strewPaving` takes it, and oil under the cars that are not there. */
export const strewnByRoads = () => ({
  kerbs: roads
    .filter(({ line }) => line.some(point => isNear(point, 160)))
    .flatMap(({ line, width }) =>
      [-1, 1].map(side => ({
        line: line
          .filter(point => isNear(point, 200))
          .map(([x, z], i, all) => {
            const [[ax, az], [bx, bz]] = [all[Math.max(0, i - 1)], all[Math.min(all.length - 1, i + 1)]],
              long = Math.hypot(bx - ax, bz - az) || 1,
              off = side * (width / 2 - 0.3);
            return [x - ((bz - az) / long) * off, z + ((bx - ax) / long) * off];
          }),
        ...{ each: 1.1, reach: 0.55, colours: [0x8a6a34, 0xa8863c, 0x6e5230, 0x7c7a3a] },
      })),
    )
    .filter(({ line }) => line.length > 1),
  stains: BAYS.filter((bay, i) => i % 3 === 0 && isNear([bay.x, bay.z], 200)).map(({ x, z, way }) => ({
    x: x + way[0] * 1.2,
    z: z + way[1] * 1.2,
    reach: 0.5,
    dark: 0.35,
  })),
  seed: 23,
});
