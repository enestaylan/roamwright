/**
 * Rooms where many are fed, meet, measure and speak to those far away: a dining hall, the room its food is given out in, a large kitchen, a
 * room to meet in, a laboratory of electronics, a studio, a washroom. Each a list as `ROOM_USES` has it, for `furnishRoom`; the front wall, +z, has the
 * door. Told less room they hold less.
 *
 * ```js
 * import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
 * import { furnishRoom } from 'roamwright/geometry/rooms/room-uses.js';
 *
 * const style = { table: { wood: 0x6a3324, legs: { shape: 'turned' } }, wood: 0x3a2a22 }; // its tables otherwise than the rest
 * furnishRoom(startRoom('hall', { x: 0, z: 0 }), 'refectory', { wide: 24, deep: 13, doors: [[0, 6.5]], style });
 * ```
 *
 * @level place
 * @module
 */

const STEEL = { of: 'iron', color: 0xb9bec2, wear: 0 };

// Trays as people set them down, and as they leave them, on both sides of a table.
const MEALS = [-0.62, 0.02, 0.64].flatMap(u =>
  [-1, 1].map(side => [side * u > 0.3 ? 'usedTray' : 'mealTray', u, side * 0.42, { yaw: side > 0 ? 0 : Math.PI }]),
);

/**
 * What stands in each such room and where, what matters most first; `ROOM_USES` has them all, and a world changes a copy.
 *
 * @type {Object<string, import('./room-uses.js').Placed[]>}
 */
