/**
 * Rooms where people learn a craft, train, change, look at pictures, buy, eat in passing and pray: a drawing studio, a workshop, a pottery, a room for
 * photographs, a gallery, a gym, a changing room, a shop, a bookshop, a café, a porch for shoes. Each a list as `ROOM_USES` has it, for `furnishRoom`; the front
 * wall, +z, has the door. Told less room they hold less.
 *
 * ```js
 * import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
 * import { furnishRoom } from 'roamwright/geometry/rooms/room-uses.js';
 *
 * furnishRoom(startRoom('studio', { x: 0, z: 0 }), 'drawingStudio', { wide: 14, deep: 8, doors: [[0, 4]] });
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
export const GATHERING_USES = {
  // each at a board of their own, looking to the wall where work is hung and spoken of
  drawingStudio: [
    {
      thing: 'draftingTable',
      along: [0.5, 0.62],
      rows: [6, 5],
      beside: 0.5,
      aisle: 0.95,
      seats: 'highStool',
      sides: 1,
      many: 1,
    },
    { thing: 'noticeBoard', against: 'back', along: 0.5, off: 0, up: 0.9 },
    { thing: 'framedPicture', against: 'left', along: 0.3, off: 0, up: 1.55 },
    { thing: 'framedPicture', against: 'left', along: 0.6, off: 0, up: 1.55 },
    { thing: 'framedPicture', against: 'right', along: 0.4, off: 0, up: 1.55 },
    { thing: 'stockedShelves', against: 'back', along: 0.02 },
    { thing: 'scrollRack', against: 'back', along: 0.98 },
    { thing: 'easelWithCanvas', against: 'right', along: 0.05, least: 45 },
  ],
  paintingStudio: [
    { thing: 'easelWithCanvas', along: [0.5, 0.55], rows: [5, 4], beside: 1, aisle: 1.3 },
    { thing: 'plinth', along: [0.5, 0.08] },
    { thing: 'stockedShelves', against: 'left', along: 0.05 },
    { thing: 'tapRow', against: 'right', along: 0.05, least: 40 },
    { thing: 'framedPicture', against: 'back', along: 0.2, off: 0, up: 1.55 },
    { thing: 'framedPicture', against: 'back', along: 0.8, off: 0, up: 1.55 },
    { thing: 'openShelves', against: 'left', along: 0.8 },
  ],
  workshop: [
    {
      thing: 'workBench',
      along: [0.5, 0.55],
      rows: [4, 3],
      beside: 1.1,
      aisle: 1.3,
      bears: [
        ['reagentBottle', -0.6, -0.4],
        ['papers', 0.3, 0.1],
        ['cup', 0.75, -0.3],
      ],
    },
    { thing: 'bandSaw', against: 'back', along: 0.08 },
    { thing: 'columnDrill', against: 'back', along: 0.3, off: 0.1 },
    { thing: 'viceBench', against: 'back', along: 0.75 },
    { thing: 'stockedShelves', against: 'left', along: 0.2 },
    { thing: 'extinguisher', against: 'front', along: 0.04, off: 0, up: 0.45 },
    { thing: 'stockedShelves', against: 'right', along: 0.2, least: 45 },
    { thing: 'firstAidCase', against: 'front', along: 0.96, off: 0, up: 1.4 },
  ],
  pottery: [
    { thing: 'kiln', against: 'back', along: 0.06, off: 0.25 },
    { thing: 'topKiln', against: 'back', along: 0.3, off: 0.25, least: 45 },
    { thing: 'throwingWheel', along: [0.5, 0.35], rows: [6, 1], beside: 0.9, seats: 'stool', sides: 1 },
    {
      thing: 'workBench',
      along: [0.5, 0.8],
      rows: [4, 1],
      beside: 0.9,
      bears: [
        ['bowl', -0.7, 0.1],
        ['jug', -0.35, -0.2],
        ['basin', 0.15, 0.1],
        ['jar', 0.7, 0],
      ],
    },
    { thing: 'throwingWheel', along: [0.5, 0.58], rows: [6, 1], beside: 0.9, least: 60, seats: 'stool', sides: 1 },
    { thing: 'pantry', against: 'left', along: 0.6 },
    { thing: 'stockedShelves', against: 'right', along: 0.6 },
    { thing: 'tapRow', against: 'back', along: 0.9 },
  ],
  photoStudio: [
    { thing: 'backdrop', against: 'back', along: 0.5, off: 0.1, flat: true },
    { thing: 'softLight', along: [0.2, 0.45], yaw: 2.5 },
    { thing: 'softLight', along: [0.8, 0.45], yaw: -2.5 },
    { thing: 'stool', along: [0.5, 0.42] },
    { thing: 'officeDesk', against: 'left', along: 0.95, seats: 'swivelChair', sides: 1, many: 1, bears: [['monitor', 0, -0.3]] },
    { thing: 'stockedShelves', against: 'right', along: 0.95 },
  ],
  gallery: [
    { thing: 'hungScreen', along: [0.5, 0.45], rows: [2, 2], beside: 2.4, aisle: 2.6 },
    { thing: 'glassCase', along: [0.2, 0.75], least: 50 },
    { thing: 'plinth', along: [0.8, 0.8] },
    { thing: 'plinth', along: [0.15, 0.15] },
    ...[0.12, 0.38, 0.62, 0.88].map(along => ({ thing: 'framedPicture', against: 'back', along, off: 0, up: 1.55 })),
    ...[0.25, 0.75].flatMap(along => ['left', 'right'].map(against => ({ thing: 'framedPicture', against, along, off: 0, up: 1.55 }))),
    { thing: 'paddedBench', along: [0.5, 0.95], yaw: Math.PI, least: 60 },
  ],
  gym: [
    ...[0.5, 0.3, 0.7, 0.1, 0.9].map(along => ({ thing: 'runningBelt', against: 'back', along, off: 0.3 })),
    { thing: 'pressBench', along: [0.5, 0.71], rows: [4, 3], beside: 0.9, aisle: 2 },
    { thing: 'tableTennis', along: [0.5, 0.98], least: 150 },
    { thing: 'weightRack', against: 'left', along: 0.2, least: 60 },
    { thing: 'weightRack', against: 'left', along: 0.6 },
    { thing: 'wallBars', against: 'right', along: 0.6, off: 0.02 },
    { thing: 'extinguisher', against: 'front', along: 0.03, off: 0, up: 0.45 },
  ],
  changingRoom: [
    { thing: 'showerRow', against: 'back', along: 0.15 },
    { thing: 'lockers', against: 'left', along: 0.5 },
    { thing: 'lockers', against: 'right', along: 0.5 },
    {
      thing: 'changingBench',
      along: [0.5, 0.5],
      rows: [1, 3],
      aisle: 1.3,
      down: { many: 0.8, of: [['sportsBag'], ['sportsBag', { color: 0x7a2f33 }], ['dayPack']] },
    },
    { thing: 'lockers', against: 'back', along: 0.95 },
    { thing: 'tapRow', against: 'back', along: 0.7, least: 36 },
    { thing: 'sortingBins', against: 'front', along: 0.04, least: 30 },
  ],
  shop: [
    { thing: 'shopCounter', against: 'front', along: 0.12, off: 0.9 },
    { thing: 'displayShelves', along: [0.5, 0.45], rows: [4, 4], beside: 1.2, aisle: 1.4 },
    ...[0.1, 0.5, 0.9].map(along => ({ thing: 'displayShelves', against: 'back', along })),
    { thing: 'glassRefrigerator', against: 'left', along: 0.1 },
    { thing: 'displayShelves', against: 'right', along: 0.4 },
    { thing: 'queueRail', against: 'front', along: 0.95, off: 0.8, least: 60 },
  ],
  bookshop: [
    { thing: 'shopCounter', against: 'front', along: 0.12, off: 0.9 },
    { thing: 'bookDisplay', along: [0.5, 0.45], rows: [4, 4], beside: 1.2, aisle: 1.4 },
    ...[0.08, 0.36, 0.64, 0.92].map(along => ({ thing: 'bookcase', against: 'back', along })),
    { thing: 'bookcase', against: 'left', along: 0.2 },
    { thing: 'bookcase', against: 'right', along: 0.2 },
    { thing: 'displayShelves', against: 'right', along: 0.7 },
  ],
  cafe: [
    { thing: 'cakeCounter', against: 'back', along: 0.3, off: 1.1 },
    { thing: 'coffeeCounter', against: 'back', along: 0.65, off: 1.1 },
    { thing: 'menuBoard', against: 'back', along: 0.5, off: 0, up: 1.9 },
    {
      thing: 'footTable',
      along: [0.5, 0.75],
      rows: [6, 4],
      beside: 1.4,
      aisle: 1.5,
      seats: 'tubChair',
      sides: 2,
      bears: [
        ['cup', -0.4, 0.3],
        ['cup', 0.4, -0.3],
      ],
    },
    { thing: 'sortingBins', against: 'right', along: 0.98 },
    { thing: 'glassRefrigerator', against: 'back', along: 0.02 },
    { thing: 'paddedBench', against: 'left', along: 0.8, least: 60 },
  ],
  shoePorch: [
    { thing: 'shoeRack', against: 'left', along: 0.5 },
    { thing: 'shoeRack', against: 'right', along: 0.5 },
    { thing: 'bench', against: 'back', along: 0.15 },
    { thing: 'bench', against: 'back', along: 0.85, least: 12 },
    { thing: 'shoeRack', against: 'back', along: 0.5, least: 24 },
    { thing: 'bench', against: 'back', along: 0.35, least: 30 },
    { thing: 'bench', against: 'back', along: 0.65, least: 30 },
    { thing: 'shoeRack', against: 'front', along: 0.35, least: 30 },
    { thing: 'noticeBoard', against: 'front', along: 0.05, off: 0, up: 0.9 },
    { thing: 'wallPegs', against: 'right', along: 0.5, off: 0, up: 1.5, flat: true },
  ],
};
