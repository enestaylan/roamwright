/**
 * The streets inside the estates: which of the map's ways they are, what they are paved with, their pavements, their yellow edges, and the bays where the cars of those who live there stand.
 * Bent as they are driven, laid over the coarse country (`round.ways` of `createLaidLand`).
 * @module
 */
import { carPark } from 'roamwright/geometry/ground/car-park.js';
import { roadMarks } from 'roamwright/geometry/ground/road-marks.js';
import { roadHump } from 'roamwright/geometry/ground/road-symbols.js';
import { smoothRoads } from 'roamwright/geometry/ground/smooth-roads.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { nearestOnWays } from 'roamwright/geometry/towns/way-places.js';
import { createHash } from 'roamwright/math/numbers/random.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { CITY_ROADS } from '../data/beyond.js';
import { ESTATE_HOUSES } from './houses.js';

// The map's ways, each with how broad it is driven, which sides cars stand along (`l`, `r`, both or none) and how many of those places are taken.
const BIRDS = {
    // Atmaca, Flamingo, Eldem and Albatros go round; the others end blind
    227268515: [6.4, 'r', 0.35],
    902039990: [6.4, '', 0],
    902039991: [6.4, '', 0],
    227268542: [6.4, '', 0],
    225524306: [6.4, '', 0],
    1531461461: [6.4, 'l', 0.4],
    224615940: [6, 'l', 0.4],
    975464261: [6.4, 'r', 0.4],
    1531461460: [6.4, '', 0],
    975620591: [6, 'r', 0.45],
    975620592: [6.4, 'lr', 0.5],
    975464259: [6.4, 'lr', 0.5],
    975464260: [5, '', 0],
    975620593: [6.2, '', 0],
    975620590: [5.6, '', 0],
    225524305: [5, '', 0],
    225524323: [5, '', 0],
    225524354: [5.6, '', 0],
    225524357: [5.6, 'l', 0.4],
    224615938: [7, 'r', 0.35],
    225524293: [6, 'l', 0.6],
    225524321: [6, 'l', 0.6],
    225524313: [5.6, '', 0],
    225524331: [6, 'r', 0.7],
    225524358: [5, '', 0],
    225524329: [6.4, 'lr', 0.5],
    225524341: [6.4, 'lr', 0.5],
    225524327: [6.4, 'lr', 0.5],
  },
  PARK = {
    28229252: [6.4, 'lr', 0.45],
    308891198: [5.6, '', 0],
    213088806: [6, '', 0],
    208807781: [6, '', 0],
    208807780: [6, '', 0],
    217930490: [5.4, '', 0],
    208807797: [5.2, 'l', 0.35],
    227268480: [5.4, '', 0],
    213092578: [5.4, 'r', 0.3],
  };

/** Metres of pavement on either side of a street. */
export const BROAD = 1.7;

/** The map's numbers of the ways that are laid here, for `MADE` of `outskirts.js`. */
export const STREET_WAYS = [...Object.keys(BIRDS), ...Object.keys(PARK)].map(Number);

const LAY = {
    // worn grey asphalt between broad yellow lines, slabs of pale stone beside it
    birds: { road: { surface: 'asphalt', colour: 0x93918c, wear: 0.62, seed: 0 }, edge: 0xd9a63c },
    // pale paving stones of cement, oblong, in rows across the way
    park: { road: { surface: 'setts', colour: 0xa6a49f, wear: 0.55, seed: 0, follows: true }, edge: 0xcaa552 },
  },
  WALK = { surface: 'flags', colour: 0xada096, wear: 0.55, seed: 9, rise: 0.12, group: 'pavement' },
  KERBSTONE = { surface: 'concrete', colour: 0xb0aca2, wear: 0.5, seed: 3, rise: 0.12, group: 'pavement' },
  CAR = 5.9; // metres of kerb that a car takes

