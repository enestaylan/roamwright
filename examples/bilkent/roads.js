/**
 * What the roads and car parks of the campus carry: lines, bays, the iron of the drains, and leaves along their kerbs. The aisles of a car park are the lanes the map has in it.
 * @module
 */
import { carPark } from 'roamwright/geometry/ground/car-park.js';
import { kerbIron } from 'roamwright/geometry/ground/drains.js';
import { roadMarks } from 'roamwright/geometry/ground/road-marks.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { HOUSES } from './data/houses.js';
import { BEDS, PARKING, ROADS } from './data/map.js';

const HEART = [-30, 60],
  REACH = 330, // metres from the heart within which the roads are drawn in full
  YELLOW = 0xc9a03a;

/** Metres a kerb stands over the road; all roads and car parks lie so much lower than the land. */
export const KERB = 0.13;

const isNear = ([x, z], reach = REACH) => Math.hypot(x - HEART[0], z - HEART[1]) < reach,
  roads = ROADS.map(({ line, ...row }) => ({ ...row, line: readMapLine(line) })).filter(({ line }) => line.some(point => isNear(point))),
  blocks = [...HOUSES.map(({ line }) => line), ...BEDS].map(readMapLine);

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
