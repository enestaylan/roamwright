/**
 * The two gates of the campus as the photographs show them: the guard house on the island of the main gate (around/03 to 05, road/01, 02, 45, 57), and that of the gate to the eastern boulevard
 * (around/40, 41, road/27, 64). Metres on the map; a place of the main gate is told as `[out, across]` from the middle of its island: out of the campus along the road, and across it to the drive one leaves by.
 *
 * @module
 */
const MIDDLE = [482, -1303],
  OUT = [0.911, -0.413], // the way out of the campus, of length one
  onIsland = ([out, across]) => [MIDDLE[0] + OUT[0] * out - OUT[1] * across, MIDDLE[1] + OUT[1] * out + OUT[0] * across],
  outline = places => places.map(onIsland),
  // looks out of the campus, or by so many quarter turns to its left
  looking = (quarters = 0) => {
    const [x, z] = [
      [OUT[0], OUT[1]],
      [OUT[1], -OUT[0]],
      [-OUT[0], -OUT[1]],
      [-OUT[1], OUT[0]],
    ][quarters];
    return { ax: z, az: -x };
  },
  at = (place, quarters) => {
    const [x, z] = onIsland(place);
    return { x, z, pick: 0.5, ...looking(quarters) };
  };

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
].map(({ kind, place }) => ({ kind, up: POLE.up, ...at(place, 0) }));

/** What stands at both gates, rows of `buildFitting`; `solid`, half their breadth and depth and their height, for what one cannot walk through. */
export const GATE_THINGS = [
  {
    ...at([-1.3, -0.1], 0),
    kind: 'guardHouse',
    ...{ wide: 4.8, deep: 4.1, high: 3.35, fall: 0.5, eave: 0.1, colour: 0xe6dfd0, roof: 0x5f3f38, frame: 0x1f2022, glass: 0x20282c },
    ...{ sill: 1.08, head: 2.3, windows: { front: [[0.05, 0.95]], back: [[0.5, 0.82]] }, doors: { left: [[0.08, 0.3]] } },
    board: { text: 'Bilkent Üniversitesi', high: 1.02, out: 0.3, round: 0.5, colour: 0xeeeeec, ink: 0x2d4f95, badge: 'shield', badgeColours: [0x4a62a0, 0xc4483c] },
    solid: [2.4, 2.05, 3.3],
  },
  ...GATE_FLAGS.map(({ kind: _kind, up: _up, ...pole }) => ({ ...pole, ...POLE, solid: [0.12, 0.12, 3] })),
  // a cabinet at each kerb, and the broad ones before the house
  ...[[2.9, -7.6], [2.9, 7.2]].map(place => ({ ...at(place, 0), kind: 'barrierCabinet', size: [0.36, 0.8, 1.2], colour: RED, beacon: BEACON, open: true, solid: [0.18, 0.4, 1.2] })),
  ...[[2.9, -3], [2.9, 2.6]].map(place => ({ ...at(place, 0), kind: 'barrierCabinet', size: [0.9, 1.15, 1.2], colour: RED, beacon: BEACON, solid: [0.45, 0.58, 1.2] })),
  { ...at([4.35, -1.7], 0), kind: 'roadSign', face: 'stop', text: 'DUR', up: 1.1, solid: [0.1, 0.1, 1.4] },
  { ...at([-8.4, 0.9], 2), kind: 'boxBin', solid: [0.3, 0.3, 1] },
  // the eastern gate: the house looks at the drive to the north, its windows go round to the boulevard
  {
    ...{ x: 1385, z: -9.4, ax: -1, az: 0, pick: 0.5 },
    kind: 'guardHouse',
    ...{ wide: 5.6, deep: 5, high: 3.35, fall: 0, eave: 0.06, stuff: 'stone', colour: 0xe2d6c2, wear: 0.25, roof: 0x5b4238, frame: 0x6d4032, glass: 0x2c3437 },
    ...{ sill: 0.95, head: 2.3, windows: { front: [[0.03, 0.42], [0.68, 0.9]], left: [[0.12, 0.97]] }, doors: { front: [[0.46, 0.64]] } },
    ...{ bands: [[0.72, 0.92], [2.42, 2.66]], bandColour: 0x5f4438 },
    platform: { high: 0.62, out: [1.3, 0, 0.2, 2.2], colour: 0xb0aaa0, steps: { side: 'front', at: 0.9, wide: 2.6 }, rail: { colour: WHITE } },
    solid: [2.8, 2.5, 4],
  },
  {
    ...{ x: 1380.6, z: -9.1, ax: -1, az: 0, pick: 0.5 },
    kind: 'guardHouse',
    ...{ wide: 3.2, deep: 4.4, high: 3.45, eave: 0.06, stuff: 'stone', colour: 0xe2d6c2, wear: 0.25, roof: 0x5b4238 },
    solid: [1.6, 2.2, 3.4],
  },
  // its barriers stand open for whoever comes and goes
  ...[[1377.2, -13.4, 1], [1377.2, -22.8, -1], [1383.4, -5.6, -1], [1383.4, 5.6, 1]].map(([x, z, way]) => ({ x, z, ax: 0, az: -way, pick: 0.5, kind: 'boom', box: ORANGE, long: 3.6, open: 1.32, solid: [0.2, 0.2, 1.1] })),
  { x: 1388.6, z: -12.9, ax: -1, az: 0, pick: 0.5, kind: 'roadSign', face: 'stop', text: 'DUR', up: 0.9, solid: [0.1, 0.1, 1.4] },
]; // prettier-ignore

