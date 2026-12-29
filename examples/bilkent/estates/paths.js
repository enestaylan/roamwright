/**
 * The walks of Bilkent Park, from the estate's own plan: one through the whole wood from its western street to its eastern gate, between clipped hedges and under globe lamps, and the narrow
 * ones behind the chains and round the towers. With them the two courts, the playground and the round beds that lie at them.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { smoothRoads } from 'roamwright/geometry/ground/smooth-roads.js';

// `hedged` where a hedge runs on both sides
const WALKS = [
  {
    width: 2.4,
    hedged: true,
    line: '893,-1128 884,-1132 868,-1151 860,-1179 867,-1217 878,-1255 892,-1289 907,-1316 913,-1321 932,-1346 958,-1358 977,-1363 1011,-1384 1039,-1402 1069,-1411 1083,-1415',
  },
  {
    width: 1.8,
    line: '777,-1176 810,-1165 831,-1153 851,-1146 893,-1132 921,-1136 931,-1146 947,-1166 914,-1232 929,-1254 941,-1263 971,-1266 968,-1283 969,-1300 974,-1314 981,-1322 994,-1333 1032,-1325 1069,-1326 1091,-1359 1074,-1403 1059,-1426',
  },
  { width: 1.8, line: '971,-1266 1011,-1229' },
  {
    width: 1.8,
    line: '765,-1194 784,-1198 813,-1203 831,-1212 848,-1223 861,-1238 872,-1259 875,-1279 873,-1293 860,-1304 848,-1314 842,-1324 845,-1339 848,-1358',
  },
  {
    width: 1.8,
    line: '860,-1363 878,-1373 891,-1368 903,-1361 918,-1358 946,-1361 959,-1368 969,-1377 982,-1394 985,-1420 981,-1446 979,-1455 961,-1456',
  },
  { width: 1.8, line: '758,-1154 768,-1162 777,-1176 784,-1198' },
  { width: 1.8, line: '768,-1147 777,-1176' },
  { width: 1.8, line: '795,-1133 810,-1165' },
  { width: 1.8, line: '831,-1153 849,-1162 858,-1180' },
  { width: 1.8, line: '893,-1132 894,-1118 900,-1092 898,-1086' },
  { width: 1.8, line: '947,-1166 965,-1159' },
  { width: 1.8, line: '979,-1455 994,-1462 1008,-1470 1016,-1476' },
  { width: 1.8, line: '888,-1281 902,-1292 928,-1294' },
];

/** The walks as they are gone: `line` in points, `width`. */
export const PATHS = smoothRoads(WALKS.map(row => ({ ...row, line: readMapLine(row.line) })));

/** Courts for basketball, their corners. */
export const COURTS = ['872,-1175 872,-1203 888,-1203 888,-1175', '1050,-1367 1050,-1396 1066,-1396 1066,-1367'].map(readMapLine);

const round = ([x, z], radius, count = 28) =>
  Array.from({ length: count }, (_, i) => [
    x + radius * Math.cos((i * 2 * Math.PI) / count),
    z + radius * Math.sin((i * 2 * Math.PI) / count),
  ]);

/** The playground in the wood: a round yard, `middle` and `radius` in metres. */
export const PLAYGROUND = { middle: [939, -1294], radius: 11.5 };

// A bed 10 metres long and 4.4 broad that lies along the rows of a deck.
const bed = ([x, z]) => {
  const [ux, uz] = [0.81, 0.586];
  return [[-5, -2.2], [5, -2.2], [5, 2.2], [-5, 2.2]].map(([along, out]) => [x + ux * along - uz * out, z + uz * along + ux * out]); // prettier-ignore
};

/** The beds let into the decks between the towers, where shrubs stand up from the garage below: their corners. */
export const WELLS = [[1039, -1277], [1019, -1291], [990, -1208], [970, -1222]].map(bed); // prettier-ignore

const STONES = { surface: 'setts', colour: 0xa79f93, wear: 0.5, seed: 0, follows: true, rise: 0.06, group: 'pavement' },
  RIM = { surface: 'concrete', colour: 0xb0aca2, wear: 0.5, seed: 3, rise: 0.06, group: 'pavement' },
  COURT = { surface: 'asphalt', colour: 0x7fae9e, wear: 0.35, seed: 0 },
  // round it lies fine gravel, in the middle of it a square of rubber
  PLAY = {
    gravel: { surface: 'flags', colour: 0xb5a392, wear: 0.4, seed: 9 },
    soft: { surface: 'asphalt', colour: 0x9a8f84, wear: 0.3, seed: 0 },
  },
  GRASS = { surface: 'grass', colour: 0x566339, wear: 0.4, seed: 4 };

/** @returns {object[]} The walks and the courts as areas of the ground, the later over the earlier. */
export const pathAreas = () => [
  ...PATHS.map(({ line, width }) => ({ ...RIM, line, width: width + 0.24 })),
  ...PATHS.map(({ line, width }) => ({ ...STONES, line, width })),
  { ...PLAY.gravel, points: round(PLAYGROUND.middle, PLAYGROUND.radius), edge: { width: 0.35, colour: 0xb0aca2 } },
  { ...PLAY.soft, points: round(PLAYGROUND.middle, 5.6, 4) },
  ...WELLS.map(points => ({ ...GRASS, points, edge: { width: 0.3, colour: 0xb9b4a8 } })),
  ...COURTS.map(points => ({ ...COURT, points, edge: { width: 1.6, colour: 0xc98f5e } })),
];