/** The streets as they are driven: `line` in points, `width`, `lay` which of the two estates' ways of paving, `park` and `taken` as above. */
export const STREETS = smoothRoads(
  CITY_ROADS.flatMap(row => {
    const told = BIRDS[row.way] ?? PARK[row.way];
    if (!told) return [];
    const [width, park, taken] = told;
    return [{ ...row, line: readMapLine(row.line), width, park, taken, lay: BIRDS[row.way] ? 'birds' : 'park' }];
  }),
);

/**
 * Rows of bays beside a street, as the satellite shows them: from `a` to `b`, the bays to the left of that way, one behind the other `rows` times with a way to drive between; `taken` the share
 * that is full by day.
 */
const ROWS = [
  // Eldem Sokak: before the shops, along the deck and on it
  { a: [45, -1379], b: [82, -1343], deep: 5, lay: 'birds', taken: 0.48 },
  { a: [61, -1355.5], b: [43, -1373], deep: 5, lay: 'birds', taken: 0.42 },
  { a: [52, -1350], b: [88, -1314], deep: 5, lay: 'deck', taken: 0.36 },
  { a: [26, -1386], b: [38, -1396], deep: 5, lay: 'birds', taken: 0.45 },
  // by the towers of Albatros Caddesi
  { a: [-57, -1356], b: [-38, -1338], deep: 5, lay: 'birds', taken: 0.4 },
  { a: [-23, -1343], b: [-9, -1356], deep: 5, lay: 'birds', taken: 0.35 },
  { a: [176, -1157], b: [237, -1221], deep: 5, lay: 'birds', taken: 0.27 },
  { a: [231, -1227], b: [170, -1163], deep: 5, lay: 'birds', taken: 0.3 },
  // before the blocks of Anka, Kumru and Arı Kuşu
  { a: [15, -1433], b: [42, -1459], deep: 5, lay: 'birds', taken: 0.46 },
  { a: [52, -1472], b: [88, -1501], deep: 5, lay: 'birds', taken: 0.38 },
  { a: [92, -1512], b: [58, -1485], deep: 5, lay: 'birds', taken: 0.33 },
  { a: [226, -1336], b: [264, -1294], deep: 5, lay: 'birds', taken: 0.44 },
  { a: [158, -1346], b: [184, -1319], deep: 5, lay: 'birds', taken: 0.36 },
  // Bilkent Park: the inner sides of both crescents, the lot in the south, the long lots by the towers
  { a: [902, -1411], b: [932, -1396], deep: 5, lay: 'park', taken: 0.38 },
  { a: [820, -1296.6], b: [839, -1280.3], deep: 5, lay: 'park', taken: 0.31 },
  { a: [826, -1240], b: [778, -1249], deep: 5, lay: 'park', taken: 0.29 },
  { a: [776, -1094], b: [822, -1078], deep: 5, lay: 'park', taken: 0.42 },
  { a: [820, -1072], b: [773, -1088], deep: 5, lay: 'park', taken: 0.35 },
  { a: [1128, -1354], b: [1082, -1282], deep: 5, lay: 'park', taken: 0.4 },
  { a: [1093, -1270], b: [1139, -1344], deep: 5, lay: 'park', taken: 0.46 },
  { a: [1073, -1268], b: [1030, -1203], deep: 5, lay: 'park', taken: 0.28 },
  // the decks between the towers
  { a: [1003, -1288], b: [1036, -1264], deep: 5, lay: 'deck', taken: 0.26 },
  { a: [1054, -1283], b: [1023, -1303], deep: 5, lay: 'deck', taken: 0.32 },
  { a: [955, -1221], b: [990, -1196], deep: 5, lay: 'deck', taken: 0.3 },
  { a: [1005, -1212], b: [971, -1233], deep: 5, lay: 'deck', taken: 0.27 },
];

/** The paved yard before the shops of Eldem Sokak, between the row of bays and the houses. */
export const FORECOURT = readMapLine('47.8,-1383.3 84.3,-1347.7 91.9,-1355.5 55.3,-1391');

// The roofs of the garages, on which one parks as on a square.
const DECKS = [
  '1006,-1314 1020,-1307 1057,-1282 1040,-1253 997,-1287',
  '958,-1243 970,-1235 1009,-1212 993,-1188 950,-1223',
  '46,-1350 58,-1361 100,-1320 90,-1303',
].map(readMapLine);

