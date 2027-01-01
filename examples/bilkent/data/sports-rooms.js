/**
 * The rooms of the main sports hall behind the glass of its upper floor: the long conditioning room in the south wing with its yellow roof frame, the
 * machines on the east, the weights, the group studio, and the landings one comes in at. Metres from the hall's north-west corner.
 * @module
 */
import { SLAB } from 'roamwright/geometry/premises/plan-rooms.js';
import { ANNEX, UP } from '../around/sports-hall.js';
import { DARK_TERRAZZO, STAND } from './sports-court.js';

const LEFT = Math.PI / 2,
  RIGHT = -LEFT,
  BLACK = 0x1f2022,
  YELLOW = 0xd9a92c,
  WOOD = 0xd58e66, // red-brown veneer
  LID = ANNEX - UP - SLAB,
  LAMINATE = { surface: 'parquet', tile: 0.19, colour: 0xb2967c, wear: 0.15 },
  WHITE_WALL = { surface: 'paint', colour: 0xe9e6de, wear: 0.15, dado: null },
  DARK_LID = { surface: 'metal', colour: 0x6f675d },
  WHITE = 0xe6e5e0,
  RED = 0x9a3430,
  STACK = { thing: 'stackMachine', metal: WHITE, pad: RED },
  GLAZED = { color: BLACK, panes: true, handle: 'bow' };

// The glass wall one comes to at the head of each stair, with its double leaf.
const UPPER_GLASS = { wide: 5, high: 3.9, across: 4, up: [2.4, 1.5], frame: BLACK },
  upperDoor = (z, name) => ({ at: [44.6, z], glazed: UPPER_GLASS, wide: 2, high: 2.4, leaves: 2, look: GLAZED, name }),
  // black steel with lights beside and over a double leaf, from the landing to the rooms on either side
  gymDoor = (z, to) => ({ to, at: [39.5, z], glazed: { wide: 2.9, high: 2.85, across: [0.45, 1, 1, 0.45], up: [2.2, 0.6], frame: BLACK }, wide: 1.95, high: 2.2, leaves: 2, look: GLAZED }); // prettier-ignore

// Machines by turns, so that no two that stand side by side are alike.
const machines = (places, first = 0) =>
  ['push', 'down', 'legs'].map((arms, i) => ({
    ...{ ...STACK, arms, high: [1.65, 2.05, 1.55][i], lean: [0.18, 0.05, 0.5][i], cam: [0.17, 0.12, 0.2][i] },
    places: places.filter((_, k) => (k + first) % 3 === i),
  }));

