/**
 * Rooms where many are fed, meet, measure and speak to those far away: a dining hall, the room its food is given out in, a large kitchen with its scullery, a
 * room to meet in, a laboratory of electronics, a shop of machines, a studio, a washroom. Each a list as `ROOM_USES` has it, for `furnishRoom`; the front wall, +z, has the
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
  [-1, 1].map(side => [side * u > 0.3 ? 'usedTray' : 'mealTray', u, side * 0.57, { yaw: side > 0 ? 0 : Math.PI }]),
);

// What each dish costs, on the ledge before the wells.
const CARDS = [-0.8, -0.42, 0.05, 0.4, 0.78].map((u, i) => ['standingCard', u, 0.86, { text: ['45', '20', '25', '30', '85'][i], yaw: 0 }]),
  AT_THE_TILL = [
    ['till', 0, -0.1],
    ['napkinBox', 0.6, 0.2],
    ['napkinBox', 0.78, 0.2],
    ['standingCard', -0.6, 0.6, { yaw: 0.2 }],
  ];

// On every table, whether anybody has eaten there or not.
const STANDS = [['tableStand', 0.02, 0, { deep: 0.1 }, 0.9]]; // along the middle, between the trays

/**
 * What stands in each such room and where, what matters most first; `ROOM_USES` has them all, and a world changes a copy.
 *
 * @type {Object<string, import('./room-uses.js').Placed[]>}
 */
