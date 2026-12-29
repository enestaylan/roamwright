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

const hung = (shows, wide, high, told = {}) => ({
    thing: 'framedPicture',
    off: 0,
    up: 1.62 - high / 2,
    told: { shows, wide, high, ...told },
  }),
  SHEET = { broad: 0, mount: 0 }; // pinned to the wall as it is, with no frame
// Work that hangs to be spoken of, sheet beside sheet, no two alike.
const PINNED = [
    hung('plan', 0.84, 0.6, SHEET),
    hung('sketch', 0.6, 0.84, SHEET),
    hung('plan', 0.84, 1.18, SHEET),
    hung('land', 0.42, 0.3, SHEET),
    hung('plan', 0.6, 0.84, SHEET),
    hung('poster', 0.7, 1, SHEET),
  ],
  PAINTED = [
    hung('fields', 0.9, 1.1, { broad: 0.02, mount: 0 }),
    hung('land', 0.8, 0.6, { broad: 0.02, mount: 0 }),
    hung('fields', 0.5, 0.5, { broad: 0.02, mount: 0 }),
    hung('sketch', 0.42, 0.6, SHEET),
  ];

/**
 * What stands in each such room and where, what matters most first; `ROOM_USES` has them all, and a world changes a copy.
 *
 * @type {Object<string, import('./room-uses.js').Placed[]>}
 */
