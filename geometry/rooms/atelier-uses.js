/**
 * Rooms where things are drawn, painted, built, thrown, printed, woven, sewn and photographed: the studios and workshops of a school of art, design and architecture. Each a list as
 * `ROOM_USES` has it, for `furnishRoom`; the front wall, +z, has the door. Told less room they hold less.
 *
 * ```js
 * import { ATELIER_USES } from 'roamwright/geometry/rooms/atelier-uses.js';
 * import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
 * import { furnishRoom } from 'roamwright/geometry/rooms/room-uses.js';
 *
 * furnishRoom(startRoom('studio', { x: 0, z: 0 }), 'drawingStudio', { wide: 14, deep: 8, doors: [[0, 4]] });
 * Object.keys(ATELIER_USES).forEach((use, i) => furnishRoom(startRoom(use, { x: 20 * i, z: 20 }), use, { wide: 10, deep: 8, doors: [[0, 4]] })); // one of each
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
  SHEET = { broad: 0, mount: 0 }, // pinned to the wall as it is, with no frame
  CANVAS = { broad: 0.02, mount: 0 };

// Work that hangs to be spoken of: whole walls of it, a large sheet by itself between them.
const PINNED = [{ thing: 'pinUpWall', off: 0, up: 0.85 }, hung('plan', 0.84, 1.18, SHEET), { thing: 'pinUpWall', off: 0, up: 0.85, told: { wide: 1.6 } }, hung('sketch', 0.6, 0.84, SHEET), hung('poster', 0.7, 1, SHEET)], // prettier-ignore
  PAINTED = [
    hung('fields', 0.9, 1.1, CANVAS),
    hung(['land', 'stillLife'], 0.8, 0.6, CANVAS),
    hung('fields', 0.5, 0.5, CANVAS),
    hung(['sketch', 'figure'], 0.42, 0.6, SHEET),
    hung(['land', 'stillLife', 'fields'], 1.1, 0.8, CANVAS),
  ],
  // what somebody at work has beside them, and leaves when they go
  MADE = [['modelInMaking'], ['cuttingMat'], ['pencilPot'], ['paperCup'], ['cardModel'], ['papers'], ['clayTools']],
  OLD_MACHINE = { body: 0x2f3034 },
  BAGS = [['dayPack'], ['clothBag'], ['dayPack', { color: 0x2f4a6a }], ['waterBottle']];

// Coats and aprons by the door, and what every shop must have.
const APRONS = { thing: 'apronHooks', against: 'front', along: 0.08, off: 0, up: 1.6, flat: true },
  SAFETY = [
    { thing: 'extinguisher', against: 'front', along: 0.04, off: 0, up: 0.45 },
    { thing: 'firstAidCase', against: 'front', along: 0.96, off: 0, up: 1.4 },
  ],
  CLOCK = { thing: 'wallClock', against: 'front', along: 0.5, off: 0, up: 2.35, flat: true },
  shelves = (against, along, more) => ({ thing: 'stockedShelves', against, along, ...more });

/**
 * What stands in each such room and where, what matters most first; `ROOM_USES` has them all, and a world changes a copy.
 *
 * @type {Object<string, import('./room-uses.js').Placed[]>}
 */
