/**
 * The two gates of the campus as the photographs show them: the guard house on the island of the main gate (around/03 to 05, road/01, 02, 45, 57), and that of the gate to the eastern boulevard
 * (around/40, 41, road/27, 64). Metres on the map; a place of the main gate is told as `[out, across]` from the middle of its island: out of the campus along the road, and across it to the drive one leaves by.
 *
 * @module
 */
import { turnedAbout } from 'roamwright/math/plane/turned.js';

const onIsland = turnedAbout(482, -1303, 0.4257),
  outline = places => places.map(place => onIsland(...place)),
  OUTWARD = { pick: 0.5, ax: -0.413, az: -0.911 }, // looks out of the campus
  INWARD = { pick: 0.5, ax: 0.413, az: 0.911 },
  TO_NORTH = { pick: 0.5, ax: -0.911, az: 0.413 },
  TO_SOUTH = { pick: 0.5, ax: 0.911, az: -0.413 },
  at = (place, way = OUTWARD) => ({ ...way, x: onIsland(...place)[0], z: onIsland(...place)[1] });

const RED = 0xe17260, // the cabinets (road/45, in the sun)
  ORANGE = 0xdc8748,
  WHITE = 0xe9e8e4,
  BEACON = 0xd8301f,
  POLE = { kind: 'flagpole', up: 12, colour: 0xe4e6e6 };

/** The flags of the main gate, each at the head of its pole: that of the republic between two of the university. */
export const GATE_FLAGS = [
  { kind: 'sealed', place: [-7, -2] },
  { kind: 'crescent', place: [-7, -0.1] },
  { kind: 'sealed', place: [-7, 1.8] },
].map(({ kind, place }) => ({ kind, up: POLE.up, ...at(place) }));

/** What stands at both gates, rows of `buildFitting`; `solid`, half their breadth and depth and their height, for what one cannot walk through. */
export const GATE_THINGS = [
  {
    ...at([-1.3, -0.1]),
    kind: 'guardHouse',
    ...{ wide: 4.8, deep: 4.1, high: 3.35, fall: 0.5, eave: 0.1, colour: 0xf4f2ec, wear: 0.05, roof: 0x5f3f38, frame: 0x1f2022, glass: 0x403f39 },
    ...{ sill: 1.08, head: 2.3, windows: { front: [[0.035, 0.965]], left: [[0.79, 0.965]], right: [[0.035, 0.21]], back: [[0.08, 0.4]] }, doors: { back: [[0.74, 0.94]] } },
    board: { text: 'Bilkent Üniversitesi', high: 1.02, out: 0.3, round: 0.5, colour: 0xeeeeec, ink: 0x2d4f95, badge: 'shield', badgeColours: [0x4a62a0, 0xc4483c] },
  },
  // Behind the south walk under the trees (around/03, road/45). Only the cabin by the hotel bears lettering.
  { ...TO_NORTH, x: 491, z: -1285, kind: 'guardCabin', wide: 2.7, deep: 2, glass: 0x5d5d60, solid: [1.4, 1.05, 2.54] },
  ...GATE_FLAGS.map(({ kind: _kind, up: _up, ...pole }) => ({ ...pole, ...POLE, solid: [0.12, 0.12, 3] })),
  // a cabinet at each kerb, and the broad ones before the house
  ...[[2.9, -11.18], [2.9, 11.04]].map(place => ({
    ...at(place, place[1] < 0 ? TO_SOUTH : TO_NORTH), kind: 'barrierCabinet', size: [0.36, 0.8, 1.2],
    colour: RED, beacon: BEACON, open: true, cameras: { side: 1 }, solid: [0.21, 0.43, 1.43],
  })),
  ...[[2.9, -3], [2.9, 2.6]].map(place => ({ ...at(place), kind: 'barrierCabinet', size: [0.9, 1.15, 1.2], colour: RED, beacon: BEACON, solid: [0.48, 0.605, 1.43] })),
  { ...at([4.35, -1.7]), kind: 'roadSign', face: 'stop', text: 'DUR', up: 1.1, solid: [0.1, 0.1, 1.4] },
  { ...at([-8.4, 0.9], INWARD), kind: 'boxBin', solid: [0.3, 0.3, 1] },
  // the eastern gate: the house looks at the drive to the north, its windows go round to the boulevard
  {
    ...{ x: 1385, z: -8.7, ax: -1, az: 0, pick: 0.5 },
    kind: 'guardHouse',
    ...{ wide: 5.6, deep: 4.6, high: 3.35, fall: 0, eave: 0.06, stuff: 'stone', colour: 0xd0c8bc, wear: 0.25, roof: 0x5b4238, frame: 0x624b42, glass: 0xadb3ac },
    ...{ sill: 0.95, head: 2.3, windows: { front: [[0.03, 0.42], [0.68, 0.9]], left: [[0.12, 0.97]] }, doors: { front: [[0.46, 0.64]] } },
    ...{ bands: [[0.72, 0.92], [2.42, 2.66]], bandColour: 0x7c6a58 },
    platform: { high: 0.64, out: [1, 0, 0.2, 2.2], colour: 0xb0aaa0, steps: { side: 'front', at: 0.4, wide: 1.6, count: 3, tread: 0.29 }, rail: { colour: WHITE, gap: 0.16, thick: 0.024 } },
  },
  {
    ...{ x: 1380.6, z: -9.1, ax: -1, az: 0, pick: 0.5 },
    kind: 'guardHouse',
    ...{ wide: 3.2, deep: 4.4, high: 3.45, eave: 0.06, stuff: 'stone', colour: 0xe2d6c2, wear: 0.25, roof: 0x5b4238 },
  },
  // its barriers stand open for whoever comes and goes
  ...[[1377.2, -12.8, 1], [1377.2, -20.75, -1], [1387.8, -5.9, -1], [1387.8, 0.65, 1]].map(([x, z, way]) => ({ x, z, ax: 0, az: -way, pick: 0.5, kind: 'boom', box: ORANGE, long: 3.6, open: 1.32 })),
  { x: 1385.75, z: -12.12, ax: -0.6, az: -0.8, pick: 0.5, kind: 'roadSign', face: 'stop', text: 'DUR', scale: 0.53, up: 1.7, solid: [0.04, 0.04, 1.08] },
  // the lights over the boulevard before the eastern gate (around/41): dark, for no traffic is held there
  { x: 1402.6, z: -31, ax: 0, az: 1, pick: 0.5, kind: 'signal', side: 1, end: 0, arm: 4.4, up: 5.6, coat: 0x8f9594, housing: 0x24282a, solid: [0.12, 0.12, 2.4] },
]; // prettier-ignore

