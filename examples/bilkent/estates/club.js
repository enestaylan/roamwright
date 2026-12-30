/**
 * The sports club east of Bilkent Center, seen from outside only: its halls of white fabric over the tennis courts, the roofs of sun panels over its rows of cars, the lot under them, and the
 * terrace of pale sand round its two pools with parasols and loungers. Read off the satellite's picture; its great hall stays with the plain houses, its courts and pools with the map's.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { carportRoof, carportBays, hallOnOutline } from 'roamwright/geometry/towns/roof-plans.js';
import { terracePlaces } from 'roamwright/geometry/towns/pool-terrace.js';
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
  ];

/** @returns {object[]} The lot, the terrace and the ways between the courts as areas of the ground, the later over the earlier. */
export const clubAreas = () => [
  { surface: 'asphalt', colour: 0xaaa79f, wear: 0.7, seed: 0, points: readMapLine(LOT), edge: { width: 0.3, colour: 0xb9b5aa } },
  { surface: 'asphalt', colour: 0xbdb2a2, wear: 0.6, seed: 0, points: readMapLine(COURTS_LOT) },
  ...BETWEEN_COURTS.map(line => ({ surface: 'flags', colour: 0xb9a88f, wear: 0.6, seed: 9, line: readMapLine(line), width: 3.4 })),
  { surface: 'flags', colour: 0xd9cbb0, wear: 0.35, seed: 9, points: readMapLine(TERRACE), edge: { width: 0.3, colour: 0xc9bda6 } },
];

const parking = () => ROOFS.map(({ line, deep }, i) => ({ line: readMapLine(line), deep, seed: 83, look: { pick: i / 12 } }));

/** The bays under Sports International's solar roofs. */
export const clubBays = () => parking().flatMap(carportBays);

/** @returns {object[]} The white arched halls and the roofs over the club car park. */
export const clubThings = () => [
  ...CITY_HOUSES.filter(({ way }) => HALL_WAYS.includes(way)).map(({ line }, i) =>
    hallOnOutline(readMapLine(line), { pick: i / 12, high: 8.4, eaves: 3, arches: 5, colour: 0xe6e3da }),
  ),
  ...parking().map(carportRoof),
];

/** Parasols in staggered rows between the two swimming pools. */
export const clubParasols = () =>
  terracePlaces({
    yard: readMapLine(TERRACE),
    pools: SWIMMING.map(line => readMapLine(line)),
    from: [1170, -1540],
    way: [0.92, 0.39],
    count: [26, 22],
    seed: 83,
  });