export const ATELIER_USES = {
  // each at a board of their own, looking to the wall where work is hung and spoken of; models are built at the back
  drawingStudio: [
    {
      ...{ thing: 'drawingPlace', along: [0.5, 0.62], rows: [6, 5], beside: 0.36, aisle: 0.95, way: 0.9 },
      ...{ seats: 'highStool', sides: 1, many: 1, askew: 0.9, strewn: 0.35, fewer: 0.12 },
      down: { many: 0.35, of: BAGS },
    },
    { thing: 'planChest', against: 'back', along: 0.3, bears: [['cardModel', -0.4, 0], ['pencilPot', 0.6, -0.3], ['papers', 0.35, 0.3]] }, // prettier-ignore
    {
      ...{ thing: 'workBench', against: 'back', along: 0.68, told: { wide: 1.9 } },
      bears: [['modelInMaking', -0.5, 0], ['cardModel', 0.55, -0.1, { shows: 'quarter' }], ['pencilPot', 0.1, -0.6]], // prettier-ignore
      least: 50,
    },
    shelves('back', 0.02),
    { thing: 'scrollRack', against: 'back', along: 0.98 },
    { thing: 'widePrinter', against: 'right', along: 0.02, least: 75 },
    { thing: 'easelWithCanvas', against: 'right', along: 0.05, least: 45 },
    { thing: 'sortingBins', against: 'front', along: 0.98 },
    ...['back', 'left', 'right'].map(against => ({ against, every: 2, of: PINNED })),
    CLOCK,
  ],
  // The jury sits facing the line of screens. Leave the presenter room to walk past the models between them.
  critiqueStudio: [
    {
      thing: 'hungScreen',
      along: [0.5, 0.18],
      rows: [3, 1],
      beside: 0.85,
      told: { leaves: 2, before: { shows: 'plan' }, behind: { shows: 'sketch' } },
    },
    {
      thing: 'tubeTable',
      told: { wide: 1.6, deep: 0.75 },
      along: [0.5, 0.58],
      rows: [3, 1],
      beside: 0.18,
      seats: 'shellChair',
      sides: 1,
      many: 2,
      askew: 0.6,
      left: { many: 1.8, of: [['papers'], ['pencilPot'], ['paperCup'], ['book']] },
      down: { many: 0.4, of: BAGS },
    },
    { thing: 'modelOnPlinth', along: [0.5, 0.36], rows: [3, 1], beside: 1.8, least: 50 },
    { thing: 'shellChair', along: [0.5, 0.84], rows: [9, 2], yaw: Math.PI, beside: 0.22, aisle: 0.55, way: 1, askew: 0.75, least: 75 },
    ...[0.14, 0.86].map(u => ({ thing: 'modelOnPlinth', along: [u, 0.48] })),
    {
      thing: 'planChest',
      against: 'left',
      along: 0.25,
      bears: [
        ['cardModel', -0.3, 0],
        ['papers', 0.55, 0],
      ],
    },
    { thing: 'scrollRack', against: 'right', along: 0.12 },
    ...['back', 'left', 'right', 'front'].map(against => ({ against, every: 2.1, of: PINNED })),
    CLOCK,
  ],
  paintingStudio: [
    {
      ...{ thing: 'easelWithCanvas', along: [0.5, 0.55], rows: [5, 4], beside: 1, aisle: 1.3, way: 0.9, strewn: 1 },
      down: { many: 0.8, of: [['stool'], ['waterBottle'], ['paintKit'], ['stool'], ['brushPot'], ['dayPack'], ['bucket']] },
    },
    { thing: 'castOnPlinth', along: [0.5, 0.08] },
    { thing: 'trolley', along: [0.24, 0.12], bears: [['brushPot', -0.4, 0], ['paintKit', 0.3, 0]] }, // prettier-ignore
    { thing: 'workBench', against: 'left', along: 0.4, bears: [['paintKit', -0.6, 0.1], ['brushPot', -0.1, -0.4], ['brushPot', 0.15, -0.5], ['reagentBottle', 0.4, -0.4], ['droppedCloth', 0.7, 0.2]] }, // prettier-ignore
    shelves('left', 0.05),
    { thing: 'tapRow', against: 'right', along: 0.05, least: 40 },
    { thing: 'dryingRack', against: 'right', along: 0.9, least: 45 },
    shelves('left', 0.85),
    APRONS,
    ...['back', 'left', 'right'].map(against => ({ against, every: 1.3, of: PAINTED })),
  ],
  // casts to draw after, stands to model at, clay under wet cloths
  sculptureStudio: [
    ...[0.12, 0.34, 0.56, 0.78].map(along => ({ thing: 'castOnPlinth', against: 'back', along, off: 0.25 })),
    {
      ...{ thing: 'highTable', along: [0.5, 0.52], rows: [5, 3], beside: 1.1, aisle: 1.3, way: 0.9, strewn: 0.8, told: { wide: 0.5 } },
      bears: [['plasterHead', 0, 0]], // prettier-ignore
      laid: 0.6,
      left: { many: 1, of: [['clayTools'], ['plasterHand'], ['foldedCloth'], ['plasterSolids']] },
      down: { many: 0.5, of: [['stool'], ['bucket'], ['dayPack'], ['stool']] },
    },
    { thing: 'workBench', against: 'left', along: 0.4, told: { wide: 2.2 }, bears: [['clayTools', -0.75, -0.4], ['plasterHand', -0.4, 0], ['basin', 0, 0.1], ['plasterSolids', 0.6, 0]] }, // prettier-ignore
    { thing: 'toolBoard', against: 'left', along: 0.4, off: 0, up: 1.15, flat: true },
    shelves('right', 0.3),
    { thing: 'openShelves', against: 'right', along: 0.6, bears: [['plasterHand', -0.5, 0], ['plasterHead', 0.4, 0]] }, // prettier-ignore
    { thing: 'tapRow', against: 'right', along: 0.95 },
    { thing: 'barrel', against: 'back', along: 0.98 },
    { thing: 'wheeledBin', against: 'front', along: 0.95 },
    APRONS,
    ...['back', 'left', 'right'].map(against => ({ against, every: 1.6, of: [hung('sketch', 0.6, 0.84, SHEET), hung('sketch', 0.42, 0.6, SHEET), hung('land', 0.42, 0.3, SHEET)] })), // prettier-ignore
  ],
  workshop: [
    {
      ...{ thing: 'workBench', along: [0.5, 0.55], rows: [4, 3], beside: 1.1, aisle: 1.3, strewn: 0.15 },
      bears: [['reagentBottle', -0.6, -0.4, {}, 0.6], ['papers', 0.3, 0.1, {}, 0.6], ['paperCup', 0.75, -0.3, {}, 0.5]], // prettier-ignore
      left: { many: 2, of: MADE },
      down: { many: 0.6, of: [['stool'], ['bucket'], ['dayPack'], ['stool']] },
    },
    { thing: 'bandSaw', against: 'back', along: 0.08 },
    { thing: 'columnDrill', against: 'back', along: 0.3, off: 0.1 },
    { thing: 'viceBench', against: 'back', along: 0.75 },
    { thing: 'laserCutter', against: 'right', along: 0.55, least: 40 },
    { thing: 'toolBoard', against: 'back', along: 0.75, off: 0, up: 1.05, flat: true, told: { wide: 2.4 } },
    { thing: 'toolBoard', against: 'left', along: 0.6, off: 0, up: 1.05, flat: true },
    { thing: 'workBench', against: 'left', along: 0.6, bears: [['modelInMaking', -0.4, 0], ['clayTools', 0.5, -0.4]] }, // prettier-ignore
    shelves('left', 0.12),
    shelves('right', 0.12, { least: 45 }),
    { thing: 'clothRolls', against: 'left', along: 0.96, told: { cloths: [0xc9a46c, 0xe9e5da, 0xb08a5c, 0x8d7a5e] } }, // rolls of card and veneer
    { thing: 'wheeledBin', against: 'right', along: 0.95 },
    ...SAFETY,
    APRONS,
    { against: 'right', every: 2.4, of: PINNED },
    { against: 'back', every: 1.6, of: [hung('plan', 0.84, 0.6, SHEET), hung('poster', 0.5, 0.7, SHEET)] },
  ],
  // the room where models are cut and glued: machines along the walls, mats on every table
  modelShop: [
    {
      ...{ thing: 'workBench', along: [0.5, 0.58], rows: [3, 3], beside: 1, aisle: 1.3, strewn: 0.2, told: { wide: 2 } },
      ...{ seats: 'highStool', sides: 2, many: 2, askew: 1, fewer: 0.25 },
      bears: [['modelInMaking', -0.5, 0.1], ['modelInMaking', 0.45, -0.1]], // prettier-ignore
      left: { many: 2.4, of: MADE },
      down: { many: 0.3, of: BAGS },
    },
    { thing: 'laserCutter', against: 'back', along: 0.12 },
    { thing: 'laserCutter', against: 'back', along: 0.42, least: 60, told: { open: 0.1, trim: 0x2f5f9a } },
    { thing: 'widePrinter', against: 'back', along: 0.75 },
    { thing: 'planChest', against: 'left', along: 0.3, bears: [['cardModel', 0, 0, { shows: 'quarter' }]] }, // prettier-ignore
    { thing: 'clothRolls', against: 'back', along: 0.98, told: { cloths: [0xe9e5da, 0xc9a46c, 0xd8d4c8] } },
    { thing: 'toolBoard', against: 'right', along: 0.3, off: 0, up: 1.05, flat: true, told: { wide: 2.2 } },
    { thing: 'viceBench', against: 'right', along: 0.3 },
    shelves('right', 0.75),
    shelves('left', 0.8),
    { thing: 'wheeledBin', against: 'front', along: 0.93 },
    ...SAFETY,
    ...['back', 'left', 'right'].map(against => ({ against, every: 2, of: PINNED })),
  ],
  // presses, screens, inks and wet sheets on their rack
  printShop: [
    { thing: 'etchingPress', along: [0.3, 0.5], told: { wheel: 0.52 } },
    { thing: 'etchingPress', along: [0.72, 0.5], told: { wide: 0.55, bed: 1.1, metal: 0x6b2f2a }, least: 60 },
    { thing: 'screenTable', against: 'left', along: 0.75 },
    { thing: 'screenTable', against: 'left', along: 0.3, told: { ink: 0x2a4f8f, open: 0.05 }, least: 40 },
    { thing: 'dryingRack', against: 'back', along: 0.06 },
    { thing: 'dryingRack', against: 'back', along: 0.94, least: 55 },
    {
      ...{ thing: 'workBench', against: 'back', along: 0.42, told: { wide: 2.2 } },
      bears: [['reagentBottle', -0.8, -0.4], ['reagentBottle', -0.68, -0.3], ['brushPot', -0.5, -0.4], ['basin', 0.6, 0]], // prettier-ignore
      left: { many: 1.5, of: [['droppedCloth'], ['papers'], ['cuttingMat']] },
    },
    // a long one has tables down its middle, where the paper is cut and the plates are inked
    {
      ...{
        thing: 'workBench',
        along: [0.5, 0.78],
        rows: [3, 2],
        beside: 1.4,
        aisle: 1.5,
        way: 1,
        strewn: 0.2,
        least: 75,
        told: { wide: 1.9 },
      },
      left: { many: 3, of: [['papers'], ['cuttingMat'], ['brushPot'], ['reagentBottle'], ['pencilPot'], ['droppedCloth'], ['paintKit']] },
      down: { many: 1.2, of: [['highStool'], ['stool'], ['dayPack'], ['bucket']] },
    },
    { thing: 'lightTable', against: 'right', along: 0.3 },
    { thing: 'planChest', against: 'right', along: 0.62, bears: [['papers', -0.3, 0], ['cuttingMat', 0.4, 0]] }, // prettier-ignore
    { thing: 'tapRow', against: 'right', along: 0.98 },
    { thing: 'highStool', along: [0.5, 0.3], yaw: 0.7 },
    { thing: 'stool', along: [0.55, 0.78], yaw: 2 },
    APRONS,
    ...SAFETY,
    ...['back', 'left', 'right'].map(against => ({
      against,
      every: 1.15,
      of: [hung('land', 0.5, 0.7, SHEET), hung('fields', 0.5, 0.7, SHEET), hung('poster', 0.7, 1, SHEET), hung('sketch', 0.42, 0.6, SHEET)],
    })),
  ],
  // looms, a long table to cut at, machines along the window, forms with what is being made
  textileStudio: [
    { thing: 'floorLoom', against: 'back', along: 0.1, off: 0.3 },
    { thing: 'floorLoom', against: 'back', along: 0.45, off: 0.3, told: { warp: 0x8d8a80 } },
    { thing: 'floorLoom', against: 'back', along: 0.8, off: 0.3, least: 60 },
    {
      ...{ thing: 'workBench', along: [0.45, 0.68], told: { wide: 2.8, deep: 1.1, shelf: 0.3 } },
      bears: [['cuttingMat', -0.6, 0.2], ['foldedCloth', -0.1, -0.4], ['yarnCones', 0.45, -0.4], ['droppedCloth', 0.3, 0.3]], // prettier-ignore
      left: { many: 1.6, of: [['pencilPot'], ['foldedCloth'], ['paperCup'], ['papers']] },
    },
    ...[0.25, 0.5, 0.75].map((along, i) => ({
      ...{ thing: 'table', against: 'right', along, told: { wide: 1.15, deep: 0.6 }, seats: 'stool', sides: 1, many: 1, askew: 0.8 },
      bears: [['sewingMachine', -0.2, 0, i === 1 ? OLD_MACHINE : {}], ['foldedCloth', 0.72, 0]], // prettier-ignore
    })),
    { thing: 'drapedForm', along: [0.12, 0.62], yaw: 1 },
    { thing: 'tailorsForm', along: [0.17, 0.82], yaw: 1.6 },
    { thing: 'drapedForm', along: [0.82, 0.9], yaw: -2.4, told: { draped: 0x7a3a4c, long: 0.8 }, least: 55 },
    { thing: 'clothRolls', against: 'left', along: 0.3 },
    { thing: 'clothRolls', against: 'left', along: 0.12, told: { high: 1.35 }, least: 45 },
    { thing: 'openShelves', against: 'left', along: 0.75, bears: [['yarnCones', 0, 0]] }, // prettier-ignore
    { thing: 'basket', against: 'back', along: 0.28 },
    { thing: 'wallMirror', against: 'front', along: 0.8, off: 0, up: 0.3, flat: true, told: { wide: 1.6, panes: 2 } },
    ...['back', 'left', 'right'].map(against => ({
      against,
      every: 1.5,
      of: [{ thing: 'pinUpWall', off: 0, up: 0.95, told: { wide: 1.4, high: 1.2, shows: ['sketch', 'fields', 'fields'] } }, hung('sketch', 0.42, 0.6, SHEET), hung('fields', 0.6, 0.6, SHEET)], // prettier-ignore
    })),
  ],
  pottery: [
    { thing: 'kiln', against: 'back', along: 0.06, off: 0.25 },
    { thing: 'topKiln', against: 'back', along: 0.3, off: 0.25, least: 45 },
    {
      ...{ thing: 'throwingWheel', along: [0.5, 0.35], rows: [6, 1], beside: 0.9, seats: 'stool', sides: 1, strewn: 0.2 },
      down: { many: 0.5, of: [['bucket'], ['droppedCloth'], ['bucket']] },
    },
    {
      ...{ thing: 'workBench', along: [0.5, 0.8], rows: [4, 1], beside: 0.9 },
      bears: [['bowl', -0.7, 0.1], ['jug', -0.35, -0.2], ['basin', 0.15, 0.1], ['jar', 0.7, 0], ['clayTools', 0.4, -0.5]], // prettier-ignore
      left: { many: 1.5, of: [['clayTools'], ['bowl'], ['droppedCloth'], ['bottle']] },
    },
    { thing: 'throwingWheel', along: [0.5, 0.58], rows: [6, 1], beside: 0.9, least: 60, seats: 'stool', sides: 1, strewn: 0.2 },
    { thing: 'pantry', against: 'left', along: 0.6 },
    { thing: 'potShelves', against: 'left', along: 0.25 },
    shelves('right', 0.6),
    { thing: 'potShelves', against: 'right', along: 0.25, least: 45 },
    { thing: 'tapRow', against: 'back', along: 0.9 },
    { thing: 'toolBoard', against: 'back', along: 0.6, off: 0, up: 1, flat: true, told: { wide: 1.2, high: 0.8 } },
    APRONS,
    ...SAFETY,
    ...['back', 'left', 'right'].map(against => ({
      against,
      every: 1.7,
      of: [hung('sketch', 0.42, 0.6, SHEET), hung('poster', 0.5, 0.7, SHEET)],
    })),
  ],
  // enlargers in a row, trays in a row, and prints hung over the sink
  darkroom: [
    ...[0.12, 0.42, 0.72].map(along => ({
      ...{ thing: 'workBench', against: 'left', along, told: { wide: 1.6 } },
      bears: [['enlarger', -0.4, -0.1], ['papers', 0.35, 0.2], ['measuringGlass', 0.8, -0.5]], // prettier-ignore
    })),
    {
      ...{ thing: 'labBench', against: 'right', along: 0.35 },
      bears: [['basin', -0.7, 0, { color: 0xb8bcbe }], ['basin', -0.2, 0, { color: 0xa23a34 }], ['basin', 0.3, 0, { color: 0xe6e4dc }], ['reagentBottle', 0.65, -0.4], ['reagentBottle', 0.8, -0.3], ['measuringGlass', 0.72, 0.3]], // prettier-ignore
    },
    { thing: 'tapRow', against: 'right', along: 0.85 },
    { thing: 'lightTable', along: [0.5, 0.6] },
    { thing: 'dryingRack', against: 'back', along: 0.15 },
    { thing: 'stockedShelves', against: 'back', along: 0.5 },
    { thing: 'filingCabinet', against: 'back', along: 0.8 },
    { thing: 'highStool', along: [0.3, 0.3] },
    { thing: 'highStool', along: [0.32, 0.65], yaw: 1 },
    APRONS,
    ...SAFETY,
    ...['back', 'left', 'right', 'front'].map(against => ({
      ...{ against, every: 0.62 },
      of: [hung('land', 0.4, 0.3, SHEET), hung('sketch', 0.3, 0.4, SHEET), hung('land', 0.4, 0.3, SHEET), hung('fields', 0.3, 0.4, SHEET)],
    })),
  ],
  // what a school keeps for all of these: plinths and easels put away, paper in rolls, tins, screens for the next exhibition
  supplyRoom: [
    ...[0.14, 0.5, 0.86].map(along => ({ thing: 'stockedShelves', against: 'back', along })),
    { thing: 'clothRolls', against: 'left', along: 0.1, told: { cloths: [0xf1efe8, 0xe9e5da, 0xc9a46c, 0x2b2d31], high: 1.4 } },
    { thing: 'planChest', against: 'left', along: 0.6, bears: [['foldedCloth', -0.5, 0], ['cardModel', 0.3, 0]] }, // prettier-ignore
    { thing: 'displayScreen', against: 'right', along: 0.5, off: 0.1 },
    { thing: 'plinth', against: 'right', along: 0.06 },
    { thing: 'plinth', against: 'right', along: 0.16, told: { high: 0.7 }, bears: [['plasterHead', 0, 0]] }, // prettier-ignore
    { thing: 'plinth', against: 'right', along: 0.26, told: { high: 0.45, wide: 0.5 } },
    { thing: 'frameEasel', against: 'front', along: 0.06, off: 0.1 },
    { thing: 'frameEasel', against: 'front', along: 0.2, off: 0.1 },
    { thing: 'ladder', against: 'front', along: 0.94 },
    { thing: 'softLight', against: 'right', along: 0.96 },
    { thing: 'trolley', along: [0.5, 0.55], yaw: 0.4, bears: [['papers', -0.3, 0], ['reagentBottle', 0.4, 0]] }, // prettier-ignore
    { thing: 'stockedShelves', along: [0.35, 0.5], yaw: Math.PI / 2, least: 34 },
    { thing: 'bucket', against: 'front', along: 0.8 },
    { thing: 'mopBucket', against: 'front', along: 0.72, least: 20 },
    shelves('left', 0.95),
  ],
  photoStudio: [
    { thing: 'backdrop', against: 'back', along: 0.5, off: 0.1, flat: true },
    { thing: 'softLight', along: [0.2, 0.45], yaw: 2.5 },
    { thing: 'softLight', along: [0.8, 0.45], yaw: -2.5 },
    { thing: 'stool', along: [0.5, 0.42] },
    { thing: 'highStool', along: [0.55, 0.7], yaw: 3 },
    { thing: 'plinth', along: [0.36, 0.3], bears: [['plasterHead', 0, 0]] }, // prettier-ignore
    { thing: 'officeDesk', against: 'left', along: 0.95, seats: 'swivelChair', sides: 1, many: 1, bears: [['monitor', 0, -0.3], ['keyboard', 0, 0.35], ['paperCup', 0.7, 0], ['armLamp', -0.85, -0.6]] }, // prettier-ignore
    { thing: 'lightTable', against: 'left', along: 0.45 },
    { thing: 'stockedShelves', against: 'right', along: 0.5 },
    shelves('right', 0.95),
    { thing: 'softLight', against: 'right', along: 0.1, least: 45 },
    { thing: 'backdrop', against: 'front', along: 0.2, off: 0.1, flat: true, told: { paper: 0x2b2d31 }, least: 110 },
    { thing: 'tailorsForm', against: 'back', along: 0.94, off: 0.15 },
    { thing: 'stockedShelves', against: 'left', along: 0.1 },
    ...['left', 'right', 'back', 'front'].map(against => ({
      against,
      every: 1.2,
      of: [hung('land', 0.6, 0.42), hung('sketch', 0.42, 0.6), hung('fields', 0.5, 0.5)],
    })),
  ],
};
