/**
 * 71. to 74. Yurt: four sisters in a row up the hill, mustard yellow, with broad flat piers from the foot to the roof and between them cream strips in which narrow windows stand now to one side, now to the
 * other.
 * @module
 */
import { steppedHouses } from 'roamwright/geometry/premises/stepped-houses.js';
import { STREET } from './street.js';
import { STREET_DOOR } from '../data/stepped-rooms.js';

const YELLOW = 0xe3c384,
  CREAM = 0xecdaa9,
  TEAK = 0x745434,
  LEVELS = [3.3, 2.65, 2.75, 2.75, 2.75, 2.75, 2.75, 2.75],
  OUTLINE = [[0, -13.7], [0, 0], [6.65, 0], [6.65, 3.8], [16.1, 3.8], [16.1, 0], [22.8, 0], [22.8, -13.7], [19.3, -13.7], [19.3, -15], [15.2, -15], [15.2, -13.7], [7.6, -13.7], [7.6, -15], [3.5, -15], [3.5, -13.7]], // prettier-ignore
  DOOR = STREET_DOOR.at;

const PIERS = { surface: 'render', colour: YELLOW, wear: 0.22, out: 0.16, over: true },
  PANE = { every: 3.2, width: 0.74, sill: 0.8, head: 2.15, panes: [1, 1], bar: 0.09, frame: TEAK, room: 'home', sunk: 0.16 };

const BROWN = 0x7a604b;
/** The four, the lowest first. */
export const rowHouses = steppedHouses(
  {
    outline: OUTLINE,
    levels: LEVELS,
    piers: PIERS,
    window: PANE,
    sign: { place: [DOOR[0], DOOR[1] - PIERS.out - 0.01, Math.PI], y: 2.65, high: 0.56 },
    way: { surface: 'flags', colour: 0xb3aca0 },
    doors: [{ at: DOOR, wide: STREET_DOOR.glazed.wide, high: STREET_DOOR.high }],
    front: {
      wall: { surface: 'render', colour: CREAM, wear: 0.22 },
      windows: null,
      base: { high: 0.45, out: 0.15, surface: 'render', colour: 0xd4b37b },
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
    },
  },
  STREET.map(({ number, ...site }) => ({ ...site, number, name: `${number}. Yurt`, ink: BROWN })),
);
