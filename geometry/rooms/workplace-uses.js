/**
 * Rooms people work, learn and wait in today: an office, a room of computers, a class, a table for a seminar, a laboratory, a waiting room and a doctor's. Each a list as `ROOM_USES` has it, for
 * `furnishRoom`; its front wall, +z, has the door and its back wall the board. Office desks bring their own swivel chair within reach of the keyboard. Told less room they hold less.
 *
 * ```js
 * import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
 * import { furnishRoom } from 'roamwright/geometry/rooms/room-uses.js';
 *
 * import { WORKPLACES } from 'roamwright/geometry/rooms/workplace-uses.js';
 *
 * const room = { wide: 9, deep: 7, doors: [[3.6, 3.5]] };
 * furnishRoom(startRoom('lab', { x: 0, z: 0 }), 'computerRoom', room);
 * const withoutScreen = WORKPLACES.classroom.filter(({ thing }) => thing !== 'rollScreen'); // or one of them changed
 * furnishRoom(startRoom('class', { x: 20, z: 0 }), withoutScreen, room);
 * ```
 *
 * @level place
 * @need layouts for classrooms, laboratories and offices that I can change before furnishing a room
 * @module
 */

// What lies on a desk of today when whoever sat there has gone.
const DESK = [['papers'], ['cup'], ['book'], ['openBook'], ['mug']];

// Place the chair with the desk so the distance to the keyboard stays the same in a deeper office.
const AT_DESK = { seats: 'swivelChair', sides: 1, many: 1, tuck: -0.04, askew: 0.35 };
// The teacher's end is the same with desks or with writing arms.
const TEACHING_WALL = [
  { thing: 'whiteboard', against: 'back', anyway: true, along: 0.6, off: 0, up: 0.9, told: { written: 0.7 } }, // the last lecture's
  { thing: 'tubeTable', against: 'back', along: 0.75, off: 0.8, left: { many: 1.2, of: DESK } },
  { thing: 'rollScreen', against: 'back', along: 0.12, off: 0, up: 0 },
  { thing: 'standingBoard', against: 'back', along: 0.95, off: 0.9, told: { written: 0.5 }, least: 70 },
  { thing: 'lectern', against: 'back', along: 0.36, off: 1.1, least: 70 },
].map(each => ({ ...each, once: true }));

/**
 * What stands in each such room and where, what matters most first; `ROOM_USES` has them all, and a world changes a copy.
 *
 * @type {Object<string, import('./room-uses.js').Placed[]>}
 */