export const PREMISES_USES = {
  refectory: [
    {
      thing: 'table',
      along: [0.5, 0.42],
      rows: [12, 12],
      beside: 0.7,
      aisle: 0.75,
      seats: 'chair',
      sides: 2,
      bears: [...STANDS, ...MEALS],
      laid: 0.22,
    },
    { thing: 'trayTrolley', against: 'right', along: 0.95, off: 0.08 },
    { thing: 'trayTrolley', against: 'right', along: 0.88, off: 0.08, least: 80 },
    { thing: 'paddedBench', against: 'left', along: 0.5, least: 120 },
    { thing: 'sortingBins', against: 'right', along: 0.8, off: 0.04 },
    { thing: 'extinguisher', against: 'right', along: 0.7, up: 0.85, off: 0, flat: true },
    { thing: 'noticeBoard', against: 'right', along: 0.55, up: 1.1, off: 0, flat: true, least: 60 },
    { thing: 'pottedPlant', against: 'right', along: 0.35, off: 0.1, least: 60 },
    { thing: 'pottedPlant', against: 'left', along: 0.05, off: 0.1, least: 60 },
    ...[0.12, 0.2, 0.28, 0.68, 0.76].map((along, i) => ({
      thing: 'framedPicture',
      against: i > 2 ? 'left' : 'right',
      ...{ along, up: 1.35, off: 0, flat: true, least: 60, told: { wide: 0.9, high: 0.65 } },
    })),
    { thing: 'exitSign', against: 'front', along: 0.5, up: 2.75, off: 0.01, flat: true, least: 60 },
  ],
  servery: [
    // one line from the trays to the till; who serves stands behind it, with their back to the wall
    { thing: 'warmCounter', against: 'back', along: 0.45, off: 1.15, bears: CARDS },
    { thing: 'coldCounter', next: 0, least: 45, bears: CARDS },
    { thing: 'plainCounter', next: 0, bears: AT_THE_TILL },
    // a very long one feeds two lines
    { thing: 'warmCounter', next: 0.9, least: 150, bears: CARDS },
    { thing: 'coldCounter', next: 0, least: 150, bears: CARDS },
    { thing: 'plainCounter', next: 0, least: 150, bears: AT_THE_TILL },
    { thing: 'menuBoard', against: 'back', anyway: true, along: 0.45, off: 0, up: 2.05, flat: true, told: { panels: 4 } },
    { thing: 'menuBoard', against: 'back', anyway: true, along: 0.85, off: 0, up: 2.05, flat: true, least: 150, told: { panels: 4 } },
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
    // what is drunk, and the bread, are taken in passing
    {
      thing: 'plainCounter',
      against: 'left',
      along: 0.95,
      off: 0.05,
      least: 60,
      told: { wide: 2.4 },
      bears: [
        ['teaUrn', -0.78, -0.2],
        ['juiceTap', -0.32, -0.2, { tanks: 3 }],
        ['glassRack', 0.22, -0.1, { racks: 3 }],
        ['breadBasket', 0.72, 0, { yaw: Math.PI / 2 }],
      ],
    },
    // behind who serves: what they fill the wells from
    {
      thing: 'steelTable',
      against: 'back',
      along: 0.3,
      bears: [
        ['basin', -0.72, 0, STEEL],
        ['stockPot', -0.3, -0.2],
        ['platePile', 0.2, -0.3],
        ['bowlPile', 0.72, -0.4],
        ['choppingBoard', 0.62, 0.45],
      ],
    },
    {
      thing: 'steelTable',
      next: 0.05,
      least: 45,
      bears: [
        ['glassRack', -0.6, 0, { racks: 2 }],
        ['platePile', 0.05, 0, { piles: 3 }],
        ['breadBasket', 0.68, 0],
      ],
    },
    { thing: 'steelSink', next: 0.05, least: 100 },
    { thing: 'steelTable', next: 0.05, least: 100, bears: [['stockPot', -0.5, 0], ['stockPot', 0, 0.1, { wide: 0.34, high: 0.3 }], ['bowlPile', 0.6, 0]] }, // prettier-ignore
    { thing: 'drinksCabinet', against: 'back', along: 1 },
    { thing: 'drinksCabinet', next: 0.03, least: 100, told: { wide: 0.75, doors: 1 } },
    { thing: 'ladleRail', against: 'back', along: 0.3, off: 0, up: 1.75, flat: true, least: 45 },
    { thing: 'ladleRail', against: 'back', along: 0.55, off: 0, up: 1.75, flat: true, least: 150 },
    { thing: 'knifeStrip', against: 'back', along: 0.2, off: 0, up: 1.45, flat: true },
    { thing: 'extinguisher', against: 'back', along: 0.02, off: 0, up: 0.85, flat: true },
    { thing: 'trayTrolley', against: 'right', along: 0.95, off: 0.08, least: 45 },
    { thing: 'roundBin', against: 'right', along: 0.75, off: 0.08, least: 45 },
    { thing: 'roundBin', against: 'back', along: 0.12, off: 0.08, least: 45 },
    { thing: 'noticeBoard', against: 'right', along: 0.2, up: 1.1, off: 0, flat: true, told: { wide: 1.2, high: 0.9 } },
    { thing: 'apronHooks', against: 'right', along: 0.02, up: 1.65, off: 0, flat: true, least: 45 },
    { thing: 'floorDrain', along: [0.4, 0.13], flat: true, least: 45, told: { long: 2 } },
    { thing: 'wetFloorSign', along: [0.12, 0.62], yaw: 0.7, least: 100 },
  ],
  kitchen: [
    // a very large one cooks in the middle too, a hood over each range, and prepares in rows
    {
      thing: 'busyStove',
      along: [0.5, 0.5],
      rows: [9, 9],
      beside: 2.4,
      aisle: 3.6,
      least: 160,
      told: { wide: 2.4 },
      bears: [['extractHood', 0, 0, { wide: 2.8, under: 1.15 }]],
    },
    {
      thing: 'steelTable',
      along: [0.5, 0.71],
      rows: [12, 9],
      beside: 0.9,
      aisle: 3.8,
      least: 160,
      bears: [
        ['basin', -0.55, 0, STEEL],
        ['choppingBoard', 0.15, 0.3],
        ['stockPot', 0.62, -0.1],
        ['onion', -0.1, 0.3],
        ['onion', -0.16, -0.1],
        ['bowl', 0.6, 0.5],
        ['pan', 0.05, -0.45],
      ],
      laid: 0.7,
    },
    { thing: 'busyStove', against: 'back', along: 0.5, told: { wide: 2.4 } },
    { thing: 'extractHood', against: 'back', along: 0.5, off: 0, flat: true, told: { wide: 2.8 } },
    { thing: 'steelTable', next: 0.05, bears: [['choppingBoard', -0.5, 0.2], ['stockPot', 0.1, -0.2], ['platePile', 0.65, -0.2]] }, // prettier-ignore
    { thing: 'tiltKettle', next: 0.1, least: 160 },
    { thing: 'tiltKettle', next: 0.06, least: 160, told: { opened: 0, drink: 0xd8cda8 } },
    { thing: 'steamOven', next: 0.1, least: 40 },
    { thing: 'steamOven', next: 0.04, least: 160, told: { trays: 10, high: 1.9 } },
    { thing: 'steelSink', against: 'left', along: 0.5 },
    { thing: 'hoodWasher', next: 0.05, least: 60 },
    {
      thing: 'steelTable',
      along: [0.5, 0.5],
      rows: [3, 1],
      beside: 0.9,
      bears: [
        ['basin', -0.6, 0, STEEL],
        ['choppingBoard', 0.1, 0.25],
        ['onion', -0.2, 0.3],
        ['bowl', 0.6, 0.1],
        ['stockPot', 0.55, -0.4, { wide: 0.3, high: 0.26 }],
      ],
    },
    // where the full trays wait, along the wall and beside its doors
    ...[0.3, 0.5, 0.7].map(along => ({
      thing: 'steelTable',
      against: 'front',
      along,
      least: 60,
      bears: [
        ['trayPile', -0.5, 0],
        ['platePile', 0.1, 0],
        ['pan', 0.6, 0],
      ],
    })),
    { thing: 'refrigerator', against: 'right', along: 0.1 },
    { thing: 'refrigerator', next: 0.03 },
    { thing: 'potShelves', against: 'right', along: 0.9 },
    { thing: 'potShelves', next: 0.05, least: 60 },
    { thing: 'potShelves', next: 0.05, least: 160 },
    { thing: 'canShelves', next: 0.05, least: 160 },
    { thing: 'crate', next: 0.2, least: 160 },
    { thing: 'crate', next: 0.08, least: 160 },
    { thing: 'canShelves', against: 'left', along: 0.95, least: 26 },
    { thing: 'steelSink', against: 'left', along: 0.1, least: 60 },
    { thing: 'stove', against: 'back', along: 0.04, least: 60 },
    { thing: 'panRail', against: 'back', along: 0.68, off: 0, up: 1.75, flat: true },
    { thing: 'ladleRail', against: 'left', along: 0.5, off: 0, up: 1.7, flat: true },
    { thing: 'knifeStrip', against: 'left', along: 0.3, off: 0, up: 1.4, flat: true },
    { thing: 'apronHooks', against: 'front', along: 0.12, off: 0.01, up: 1.65, flat: true },
    { thing: 'extinguisher', against: 'front', along: 0.3, off: 0, up: 0.85, flat: true },
    { thing: 'noticeBoard', against: 'right', along: 0.5, off: 0, up: 1.1, flat: true, told: { wide: 1.4, high: 0.9 } },
    { thing: 'wheeledBin', against: 'right', along: 0.62, off: 0.08 },
    { thing: 'wheeledBin', next: 0.06, least: 60, told: { color: 0x2f6a3f } },
    { thing: 'roundBin', against: 'left', along: 0.7, off: 0.08, least: 40 },
    { thing: 'mopBucket', against: 'left', along: 0.02, off: 0.1, least: 40 },
    { thing: 'trayTrolley', against: 'front', along: 0.85, off: 0.08, least: 60 },
    { thing: 'trayTrolley', next: 0.05, least: 160 },
    { thing: 'trayTrolley', next: 0.05, least: 160 },
    { thing: 'wetFloorSign', along: [0.2, 0.3], yaw: 0.6, least: 60 },
    { thing: 'floorDrain', along: [0.5, 0.33], rows: [2, 5], beside: 3, aisle: 5, flat: true, told: { long: 1.6 } },
  ],
  // where all that was eaten from is washed up: a line from the trolleys it comes on to the shelves it dries on
  scullery: [
    { thing: 'hoodWasher', against: 'back', along: 0.5 },
    { thing: 'steelSink', next: 0.05 },
    { thing: 'hoodWasher', next: 0.5, least: 90 },
    { thing: 'steelSink', next: 0.05, least: 90 },
    {
      thing: 'steelTable',
      along: [0.5, 0.55],
      rows: [5, 2],
      beside: 0.7,
      aisle: 1.8,
      bears: [
        ['glassRack', -0.62, 0, { racks: 3 }],
        ['platePile', 0.05, -0.1],
        ['bowlPile', 0.66, 0.2],
        ['trayPile', 0.62, -0.1, {}, 0.3],
      ],
      laid: 0.8,
    },
    { thing: 'potShelves', against: 'right', along: 0.1 },
    { thing: 'potShelves', next: 0.05 },
    { thing: 'potShelves', next: 0.05, least: 60 },
    { thing: 'trayTrolley', against: 'left', along: 0.1, off: 0.08 },
    { thing: 'trayTrolley', next: 0.08 },
    { thing: 'trayTrolley', next: 0.08, least: 40 },
    { thing: 'trayTrolley', next: 0.08, least: 90 },
    { thing: 'roundBin', against: 'left', along: 0.6, off: 0.08 },
    { thing: 'wheeledBin', next: 0.08, least: 40 },
    { thing: 'mopBucket', against: 'left', along: 0.95, off: 0.1 },
    { thing: 'panRail', against: 'back', along: 0.2, off: 0, up: 1.75, flat: true },
    { thing: 'ladleRail', against: 'right', along: 0.8, off: 0, up: 1.7, flat: true },
    { thing: 'apronHooks', against: 'right', along: 0.97, off: 0, up: 1.65, flat: true, least: 40 },
    { thing: 'extinguisher', against: 'left', along: 0.8, off: 0, up: 0.85, flat: true },
    { thing: 'noticeBoard', against: 'left', along: 0.45, off: 0, up: 1.1, flat: true, told: { wide: 1.2, high: 0.9 } },
    { thing: 'floorDrain', along: [0.5, 0.2], rows: [2, 1], beside: 3, flat: true, told: { long: 2 } },
    { thing: 'wetFloorSign', along: [0.3, 0.3], yaw: 0.5 },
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
    { thing: 'wallScreen', against: 'back', anyway: true, along: 0.5, off: 0, up: 1.45 },
    { thing: 'glassCabinet', against: 'left', along: 0.1 },
    { thing: 'shellChair', against: 'right', along: 0.1, off: 0.08 },
    { thing: 'shellChair', against: 'right', along: 0.9, off: 0.08 },
  ],
  electronicsLab: [
    {
      thing: 'steelTable',
      along: [0.55, 0.44],
      rows: [5, 4],
      beside: 0.3,
      aisle: 1.15,
      seats: 'highStool',
      sides: 1,
      askew: 0.4,
      bears: [
        ['oscilloscope', -0.6, -0.45],
        ['powerSupply', 0.1, -0.5],
        ['laptop', 0.62, 0, undefined, 0.6],
        ['tryingBoard', -0.1, 0.35],
        ['circuitBoard', -0.55, 0.45, undefined, 0.5],
      ],
      left: { many: 1, of: [['papers'], ['cup'], ['circuitBoard', { chips: 9, wires: 0, color: 0x24486b }], ['openBook']] },
      down: {
        many: 0.3,
        of: [
          ['dayPack', { color: 0x2d3a4a }],
          ['dayPack', { color: 0x5a3030 }],
        ],
      },
    },
    { thing: 'whiteboard', against: 'back', anyway: true, along: 0.5, off: 0, up: 0.9, once: true },
    // where they solder: along the wall behind them, each with a lens, its own fumes and small drawers of what goes on a board
    {
      thing: 'steelTable',
      along: [0.55, 0.9],
      rows: [4, 1],
      beside: 0.3,
      least: 40,
      seats: 'highStool',
      sides: 1,
      askew: 0.4,
      bears: [
        ['solderStation', -0.62, -0.4],
        ['smallDrawers', 0.62, -0.5],
        ['magnifierLamp', 0, -0.45],
        ['circuitBoard', 0, 0.35],
      ],
    },
    { thing: 'equipmentRack', against: 'back', along: 0.06 },
    { thing: 'steelShelves', against: 'back', along: 0.95 },
    { thing: 'equipmentRack', against: 'back', along: 0.14, least: 60 },
    { thing: 'noticeBoard', against: 'right', along: 0.3, off: 0, up: 0.95, least: 55 },
    { thing: 'lockers', against: 'right', along: 0.6, least: 55 },
    { thing: 'lockers', next: 0.01, least: 55 },
    { thing: 'filingCabinet', against: 'right', along: 0.82, least: 70 },
    { thing: 'stockedShelves', against: 'left', along: 0.3, least: 40 },
    { thing: 'steelShelves', against: 'left', along: 0.05, least: 40 },
    { thing: 'workBench', against: 'left', along: 0.65, least: 55, bears: [['wheeledRobot', -0.45, 0], ['multicopter', 0.4, 0], ['smallDrawers', 0, -0.6]] }, // prettier-ignore
    { thing: 'fuseBox', against: 'front', along: 0.95, off: 0, up: 1.3 },
    { thing: 'extinguisher', against: 'front', along: 0.88, off: 0, up: 0.45 },
  ],
  machineShop: [
    { thing: 'turningLathe', along: [0.36, 0.46], rows: [2, 2], beside: 1.1, aisle: 1.3 },
    { thing: 'uprightMill', against: 'right', along: 0.3, off: 0.15 },
    { thing: 'uprightMill', against: 'right', along: 0.62, off: 0.15, least: 60, told: { raised: 0.2 } },
    { thing: 'columnDrill', against: 'back', along: 0.06, off: 0.1 },
    { thing: 'bandSaw', against: 'back', along: 0.2, off: 0.1 },
    { thing: 'postGrinder', against: 'back', along: 0.32, off: 0.1 },
    { thing: 'viceBench', against: 'back', along: 0.55 },
    { thing: 'viceBench', against: 'back', along: 0.76, least: 50 },
    { thing: 'steelTable', along: [0.72, 0.5], least: 60, yaw: Math.PI / 2, bears: [['circuitBoard', -0.5, 0.1], ['papers', 0.2, 0.2], ['cup', 0.7, -0.4]] }, // prettier-ignore
    { thing: 'stockedShelves', against: 'left', along: 0.25 },
    { thing: 'steelShelves', against: 'left', along: 0.6, least: 40 },
    { thing: 'smallDrawers', against: 'left', along: 0.85, off: 0, up: 1.1, told: { wide: 0.7, high: 0.6 } },
    // chips and swarf, bar stock, what they are shown by the wall of how to stay whole
    { thing: 'roundBin', against: 'left', along: 0.45, off: 0.05 },
    { thing: 'roundBin', next: 0.08 },
    { thing: 'mopBucket', against: 'left', along: 0.9, off: 0.1 },
    { thing: 'pallet', along: [0.12, 0.12], yaw: 0.1, least: 60 },
    { thing: 'crate', along: [0.3, 0.14], yaw: -0.2, least: 60 },
    { thing: 'trolley', along: [0.55, 0.16], yaw: 0.5, least: 60 },
    { thing: 'wallSheet', against: 'right', along: 0.1, off: 0, up: 1.2 },
    { thing: 'wallSheet', next: 0.12, off: 0, up: 1.2 },
    { thing: 'wallSheet', against: 'left', along: 0.75, off: 0, up: 1.2 },
    { thing: 'apronHooks', against: 'front', along: 0.2, off: 0, up: 1.5 },
    { thing: 'extinguisher', against: 'front', along: 0.05, off: 0, up: 0.45 },
    { thing: 'firstAidCase', against: 'front', along: 0.95, off: 0, up: 1.4 },
    { thing: 'fuseBox', against: 'front', along: 0.85, off: 0, up: 1.3 },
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
    { thing: 'stockedShelves', against: 'right', along: 0.3 },
    { thing: 'equipmentRack', against: 'left', along: 0.22, least: 30 },
    { thing: 'roundSpeaker', against: 'back', along: 0.3, off: 0, up: 1.9, flat: true },
    { thing: 'roundSpeaker', against: 'back', along: 0.6, off: 0, up: 1.9, flat: true },
    { thing: 'softLight', against: 'back', along: 0.95, off: 0.1, least: 30 },
    { thing: 'tubChair', against: 'right', along: 0.7, least: 30 },
    { thing: 'tubChair', against: 'right', along: 0.85, least: 30 },
    { thing: 'layMat', along: [0.45, 0.42], told: { colors: [0x4a3436], wide: 2.6, deep: 2 }, least: 30 },
    // boards of felt on the walls, for the echo
    ...['left', 'right', 'back'].map(against => ({
      ...{ against, every: 1.3, flat: true, off: 0, up: 1.3 },
      of: [{ thing: 'framedPicture', told: { shows: 'fields', wide: 0.6, high: 0.6, broad: 0, mount: 0 } }],
    })),
    { thing: 'exitSign', against: 'front', along: 0.05, off: 0.01, up: 2.2 },
  ],
  washroom: [
    { thing: 'cubicles', against: ['back', 'left', 'right', 'front'], along: 0.5, off: 0, told: { across: 2 }, needed: true },
    { thing: 'cubicles', next: 0.05, least: 18, told: { across: 1, ajar: 0 } },
    { thing: 'cubicles', next: 0.05, least: 34, told: { across: 2, ajar: 0.4 } },
    { thing: 'washbasins', against: ['left', 'right', 'back', 'front'], along: 0.05, off: 0, told: { basins: 2 }, needed: true },
    { thing: 'handDryer', against: 'front', along: 0.98, off: 0, up: 1.1, flat: true, told: { up: 0 } },
    { thing: 'towelBox', against: 'right', along: 0.5, off: 0, up: 1.15, flat: true, told: { up: 0 } },
    { thing: 'washbasins', against: ['right', 'left'], along: 0.95, off: 0, least: 20, told: { basins: 2 } },
    { thing: 'basket', against: 'right', along: 0.3 },
    // a large one has what is needed to keep it clean, and somewhere to put a coat and a bag down
    { thing: 'changingBench', along: [0.5, 0.72], least: 34, told: { pegs: 0 }, down: { many: 0.6, of: [['dayPack'], ['clothBag']] } },
    { thing: 'wheeledBin', against: 'front', along: 0.03, least: 24 },
    { thing: 'mopBucket', against: 'front', along: 0.12, least: 24 },
    { thing: 'wetFloorSign', against: 'front', along: 0.2, off: 0.15, least: 34 },
    { thing: 'wallMirror', against: 'left', along: 0.8, off: 0, up: 0.4, flat: true, told: { wide: 0.8, panes: 1, high: 1.7 }, least: 30 },
    { thing: 'handDryer', against: 'left', along: 0.45, off: 0, up: 1.1, flat: true, told: { up: 0 }, least: 30 },
    { thing: 'pegRail', against: 'front', along: 0.7, off: 0, up: 1.6, flat: true, least: 24 },
    { thing: 'pottedPlant', against: 'back', along: 0.98, off: 0.1, told: { wide: 0.35 }, least: 34 },
    { thing: 'wallSheet', against: 'front', along: 0.4, off: 0, up: 1.2, flat: true, least: 24 },
  ],
};
