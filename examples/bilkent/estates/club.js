/**
 * The sports club east of Bilkent Center, seen from outside only: its halls of white fabric over the tennis courts, the roofs of sun panels over its rows of cars, the lot under them, and the
 * terrace of pale sand round its two pools with parasols and loungers. Read off the satellite's picture; its great hall stays with the plain houses, its courts and pools with the map's.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { createHash } from 'roamwright/math/numbers/random.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { SWIMMING } from '../data/beyond.js';
import { CITY_HOUSES } from '../data/plain-houses.js';

/** The map's numbers of the halls of fabric, for `MADE` of `outskirts.js`. */
export const HALL_WAYS = [
  ...[422952776, 422952777, 422952778, 422952779, 422952780, 422952781, 422952782, 422952783, 422952784, 422952785, 422952786],
  ...[422952787],
];

const LOT = '1079,-1654 1089,-1700 1100,-1716 1128,-1736 1150,-1705 1152,-1664 1193,-1667 1231,-1597 1186,-1580 1178,-1524 1196,-1504 1139,-1504 1120,-1525 1090,-1623', // prettier-ignore
  TERRACE = '1176,-1512 1190,-1520 1212,-1530 1224,-1534 1262,-1520 1266,-1500 1252,-1476 1236,-1470 1212,-1464 1198,-1470',
  // the lot beside the courts and the ways between them
  COURTS_LOT = '1170,-1430 1184,-1437 1198,-1402 1185,-1396',
  BETWEEN_COURTS = ['1188,-1395 1270,-1428', '1220,-1450 1232.5,-1415', '1246.2,-1417 1261,-1382'],
  // the roofs over the cars, by the two ends of their middle lines, and how deep each is
  ROOFS = [
    { line: '1093,-1616 1124,-1531', deep: 5.6 },
    { line: '1127,-1523 1139,-1491', deep: 5.6 },
    { line: '1096,-1699 1132,-1713', deep: 9.6 },
    { line: '1095,-1685 1135,-1700', deep: 9.6 },
    { line: '1098,-1671 1136,-1687', deep: 9.6 },
    { line: '1103,-1658 1137,-1672', deep: 9.6 },
    { line: '1141,-1686 1152,-1656', deep: 5.4 },
    { line: '1169,-1646 1199,-1588', deep: 5.6 },
    { line: '1177,-1650 1207,-1592', deep: 5.6 },
    { line: '1184,-1654 1213,-1596', deep: 5.6 },
    { line: '1212,-1627 1227,-1601', deep: 5.6 },
  ].map(row => ({ ...row, line: readMapLine(row.line) })),
  chance = createHash(83),
  middleOf = points => points.reduce(([x, z], point) => [x + point[0] / points.length, z + point[1] / points.length], [0, 0]);

/** @returns {object[]} The lot, the terrace and the ways between the courts as areas of the ground, the later over the earlier. */
export const clubAreas = () => [
  { surface: 'asphalt', colour: 0xaaa79f, wear: 0.7, seed: 0, points: readMapLine(LOT), edge: { width: 0.3, colour: 0xb9b5aa } },
  { surface: 'asphalt', colour: 0xbdb2a2, wear: 0.6, seed: 0, points: readMapLine(COURTS_LOT) },
  ...BETWEEN_COURTS.map(line => ({ surface: 'flags', colour: 0xb9a88f, wear: 0.6, seed: 9, line: readMapLine(line), width: 3.4 })),
  { surface: 'flags', colour: 0xd9cbb0, wear: 0.35, seed: 9, points: readMapLine(TERRACE), edge: { width: 0.3, colour: 0xc9bda6 } },
];

// The way along a roof, one long, and how long it is.
function along({ line: [[ax, az], [bx, bz]] }) {
  const long = Math.hypot(bx - ax, bz - az);
  return { ax, az, long, ux: (bx - ax) / long, uz: (bz - az) / long };
}

