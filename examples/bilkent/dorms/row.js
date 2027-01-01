/**
 * 71. to 74. Yurt: four sisters in a row up the hill, mustard yellow, with broad flat piers from the foot to the roof and between them cream strips in which narrow windows stand now to one side, now to the
 * other.
 * @module
 */
import { steppedHouses } from 'roamwright/geometry/premises/stepped-houses.js';
import { leavesAt } from 'roamwright/geometry/premises/shell-plan.js';

const YELLOW = 0xd4b56b,
  CREAM = 0xefe3c4,
  TEAK = 0x7c3f1e,
  RAIL = 0x1f5f4c,
  LEVELS = [3.3, 2.65, 2.75, 2.75, 2.75, 2.75, 2.75, 2.75],
  OUTLINE = [[0, -13.7], [0, 0], [6.65, 0], [6.65, 3.8], [16.1, 3.8], [16.1, 0], [22.8, 0], [22.8, -13.7], [19.3, -13.7], [19.3, -15], [15.2, -15], [15.2, -13.7], [7.6, -13.7], [7.6, -15], [3.5, -15], [3.5, -13.7]], // prettier-ignore
  DOOR = [11.375, 3.8],
  STEPS = 6,
  RISE = 0.93;

const PIERS = { surface: 'render', colour: YELLOW, wear: 0.22, out: 0.16, over: true },
  PANE = { every: 3.2, width: 0.74, sill: 0.8, head: 2.15, panes: [1, 1], bar: 0.09, frame: TEAK, room: 'home', sunk: 0.16 };

const MAGENTA = 0xa3195b,
  WINE = 0x6b1a1e;
/** The four, the lowest first. */
export const rowHouses = steppedHouses(
  {
    outline: OUTLINE,
    levels: LEVELS,
    piers: PIERS,
    window: PANE,
    sign: { place: [DOOR[0], 3.97, 0], y: 3.35, high: 0.72 },
    way: { from: [DOOR[0], 7.3 + STEPS * 0.33], width: 4.4, surface: 'flags', colour: 0xb3aca0 },
    doors: [{ at: DOOR, wide: 3.3, high: 2.95 }],
    front: {
      wall: { surface: 'render', colour: CREAM, wear: 0.22 },
      windows: null,
      base: { high: 0.45, out: 0.18, surface: 'render', colour: YELLOW },
      crown: { kind: 'parapet', high: 0.7, out: 0.17, surface: 'render', colour: YELLOW },
    },

    roof: {
      // red tiles in three pieces side by side, low behind the parapet, their ridges in line with the row
      ...{
        kind: 'gabled',
        parapet: true,
        along: [1, 0],
        rise: 1.5,
        eave: -0.28,
        verge: 0.15,
        surface: 'tiles',
        colour: 0xb0603f,
        wear: 0.4,
      },
      // Set the gable ends behind the parapet and take the tiles just over it.
      parts: [[0, 6.65, 0], [6.65, 16.1, 3.8], [16.1, 22.8, 0]].map(([x0, x1, z]) => [[x0 + 0.12, -13.7], [x0 + 0.12, z], [x1 - 0.12, z], [x1 - 0.12, -13.7]]), // prettier-ignore
      houses: [[8.4, -6.4], [14.6, -4.2]].map(at => ({ at, wide: 1.1, deep: 0.9, high: 2.5, surface: 'render', colour: 0x8d5a44 })), // prettier-ignore
    },
    around: {
      services: { pipes: 0, boxes: 0.04, units: 0, hoods: 5, colour: YELLOW },
      things: [
        leavesAt([DOOR[0], DOOR[1] - 0.1, 0], { wide: 3.3, high: 2.95, color: 0x8b4a20, side: 1 }),
        { thing: 'wallGlobe', y: 2.4, places: [-2.35, 2.35].map(off => [DOOR[0] + off, 3.98, 0]) },
        { thing: 'planter', wide: 1.1, high: 0.5, places: [[8.7, 5.3], [14.05, 5.3]] }, // prettier-ignore
        { thing: 'doormat', wide: 1.8, deep: 1, places: [[DOOR[0], 4.8, 0]] },
      ],
      aprons: [
        { outline: [[3.2, 8], [3.2, 9.9], [5.6, 9.9], [5.6, 8]], y: -RISE, surface: 'flags', colour: 0xb3aca0 },
        { outline: [[8, 3.85], [8, 7.3], [14.75, 7.3], [14.75, 3.85]], y: 0, surface: 'granite', colour: 0xcbbf9f, wear: 0.35 },
      ], // prettier-ignore
      flights: [{ from: [DOOR[0], 7.3 + STEPS * 0.33], to: [DOOR[0], 7.3], y0: -RISE, y1: 0, width: 4.4, steps: STEPS, surface: 'granite', colour: 0xc9bd9e, cheeks: { width: 0.4, rise: 0.3, colour: 0xcdc2a6 }, rail: { thick: 0.06, bars: 1, colour: RAIL } }], // prettier-ignore
    },
  },
  [
    { name: '71. Yurt', number: 71, at: [-47.4, 523.8], turn: -1.6718, y: 31.55, ink: MAGENTA, out: 19.4 },
    { name: '72. Yurt', number: 72, at: [-49.7, 546.5], turn: -1.6766, y: 34.15, ink: WINE, out: 17.6 },
    { name: '73. Yurt', number: 73, at: [-52.1, 569.1], turn: -1.6766, y: 38.35, ink: WINE, out: 15.8 },
    { name: '74. Yurt', number: 74, at: [-54.4, 591.8], turn: -1.6766, y: 41.35, ink: MAGENTA, out: 13.4 },
  ],
);
