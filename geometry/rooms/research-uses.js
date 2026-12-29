/**
 * Rooms in a research building, as lists for `furnishRoom`. A gowning room has a change of clothes and a place for shoes.
 * In the clean room, inspection takes the middle and the cabinets stand along the walls. The wet laboratory keeps the gas
 * cylinders at a wall too. In the physics laboratory a class sits at benches in rows, facing the board, with the instruments in glazed cupboards
 * along the walls. The kitchenette is for the break between shifts.
 *
 * ```js
 * import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
 * import { furnishRoom } from 'roamwright/geometry/rooms/room-uses.js';
 * import { RESEARCH, researchFittings } from 'roamwright/geometry/rooms/research-uses.js';
 *
 * const room = startRoom('inspection', { x: 0, z: 0 });
 * furnishRoom(room, 'cleanRoom', { wide: 8, deep: 6, doors: [[0, 3]] });
 * const benches = RESEARCH.wetLab.filter(row => row.thing !== 'gasBottle');
 * const style = { dressing: researchFittings({ every: 2 }) };
 * console.log(benches.length, style.dressing.length);
 * ```
 *
 * @level place
 * @need a clean room with a gowning room, a wet laboratory, a physics laboratory for a class or an office kitchenette
 * @module
 */

const cylinders = [
  { thing: 'gasBottle', against: ['back', 'left', 'right'], along: 0.08, off: 0 },
  { thing: 'gasBottle', next: 0.09, told: { color: 0x627262, high: 1.33, valve: 0xa04037, reading: 0.32 } },
];

// what is brought out for a class: boxes of instruments, behind glass in beech
const INSTRUMENTS = { color: 0xb07a3c, goods: { goods: 'boxes', colors: [0x8d979c, 0x23262b, 0xd8d3c6, 0x4f6a78, 0xb58a55], full: 0.75 } };

const inspection = {
  thing: 'steelTable',
  told: { wide: 2.2, deep: 0.95 },
  seats: 'highStool',
  sides: 1,
  many: 2,
  tuck: -0.14,
  bears: [
    ['inspectionStation', 0, 0],
    ['microscope', -0.7, 0.08],
    ['tubeRack', 0.7, 0.1],
  ],
};

/** Choices for the rooms of a building plan. A copy of a list serves a room of one's own.
 * @type {Object<string, import('./room-uses.js').Placed[]>}
 */