/** The white railing before the main house. */
export const GATE_RAIL = {
  line: outline([[1.7, 2.1], [4.2, 2.1], [4.2, -2.6], [1.7, -2.6]]),
  ...{ high: 1, post: 1.6, bar: 0.13, rail: 0.03, colour: WHITE, wear: 0.2 },
}; // prettier-ignore

const PAVERS = { surface: 'flags', colour: 0xb9aaa2, wear: 0.5, seed: 6 }, // greyish pink (road/02)
  TURF = { surface: 'grass', colour: 0x5f7040, wear: 0.3, seed: 4, covered: true };

/** What the islands are laid with. They reach under the road, whose kerbs cut them. */
export const GATE_GROUND = [
  { ...PAVERS, points: outline([[-12, -5.5], [20, -5.5], [20, 5.5], [-12, 5.5]]) },
  { ...TURF, points: outline([[-8.9, -2.5], [-3.9, -2.5], [-3.9, 2.4], [-8.9, 2.4]]) },
  { ...TURF, points: outline([[5, -2.4], [17.6, -2.4], [18.8, -0.8], [18.8, 0.6], [17.6, 2.2], [5, 2.2]]) },
  { ...PAVERS, colour: 0xb1aca3, points: [[1373, -14.6], [1395, -14.6], [1395, -4], [1373, -4]] },
  { surface: 'soil', colour: 0x6a5440, wear: 0.5, points: [[1390.6, -12.2], [1392.6, -11.6], [1392.6, -6.6], [1390.6, -6.6]] },
]; // prettier-ignore

/** The roses on the outer lawn, one bush each. */
export const GATE_ROSES = outline([[6, -1.6], [7.4, 0.8], [8.8, -1], [10.4, 0.9], [6.2, 1.5]]); // prettier-ignore

/** The low junipers at its nose, as `GROUPS` has them. */
export const GATE_SHRUBS = {
  ...{ kind: 'spreadingJuniper', reach: 0.6, count: 3, size: [0.8, 1.1] },
  at: outline([[13.5, -0.9], [15.4, 0.7], [17, -0.4]]).map(place => place.map(value => value.toFixed(2)).join()).join(' '),
}; // prettier-ignore