export const PREMISES_USES = {
  refectory: [
    { thing: 'table', along: [0.5, 0.42], rows: [12, 12], beside: 0.7, aisle: 0.75, seats: 'chair', sides: 2, bears: MEALS, laid: 0.22 },
    { thing: 'trayTrolley', against: 'right', along: 0.95, off: 0.08 },
    { thing: 'trayTrolley', against: 'right', along: 0.88, off: 0.08, least: 80 },
    { thing: 'paddedBench', against: 'left', along: 0.5, least: 120 },
  ],
  servery: [
    // one line from the trays to the till; who serves stands behind it, with their back to the wall
    { thing: 'warmCounter', against: 'back', along: 0.45, off: 1.15 },
    { thing: 'coldCounter', next: 0, least: 45 },
    { thing: 'plainCounter', next: 0, bears: [['till', 0, -0.1]] },
    // a very long one feeds two lines
    { thing: 'warmCounter', next: 0.9, least: 150 },
    { thing: 'coldCounter', next: 0, least: 150 },
    { thing: 'plainCounter', next: 0, least: 150, bears: [['till', 0, -0.1]] },
    { thing: 'menuBoard', against: 'back', along: 0.45, off: 0, up: 2.05, flat: true, told: { panels: 4 } },
    { thing: 'menuBoard', against: 'back', along: 0.85, off: 0, up: 2.05, flat: true, least: 150, told: { panels: 4 } },
    {
      thing: 'plainCounter',
      against: 'left',
      along: 0.6,
      off: 0.05,
      bears: [
        ['trayPile', -0.45, 0],
        ['trayPile', 0.45, 0],
      ],
    },
    { thing: 'cutleryStand', against: 'left', along: 0.15, off: 0.05 },
    {
      thing: 'steelTable',
      against: 'back',
      along: 0.3,
      bears: [
        ['basin', -0.5, 0, STEEL],
        ['mealTray', 0.4, 0],
      ],
    },
    { thing: 'steelTable', next: 0.05, least: 45 },
    { thing: 'glassRefrigerator', against: 'back', along: 1 },
    { thing: 'trayTrolley', against: 'right', along: 0.95, off: 0.08, least: 45 },
  ],
  kitchen: [
    // a very large one cooks in the middle too, a hood over each range, and prepares in rows
    {
      thing: 'busyStove',
      along: [0.27, 0.5],
      rows: [1, 9],
      aisle: 2.6,
      least: 160,
      told: { wide: 2.4 },
      bears: [['extractHood', 0, 0, { wide: 2.8, under: 1.15 }]],
    },
    {
      thing: 'steelTable',
      along: [0.72, 0.5],
      rows: [2, 9],
      beside: 0.05,
      aisle: 2.6,
      least: 160,
      bears: [
        ['basin', -0.55, 0, STEEL],
        ['onion', 0.1, 0.3],
        ['onion', 0.2, -0.1],
        ['bowl', 0.6, 0.1],
        ['pan', -0.1, -0.2],
      ],
      laid: 0.7,
    },
    { thing: 'busyStove', against: 'back', along: 0.5, told: { wide: 2.4 } },
    { thing: 'extractHood', against: 'back', along: 0.5, off: 0, flat: true, told: { wide: 2.8 } },
    { thing: 'steelTable', next: 0.05 },
    { thing: 'steelSink', against: 'left', along: 0.5 },
    {
      thing: 'steelTable',
      along: [0.5, 0.5],
      rows: [3, 1],
      beside: 0.9,
      bears: [
        ['basin', -0.6, 0, STEEL],
        ['onion', 0, 0.3],
        ['onion', 0.1, -0.1],
        ['bowl', 0.55, 0.1],
      ],
    },
    {
      thing: 'steelTable',
      along: [0.5, 0.92],
      rows: [3, 1],
      beside: 0.9,
      least: 60,
      bears: [
        ['trayPile', -0.5, 0],
        ['pan', 0.45, 0],
      ],
    },
    { thing: 'refrigerator', against: 'right', along: 0.1 },
    { thing: 'refrigerator', next: 0.03 },
    { thing: 'wireShelves', against: 'right', along: 0.9 },
    { thing: 'wireShelves', against: 'left', along: 0.95, least: 26 },
    { thing: 'steelSink', against: 'left', along: 0.1, least: 60 },
    { thing: 'stove', against: 'back', along: 0.04, least: 60 },
  ],
  meetingRoom: [
    {
      thing: 'meetingTable',
      along: [0.5, 0.45],
      yaw: Math.PI / 2,
      seats: 'swivelChair',
      sides: 2,
      bears: [
        ['papers', 0.3, 0.4],
        ['laptop', -0.4, -0.4],
      ],
    },
    { thing: 'wallScreen', against: 'back', along: 0.5, off: 0, up: 1.45 },
    { thing: 'glassCabinet', against: 'left', along: 0.1 },
    { thing: 'shellChair', against: 'right', along: 0.1, off: 0.08 },
    { thing: 'shellChair', against: 'right', along: 0.9, off: 0.08 },
  ],
  electronicsLab: [
    {
      thing: 'steelTable',
      along: [0.5, 0.62],
      rows: [4, 5],
      beside: 0.3,
      aisle: 1.15,
      seats: 'highStool',
      sides: 1,
      bears: [
        ['oscilloscope', -0.6, -0.45],
        ['powerSupply', 0.1, -0.5],
        ['laptop', 0.62, 0],
      ],
    },
    { thing: 'whiteboard', against: 'back', along: 0.5, off: 0, up: 0.9 },
    { thing: 'equipmentRack', against: 'back', along: 0.06 },
    { thing: 'steelShelves', against: 'back', along: 0.95 },
    { thing: 'steelShelves', against: 'left', along: 0.05, least: 40 },
  ],
  soundStudio: [
    {
      thing: 'officeDesk',
      along: [0.45, 0.4],
      yaw: Math.PI,
      seats: 'swivelChair',
      sides: 1,
      many: 1,
      bears: [
        ['mixingDesk', 0.27, 0.15, { yaw: 0 }],
        ['microphone', -0.88, 0.55, { yaw: 0.9 }],
        ['monitor', -0.64, -0.3, { yaw: 0.25 }],
      ],
    },
    { thing: 'equipmentRack', against: 'left', along: 0.12 },
    {
      thing: 'meetingTable',
      along: [0.5, 0.95],
      least: 40,
      seats: 'swivelChair',
      sides: 1,
      bears: [
        ['microphone', -0.5, 0],
        ['microphone', 0.5, 0],
      ],
    },
    { thing: 'steelShelves', against: 'right', along: 0.3 },
    { thing: 'exitSign', against: 'front', along: 0.05, off: 0, up: 2.2 },
  ],
  washroom: [
    { thing: 'cubicles', against: 'back', along: 0.5, off: 0, told: { across: 2 } },
    { thing: 'cubicles', next: 0.05, least: 18, told: { across: 1, ajar: 0 } },
    { thing: 'washbasins', against: 'left', along: 0.05, off: 0, told: { basins: 2 } },
    { thing: 'handDryer', against: 'front', along: 0.98, off: 0, flat: true },
    { thing: 'towelBox', against: 'right', along: 0.5, off: 0, flat: true },
    { thing: 'washbasins', against: 'right', along: 0.95, off: 0, least: 20, told: { basins: 2 } },
    { thing: 'basket', against: 'right', along: 0.3 },
  ],
};