export const RESEARCH = {
  cleanRoom: [
    { ...inspection, along: [0.5, 0.52] },
    { thing: 'wetBench', against: ['back', 'left', 'right'], along: 0.23 },
    { thing: 'processTool', against: ['right', 'back', 'left'], along: 0.47 },
    ...cylinders,
    { thing: 'labSink', against: ['left', 'back'], along: 0.85 },
    { thing: 'processTool', against: 'right', along: 0.84, least: 30, told: { lines: 5, panel: { shows: 'trace' } } },
    {
      thing: 'steelTable',
      against: 'left',
      along: 0.35,
      bears: [
        ['microscope', 0, 0],
        ['beaker', -0.6, 0.1],
        ['measuringGlass', 0.65, 0.2],
      ],
    },
    { thing: 'equipmentRack', against: 'back', along: 0.95, least: 35 },
    { thing: 'wetBench', against: 'back', along: 0.67, least: 52 },
    {
      ...inspection,
      along: [0.5, 0.23],
      least: 72,
      bears: [
        ['microscope', 0.45, 0.12],
        ['oscilloscope', -0.3, 0],
      ],
    },
    { thing: 'drenchShower', against: 'front', along: 0.1, off: 0.1 },
  ],
  gowningRoom: [
    { thing: 'lockers', against: ['left', 'back', 'right'], along: 0.38, told: { across: 5 } },
    {
      thing: 'coatRail',
      against: ['right', 'back', 'left'],
      along: 0.5,
      off: 0,
      up: 1.72,
      told: { wide: 1.8, long: 1.16, rail: { count: 3 }, coats: { cloth: [0xf2f3ef, 0xe6e9ea], there: 1 } },
    },
    { thing: 'shoeRack', against: ['front', 'back', 'left'], along: 0.9, told: { across: 4, down: 3 } },
    { thing: 'changingBench', against: ['back', 'right', 'left'], along: 0.58, told: { wide: 1.5 } },
    { thing: 'steelSink', against: 'left', along: 0.91, told: { wide: 1.1, sink: { basins: 1 } }, least: 14 },
    { thing: 'towelBox', against: 'left', along: 0.5, up: 1.1, off: 0, told: { up: 0 } },
    { thing: 'wasteBin', against: 'front', along: 0.05 },
  ],
  wetLab: [
    { thing: 'wetBench', against: ['back', 'right', 'left'], along: 0.6 },
    ...cylinders,
    {
      thing: 'labBench',
      against: ['left', 'right'],
      along: 0.4,
      seats: 'highStool',
      sides: 1,
      many: 2,
      bears: [
        ['microscope', -0.55, 0.3],
        ['tubeRack', 0.1, 0.4],
        ['beaker', 0.45, 0.56],
      ],
    },
    { thing: 'labSink', against: ['right', 'back'], along: 0.85 },
    { thing: 'processTool', against: ['right', 'left'], along: 0.28 },
    {
      thing: 'labIsland',
      along: [0.5, 0.55],
      least: 42,
      seats: 'highStool',
      sides: 2,
      many: 2,
      bears: [
        ['tubeRack', 0.18, 0.55],
        ['microscope', -0.35, 0.52],
        ['conicalFlask', 0.52, -0.64],
        ['beaker', -0.6, -0.63],
      ],
    },
    { thing: 'glassCabinet', against: 'front', along: 0.94 },
    { thing: 'drenchShower', against: 'front', along: 0.04, off: 0.1 },
  ],
  physicsLab: [
    {
      thing: 'socketBench',
      along: [0.5, 0.62],
      rows: [3, 4],
      beside: 0.04,
      aisle: 1.05,
      way: 0.9,
      seats: 'highStool',
      sides: 1,
      many: 2,
      askew: 0.6,
      bears: [
        ['oscilloscope', -0.6, -0.4],
        ['powerSupply', 0.55, -0.45],
        ['circuitBoard', 0.05, 0.1],
        ['papers', -0.5, 0.5],
      ],
      laid: 0.55,
      left: { many: 0.7, of: [['openBook'], ['papers'], ['book']] },
      down: { many: 0.2, of: [['dayPack', { color: 0x2d3a4a }]] },
    },
    { thing: 'whiteboard', against: 'back', anyway: true, along: 0.5, off: 0, up: 0.9, told: { written: 0.6 } },
    { thing: 'socketBench', against: 'back', along: 0.78, off: 1, bears: [['laptop', -0.4, 0.1], ['oscilloscope', 0.5, 0]], least: 45 }, // prettier-ignore
    ...['left', 'right'].map(against => ({ thing: 'glassCabinet', against, along: 0.5, every: 1.02, told: INSTRUMENTS })),
    { thing: 'coatRail', against: ['front', 'back'], along: 0.75, off: 0, up: 0.75, told: { wide: 1.6, coats: { there: 0.4 } } },
    { thing: 'wasteBin', against: 'front', along: 0.05 },
  ],
  kitchenette: [
    {
      thing: 'kitchenCounter',
      against: ['back', 'left', 'right'],
      along: 0.3,
      bears: [
        ['teaUrn', 0.62, -0.1],
        ['snackOven', 0.18, -0.02],
        ['mug', 0.4, 0.4],
        ['cup', 0.88, 0.3],
        ['cup', 0.8, 0.55],
      ],
    },
    { thing: 'hungCupboards', against: ['back', 'left', 'right'], along: 0.3, off: 0, up: 1.55 },
    { thing: 'refrigerator', against: ['left', 'right', 'back'], along: 0.54, told: { color: 0xe6e8e6 } },
    { thing: 'towelBox', against: ['right', 'left'], along: 0.4, up: 1.2, off: 0, told: { up: 0 } },
    { thing: 'wasteBin', against: 'front', along: 0.95 },
    {
      thing: 'footTable',
      along: [0.58, 0.68],
      ...{ seats: 'shellChair', sides: 2, many: 1, askew: 0.5, least: 12 },
      bears: [
        ['mug', 0.3, 0.2],
        ['napkinBox', -0.2, -0.1],
      ],
    },
    // a larger one is where a whole floor eats what it has brought
    {
      thing: 'footTable',
      along: [0.2, 0.72],
      ...{ seats: 'shellChair', sides: 2, many: 1, askew: 0.7, least: 22 },
      bears: [['teaGlass', 0.2, 0.3]],
      left: { many: 0.8, of: [['papers'], ['cup']] },
    },
    { thing: 'noticeBoard', against: ['right', 'left', 'front'], along: 0.75, off: 0, up: 1.1, told: { wide: 1.2, high: 0.9 }, least: 16 },
    { thing: 'sortingBins', against: ['left', 'right', 'front'], along: 0.92, least: 16 },
    { thing: 'wallClock', against: ['front', 'right', 'left'], along: 0.7, off: 0, up: 2.1 },
  ],
};

/**
 * Add to a plan's `style.dressing` for ceiling diffusers, access readers and emergency supplies.
 *
 * @param {object} [options] How the rooms are fitted out.
 * @param {number} [options.every=1.8] Metres between diffusers, where lamps leave room.
 * @param {string[]} [options.ventilated] Uses that have diffusers.
 * @returns {object[]} Rules for the room dressing.
 */
export const researchFittings = ({ every = 1.8, ventilated = ['cleanRoom', 'wetLab'] } = {}) => [
  { thing: 'ceilingGrille', at: 'ceiling', in: ventilated, every, told: { make: 'swirl', wide: 0.48, deep: 0.48 } },
  { thing: 'cardReader', at: 'door', in: ['cleanRoom', 'gowningRoom'], up: 1.18, beside: 0.34, joint: 'middle', told: { from: 0 } },
  { thing: 'firstAidCase', at: 'wall', in: ['wetLab', 'gowningRoom', 'cleanRoom'], up: 1.12, most: 1, told: { case: { from: 0 } } },
];