/** The wire round the campus at the eastern gate: before the thicket at the corner and behind the walk of the way in (around/41, road/29), and across the boulevard (road/26). */
export const GATE_WIRE = {
  ...{ high: 1.9, post: 2.7, colour: 0x8d918c },
  runs: [
    { line: [[1378, -25.4], [1391.4, -25.4], [1392.7, -27.2], [1392.7, -62]], colour: 0x3f5a48 },
    { line: [[1292, -87.7], [1331, -17.4], [1343.8, -0.6], [1346.5, 11], [1353, 27]] },
    { line: [[1413.4, -160], [1412.6, -58]] },
  ],
}; // prettier-ignore

/** The white railing before the main house and the short return to the wire at the east gate (around/40). */
export const GATE_RAIL = {
  runs: [
    { line: outline([[0.78, 2.06], [4.2, 2.06], [4.2, -2.46], [0.78, -2.46]]) },
    { line: [[1377.2, -22.42], [1377.2, -25.4], [1378, -25.4]] },
  ],
  ...{ high: 1, post: 1.6, bar: 0.15, thick: 0.024, rail: 0.03, stuff: 'paint', colour: WHITE, wear: 0.15 },
}; // prettier-ignore

const PAVERS = { surface: 'flags', colour: 0xb9aaa2, wear: 0.5, seed: 6 }, // greyish pink (road/02)
  TURF = { surface: 'grass', colour: 0x5b6540, wear: 0.3, seed: 4 };

/** What the islands are laid with. They reach under the road, whose kerbs cut them. */
export const GATE_GROUND = [
  { ...PAVERS, points: outline([[-12, -5.5], [20, -5.5], [20, 5.5], [-12, 5.5]]) },
  { ...TURF, points: outline([[-8.9, -2.5], [-3.9, -2.5], [-3.9, 2.4], [-8.9, 2.4]]) },
  { ...TURF, points: outline([[5, -2.4], [17.6, -2.4], [18.8, -0.8], [18.8, 0.6], [17.6, 2.2], [5, 2.2]]) },
  { ...PAVERS, colour: 0xb1aca3, points: [[1373, -14.6], [1395, -14.6], [1395, -4], [1373, -4]] },
  { surface: 'soil', colour: 0x6a5440, wear: 0.5, points: [[1390.6, -12.2], [1392.6, -11.6], [1392.6, -6.6], [1390.6, -6.6]] },
  { ...PAVERS, colour: 0xb1aca3, points: [[1380, 1], [1396, 1], [1396, 9], [1380, 9]] },
  { surface: 'soil', colour: 0x6a5440, wear: 0.5, points: [[1384, 2.4], [1391, 2.4], [1391, 6.6], [1389, 6], [1384, 3.4]] },
]; // prettier-ignore

const told = places =>
  outline(places)
    .map(place => place.map(value => value.toFixed(2)).join())
    .join(' ');
