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
  at = (place, way = OUTWARD) => ({ ...way, x: onIsland(...place)[0], z: onIsland(...place)[1] });

const RED = 0xa53a32, // the cabinets (road/45, in the sun)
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
    ...{ wide: 4.8, deep: 4.1, high: 3.35, fall: 0.5, eave: 0.1, colour: 0xf4f2ec, wear: 0.05, roof: 0x5f3f38, frame: 0x1f2022, glass: 0x20282c },
    ...{ sill: 1.08, head: 2.3, windows: { front: [[0.05, 0.95]], back: [[0.5, 0.82]] }, doors: { left: [[0.08, 0.3]] } },
    board: { text: 'Bilkent Üniversitesi', high: 1.02, out: 0.3, round: 0.5, colour: 0xeeeeec, ink: 0x2d4f95, badge: 'shield', badgeColours: [0x4a62a0, 0xc4483c] },
    solid: [2.4, 2.05, 3.3],
  },
  ...GATE_FLAGS.map(({ kind: _kind, up: _up, ...pole }) => ({ ...pole, ...POLE, solid: [0.12, 0.12, 3] })),
  // a cabinet at each kerb, and the broad ones before the house
  ...[[2.9, -11], [2.9, 10.9]].map(place => ({ ...at(place), kind: 'barrierCabinet', size: [0.36, 0.8, 1.2], colour: RED, beacon: BEACON, open: true, solid: [0.18, 0.4, 1.2] })),
  ...[[2.9, -3], [2.9, 2.6]].map(place => ({ ...at(place), kind: 'barrierCabinet', size: [0.9, 1.15, 1.2], colour: RED, beacon: BEACON, solid: [0.45, 0.58, 1.2] })),
  { ...at([4.35, -1.7]), kind: 'roadSign', face: 'stop', text: 'DUR', up: 1.1, solid: [0.1, 0.1, 1.4] },
  { ...at([-8.4, 0.9], INWARD), kind: 'boxBin', solid: [0.3, 0.3, 1] },
  // the eastern gate: the house looks at the drive to the north, its windows go round to the boulevard
  {
    ...{ x: 1385, z: -9.4, ax: -1, az: 0, pick: 0.5 },
    kind: 'guardHouse',
    ...{ wide: 5.6, deep: 5, high: 3.35, fall: 0, eave: 0.06, stuff: 'stone', colour: 0xe2d6c2, wear: 0.25, roof: 0x5b4238, frame: 0x6d4032, glass: 0x2c3437 },
    ...{ sill: 0.95, head: 2.3, windows: { front: [[0.03, 0.42], [0.68, 0.9]], left: [[0.12, 0.97]] }, doors: { front: [[0.46, 0.64]] } },
    ...{ bands: [[0.72, 0.92], [2.42, 2.66]], bandColour: 0x5f4438 },
    platform: { high: 0.62, out: [1.3, 0, 0.2, 2.2], colour: 0xb0aaa0, steps: { side: 'front', at: 0.9, wide: 2.6 }, rail: { colour: WHITE, gap: 0.16, thick: 0.024 } },
    solid: [2.8, 2.5, 4],
  },
  {
    ...{ x: 1380.6, z: -9.1, ax: -1, az: 0, pick: 0.5 },
    kind: 'guardHouse',
    ...{ wide: 3.2, deep: 4.4, high: 3.45, eave: 0.06, stuff: 'stone', colour: 0xe2d6c2, wear: 0.25, roof: 0x5b4238 },
    solid: [1.6, 2.2, 3.4],
  },
  // its barriers stand open for whoever comes and goes
  ...[[1377.2, -13.4, 1], [1377.2, -22.8, -1], [1387.8, -5.9, -1], [1387.8, 3.1, 1]].map(([x, z, way]) => ({ x, z, ax: 0, az: -way, pick: 0.5, kind: 'boom', box: ORANGE, long: 3.6, open: 1.32, solid: [0.2, 0.2, 1.1] })),
  { x: 1388.6, z: -12.9, ax: -1, az: 0, pick: 0.5, kind: 'roadSign', face: 'stop', text: 'DUR', up: 0.9, solid: [0.1, 0.1, 1.4] },
]; // prettier-ignore

/** The white railing before the main house. */
export const GATE_RAIL = {
  line: outline([[1.7, 2.1], [4.2, 2.1], [4.2, -2.6], [1.7, -2.6]]),
  ...{ high: 1, post: 1.6, bar: 0.15, thick: 0.024, rail: 0.03, stuff: 'paint', colour: WHITE, wear: 0.15 },
}; // prettier-ignore

const PAVERS = { surface: 'flags', colour: 0xb9aaa2, wear: 0.5, seed: 6 }, // greyish pink (road/02)
  TURF = { surface: 'grass', colour: 0x4d6b35, wear: 0.15, seed: 4 };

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
  { at: '1391.6,-11.4 1391.5,-7.4', kind: 'lilac', reach: 0.2, count: 1, size: [0.9, 1.2] },
  { at: '1391.7,-10.2 1391.6,-8.8', kind: 'rose', reach: 0.4, count: 2, size: [0.8, 1.1] },
]; // prettier-ignore

const MIXED = { maple: 3, ash: 2, blackPine: 2.4, plane: 1, cedar: 0.6, crimson: 0.4 },
  NEEDLES = { blackPine: 4, cedar: 1.6, blueSpruce: 1, maple: 1, redPlum: 0.4 };
/**
 * The woods on both sides of the road through the main gate, drawn after the satellite (road/57), as `standWoods` takes them: broad crowns over the walk inside, pines and cedars along the other
 * side and outside it. The last is the thicket behind the fence at the eastern gate (around/40, 41).
 */
export const GATE_WOODS = [
  { kinds: MIXED, apart: 5.6, size: [0.75, 1.15], line: '426.7,-1268.1 454.1,-1278.6 469.4,-1286.5 482,-1290 500,-1297.5 517,-1301 518.9,-1276.7 501.8,-1271 473.2,-1259.5 448.4,-1248 426.7,-1238.6' },
  { kinds: { blackPine: 3, maple: 2, ash: 1.4 }, apart: 5.2, size: [0.7, 1.1], line: '505.6,-1306 543.7,-1322 568.4,-1335 574.1,-1330 570.3,-1322.4 543.7,-1311 524.6,-1303.4 511.3,-1297.6' },
  { kinds: NEEDLES, apart: 5, size: [0.65, 1.05], line: '429.4,-1293.8 450,-1301 467.5,-1310 473.2,-1316.7 492.2,-1326.2 505.6,-1333.8 537.9,-1343.4 558.9,-1354.8 541.8,-1360.5 505.6,-1351 494.1,-1343.4 457.9,-1330 444.6,-1318.6 429.4,-1311' },
  { kinds: { locust: 3, maple: 1 }, apart: 4.2, size: [0.6, 0.95], line: '1378,-27 1392.5,-27 1392.5,-58 1386,-62 1379,-50' },
].map(({ line, ...wood }) => ({ ...wood, points: line.split(' ').map(place => place.split(',').map(Number)) })); // prettier-ignore