/** @returns {object[]} Where cars stand under the roofs, for `carsInBays`: one row, or two nose to nose under a deep roof. */
export const clubBays = () =>
  ROOFS.flatMap(roof => {
    const { ax, az, long, ux, uz } = along(roof),
      isDouble = roof.deep > 8,
      count = Math.floor((long - 1) / 2.6);
    return Array.from({ length: count }, (_, i) => (i + 0.8) * 2.6).flatMap(at =>
      (isDouble ? [-1, 1] : [1]).map(side => {
        const out = isDouble ? side * 2.6 : 0,
          [x, z] = [ax + ux * at - uz * out, az + uz * at + ux * out];
        return {
          x,
          z,
          yaw: Math.atan2(uz * side, -ux * side),
          way: [-uz * side, ux * side],
          taken: 0.24 + 0.24 * chance(Math.floor(at / 8), ax, 5),
        };
      }),
    );
  });

// A hall over the outline the map has of it: its long sides give the way it lies.
function hallOver(points, pick) {
  const [a, b, c] = points,
    [first, second] = [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1])],
    [from, to] = first > second ? [a, b] : [b, c],
    long = Math.max(first, second),
    [x, z] = middleOf(points.slice(0, 4));
  return {
    ...{
      kind: 'fabricHall',
      x,
      z,
      pick,
      long,
      wide: Math.min(first, second) + 0.4,
      ax: (to[0] - from[0]) / long,
      az: (to[1] - from[1]) / long,
    },
    ...{ high: 8.4, eaves: 3, arches: 5, colour: 0xe6e3da },
  };
}

/** @returns {object[]} The halls and the roofs as `buildFitting` takes them, but for the height of the ground. */
export const clubThings = () => [
  ...CITY_HOUSES.filter(({ way }) => HALL_WAYS.includes(way)).map(({ line }, i) => hallOver(cornersOf(readMapLine(line)), i / 12)),
  ...ROOFS.map((roof, i) => {
    const { ax, az, long, ux, uz } = along(roof);
    return { kind: 'sunRoof', x: ax + (ux * long) / 2, z: az + (uz * long) / 2, ax: ux, az: uz, pick: i / 12, long, deep: roof.deep, upper: roof.deep > 8 ? 3.9 : 3.4 }; // prettier-ignore
  }),
];

// The four corners of the box that an outline fills, along its first side: the map draws some halls with a corner more.
function cornersOf(points) {
  const [[ax, az], [bx, bz]] = [points[0], points[1]],
    long = Math.hypot(bx - ax, bz - az),
    [ux, uz] = [(bx - ax) / long, (bz - az) / long],
    us = points.map(([x, z]) => x * ux + z * uz),
    vs = points.map(([x, z]) => -x * uz + z * ux),
    at = (u, v) => [u * ux - v * uz, u * uz + v * ux],
    [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
  return [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
}

/** @returns {{ x: number, z: number, pick: number }[]} The parasols round the water, two loungers under each, in loose rows. */
export function clubParasols() {
  const yard = readMapLine(TERRACE),
    pools = SWIMMING.map(line => readMapLine(line)),
    around = [[0, 0], [2.4, 0], [-2.4, 0], [0, 2.4], [0, -2.4]], // prettier-ignore
    isFree = (x, z) =>
      around.every(([dx, dz]) => insidePolygon(yard, x + dx, z + dz) && !pools.some(pool => insidePolygon(pool, x + dx, z + dz))),
    places = [];
  for (let i = 0; i < 26; i++)
    for (let j = 0; j < 22; j++) {
      const [on, out] = [i * 4.4 + (j % 2) * 1.4, j * 3.9],
        [x, z] = [1170 + 0.92 * on - 0.39 * out, -1540 + 0.39 * on + 0.92 * out];
      if (isFree(x, z) && chance(i, j, 1) > 0.62) places.push({ x, z, pick: chance(i, j, 2) });
    }
  return places;
}
