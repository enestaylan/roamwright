/**
 * The engineering court. A tree in the middle of the basket-weave deck, ten tables round it, and white gravel below the glass.
 *
 * @module
 */
import { seatedRound } from 'roamwright/geometry/rooms/furniture-groups.js';

const CENTRE = [23.55, -12.8],
  DECK = 0.025, // metres over the stone floor
  SILVER = 0xbabbb8,
  TABLES = [
    [19.64, -15.44], [21.84, -15.56], [25.26, -15.32], [27.49, -15.5],
    [19.62, -12.7], [27.55, -12.9],
    [19.68, -10.12], [21.86, -10.23], [25.31, -10.02], [27.53, -10.16],
  ]; // prettier-ignore

// The cars share their side walls. White walls close the ends of the bank.
const LANDING = 16.5,
  GLASS = 18.32,
  ENDS = [-15.8, -13.8, -11.8, -9.8],
  POST = { surface: 'render', colour: 0xf7f6f4, wear: 0.12 };

/** Three west-facing cars up to the last full storey. */
export const COURT_LIFTS = ENDS.slice(1).map((end, i) => ({
  area: [LANDING, ENDS[i], GLASS, end],
  door: '-x',
  to: 2,
  blind: false,
  cabin: { walls: 'glass' },
}));

/** The white cheeks and aluminium grid, with the vertical guides behind the glass. */
export const TOWER = [
  ...[ENDS[0], ENDS.at(-1)].map(z => ({ near: [17.5, z], wall: POST, thick: 0.21, windows: null })),
  {
    near: [GLASS, -12.8],
    wall: { surface: 'metal', colour: 0xd0d1d0 },
    thick: 0.2,
    margin: 0.06,
    windows: {
      band: true,
      every: 2,
      sill: 0.045,
      head: 4.15,
      sunk: 0.046,
      panes: [1, 5],
      frame: 0xe9eae8,
      bar: 0.044,
      guard: { upright: true, bars: 2, out: -0.1, thick: 0.048, colour: 0x292f32 },
    },
  },
];

/** The court one floor below the main entrance, in metres from the west wall. */
export const COURT = [
  {
    thing: 'deckTiles',
    wide: 10.2,
    deep: 8.46,
    high: DECK,
    gap: 0.006,
    open: [[0, 0, 1, 1]],
    wood: [0x804d2a, 0x703d21, 0x8f6037, 0x64351c],
    stone: 0xc6b69e,
    places: [CENTRE],
  },
  { thing: 'pebbleBed', wide: 1, deep: 1, kerb: 0, high: 0.019, stone: 0.054, colors: [0x52483b, 0x4b3c30, 0x62594d], places: [CENTRE] },
  { thing: 'courtTree', places: [CENTRE] },
  { thing: 'pebbleBed', wide: 8.46, deep: 0.47, high: 0.028, kerb: 0, places: [[28.9, -12.8, Math.PI / 2]] }, // prettier-ignore
  { thing: 'footTable', wide: 0.8, y: DECK, of: 'polished', top: SILVER, metal: SILVER, places: TABLES },
  ...TABLES.map((middle, i) =>
    seatedRound('wovenChair', middle, i % 3 ? 4 : 3, 0.79, {
      y: DECK,
      chair: { wide: 0.55, deep: 0.53, skirt: 0.36, arms: 0.25, metal: SILVER, cane: i % 2 ? 0x49392e : 0x382e27 },
    }),
  ),
  { thing: 'cup', y: DECK + 0.74, places: [[19.8, -15.38], [25.11, -15.27], [27.41, -12.8], [22.04, -10.4]] }, // prettier-ignore
  {
    thing: 'wallGlobe',
    y: 3.3,
    places: [...[18.2, 23.55, 27.8].map(x => [x, -17.36, 0]), ...[18.2, 23.55, 27.8].map(x => [x, -8.24, Math.PI])],
  },
];