const beside = ([ax, az], [bx, bz], out) => {
  const long = Math.hypot(bx - ax, bz - az),
    [nx, nz] = [((bz - az) / long) * out, (-(bx - ax) / long) * out];
  return [
    [ax, az],
    [bx, bz],
    [bx + nx, bz + nz],
    [ax + nx, az + nz],
  ];
};

const rows = ROWS.map(row => {
  const points = beside(row.a, row.b, row.deep + 0.2),
    { bays, marks } = carPark({ points, aisles: [{ line: [row.a, row.b], width: 0 }], colour: 0xd9d4c4, wear: 0.55 });
  return { ...row, points, bays: bays.map(bay => ({ ...bay, taken: row.taken })), marks };
});

/** @param {number[][]} line `[x, z]` points. @param {number} x @param {number} z @returns {number} Metres from a place to a line. */
export function awayFromLine(line, x, z) {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i - 1], line[i]],
      [dx, dz] = [bx - ax, bz - az],
      t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

const chance = createHash(41),
  outlines = ESTATE_HOUSES.map(({ outline }) => ({ outline, x: outline[0][0], z: outline[0][1] }));

/** @param {number} x @param {number} z @returns {boolean} Whether a house of the estates stands on a place. */
export const isBuilt = (x, z) => outlines.some(house => Math.hypot(house.x - x, house.z - z) < 90 && insidePolygon(house.outline, x, z));

// Cars along the kerbs, some places free, none at a corner.
function alongKerbs() {
  const places = [];
  STREETS.forEach(({ line, width, park, taken }, street) => {
    let run = 4;
    for (let i = 1; i < line.length; i++) {
      const [[ax, az], [bx, bz]] = [line[i - 1], line[i]],
        long = Math.hypot(bx - ax, bz - az),
        [ux, uz] = [(bx - ax) / long, (bz - az) / long];
      for (; run < long; run += CAR)
        for (const side of park) {
          const out = (side === 'r' ? 1 : -1) * (width / 2 - 1.05),
            [x, z] = [ax + ux * run - uz * out, az + uz * run + ux * out];
          if (STREETS.some((other, k) => k !== street && awayFromLine(other.line, x, z) < other.width / 2 + 5)) continue;
          if (rows.some(({ points }) => insidePolygon(points, x, z))) continue;
          places.push({ x, z, yaw: Math.atan2(ux, uz) + (side === 'l' && chance(x, z, 2) < 0.85 ? Math.PI : 0), way: [ux, uz], taken });
        }
      run -= long;
    }
  });
  return places;
}

/**
 * Where a car may stand in the estates: the middle of each place, the turn of a car in it and how likely it is taken, for `carsInBays`.
 *
 * @param {(x: number, z: number) => boolean} isOnRoad As `roadSheet` gives it: along the kerb nobody stands within five metres of a road of the campus.
 * @returns {object[]}
 */
export const estateBays = isOnRoad =>
  [
    ...rows.flatMap(({ bays }) => bays),
    ...alongKerbs().filter(({ x, z, way: [dx, dz] }) => ![-5, -2.5, 0, 2.5, 5].some(off => isOnRoad(x + dx * off, z + dz * off))),
  ].filter(({ x, z }) => !isBuilt(x, z));

// Humps: Atmaca's is a table in white and yellow, those of Bilkent Park rows of dashes.
const HUMPS = { stripes: '190,-1415', dashes: '731,-1183 735,-1083' },
  humps = () =>
    Object.entries(HUMPS).flatMap(([form, places]) =>
      readMapLine(places).flatMap(place => {
        const { x, z, over, half } = nearestOnWays(STREETS, place, 8),
          [from, to] = [-1, 1].map(side => [x + over[0] * (half - 0.35) * side, z + over[1] * (half - 0.35) * side]);
        return roadHump({ from, to, form, deep: form === 'stripes' ? 4 : 1.8, colours: [0xe2dfd4, 0xe6bd52], wear: 0.5 });
      }),
    );

