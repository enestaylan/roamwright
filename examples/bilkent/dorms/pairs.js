/**
 * The old dormitories east of the crescent, in three pairs down their slopes, and each pair of other walls: 50 and 51 in grey concrete with narrow windows between broad piers (Street View from Bilkent 8. Cadde,
 * May 2014); 54 and 55 in white panels, with broad bays, brown windows in bands, and one half of each house half a storey over the other (dorms/25); 60 and 61 of the same plan in ochre render
 * (dorms/27, their gable alone: no picture shows their front).
 * @module
 */
import { steppedHouses } from 'roamwright/geometry/premises/stepped-houses.js';
import { leavesAt } from 'roamwright/geometry/premises/shell-plan.js';
import { splitHouses } from 'roamwright/geometry/premises/split-houses.js';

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

// Bays, the wall beside them, their end and their backs, as the halves have them.
const BAY = { at: [3.05], width: 3.5, panes: [4, 1] },
  SIDE = { width: 1.6, panes: [2, 1] },
  END = { at: [1.15], width: 0.8, panes: [1, 1] };

// A house of the two other pairs is two halves with a stair between: each has a broad bay to the street. They overlap by a hand's breadth, and no wall of one lies in one of the other.
const SPLIT = {
  up: 1.45,
  levels: [2.95, 2.85, 2.85, 2.85],
  window: { sill: 0.95, head: 2.1, bar: 0.09, frame: TEAK, room: 'home', sunk: 0.14 },
  entry: { wide: 1.5, high: 2.2, color: TEAK },
  way: { out: 8.2, widths: [4.8, 2.2], ...PAVING },
  roof: { ...TILES, kind: 'gabled', parapet: true, rise: 1.2, eave: -0.3, verge: 0 },
  upperName: name => `${name}, üst`,
  sign: { place: [3.2, 4.22, 0], y: 1.6, high: 0.6, color: MAGENTA },
  halves: [
    {
      outline: [[0.01, -6.8], [0.01, 0], [2.3, 0], [2.3, 4.2], [8.4, 4.2], [8.4, 2.6], [11.45, 2.6], [11.45, -9.2], [6.6, -9.2], [6.6, -6.8]],
      door: [7.35, 4.2],
      windows: [
        { near: [5.35, 4.2], ...BAY },
        { near: [9.92, 2.6], ...SIDE, at: [1.6] },
        { near: [1.15, 0], ...END },
        { near: [3.3, -6.8], ...SIDE, at: [1.78, 4.81] },
        { near: [9.02, -9.2], ...SIDE, at: [1.31, 3.54] },
      ],
      tiles: [[0.01, -6.8], [0.01, 2.6], [11.45, 2.6], [11.45, -6.8]],
    },
    {
      outline: [[11.35, -9.25], [11.35, 2.65], [14.3, 2.65], [14.3, 4.2], [20.4, 4.2], [20.4, 0], [22.78, 0], [22.78, -6.8], [16.2, -6.8], [16.2, -9.25]],
      door: [12.9, 2.65],
      windows: [
        { near: [17.35, 4.2], ...BAY },
        { near: [12.83, 2.65], ...SIDE, at: [1.4] },
        { near: [21.59, 0], ...END },
        { near: [19.49, -6.8], ...SIDE, at: [1.78, 4.8] },
        { near: [13.78, -9.25], ...SIDE, at: [1.31, 3.54] },
      ],
      tiles: [[11.35, -6.8], [11.35, 2.65], [22.78, 2.65], [22.78, -6.8]],
    },
  ],
}; // prettier-ignore

// The small square before 64, in the frame of 61 beside it: pale stone (dorms/27).
const SQUARE = [{ line: [[28.4, 0], [44.9, -5.6]], width: 6.7, surface: 'flags', colour: 0xcfccc6, wear: 0.3 }]; // prettier-ignore

const PARAPET = { kind: 'parapet', high: 0.95, out: 0.45 },
  SERVICES = { pipes: 0, boxes: 0.03, units: 0, hoods: 2 },
  WHITE = { surface: 'slabPanels', slab: [2.9, 1.42], colour: 0xe9e7de, wear: 0.22 },
  OCHRE = { surface: 'render', colour: 0xe0b577, wear: 0.25 };

/** 54. and 55. Yurt, 60. and 61. Yurt, each as its two halves: of each the lower corner of its street front. The upper half has the door to the stair. */
export const splitPairs = [
  ...splitHouses(
    {
      ...SPLIT,
      front: { wall: WHITE, crown: { ...WHITE, colour: 0xeceae2, ...PARAPET } },
    },
    [
      { name: '54. Yurt', number: 54, at: [47.9, 503.5], turn: -0.742, y: 30, services: { ...SERVICES, colour: 0xeceae2 } },
      { name: '55. Yurt', number: 55, at: [64.7, 518.9], turn: -0.742, y: 31.95, services: { ...SERVICES, colour: 0xeceae2 } },
    ],
  ),
  ...splitHouses(
    {
      ...SPLIT,
      front: {
        ...{ wall: OCHRE, crown: { ...OCHRE, colour: 0xd6a869, ...PARAPET } },
        base: { high: 1.3, out: 0.04, surface: 'render', colour: 0xd8cbb0 },
      },
    },
    [
      { name: '60. Yurt', number: 60, at: [62, 559], turn: -2.394, y: 33.2, services: { ...SERVICES, colour: 0xd6a869 } },
      { name: '61. Yurt', number: 61, at: [45.3, 574.5], turn: -2.394, y: 34.5, services: { ...SERVICES, colour: 0xd6a869 }, ways: SQUARE },
    ],
  ),
];