/** The long room of the south wing. Belts, trainers and bicycles look out of its windows, the machines stand before the mirrors opposite. */
export const FITNESS = {
  name: 'fitness',
  sign: 'KONDİSYON SALONU',
  serves: 'gym',
  floor: { ...LAMINATE, patches: [{ outline: [[19, 32.3], [19, 41.3], [23.2, 41.3], [23.2, 32.3]], surface: 'cloth', colour: 0x2b2c2e, wear: 0.3 }] }, // prettier-ignore
  wall: WHITE_WALL,
  walls: [
    [31.8, 41.3],
    [44.6, 36.8],
  ].map(near => ({ near, colour: YELLOW })), // between the lights
  ceiling: DARK_LID,
  lamps: { every: 2.1, size: [1.5, 0.12] },
  doors: [{ to: 'weights', at: [19, 39.6], wide: 1.6, high: 2.3, leaves: 1, kind: 'open' }],
  things: [
    { thing: 'spaceFrame', y: LID, long: 25.2, wide: 8.5, high: 0.95, bay: 2.12, rod: 0.05, ball: 0.12, color: YELLOW, joint: 0x8f8b80, places: [[31.8, 36.66, 0]] }, // prettier-ignore
    // three round ducts lie in the frame, each under a line of its upper rods
    { thing: 'airDuct', y: LID, long: 25, wide: 0.46, round: true, drop: 0.42, every: 3.1, mouths: 0, color: YELLOW, places: [34.56, 36.66, 38.76].map(z => [31.8, z, 0]) }, // prettier-ignore
    { thing: 'runningBelt', metal: 0x2f3236, places: [42.9, 41.7, 27.7, 26.5].map(x => [x, 39.55, Math.PI]) },
    { thing: 'strideTrainer', places: [40.2, 39.1, 38, 36.9].map(x => [x, 39.5, Math.PI]) },
    { thing: 'pedalBike', metal: 0xd8d8d4, places: [35.4, 34.4, 33.4].map(x => [x, 39.8, Math.PI]) },
    ...machines([31.6, 29.6].map(x => [x, 39.6, Math.PI])),
    ...machines([36.4, 34.5, 32.6, 30.7, 28.8, 26.9, 25].map(x => [x, 33.75, 0]), 1), // prettier-ignore
    { thing: 'wallMirror', y: 0.35, wide: 12.4, high: 1.9, panes: 8, places: [[30.6, 32.376, 0]] },
    // the black mat with the benches, and the mirror across its end
    { thing: 'wallMirror', y: 0.3, wide: 5.6, high: 2, panes: 4, places: [[19.076, 35.4, LEFT]] },
    { thing: 'pressBench', metal: WHITE, pad: RED, places: [[21, 34.6, LEFT], [21, 36.8, LEFT]] }, // prettier-ignore
    { thing: 'weightRack', metal: WHITE, places: [[22.2, 32.8, 0]] },
    { thing: 'exitSign', y: 2.72, places: [[37.4, 32.376, 0]] },
    { thing: 'wallClock', wide: 0.4, y: 2.55, places: [[19.076, 37.9, LEFT]] },
    { thing: 'roundSpeaker', y: 2.6, places: [[42.6, 32.376, 0]] },
    { thing: 'fuseBox', y: 1.35, places: [[41.9, 32.376, 0]] },
    { thing: 'wasteBin', places: [[41.6, 32.7, 0]] },
    { thing: 'waterBottle', places: [[33.9, 38.7, 0], [40.7, 40.5, 0]] }, // prettier-ignore
    { thing: 'towelBox', y: 1.3, places: [[43.2, 32.376, 0]] },
    // the blinds half down behind the upper lights
    ...[13.05, 17.93, 22.82, 27.7, 32.59, 37.47, 42.36].slice(2).map((x, i) => ({ thing: 'windowBlind', wide: 4.3, high: 1.9, drawn: [0.62, 0.55, 0.62, 0.3, 0.6][i], color: 0xe2d6c0, y: 3.85, places: [[x, 40.94, Math.PI]] })), // prettier-ignore
  ],
};

/** The end of that wing: what one lifts free, on black rubber. */
export const WEIGHTS = {
  name: 'weights',
  serves: 'gym',
  floor: { surface: 'cloth', colour: 0x2b2c2e, wear: 0.3 },
  wall: WHITE_WALL,
  ceiling: DARK_LID,
  lamps: { every: 2.8, size: [1.5, 0.12] },
  things: [
    { thing: 'pressBench', metal: WHITE, pad: RED, places: [[13, 34.6, 0], [15, 34.6, 0], [17, 34.6, 0]] }, // prettier-ignore
    { thing: 'pressBench', metal: WHITE, pad: RED, forks: 0, raised: 0.9, places: [[13.2, 38.6, Math.PI], [15.4, 38.6, Math.PI]] }, // prettier-ignore
    { thing: 'weightRack', metal: WHITE, places: [[12.6, 40.55, Math.PI], [15.2, 40.55, Math.PI]] }, // prettier-ignore
    { thing: 'wallMirror', y: 0.3, wide: 5.6, high: 1.9, panes: 4, places: [[10.754, 36.8, LEFT]] },
    { thing: 'wallBars', bays: 2, places: [[18.86, 35, RIGHT]] },
    { thing: 'spaceFrame', y: LID, long: 8.1, wide: 8.5, high: 0.95, bay: 2.12, rod: 0.05, ball: 0.12, color: YELLOW, joint: 0x8f8b80, places: [[14.85, 36.66, 0]] }, // prettier-ignore
    { thing: 'extinguisher', y: 0.45, places: [[18.2, 32.376, 0]] },
  ],
};

