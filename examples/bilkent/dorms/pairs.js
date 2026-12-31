/**
 * The old dormitories east of the crescent, in three pairs down their slopes, and each pair of other walls: 50 and 51 in grey concrete with narrow windows between broad piers (Street View from Bilkent 8. Cadde,
 * May 2014); 54 and 55 in white panels, with broad bays, brown windows in bands, and one half of each house half a storey over the other (dorms/25); 60 and 61 of the same plan in ochre render
 * (dorms/27, their gable alone: no picture shows their front).
 * @module
 */
import { steppedHouses } from 'roamwright/geometry/premises/stepped-houses.js';
import { leavesAt, letters, shellPlan } from 'roamwright/geometry/premises/shell-plan.js';

const MAGENTA = 0xa3195b,
  TEAK = 0x86482a,
  TILES = { along: [1, 0], surface: 'tiles', colour: 0xb0603f, wear: 0.4 },
  PAVING = { surface: 'flags', colour: 0xb3aca0 };

const CONCRETE = { surface: 'slabPanels', slab: [2.2, 2.8], colour: 0xc4bba4, wear: 0.4 };
const ENTRY = [11.45, 0];
/** 51. Yurt and 50. Yurt above it, along the avenue. */
export const avenuePair = steppedHouses(
  {
    outline: [[0, -13.4], [0, 0], [3.45, 0], [3.45, 1.6], [7.85, 1.6], [7.85, 0], [15.05, 0], [15.05, 1.6], [19.4, 1.6], [19.4, 0], [22.83, 0], [22.83, -13.4], [16.25, -13.4], [16.25, -15.8], [6.7, -15.8], [6.7, -13.4]], // prettier-ignore
    levels: [3.1, 2.8, 2.8, 2.8, 2.8],
    piers: { ...CONCRETE, colour: 0xcfc6b0, out: 0.2, over: true },
    window: { width: 0.86, sill: 0.8, head: 2.05, panes: [1, 1], bar: 0.08, frame: TEAK, room: 'home', sunk: 0.2 },
    sign: { place: [ENTRY[0] - 2.6, 0.24, 0], y: 2.2, high: 0.6 },
    way: { from: [ENTRY[0], 1.4], width: 3, ...PAVING },
    doors: [{ at: ENTRY, wide: 3.2, high: 2.6 }],
    front: { wall: CONCRETE, windows: null, crown: { ...CONCRETE, kind: 'parapet', high: 1, out: 0.45 } },
    roof: { ...TILES, kind: 'gabled', parapet: true, rise: 1.5, eave: -0.3, verge: 0, parts: [[[0, -13.4], [0, 0], [22.83, 0], [22.83, -13.4]]] }, // prettier-ignore
    around: {
      services: { pipes: 0, boxes: 0.03, units: 0, hoods: 4, colour: CONCRETE.colour },
      things: [leavesAt([ENTRY[0], ENTRY[1] - 0.1, 0], { wide: 3.2, high: 2.6, color: TEAK, side: 1 })],
      aprons: [{ outline: [[8, 0.05], [8, 1.4], [14.9, 1.4], [14.9, 0.05]], y: 0, ...PAVING }], // prettier-ignore
    },
  },
  [
    { name: '51. Yurt', number: 51, at: [32.2, 426.2], turn: -2.395, y: 20.45, ink: MAGENTA, out: 6 },
    { name: '50. Yurt', number: 50, at: [15.5, 441.8], turn: -2.395, y: 21.75, ink: MAGENTA, out: 6 },
  ],
);

// A house of the two other pairs is two halves with a stair between: each has a broad bay to the street. They overlap by a hand's breadth, and no wall of one lies in one of the other.
const HALVES = {
    lower: {
      outline: [[0.01, -6.8], [0.01, 0], [2.3, 0], [2.3, 4.2], [8.4, 4.2], [8.4, 2.6], [11.45, 2.6], [11.45, -9.2], [6.6, -9.2], [6.6, -6.8]], // prettier-ignore
      door: [7.35, 4.2],
      bay: 5.35,
      middle: [9.92, 2.6, 1.6],
      end: [1.15, 0],
      backs: [[3.3, -6.8, 6.59], [9.02, -9.2, 4.85]], // prettier-ignore
      tiles: [[0.01, -6.8], [0.01, 2.6], [11.45, 2.6], [11.45, -6.8]], // prettier-ignore
    },
    upper: {
      outline: [[11.35, -9.25], [11.35, 2.65], [14.3, 2.65], [14.3, 4.2], [20.4, 4.2], [20.4, 0], [22.78, 0], [22.78, -6.8], [16.2, -6.8], [16.2, -9.25]], // prettier-ignore
      door: [12.9, 2.65],
      bay: 17.35,
      middle: [12.83, 2.65, 1.4],
      end: [21.59, 0],
      backs: [[19.49, -6.8, 6.58], [13.78, -9.25, 4.85]], // prettier-ignore
      tiles: [[11.35, -6.8], [11.35, 2.65], [22.78, 2.65], [22.78, -6.8]], // prettier-ignore
    },
  },
  UP = 1.45, // metres from the one half's floors to the other's
  FIRST = 2.95,
  EACH = 2.85,
  BAND = { sill: 0.95, head: 2.1, bar: 0.09, frame: TEAK, room: 'home', sunk: 0.14 },
  ABOVE = [1, 2, 3];