export const GATHERING_USES = {
  // each at a board of their own, looking to the wall where work is hung and spoken of
  // a passage people wait in: things in turn along both its walls, none before a door
  studyCorridor: [
    { thing: 'sortingBins', against: 'back', along: 0.1 },
    {
      ...{ against: 'long', every: 1.9 },
      of: [
        { thing: 'noticeBoard', off: 0, up: 0.9 },
        { thing: 'paddedBench' },
        { thing: 'framedPicture', off: 0, up: 1.45, told: { shows: 'poster', wide: 0.7, high: 1 } },
        { thing: 'radiator', off: 0.02 },
        { thing: 'lockers' },
        { thing: 'framedPicture', off: 0, up: 1.45, told: { shows: 'fields', wide: 0.9, high: 0.9 } },
        { thing: 'framedPicture', off: 0, up: 1.45, told: { shows: 'plan', wide: 0.84, high: 0.6 } },
      ],
    },
    { thing: 'extinguisher', against: 'left', along: 0.4, off: 0, up: 0.45 },
    { thing: 'wallClock', against: 'right', along: 0.55, off: 0, up: 2.4, flat: true },
  ],
  drawingStudio: [
    {
      ...{ thing: 'draftingTable', along: [0.5, 0.62], rows: [6, 5], beside: 0.5, aisle: 0.95, way: 0.9 },
      ...{ seats: 'highStool', sides: 1, many: 1, askew: 0.9, strewn: 0.35, fewer: 0.12 },
      down: { many: 0.3, of: [['dayPack'], ['clothBag'], ['dayPack', { color: 0x2f4a6a }], ['waterBottle']] },
    },
    { thing: 'noticeBoard', against: 'back', along: 0.5, off: 0, up: 0.9 },
    { thing: 'stockedShelves', against: 'back', along: 0.02 },
    { thing: 'scrollRack', against: 'back', along: 0.98 },
    { thing: 'easelWithCanvas', against: 'right', along: 0.05, least: 45 },
    ...['left', 'right'].map(against => ({ against, every: 1.05, of: PINNED })),
  ],
  paintingStudio: [
    {
      ...{ thing: 'easelWithCanvas', along: [0.5, 0.55], rows: [5, 4], beside: 1, aisle: 1.3, way: 0.9, strewn: 1 },
      down: { many: 0.5, of: [['stool'], ['waterBottle'], ['clothBag'], ['stool'], ['dayPack']] },
    },
    { thing: 'plinth', along: [0.5, 0.08] },
    { thing: 'stockedShelves', against: 'left', along: 0.05 },
    { thing: 'tapRow', against: 'right', along: 0.05, least: 40 },
    { thing: 'stockedShelves', against: 'left', along: 0.8 },
    ...['back', 'left', 'right'].map(against => ({ against, every: 1.3, of: PAINTED })),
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
    ...[0.5, 0.34, 0.66, 0.18, 0.82, 0.02, 0.98].map(along => ({ thing: 'runningBelt', against: 'back', along, off: 0.3 })),
    { thing: 'weightRack', against: 'left', along: 0.62 },
    { thing: 'pullTower', against: 'right', along: 0.42 },
    { thing: 'pullTower', against: 'right', along: 0.6, told: { seat: 0, bar: 0.5, hangs: 1.1 }, least: 60 },
    { thing: 'pullTower', against: 'right', along: 0.78, least: 90 },
    { thing: 'pedalBike', along: [0.5, 0.27], rows: [6, 1], beside: 0.45, least: 60 },
    {
      thing: 'pressBench',
      along: [0.5, 0.71],
      rows: [4, 4],
      beside: 0.5,
      aisle: 1.1,
      down: { many: 0.5, of: [['waterBottle'], ['sportsBag']] },
    },
    ...[0.28, 0.72].map(across => ({ thing: 'pressBench', along: [across, 0.72] })), // beside the way in, where the rows found no room
    { thing: 'weightRack', against: 'left', along: 0.86, least: 60 },
    { thing: 'wallBars', against: 'right', along: 0.98, off: 0.02 },
    { thing: 'matPile', against: 'left', along: 0.99, off: 0.05 },
    { thing: 'wallMirror', against: 'left', along: 0.7, off: 0, up: 0.35, flat: true, told: { wide: 5, panes: 5, high: 1.9 }, least: 60 },
    { thing: 'wallClock', against: 'front', along: 0.4, up: 2.5, off: 0, flat: true },
    { thing: 'extinguisher', against: 'front', along: 0.03, off: 0, up: 0.45 },
  ],
  exerciseStudio: [
    { thing: 'matPile', against: 'right', along: 0.04 },
    { thing: 'wallMirror', against: 'left', along: 0.5, off: 0, up: 0.3, flat: true, told: { wide: 6, panes: 6 } },
    { thing: 'matPile', against: 'right', along: 0.2, told: { many: 11, colors: [0x5a3f7a, 0x2f7a78] } },
    {
      thing: 'ballRack',
      against: 'right',
      along: 0.42,
      told: { ball: 0.6, across: 3, down: 2, wheels: false, balls: [0x4f7fa8, 0xa84f6a, 0x5d9a6a] },
    },
    { thing: 'wallBars', against: 'back', along: 0.5 },
    {
      ...{ thing: 'layMat', along: [0.42, 0.55], rows: [6, 4], beside: 0.75, aisle: 0.6, strewn: 0.45 },
      down: { many: 0.45, of: [['waterBottle'], ['foldedCloth'], ['dayPack'], ['clothBag']] },
    },
    { thing: 'paddedBench', against: 'right', along: 0.8 },
    { thing: 'pottedPlant', against: 'front', along: 0.02 },
    { thing: 'wallClock', against: 'front', along: 0.7, up: 2.5, off: 0, flat: true },
  ],
  // the room of a school's societies: each with its shelf and its board, tables one sits at together, a corner with a rug
  clubRoom: [
    ...[0.04, 0.28].map(along => ({ thing: 'stockedShelves', against: 'back', along })),
    { thing: 'bookcase', against: 'back', along: 0.16 },
    { thing: 'paddedBench', against: 'back', along: 0.92, least: 50 },
    {
      thing: 'footTable',
      against: 'back',
      along: 0.9,
      off: 1.25,
      told: { high: 0.45, wide: 0.9 },
      seats: 'tubChair',
      sides: 1,
      askew: 0.6,
      least: 50,
    },
    { thing: 'tableTennis', along: [0.24, 0.3], least: 80 },
    {
      ...{ thing: 'trestleTable', along: [0.45, 0.72], rows: [4, 3], beside: 0.7, aisle: 1.1, seats: 'shellChair', sides: 2 },
      ...{ askew: 0.8, strewn: 0.5, joined: 0.4, fewer: 0.2, least: 40 },
      left: { many: 1.3, of: [['laptop'], ['openBook'], ['papers'], ['paperCup'], ['teaGlass']] },
      down: { many: 0.25, of: [['dayPack'], ['clothBag'], ['dayPack', { color: 0x23252a }]] },
    },
    { thing: 'lockers', against: 'right', along: 0.6 },
    { thing: 'standingBoard', against: 'left', along: 0.8, off: 0.4 },
    ...[0.42, 0.56, 0.7].map(along => ({ thing: 'noticeBoard', against: 'back', along, off: 0, up: 0.9, flat: true })),
    ...[0.15, 0.4].map(along => ({ thing: 'noticeBoard', against: 'left', along, off: 0, up: 0.9, flat: true, least: 40 })),
    { thing: 'sortingBins', against: 'front', along: 0.04 },
    { thing: 'pottedPlant', against: 'front', along: 0.98 },
    { thing: 'wallClock', against: 'right', along: 0.2, up: 2.4, off: 0, flat: true },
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
    { thing: 'drinksCabinet', against: 'left', along: 0.1 },
    { thing: 'displayShelves', against: 'right', along: 0.4 },
    { thing: 'queueRail', against: 'front', along: 0.95, off: 0.8, least: 60 },
  ],
  readingRoom: [
    {
      thing: 'readingTable',
      along: [0.5, 0.64],
      rows: [5, 3],
      beside: 1.25,
      aisle: 2.15,
      seats: ['shellChair', { shell: { shell: 0x2b2d30, pad: 0x743137 }, frame: { color: 0x313033 } }],
      sides: 2,
      many: 3,
      askew: 0.4,
      tuck: 0.02,
      bears: [
        ['openBook', 0.54, 0.52, {}, 0.55],
        ['papers', -0.54, -0.52, {}, 0.4],
        ['book', -0.64, 0.52, {}, 0.32],
        ['laptop', 0.56, -0.52, {}, 0.3],
      ],
    },
    { thing: 'bookStack', along: [0.5, 0.22], rows: [4, 4], beside: 1.35, aisle: 1.2 },
    { thing: 'journalRack', against: 'left', along: 0.3 },
    { thing: 'bookCart', against: 'right', along: 0.65, off: 0.2 },
    { thing: 'sortingBins', against: 'front', along: 0.12 },
    { thing: 'bookStack', told: { wide: 1.8, sides: 1 }, against: 'back', every: 1.95 },
    { thing: 'noticeBoard', against: 'right', along: 0.2, off: 0, up: 1 },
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
    { thing: 'menuBoard', against: 'back', anyway: true, along: 0.5, off: 0, up: 1.9 },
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
    { thing: 'drinksCabinet', against: 'back', along: 0.02 },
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