/** The machines behind the east windows, between the lobby and the landing, with tall lockers of veneer beside the way out. */
export const MACHINES = {
  name: 'machines',
  serves: 'gym',
  sign: null,
  floor: LAMINATE,
  wall: WHITE_WALL,
  walls: [[44.6, 21]].map(near => ({ near, colour: YELLOW })), // between the lights
  ceiling: DARK_LID,
  lamps: { every: 2.1, size: [0.12, 1.5] },
  things: [
    { thing: 'spaceFrame', y: LID, long: 9.5, wide: 14.7, high: 0.95, bay: 2.1, rod: 0.05, ball: 0.12, color: YELLOW, joint: 0x8f8b80, places: [[36.76, 20.3, LEFT]] }, // prettier-ignore
    { thing: 'airDuct', y: LID, long: 9.4, wide: 0.46, round: true, drop: 0.42, every: 3.1, mouths: 0, color: YELLOW, places: [[32.56, 20.3, LEFT], [40.96, 20.3, LEFT]] }, // prettier-ignore
    ...machines([16.6, 18.7, 20.8, 22.9].map(z => [42.6, z, RIGHT])),
    ...machines(
      [16.6, 18.7, 20.8, 22.9].map(z => [31, z, LEFT]),
      2,
    ),
    // A second bank faces the window machines across the aisle to the landing (inside 185).
    ...machines(
      [19, 21, 23].map(z => [36.8, z, LEFT]),
      1,
    ),
    { thing: 'pullTower', metal: WHITE, pad: RED, places: [[38.6, 16.3, 0], [36.2, 16.3, 0]] }, // prettier-ignore
    { thing: 'lockers', across: 4, each: 0.6, tiers: 2, high: 2.3, deep: 0.5, foot: 0.08, ajar: 0, vents: false, metal: WOOD, doors: [WOOD, 0xcd865e], places: [[42.7, 25.12, Math.PI]] }, // prettier-ignore
    { thing: 'wallMirror', y: 0.35, wide: 7.6, high: 1.9, panes: 5, places: [[29.276, 20.2, LEFT]] },
    { thing: 'exitSign', y: 2.95, places: [[39.5, 25.124, Math.PI]] },
    { thing: 'wallClock', wide: 0.4, y: 2.5, places: [[36.6, 25.124, Math.PI]] },
    { thing: 'waterBottle', places: [[41.8, 19.7, 0]] },
    { thing: 'extinguisher', y: 0.45, places: [[37.2, 25.124, Math.PI]] },
    { thing: 'windowBlind', wide: 4.4, high: 1.9, drawn: 0.4, color: 0xe2d6c0, y: 3.85, places: [[44.24, 22.65, RIGHT], [44.24, 17.95, RIGHT]] }, // prettier-ignore
  ],
};

/** The group studio: a sprung floor, a wall of mirrors, mats and balls. */
export const STUDIO = {
  name: 'studio',
  use: 'exerciseStudio',
  floor: { surface: 'parquet', colour: 0xb98a58, wear: 0.2 },
  wall: WHITE_WALL,
  doors: [{ to: 'gallery', wide: 1.6, leaves: 2 }],
  things: [
    {
      thing: 'framedPicture',
      ...{ shows: 'poster', wide: 0.9, high: 1.2, broad: 0, mount: 0, y: 1.9 },
      places: [
        [33.4, 0.352, 0],
        [43.2, 0.352, 0],
      ],
    },
    { thing: 'lightSwitch', places: [[29.32, 2.3, LEFT]] },
  ],
};