// The windows of a half, those of its ground floor `lift` metres higher in their wall; none there in the wall that has the door.
const frontsOf = ({ bay, middle, end, backs, door }, lift) =>
  [
    { near: [bay, 4.2], width: 3.5, panes: [4, 1], at: [3.05] },
    { near: middle.slice(0, 2), width: 1.6, panes: [2, 1], at: [middle[2]] },
    { near: end, width: 0.8, panes: [1, 1], at: [1.15] },
    ...backs.map(([x, z, long]) => ({ near: [x, z], width: 1.6, panes: [2, 1], at: [long * 0.27, long * 0.73] })),
  ].flatMap(({ near, ...window }) => [
    { near, storeys: ABOVE, windows: { ...BAND, ...window } },
    ...(near[1] === door[1]
      ? []
      : [{ near, storeys: [0], windows: { ...BAND, ...window, sill: BAND.sill + lift, head: BAND.head + lift } }]),
  ]);

// The small square before 64, in the frame of 61 beside it: pale stone (dorms/27).
const SQUARE = [{ line: [[28.4, 0], [44.9, -5.6]], width: 6.7, surface: 'flags', colour: 0xcfccc6, wear: 0.3 }]; // prettier-ignore

// What each pair's walls are, and its houses: of each the lower corner of its street front.
const PAIRS = [
  {
    wall: { surface: 'slabPanels', slab: [2.9, 1.42], colour: 0xe9e7de, wear: 0.22 },
    crown: 0xeceae2,
    turn: -0.742,
    houses: [
      { number: 54, at: [47.9, 503.5], y: 30 },
      { number: 55, at: [64.7, 518.9], y: 31.95 },
    ],
  },
  {
    wall: { surface: 'render', colour: 0xe0b577, wear: 0.25 },
    base: { high: 1.3, out: 0.04, surface: 'render', colour: 0xd8cbb0 },
    crown: 0xd6a869,
    turn: -2.394,
    houses: [
      { number: 60, at: [62, 559], y: 33.2 },
      { number: 61, at: [45.3, 574.5], y: 34.5, ways: SQUARE },
    ],
  },
];

/** 54. and 55. Yurt, 60. and 61. Yurt, each as its two halves; the upper one's ground floor is by so much higher, and it has the door to the stair. */
export const splitPairs = PAIRS.flatMap(({ wall, base, crown, turn, houses }) =>
  houses.flatMap(({ number, at, y, ways = [] }) =>
    Object.values(HALVES).map(({ outline, tiles, door, ...walls }, i) => {
      const lift = i * UP,
        [x, z] = door;
      return shellPlan({
        ...{ name: `${number}. Yurt${i ? ', üst' : ''}`, at, turn, outline, y },
        storeys: [FIRST + lift, EACH, EACH, EACH].map(height => ({ height })),
        doors: [{ at: door, wide: 1.5, high: 2.2 }],
        front: { wall, base, windows: null, crown: { ...wall, colour: crown, kind: 'parapet', high: 0.95, out: 0.45 } },
        fronts: frontsOf({ ...walls, door }, lift),
        roof: { ...TILES, kind: 'gabled', parapet: true, rise: 1.2, eave: -0.3, verge: 0, parts: [tiles] },
        around: {
          services: { pipes: 0, boxes: 0.03, units: 0, hoods: 2, colour: crown, seed: number },
          things: [
            leavesAt([x, z - 0.1, 0], { wide: 1.5, high: 2.2, color: TEAK }),
            ...(i ? [] : [letters(String(number), [3.2, z + 0.02, 0], 1.6, { high: 0.6, color: MAGENTA })]),
          ],
          ways: [{ line: [[x, z + 0.05], [x, 8.2]], width: i ? 2.2 : 4.8, ...PAVING }, ...(i ? [] : ways)], // prettier-ignore
        },
      });
    }),
  ),
);
