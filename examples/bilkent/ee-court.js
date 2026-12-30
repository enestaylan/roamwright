/**
 * The engineering court. A tree in the middle of the basket-weave deck, ten tables round it, and white gravel below the glass.
 *
 * @module
 */
import { seatedRound } from 'roamwright/geometry/rooms/furniture-groups.js';

const CENTRE = [23.05, -12.8],
  DECK = 0.025, // metres over the stone floor
  SILVER = 0xbabbb8,
  TABLES = [
    [19.04, -15.44], [21.47, -15.56], [24.66, -15.32], [27.05, -15.5],
    [18.93, -12.7], [27.14, -12.9],
    [19.14, -10.12], [21.38, -10.23], [24.61, -10.02], [27.09, -10.16],
  ]; // prettier-ignore

/** The court one floor below the main entrance, in metres from the west wall. */
export const COURT = [
  {
    thing: 'deckTiles',
    wide: 11.16,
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
  { thing: 'pebbleBed', wide: 8.46, deep: 0.47, high: 0.028, kerb: 0, places: [[17.2, -12.8, Math.PI / 2], [28.9, -12.8, Math.PI / 2]] }, // prettier-ignore
  { thing: 'footTable', wide: 0.8, y: DECK, of: 'polished', top: SILVER, metal: SILVER, places: TABLES },
  ...TABLES.map((middle, i) =>
    seatedRound('wovenChair', middle, i % 3 ? 4 : 3, 0.79, {
      y: DECK,
      chair: { wide: 0.55, deep: 0.53, skirt: 0.36, arms: 0.25, metal: SILVER, cane: i % 2 ? 0x49392e : 0x382e27 },
    }),
  ),
  { thing: 'cup', y: DECK + 0.74, places: [[19.2, -15.38], [24.51, -15.27], [27, -12.8], [21.56, -10.4]] }, // prettier-ignore
  // The two strings clear the boughs on either side.
  { thing: 'bulbString', wide: 9, sag: 0.55, every: 0.75, y: 3.5, places: [[19, -12.8, Math.PI / 2], [26.4, -12.8, Math.PI / 2]] }, // prettier-ignore
  { thing: 'wallGlobe', y: 3.3, places: [...[18.2, 23, 27.8].map(x => [x, -17.36, 0]), ...[18.2, 23, 27.8].map(x => [x, -8.24, Math.PI])] },
];
