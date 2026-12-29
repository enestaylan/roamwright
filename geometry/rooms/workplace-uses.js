/**
 * Rooms people work, learn and wait in today: an office, a room of computers, a class, a table for a seminar, a laboratory, a waiting room and a doctor's. Each a list as `ROOM_USES` has it, for
 * `furnishRoom`; its front wall, +z, has the door and its back wall the board. Told less room they hold less.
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
 * @module
 */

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
      bears: [
        ['monitor', -0.2, -0.3],
        ['keyboard', -0.2, 0.35],
        ['deskPhone', 0.72, -0.1],
        ['papers', 0.42, 0.3],
      ],
    },
    { thing: 'swivelChair', along: [0.5, 0.06] },
    { thing: 'steelShelves', against: 'left', along: 0.3 },
    { thing: 'filingCabinet', against: 'right', along: 0.2 },
    { thing: 'shellChair', against: 'left', along: 0.85, off: 0.1 },
    { thing: 'shellChair', against: 'right', along: 0.75, off: 0.1 },
    { thing: 'glassCabinet', against: 'back', along: 0.05, least: 14 },
  ],
  computerRoom: [
    {
      thing: 'computerPlace',
      along: [0.5, 0.55],
      rows: [6, 5], // whoever sits there looks over the screen at the board
      beside: 0.02,
      way: 0.9,
      aisle: 0.95,
      seats: 'swivelChair',
      sides: 1,
      many: 1,
    },
    { thing: 'officeDesk', against: 'back', along: 0.9, off: 0.2 },
    { thing: 'rollScreen', against: 'back', along: 0.4, off: 0 },
  ],
  classroom: [
    { thing: 'tabletChair', along: [0.5, 0.7], rows: [8, 7], yaw: Math.PI, beside: 0.05, aisle: 0.12 },
    { thing: 'whiteboard', against: 'back', along: 0.6, off: 0, up: 0.9 },
    { thing: 'tubeTable', against: 'back', along: 0.75, off: 0.8 },
    { thing: 'rollScreen', against: 'back', along: 0.12, off: 0 },
  ],
  seminarRoom: [
    { thing: 'tubeTable', along: [0.5, 0.5], rows: [3, 1], beside: 0, seats: 'shellChair', sides: 2, bears: [['laptop', 0.4, 0.3]] },
    { thing: 'wallScreen', against: 'back', along: 0.5, off: 0, up: 1.45 },
    { thing: 'steelShelves', against: 'left', along: 0.1, least: 18 },
  ],
  waitingRoom: [
    { thing: 'beamSeats', against: 'back', along: 0.5 },
    { thing: 'beamSeats', against: 'left', along: 0.5 },
    { thing: 'tubeTable', along: [0.5, 0.5], bears: [['papers', 0, 0]] },
    { thing: 'shellChair', against: 'right', along: 0.3, off: 0.08 },
    { thing: 'shellChair', against: 'right', along: 0.7, off: 0.08 },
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
      bears: [
        ['microscope', -0.35, 0.55],
        ['tubeRack', 0.05, 0.6],
        ['conicalFlask', 0.85, 0.5],
        ['beaker', 0.3, -0.65],
        ['reagentBottle', -0.8, -0.5],
      ],
    },
    { thing: 'fumeCupboard', against: 'back', along: 0.1 },
    { thing: 'fumeCupboard', against: 'back', along: 0.35, least: 45 },
    { thing: 'labSink', against: 'back', along: 0.9 },
    {
      thing: 'labBench',
      against: 'left',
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