/** The north door's lobby over the street. */
export const LOBBY = {
  name: 'lobby',
  floor: DARK_TERRAZZO,
  doors: [upperDoor(11.4, 'upper')],
  things: [
    { thing: 'tubChair', places: [[33, 14.4, Math.PI + 0.2], [36.4, 14.3, Math.PI - 0.5]] }, // prettier-ignore
    { thing: 'footTable', places: [[34.7, 14.4, 0]] },
    { thing: 'paperCup', y: 0.74, places: [[34.9, 14.3, 0]] },
    { thing: 'waterBottle', y: 0.74, places: [[34.5, 14.55, 0]] },
    { thing: 'noticeBoard', y: 0.95, wide: 2.4, places: [[36, 7.14, 0]] },
    { thing: 'pottedPlant', wide: 0.55, places: [[43.7, 14.5, 0], [43.7, 7.9, 2]] }, // prettier-ignore
    { thing: 'sortingBins', places: [[39.5, 14.95, Math.PI]] },
    { thing: 'doormat', wide: 2, places: [[43.5, 11.4, RIGHT]] },
    { thing: 'extinguisher', y: 0.45, places: [[41.6, 7.14, 0]] },
    { thing: 'wallClock', wide: 0.4, y: 2.6, places: [[38, 15.26, Math.PI]] },
  ],
};

/** The south door's landing, between the two rooms of machines: the desk of red-brown veneer, the blue bin and the extinguisher by the glass door. */
export const LANDING = {
  name: 'landing',
  floor: DARK_TERRAZZO,
  doors: [upperDoor(29.4, 'upper south'), gymDoor(32.3, 'fitness'), gymDoor(25.2, 'machines')],
  things: [
    { thing: 'doormat', wide: 2, places: [[43.5, 29.4, RIGHT]] },
    { thing: 'receptionDesk', color: WOOD, top: WOOD, places: [[35.7, 31.2, 0]] },
    { thing: 'swivelChair', places: [[35.6, 31.85, 0.2]] },
    { thing: 'monitor', y: 0.74, places: [[35.1, 31.25, Math.PI]] },
    { thing: 'wasteBin', wide: 0.42, high: 0.85, color: 0x3f7fc0, places: [[41.5, 31.95, 0]] },
    { thing: 'extinguisher', y: 0.45, places: [[42.1, 32.224, Math.PI]] },
    { thing: 'paddedBench', places: [[43.7, 27, RIGHT]] },
    { thing: 'sportsBag', color: 0x2f4a6a, places: [[43.6, 25.9, 0.4]] },
    { thing: 'pottedPlant', wide: 0.55, places: [[43.8, 31.7, 1], [30, 25.8, 0]] }, // prettier-ignore
    { thing: 'noticeBoard', y: 0.95, wide: 2.4, places: [[34.4, 25.34, 0]] },
    { thing: 'framedPicture', shows: 'poster', wide: 0.8, high: 1.1, y: 1.6, places: [[32.2, 25.34, 0], [32.6, 32.224, Math.PI]] }, // prettier-ignore
    { thing: 'wallClock', wide: 0.45, y: 2.7, places: [[36.9, 32.224, Math.PI]] },
    { thing: 'exitSign', y: 2.6, places: [[44.246, 26.4, RIGHT]] },
    { thing: 'lightSwitch', places: [[41.2, 32.224, Math.PI]] },
  ],
};

/** The upper passage behind the stand. Its rail leaves the heads of the aisles free. */
export const GALLERY = {
  name: 'gallery',
  sides: { court: { open: { gates: STAND.aisles.map(ends => ends.map(z => [26, z])) } }, lobby: 'open', landing: 'open' },
  floor: DARK_TERRAZZO,
  lamps: null,
  things: [
    { thing: 'beamSeats', count: 4, places: [[28.8, 22, RIGHT]] },
    { thing: 'extinguisher', y: 0.45, places: [[29.08, 1, RIGHT]] },
    { thing: 'hoseCabinet', y: 0.7, places: [[29.08, 1.8, RIGHT]] },
    { thing: 'pottedPlant', wide: 0.55, places: [[28.6, 31.7, 0]] },
    { thing: 'noticeBoard', y: 0.95, wide: 2.4, places: [[29.08, 18.4, RIGHT]] },
    { thing: 'framedPicture', shows: 'fields', wide: 1.2, high: 0.8, y: 1.5, places: [[27.6, 32.224, Math.PI]] },
  ],
};
