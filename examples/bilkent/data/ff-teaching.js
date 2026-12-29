/**
 * FF's three basement halls, the gallery and the teaching spaces of the two wings. Their sizes are inferred from the envelope.
 * @module
 */
import { GATHERING_USES } from 'roamwright/geometry/rooms/gathering-uses.js';
import { WORKPLACES } from 'roamwright/geometry/rooms/workplace-uses.js';
import { PAIRED_DESKS } from '../dress.js';

// All three stages face south. The deep west room has the broad curved rows, the other two have the plum seats and timber ceilings.
const CARPET = { surface: 'cloth', colour: 0x68666a };
const SMALL = {
  serves: 'lectureRoom',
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
  boards: { thing: 'wallScreen', wide: 4, high: 2.25, y: 0.85 },
};

/** Beyond the gallery stair, with a rear entrance on the level. */
export const NORTH_AUDITORIUM = {
  ...SMALL,
  hall: { ...RAKE, foot: [24, -10.35], rows: 9 },
  doors: [{ to: 'corridorEast', along: 0.5, wide: 1.6, leaves: 2 }],
  things: [
    { thing: 'lectern', places: [[21.2, -10, 0]], y: 0.2 },
    { thing: 'equipmentRack', places: [[28.8, -10.6, 0]] },
  ],
};

/** Off the main stair. The side aisle separates the rising rows from the doors. */
export const WEST_AUDITORIUM = {
  serves: 'lectureRoom',
  hall: {
    ...RAKE,
    foot: [-17.5, 16.55],
    rows: 8,
    wide: 10.2,
    radius: 20,
    seats: { cloth: 0x304576 },
    stage: { ...RAKE.stage, wide: 10 },
  },
  floor: CARPET,
  wall: { surface: 'panel', colour: 0xcab997, dado: null },
  things: [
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
    { thing: 'lectern', places: [[-17.5, 40.2, 0]], y: 0.2 },
    { thing: 'equipmentRack', places: [[-19.6, 39.6, 0]] },
  ],
};

const [screens, ...exhibits] = GATHERING_USES.gallery;
const LID = 3.6;
/** Three tracks of spots over the partitions and the models in the entrance gallery. */
export const GALLERY = {
  serves: 'gallery',
  use: [{ ...screens, rows: [2, 3], beside: 2.1, aisle: 2.45 }, ...exhibits],
  floor: { surface: 'wood', colour: 0x926043 },
  ceiling: { high: LID, surface: 'paint', colour: 0xebe9e3 },
  wall: { surface: 'paint', colour: 0xf1eee5, dado: null },
  things: [
    {
      thing: 'spotRail',
      wide: 12,
      y: LID,
      every: 1.25,
      drop: 0.08,
      metal: 0xd9d6cf,
      places: [
        [2, -2, Math.PI / 2],
        [7, -2, Math.PI / 2],
        [12, -2, -Math.PI / 2],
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

/** The white boards and red metal frames of the drawing studios. */
export const DRAWING = { use: 'drawingStudio', style: { drawingPlace: { metal: 0x983e34, wood: 0xe8e4dc, tilt: 0.06 } } };

const [desks, ...boards] = WORKPLACES.deskClassroom;
const [stations, ...equipment] = WORKPLACES.computerRoom;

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
