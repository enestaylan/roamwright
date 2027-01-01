/**
 * FF's three basement halls, the gallery and the teaching spaces of the two wings. Their sizes are inferred from the envelope.
 * @module
 */
import { WORKPLACES } from 'roamwright/geometry/rooms/workplace-uses.js';
import { GLAZED_STUDIOS, PAIRED_DESKS } from '../dress.js';

// All three stages face south. The deep west room has the broad curved rows, the other two have the plum seats and timber ceilings.
const CARPET = { surface: 'cloth', colour: 0x68666a };
const WEST_CARPET = { ...CARPET, colour: 0x5b5145 };
const SMALL = {
  serves: 'lectureRoom',
  towards: '-z',
  wall: { surface: 'cloth', colour: 0xc5ae90, dado: null },
  ceiling: { surface: 'panel', colour: 0x80614b },
  floor: CARPET,
};
const RAKE = {
  kind: 'auditorium',
  yaw: Math.PI,
  deep: 0.96,
  gap: 2,
  stage: { wide: 7.2, deep: 2, wood: 0xad8153 },
  radius: 0,
  rise: 0.15,
  wide: 8.6,
  seats: { cloth: 0x593c54 },
  floor: { floor: CARPET.colour },
  boards: null,
};
// The screen's joint is its centre. Mount it against the wall even where the stage stops short of it.
const screen = (x, z) => ({ thing: 'wallScreen', wide: 4, high: 2.25, y: 2.1, places: [[x, z, 0]] });

/** Beyond the gallery stair, with a rear entrance on the level. */
export const NORTH_AUDITORIUM = {
  ...SMALL,
  hall: { ...RAKE, foot: [24, -10.35], rows: 9 },
  doors: [{ to: 'corridorEast', along: 0.5, wide: 1.6, leaves: 2 }],
  things: [
    screen(24, -11.35),
    { thing: 'lectern', places: [[21.2, -10, 0]], y: 0.2 },
    { thing: 'equipmentRack', places: [[28.8, -10.6, 0]] },
  ],
};

/** Off the main stair. The side aisle separates the rising rows from the doors. */
export const WEST_AUDITORIUM = {
  serves: 'lectureRoom',
  towards: '-z',
  hall: {
    ...RAKE,
    foot: [-17.5, 16.55],
    rows: 8,
    wide: 10.2,
    radius: 20,
    seats: { cloth: 0x282f55, welt: 0x485f97 },
    stage: { ...RAKE.stage, wide: 10 },
    floor: { floor: WEST_CARPET.colour },
  },
  floor: WEST_CARPET,
  wall: { surface: 'panel', colour: 0xcab997, dado: null },
  things: [
    screen(-17.5, 15.55),
    { thing: 'lectern', places: [[-21, 16.8, 0]], y: 0.2 },
    { thing: 'tubeTable', places: [[-14.7, 16.8, 0]], wide: 1.8, deep: 0.7, y: 0.2 },
    { thing: 'laptop', places: [[-15, 16.8, Math.PI]], y: 0.94 },
    { thing: 'equipmentRack', places: [[-23.4, 16.5, 0]] },
  ],
};

/** On the south passage, entered beside the stage. */
export const SOUTH_AUDITORIUM = {
  ...SMALL,
  hall: { ...RAKE, foot: [-14.65, 39.98], rows: 6 },
  things: [
    screen(-14.65, 38.8),
    { thing: 'lectern', places: [[-17.5, 40.2, 0]], y: 0.2 },
    { thing: 'equipmentRack', places: [[-19.6, 39.6, 0]] },
  ],
};

const LID = 3.6;
const BASE = { color: 0x211f1e, high: 0.48, foot: 0.02, wide: 0.96, deep: 0.74 };
const HOUSE = { told: BASE, bears: [['cardModel', 0, 0, { wide: 0.82, deep: 0.63 }]] };
const QUARTER = {
  told: { ...BASE, high: 0.39, wide: 1.23 },
  bears: [['cardModel', 0, 0, { shows: 'quarter', wide: 1.12, deep: 0.68, accent: 0x58828a }]],
};
const CAST = { told: { ...BASE, high: 0.55, wide: 0.76 }, bears: [['plasterSolids', 0, 0]] };

/** The student show. Small studies stand below the plans, with a clear walk from the doors to the end wall. */
export const GALLERY = {
  serves: 'gallery',
  use: [
    { thing: 'plinth', against: 'left', every: 2, off: 1.58, of: [HOUSE, QUARTER, CAST, HOUSE] },
    { thing: 'plinth', against: 'right', every: 2.35, off: 1.75, of: [QUARTER, HOUSE, CAST] },
    { thing: 'plinth', against: 'back', along: 0.66, off: 1.6, ...QUARTER },
    { thing: 'plinth', against: 'back', along: 0.54, off: 1.6, ...HOUSE },
  ],
  floor: { surface: 'wood', colour: 0x865035, wear: 0.18 },
  ceiling: { high: LID, surface: 'paint', colour: 0xebe9e3 },
  wall: { surface: 'paint', colour: 0xf1eee5, dado: null, skirting: { colour: 0x724429 } },
  dressing: [
    { thing: 'airUnit', at: 'wall', most: 1, below: 0.55 },
    {
      thing: 'framedPicture',
      at: 'wall',
      joint: 'middle',
      up: 1.68,
      every: 1.28,
      told: {
        shows: ['plan', 'sketch', 'plan', 'fields'],
        paper: 0xe1c996,
        high: 0.8,
        wide: 0.94,
        wireDrop: 0.72,
        thick: 0.012,
        broad: 0,
        mount: 0.03,
      },
    },
    ...GLAZED_STUDIOS.dressing,
  ],
  lamps: null,
  things: [
    {
      thing: 'spotRail',
      wide: 13.8,
      y: LID,
      every: 1.4,
      drop: 0.08,
      metal: 0xd9d6cf,
      bakedLight: { power: 2.5, range: 9 },
      places: [
        [2.7, -2.35, -Math.PI / 2],
        [7, -2.35, Math.PI / 2],
        [11.3, -2.35, Math.PI / 2],
      ],
    },
  ],
};

/** Project reviews with plans on the walls and a clear strip for presenting models. */
export const JURY_ROOM = {
  use: 'critiqueStudio',
  floor: { surface: 'cloth', colour: 0x69696e },
  wall: { surface: 'paint', colour: 0xe9e8e3, dado: null },
  style: { shellChair: { shell: 0x404147 } },
};

const [desks, ...boards] = WORKPLACES.deskClassroom;
const [stations, ...equipment] = WORKPLACES.computerRoom;

/** The paired tables of FF-111 fit in four files with the way along the gallery wall. */
export const GALLERY_CLASS = {
  ...PAIRED_DESKS,
  use: [{ ...desks, beside: 0.16, way: 0, along: [0.54, 0.6] }, ...boards],
  towards: '-z',
};

/** The wider west classrooms face south, away from the windows, with a clear passage from the hall on the east. */
export const LARGE_CLASS = {
  ...PAIRED_DESKS,
  use: [{ ...desks, rows: [7, 6], beside: 0.57, way: 1.4, along: [0.54, 0.57] }, ...boards],
  towards: '+z',
};

/** The top floor computer laboratory above it. */
export const LARGE_LAB = {
  serves: 'computerRoom',
  use: [{ ...stations, rows: [8, 5], beside: 0.46, way: 1.4, along: [0.54, 0.55] }, ...equipment],
  towards: '+z',
};