export const WORKPLACES = {
  office: [
    {
      thing: 'officeDesk',
      along: [0.5, 0.32],
      yaw: Math.PI, // whoever works at it sees the door
      ...AT_DESK,
      left: { many: 1.4, of: DESK },
      bears: [
        ['monitor', -0.2, -0.3],
        ['keyboard', -0.2, 0.35],
        ['deskPhone', 0.72, -0.1],
        ['papers', 0.34, 0.3],
      ],
    },
    { thing: 'fileShelves', against: 'left', along: 0.3 },
    { thing: 'filingCabinet', against: 'right', along: 0.2 },
    { thing: 'shellChair', against: 'left', along: 0.85, off: 0.1 },
    { thing: 'shellChair', against: 'right', along: 0.75, off: 0.1 },
    { thing: 'glassCabinet', against: 'back', along: 0.05, least: 14 },
    // a large one is shared: a desk in each quarter, a table to meet at, more shelves
    ...[0.14, 0.86].flatMap(u =>
      [0.3, 0.78].map(v => ({
        thing: 'officeDesk',
        along: [u, v],
        yaw: Math.PI,
        ...AT_DESK,
        bears: [
          ['monitor', -0.2, -0.3],
          ['keyboard', -0.2, 0.35],
        ],
        left: { many: 1.6, of: DESK },
        least: 45,
      })),
    ),
    { thing: 'meetingTable', along: [0.5, 0.72], seats: 'shellChair', sides: 2, askew: 0.8, left: { many: 1, of: DESK }, least: 60 },
    ...[0.12, 0.88].map(along => ({ thing: 'bookcase', against: 'back', along, least: 45 })),
    ...['left', 'right'].map(against => ({ thing: 'fileShelves', against, along: 0.5, least: 45 })),
  ],
  computerRoom: [
    {
      thing: 'computerPlace',
      along: [0.5, 0.55],
      rows: [6, 5], // whoever sits there looks over the screen at the board
      beside: 0.02,
      way: 0.9,
      aisle: 1.2,
      seats: 'swivelChair',
      sides: 1,
      many: 1,
      askew: 0.4,
      down: { many: 0.3, of: [['dayPack'], ['clothBag'], ['waterBottle'], ['dayPack', { color: 0x2f4a6a }]] },
    },
    {
      ...{ thing: 'officeDesk', against: 'back', along: 0.9, off: 0.2, once: true },
      bears: [
        ['laptop', -0.3, 0.2],
        ['deskPhone', 0.72, -0.1],
      ],
      left: { many: 1.6, of: [['papers'], ['cup'], ['book'], ['waterBottle']] },
    },
    { thing: 'rollScreen', against: 'back', along: 0.4, off: 0, up: 0, once: true },
    { thing: 'widePrinter', against: 'right', along: 0.02, least: 60 },
    { thing: 'steelShelves', against: 'left', along: 0.98, least: 45 },
    { thing: 'equipmentRack', against: 'right', along: 0.98, least: 45 },
    { thing: 'pottedPlant', against: 'back', along: 0.02, off: 0.2, told: { wide: 0.4 }, least: 34 },
    { thing: 'wallClock', against: 'front', along: 0.5, off: 0, up: 2.35, flat: true },
  ],
  classroom: [
    { thing: 'tabletChair', along: [0.5, 0.7], rows: [8, 7], yaw: Math.PI, beside: 0.08, aisle: 0.34, askew: 0.45 },
    ...TEACHING_WALL,
  ],
  deskClassroom: [
    {
      thing: 'tubeTable',
      told: { wide: 1.32, deep: 0.52 },
      along: [0.5, 0.6],
      rows: [4, 6],
      beside: 0.22,
      way: 0.85,
      aisle: 0.83,
      seats: 'shellChair',
      sides: 1,
      many: 2,
      askew: 0.35,
      left: { many: 0.42, of: DESK },
    },
    ...TEACHING_WALL,
  ],
  seminarRoom: [
    {
      thing: 'tubeTable',
      along: [0.5, 0.5],
      rows: [3, 1],
      beside: 0,
      seats: 'shellChair',
      sides: 2,
      bears: [['laptop', 0.4, 0.3]],
      laid: 0.4,
      askew: 0.8,
      left: { many: 1.2, of: DESK },
    },
    { thing: 'wallScreen', against: 'back', anyway: true, along: 0.5, off: 0, up: 1.45, once: true },
    // in a large one those who work by themselves sit behind, and what they need stands along the walls
    ...[0.16, 0.5, 0.84].map(along => ({
      thing: 'tubeTable',
      along: [along, 0.9],
      seats: 'shellChair',
      sides: 2,
      many: 2,
      askew: 1,
      left: { many: 1.6, of: DESK },
      least: 70,
    })),
    ...[0.16, 0.84].map(along => ({
      thing: 'tubeTable',
      along: [along, 0.24],
      seats: 'shellChair',
      sides: 2,
      many: 2,
      askew: 1,
      left: { many: 1.6, of: DESK },
      least: 110,
    })),
    { thing: 'standingBoard', along: [0.94, 0.62], yaw: -1.2, told: { written: 0.6 }, least: 70 },
    ...['left', 'right'].flatMap(against => [0.35, 0.65].map(along => ({ thing: 'bookcase', against, along, least: 70 }))),
    { thing: 'fileShelves', against: 'left', along: 0.1, least: 18 },
  ],
  waitingRoom: [
    { thing: 'beamSeats', against: 'back', along: 0.5 },
    { thing: 'beamSeats', against: 'left', along: 0.5 },
    { thing: 'tubeTable', along: [0.5, 0.5], bears: [['papers', 0, 0]] },
    { thing: 'shellChair', against: 'right', along: 0.3, off: 0.08 },
    { thing: 'shellChair', against: 'right', along: 0.7, off: 0.08 },
    ...[0.3, 0.7].flatMap(u => [0.3, 0.7].map(v => ({ thing: 'beamSeats', along: [u, v], yaw: v < 0.5 ? 0 : Math.PI, least: 60 }))),
    ...[0.04, 0.96].map(along => ({ thing: 'pottedPlant', against: 'back', along, off: 0.25, told: { wide: 0.5 }, least: 34 })),
  ],
  laboratory: [
    {
      thing: 'labIsland',
      along: [0.5, 0.6],
      rows: [2, 3],
      beside: 1.3,
      aisle: 1.5,
      seats: 'highStool',
      sides: 2,
      many: 3,
      askew: 1,
      left: { many: 0.8, of: [['papers'], ['book'], ['openBook']] },
      bears: [
        ['microscope', -0.35, 0.55],
        ['tubeRack', 0.05, 0.6],
        ['conicalFlask', 0.85, 0.5],
        ['beaker', 0.3, -0.65],
        ['reagentBottle', -0.8, -0.5],
      ],
    },
    { thing: 'fumeCupboard', against: ['back', 'right', 'left'], along: 0.1 },
    { thing: 'fumeCupboard', against: ['back', 'right', 'left'], along: 0.35, least: 45 },
    { thing: 'labSink', against: 'back', along: 0.9 },
    {
      thing: 'labBench',
      against: ['left', 'right'],
      along: 0.35,
      bears: [
        ['measuringGlass', -0.7, 0.3],
        ['roundFlask', -0.5, 0.4],
      ],
    },
    { thing: 'glassCabinet', against: 'right', along: 0.3 },
    { thing: 'drenchShower', against: 'right', along: 0.95, off: 0.1 },
    { thing: 'labBench', against: 'left', along: 0.8, least: 40 },
  ],
  examinationRoom: [
    { thing: 'examCouch', against: 'left', along: 0.1, off: 0.1 },
    {
      thing: 'officeDesk',
      against: 'right',
      along: 0.45,
      off: 0.85,
      bears: [
        ['monitor', -0.3, -0.3],
        ['keyboard', -0.3, 0.35],
        ['papers', 0.4, 0.2],
      ],
    },
    { thing: 'swivelChair', against: 'right', along: 0.45, off: 0.18 },
    { thing: 'medicineCabinet', against: 'back', along: 0.6 },
    { thing: 'labSink', against: 'back', along: 0.95 },
    { thing: 'bodyScales', against: 'left', along: 0.75 },
    { thing: 'trolley', against: 'left', along: 0.5, bears: [['beaker', 0.4, 0]] },
    { thing: 'shellChair', against: 'right', along: 0.95, off: 0.1 },
    { thing: 'dripStand', against: 'back', along: 0.3, least: 14 },
  ],
};