const reach = ({ line, width }, more) => ({ line, width: width + more });

/** @returns {object[]} The streets, their pavements, bays and marks, as areas of the ground: the later lie over the earlier. */
export function streetAreas() {
  const laid = lay => ({
    ...LAY[lay === 'deck' ? 'birds' : lay].road,
    ...(lay === 'deck' && { surface: 'concrete', colour: 0xb1aca1, wear: 0.45 }),
  });
  return [
    { ...WALK, surface: 'concrete', colour: 0xaaa69d, seed: 0, points: FORECOURT },
    ...rows.filter(({ lay }) => lay !== 'deck').map(({ a, b, deep }) => ({ ...KERBSTONE, points: beside(a, b, deep + 0.5) })),
    ...STREETS.map(street => ({ ...WALK, ...reach(street, BROAD * 2) })),
    ...STREETS.map(street => ({ ...KERBSTONE, ...reach(street, 0.5) })),
    ...DECKS.map(points => ({ ...laid('deck'), points, edge: { width: 0.4, colour: 0x8f8a80 } })),
    ...rows.map(({ points, lay }) => ({ ...laid(lay), points })),
    ...STREETS.map(street => ({ ...laid(street.lay), ...reach(street, 0) })),
    ...rows.flatMap(({ marks }) => marks),
    ...roadMarks(
      STREETS.map(({ line, width, lay }) => ({
        line,
        at: [-width / 2 + 0.2, width / 2 - 0.2],
        width: 0.17,
        colour: LAY[lay].edge,
        wear: 0.5,
      })),
    ),
    ...humps(),
    // where one street runs into another no line goes across its mouth
    ...STREETS.map(street => ({ ...laid(street.lay), ...reach(street, -0.75) })),
  ];
}

const INTO = 8, // metres of a street's end that are looked over for the edge of the road it comes out of
  ACROSS = 9; // places across it
/**
 * Where a street runs out of a road of the campus: that road's asphalt lies over the street, and its kerb is open there.
 *
 * @param {(x: number, z: number) => boolean} isOnRoad As `roadSheet` gives it.
 * @returns {object[]} A piece of the street over each kerb, as areas told after the roads.
 */
export const streetMouths = isOnRoad =>
  STREETS.flatMap(({ line, width, lay }) =>
    [line, line.toReversed()].flatMap(([[ax, az], ...rest]) => {
      const [bx, bz] = rest.find(([x, z]) => Math.hypot(x - ax, z - az) > INTO / 2) ?? rest.at(-1),
        long = Math.hypot(bx - ax, bz - az),
        [dx, dz] = [(bx - ax) / long, (bz - az) / long],
        at = (along, out) => [ax + dx * along - dz * out, az + dz * along + dx * out],
        edge = Array.from({ length: ACROSS }, (_, i) => {
          const out = (i / (ACROSS - 1) - 0.5) * width;
          for (let along = INTO; along > -1; along -= 0.05) if (isOnRoad(...at(along, out))) return along < INTO ? [along, out] : null;
          return null;
        });
      if (edge.some(place => !place)) return [];
      const over = more => edge.map(([along, out]) => at(along + more, out));
      return [{ ...LAY[lay].road, points: [...over(0), ...over(0.7).reverse()] }];
    }),
  );

const lots = [...rows.map(({ points }) => points), ...DECKS].map(points => ({
  points,
  x: points.reduce((sum, point) => sum + point[0], 0) / points.length,
  z: points.reduce((sum, point) => sum + point[1], 0) / points.length,
}));

/**
 * @param {number} x @param {number} z @param {number} [spare=0] Metres past their edge.
 * @returns {boolean} Whether a place lies on a row of bays or a deck.
 */
export const onLots = (x, z, spare = 0) =>
  lots.some(
    lot =>
      Math.hypot(lot.x - x, lot.z - z) < 90 &&
      (insidePolygon(lot.points, x, z) || (spare && awayFromLine([...lot.points, lot.points[0]], x, z) < spare)),
  );