/** The roses on the outer lawn, the low junipers at its nose, and what grows in the bed of the eastern gate, as `GROUPS` has them. */
export const GATE_SHRUBS = [
  { at: told([[5.9, -1.7], [6.3, 1.6], [7.4, 0.4], [8.6, -1.6], [9.4, 1.5], [10.6, -0.3], [11.4, 1.6], [11.8, -1.7]]), kind: 'rose', reach: 0.35, count: 2, size: [0.8, 1.15] },
  { at: told([[13.8, -1.1], [14.6, 1], [15.9, -0.2], [17.1, -0.6], [17.3, 0.9]]), kind: 'spreadingJuniper', reach: 0.15, count: 1, size: [0.5, 0.66] },
  { at: '1387.6,3.3 1389.9,3.6 1390,5.2', kind: 'spreadingJuniper', reach: 0.2, count: 1, size: [0.4, 0.55] },
  // what grows up through the wire at the corner and behind it
  { at: '1380.5,-26.3 1383.4,-26.4 1386.4,-26.2 1389.2,-26.4 1391.5,-27.6 1391.9,-31 1391.8,-34.6 1391.9,-38.4 1391.8,-42.5 1391.9,-47 1391.8,-52', kind: 'thicket', reach: 0.4, count: 2, size: [0.9, 1.5] },
  { at: '1381.8,-29 1385,-29.4 1388.4,-28.8 1390.2,-32.6 1386.8,-33 1383.2,-33.4 1390,-37.4 1386,-38 1390,-42.6 1386.4,-44', kind: 'thicket', reach: 0.9, count: 2, size: [1.2, 1.9] },
  { at: '1382,-26 1387.8,-26 1391.9,-29.2 1392,-36.4 1392,-44.6', kind: 'bramble', reach: 0.4, count: 2, size: [0.8, 1.2] },
  { at: '1296,-79.6 1301.6,-69.5 1307,-59.6 1312.4,-50 1318,-39.8 1323.5,-30 1328.8,-20 1336,-9.6 1342.8,1 1345.4,12.4 1350,22', kind: 'thicket', reach: 0.8, count: 2, size: [0.7, 1.2] },
  { at: '1391.6,-11.4 1391.5,-7.4', kind: 'lilac', reach: 0.2, count: 1, size: [0.9, 1.2] },
  { at: '1391.7,-10.2 1391.6,-8.8', kind: 'rose', reach: 0.4, count: 2, size: [0.8, 1.1] },
]; // prettier-ignore

const MIXED = { maple: 3, ash: 2, blackPine: 2.4, plane: 1, cedar: 0.6, crimson: 0.4 },
  NEEDLES = { blackPine: 4, cedar: 1.6, blueSpruce: 1, maple: 1, redPlum: 0.4 };
/**
 * The woods on both sides of the road through the main gate, drawn after the satellite (road/57), as `standWoods` takes them: broad crowns over the walk inside, pines and cedars along the other
 * side and outside it. After those the thicket behind the fence at the eastern gate (around/40, 41), and what stands on
 * both sides of its roads: a row behind the walk of the way in, the lawns, the car park and the far side of the boulevard (road/26, 28, 29, 64).
 */
export const GATE_WOODS = [
  { kinds: MIXED, apart: 5.6, size: [0.75, 1.15], line: '426.7,-1268.1 454.1,-1278.6 469.4,-1286.5 482,-1290 500,-1297.5 517,-1301 518.9,-1276.7 501.8,-1271 473.2,-1259.5 448.4,-1248 426.7,-1238.6' },
  { kinds: { blackPine: 3, maple: 2, ash: 1.4 }, apart: 5.2, size: [0.7, 1.1], line: '505.6,-1306 543.7,-1322 568.4,-1335 574.1,-1330 570.3,-1322.4 543.7,-1311 524.6,-1303.4 511.3,-1297.6' },
  { kinds: NEEDLES, apart: 5, clear: 3.6, size: [0.65, 1.05], line: '429.4,-1293.8 450,-1301 467.5,-1310 473.2,-1316.7 492.2,-1326.2 505.6,-1333.8 505.6,-1351 494.1,-1343.4 457.9,-1330 444.6,-1318.6 429.4,-1311' },
  { kinds: { locust: 4, ash: 1 }, apart: 3.1, size: [0.55, 1], line: '1379,-26.4 1391.8,-26.4 1391.9,-60 1385,-64 1379,-50', clear: 0.8 },
  { kinds: { locust: 3, ash: 2, maple: 1 }, apart: 3.9, clear: 0.7, size: [0.5, 0.78], line: '1290,-85 1329.6,-16 1342,0.6 1344.6,11.4 1351,27 1340,27 1331,12 1318,-6 1280,-76' },
  { kinds: { locust: 2, ash: 1, maple: 2 }, apart: 8.5, size: [0.6, 0.9], line: '1333,-46 1350,-34 1374,-50 1374,-70 1330,-70' },
  { kinds: { ash: 2, maple: 1 }, apart: 5, size: [0.6, 0.85], line: '1387.2,11 1391.5,13 1391.5,62 1387.2,62' },
  { kinds: { ash: 2, locust: 2 }, apart: 5.2, clear: 0.8, size: [0.6, 0.95], line: '1414,-160 1419,-160 1419,-26 1412.8,-26' },
].map(({ line, ...wood }) => ({ ...wood, points: line.split(' ').map(place => place.split(',').map(Number)) })); // prettier-ignore
