/**
 * Electrical and electronics engineering, EE (OpenStreetMap relation 3102667; map data © OpenStreetMap contributors, ODbL), in metres from its main door.
 * Known: outline, court, the portal on the west with its high hall, the corridor of glass round the court, its café, the numbers of some rooms. Guessed: the
 * bridges across the hall, the other walls, which storey is which, what stands in each room.
 *
 * @module
 */
import { storeyRooms } from 'roamwright/geometry/premises/storey-pattern.js';
import { atDoor, coffeeHouse, lounge, porterDesk, seatedRound, studyTables } from 'roamwright/geometry/rooms/furniture-groups.js';
import { DRESSED, board, hose, picture, posters, pots, seats, standing } from '../dress.js';
import { USES, forUse } from '../house-uses.js';
import { ENGINEERING, STUDIES } from '../notices.js';

const TRAVERTINE = 0xe6dbc2,
  FRAME = 0x6d8494,
  BLUE = 0x34506b,
  AMBER = 0xe9a94a,
  WOOD = 0xb07a45,
  WHITE = { surface: 'render', colour: 0xefece3, wear: 0.16 }, // round the court
  LIFT = [32.27, -14.6, -Math.PI / 2];

const STAIRS = [
  { area: [14.3, -3.2, 17.9, 2.8], up: '+z', turns: 1, wide: 1.6 },
  { area: [41.4, -19.7, 47.4, -16.6], up: '+x', turns: 1, wide: 1.4 },
];

// The corridors: grey as high as a shoulder, where bags and trolleys rub along, and a ceiling that hangs lower than the rooms'.
const way = {
    floor: { surface: 'tile', colour: 0xb1a58f, wear: 0.3 },
    wall: { surface: 'paint', colour: 0xe4dccb, wear: 0.16, dado: { high: 1.15, surface: 'paint', colour: 0x9d9685 }, skirting: { colour: 0x7d7a72, surface: 'granite' } }, // prettier-ignore
    ceiling: { high: 3 },
  },
  hallFloor = { floor: { surface: 'granite', colour: 0x988a75, wear: 0.26 } },
  shopFloor = {
    floor: { surface: 'concrete', colour: 0x8d8c86, wear: 0.4 },
    wall: { surface: 'paint', colour: 0xd6d4c8, wear: 0.24, dado: { high: 1.6, surface: 'paint', colour: 0x5f7a78 } },
  };

// What hangs and stands in the corridors of a storey, where no door is.
const NORTH = [
    board(ENGINEERING, [28, -20.09, 0]),
    hose([14.6, -20.09, 0]),
    // what the house has built and measured with, behind glass
    { thing: 'instrumentCabinet', places: [[17.8, -19.92, 0], [19.1, -19.92, 0]] }, // prettier-ignore
  ],
  SOUTH = [
    board(ENGINEERING, [24.2, -5.51, Math.PI]),
    hose([19.3, -5.51, Math.PI]),
    seats([21.6, -5.74, Math.PI], [26.7, -5.74, Math.PI]),
    posters(STUDIES, ...[20.6, 21.9, 26.1, 27.2].map(x => [x, -5.51, Math.PI])),
    { thing: 'drinksCabinet', wide: 0.7, places: [[31.3, -5.8, Math.PI]] },
  ],
  WEST = [
    board(ENGINEERING, [13.81, -14.7, Math.PI / 2]),
    picture([13.79, -9.5, Math.PI / 2]),
    posters(STUDIES, [13.81, -16.7, Math.PI / 2]),
  ],
  EAST = [
    { thing: 'liftDoor', floor: { text: '{floor}' }, places: [LIFT] },
    picture([32.37, -16.9, -Math.PI / 2]),
    posters(STUDIES, [32.29, -8.9, -Math.PI / 2], [32.29, -9.9, -Math.PI / 2]),
  ],
  // and the one that goes off it to the south
  SPINE = [
    board(ENGINEERING, [39.21, 5.6, Math.PI / 2]),
    seats([39.44, -0.9, Math.PI / 2]),
    hose([39.21, 3.4, Math.PI / 2]),
    posters(STUDIES, ...[-3.2, -2.1, 0.5].map(z => [39.21, z, Math.PI / 2]), ...[-7.3, -3.4, 1.5, 5.25].map(z => [41.19, z, -Math.PI / 2])),
    pots([39.5, 7.4]),
  ],
  // the way between the rooms of who teaches
  EASTERN = [
    { ...board(ENGINEERING, [42.8, -12.41, 0]), wide: 1.5 },
    posters(STUDIES, ...[35.6, 36.8, 44.6].map(x => [x, -10.51, Math.PI]), ...[38.6, 40.1].map(x => [x, -12.49, 0])),
    pots([47.1, -12.1]),
  ];

// At the end of the northern one there is one case more on some storeys, and seats on the others.
const CASE_MORE = {
    corridorNorth: {
      things: [
        ...NORTH,
        { thing: 'instrumentCabinet', wide: 0.9, above: { color: 0x3f4a55 }, below: { color: 0x9a9484 }, places: [[26, -19.92, 0]] },
      ],
    },
  },
  SEATS_MORE = { corridorNorth: { things: [...NORTH, seats([25.6, -19.86, 0])] } };

// A storey round the court (`storeyRooms`): a corridor on its four sides, and four sides of rooms, told by each storey.
const ROUND = {
  cut: 'x',
  at: [13.7, 32.4],
  parts: [
    { slot: 'west' },
    {
      cut: 'z',
      at: [-20.2, -17.4, -8.2, -5.4],
      parts: [
        { slot: 'north' },
        { name: 'corridorNorth', ...way, sides: { corridorWest: 'open', corridorEast: 'open' } },
        {
          cut: 'x',
          at: [16.5, 29.6],
          parts: [{ name: 'corridorWest', ...way, things: WEST }, { slot: 'court' }, { name: 'corridorEast', ...way, things: EAST }],
        },
        { name: 'corridorSouth', ...way, things: SOUTH, sides: { corridorWest: 'open', corridorEast: 'open' } },
        {
          cut: 'x',
          at: [18.5],
          parts: [{ name: 'stair', doors: [{ to: 'corridorSouth', wide: 1.8, kind: 'open', high: 2.4 }] }, { slot: 'south' }],
        },
      ],
    },
    {
      cut: 'z',
      at: [-20.2, -16.2],
      parts: [
        { name: 'eastLab', use: 'electronicsLab', doors: [{ to: 'eastStair', sign: 'EE-{floor}20' }] },
        { name: 'eastStair', ...way, doors: ['corridorNorth'] },
        { slot: 'east' },
      ],
    },
  ],
};
const room = (name, use, to, number, more) => {
  const { along = 0.2, sign: _, ...words } = USES[use] ?? { use };
  return { name, ...words, ...more, doors: [{ to, along, sign: `EE-${number}` }] };
};
const pair = (use, numbers) => ({
  cut: 'x',
  at: [23],
  parts: ['northA', 'northB'].map((name, i) => room(name, use, 'corridorNorth', `{floor}${numbers[i]}`)),
});

// The rooms of who teaches and searches, in the east: four along the stair, a way, and five more, a laboratory and a room to meet in about a spine.
const BESIDE_STAIR = {
    cut: 'x',
    at: [35.2, 39.4, 43.6],
    parts: [
      { name: 'service', ...forUse('plant'), doors: ['way'] },
      { name: 'washroom', ...forUse('washroom'), doors: ['way'] },
      { name: 'officeA', use: 'office', doors: [{ to: 'way', sign: 'EE-{floor}21' }] },
      { name: 'officeB', use: 'office', doors: [{ to: 'way', sign: 'EE-{floor}22' }] },
    ],
  },
  UPPER_EAST = {
    cut: 'z',
    at: [-12.6, -10.4],
    parts: [
      BESIDE_STAIR,
      { name: 'way', ...way, things: EASTERN, sides: { corridorEast: 'open', spine: 'open' } },
      {
        cut: 'x',
        at: [39.1, 41.3],
        parts: [
          {
            cut: 'z',
            at: [-4],
            parts: [
              { name: 'meeting', use: 'meetingRoom', sides: { spine: 'glass' }, doors: [{ to: 'way', along: 0.75, sign: 'EE-{floor}30' }] },
              { name: 'research', use: 'electronicsLab', doors: [{ to: 'spine', sign: 'EE-{floor}31' }] },
            ],
          },
          { name: 'spine', ...way, things: SPINE },
          { cut: 'z', into: 5, part: { name: 'office', use: 'office', doors: ['spine'] } },
        ],
      },
    ],
  };

// The high hall over the entrance: a gallery that goes on from the corridor, a bridge across, and a place to sit at its far end. The same on both storeys, so that
// one bridge lies over the other; `{westBelow}` and `{eastBelow}` are what lies under its two halves.
const UPPER_WEST = {
  cut: 'z',
  at: [-8.4],
  parts: [
    {
      cut: 'z',
      at: [-20.4],
      parts: [
        { name: 'lab', use: 'electronicsLab', doors: [{ to: 'westMiddle', wide: 1.2, leaves: 2 }] },
        { name: 'westMiddle', use: 'computerRoom', doors: [{ to: 'corridorWest', along: 0.5, sign: 'EE-{floor}11' }] },
      ],
    },
    {
      cut: 'z',
      at: [-6.2, 6.2],
      parts: [
        {
          name: 'gallery',
          ...hallFloor,
          sides: { corridorSouth: 'open', bridge: 'open', voidWest: 'open', voidEast: 'open' },
          things: [board(ENGINEERING, [6.4, -8.29, 0]), seats([3, -8.06, 0], [10.4, -8.06, 0]), pots([0.8, -7.9])],
        },
        {
          cut: 'x',
          at: [8.6, 11.2],
          parts: [
            { name: 'voidWest', over: '{westBelow}' },
            { name: 'bridge', ...hallFloor, sides: { voidWest: 'open', voidEast: 'open', loft: 'open' } },
            { name: 'voidEast', over: '{eastBelow}' },
          ],
        },
        { name: 'loft', ...hallFloor, sides: { voidWest: 'open', voidEast: 'open' } },
      ],
    },
  ],
};
// The place to sit at the end of the bridge, its chairs in one colour or another.
const loftIn = colour => ({
  loft: { things: [...lounge(colour, [4, 7.25]), picture([8, 7.84, Math.PI], [11.2, 7.84, Math.PI]), pots([0.8, 7.8], [13.2, 7.8])] },
});

// What every storey over the ground has, but for its west.
const UPPER = {
  north: pair('classroom', [12, 14]),
  south: room('southRoom', 'seminarRoom', 'corridorSouth', '{floor}17'),
  east: UPPER_EAST,
  court: { name: 'court', sky: true, over: 'court', sides: { corridorNorth: 'open', corridorSouth: 'open' } },
};

// What the students have built, shown in the entrance hall: on plinths, under glass, and the large one on the floor behind a rail.
const PROJECTS = [
  { thing: 'plinth', wide: 0.6, high: 0.9, places: [[8.6, -4.6, 0], [10.4, -4.6, 0]] }, // prettier-ignore
  { thing: 'multicopter', y: 0.9, places: [[8.6, -4.6, 0.4]] },
  { thing: 'wheeledRobot', y: 0.9, places: [[10.4, -4.6, -0.5]] },
  { thing: 'instrumentCabinet', places: [[13.35, 0.4, -Math.PI / 2], [13.35, 1.9, -Math.PI / 2]] }, // prettier-ignore
  { thing: 'glassCase', places: [[6.8, -4.6, 0]] },
  { thing: 'wheeledRobot', wide: 0.8, deep: 1, mast: 0.7, places: [[9.6, 6.6, -2.6]] },
  { thing: 'queueRail', places: [[9.6, 5.5, 0]] },
];

// The court: chairs of woven cane round tables of steel on red-brown brick, and a bed of white pebbles along the glass.
const TABLES = [[19.4, -15.2], [23, -14.6], [26.4, -15.3], [18.9, -10.6], [22.4, -11], [25.8, -10.4]]; // prettier-ignore
const COURT = [
  { thing: 'footTable', wide: 0.8, places: TABLES },
  ...TABLES.map((middle, i) => seatedRound('wovenChair', middle, i % 3 ? 4 : 3, 0.86, { chair: { cane: i % 2 ? 0x7a5636 : 0x8f6b45 } })),
  { thing: 'cup', y: 0.74, places: [[19.3, -15], [23.1, -14.5], [26, -10.5], [22.3, -11.2]] }, // prettier-ignore
  // by night: strings of bulbs from wall to wall over the tables, and globes on the walls over the glass
  { thing: 'bulbString', wide: 9, sag: 0.55, every: 0.75, y: 3.5, places: [[19, -12.8, Math.PI / 2], [22.8, -12.8, Math.PI / 2], [26.4, -12.8, Math.PI / 2]] }, // prettier-ignore
  { thing: 'wallGlobe', y: 3.3, places: [...[18.2, 23, 27.8].map(x => [x, -17.36, 0]), ...[18.2, 23, 27.8].map(x => [x, -8.24, Math.PI])] },
  { thing: 'pebbleBed', wide: 8.8, deep: 0.8, places: [[29, -12.8, Math.PI / 2]] },
  { thing: 'planter', places: [[17.1, -16.8, 0], [28, -8.8, 0], [17.1, -8.8, 0]] }, // prettier-ignore
];

/** Five storeys round a court open to the sky; one comes in on the third. */
export default {
  name: 'Elektrik ve Elektronik Mühendisliği (EE)',
  at: [126.8, -318.6],
  y: -17,
  outline: [
    [0, 8.3],
    [0, -32.9],
    [48, -32.9],
    [48, 8.3],
  ],
  cellars: 2,
  style: {
    ...DRESSED,
    called: { ...DRESSED.called, electronicsLab: 'Elektronik Laboratuvarı', machineShop: 'Atölye' },
    floor: { surface: 'tile', colour: 0xb7ab95, wear: 0.26 },
    wall: { surface: 'paint', colour: 0xe6ddcc, wear: 0.14, skirting: { colour: 0x7d7a72, surface: 'granite' } },
    ceiling: { surface: 'panel', colour: 0xdedcd4, high: 3.2 },
    rail: { high: 1.05, colour: 0x4a5056, hand: 0x9a7a54 },
    door: { color: 0x9a7a54 },
  },
  storeys: [
    {
      height: 4.2,
      front: { windows: {} },
      rooms: storeyRooms(
        ROUND,
        {
          ...CASE_MORE,
          west: {
            cut: 'z',
            at: [-20.4, -8.4],
            parts: [
              { name: 'plant', ...forUse('plant'), ...shopFloor, doors: ['stores'] },
              {
                name: 'stores',
                ...shopFloor,
                use: [
                  { thing: 'steelShelves', rows: [5, 4], along: [0.5, 0.5], aisle: 1.1 },
                  { thing: 'crate', along: [0.9, 0.9], yaw: 0.3 },
                  { thing: 'ladder', against: 'left', along: 0.9 },
                ],
                ...{ serves: 'store', doors: ['corridorWest'] },
              },
              {
                ...{ name: 'studentLab', use: 'electronicsLab' },
                doors: [{ to: 'corridorSouth', wide: 1.2, leaves: 2, sign: 'EE-104' }],
              },
            ],
          },
          north: pair('electronicsLab', ['01', '02']),
          // robots, on low tables one can walk round
          south: room(
            'robots',
            [
              {
                ...{
                  thing: 'steelTable',
                  along: [0.5, 0.52],
                  rows: [3, 4],
                  beside: 0.5,
                  aisle: 1.3,
                  seats: 'highStool',
                  sides: 2,
                  askew: 0.8,
                },
                bears: [
                  ['wheeledRobot', -0.5, 0, undefined, 0.8],
                  ['laptop', 0.45, -0.2, undefined, 0.8],
                  ['multicopter', 0, 0.1, undefined, 0.3],
                  ['tryingBoard', 0.1, -0.5, undefined, 0.6],
                ],
                left: { many: 1.2, of: [['papers'], ['cup'], ['circuitBoard']] },
                down: {
                  many: 0.4,
                  of: [
                    ['dayPack', { color: 0x2d3a4a }],
                    ['dayPack', { color: 0x4d5a34 }],
                  ],
                },
              },
              { thing: 'whiteboard', against: 'back', along: 0.4, off: 0, up: 0.9 },
              { thing: 'stockedShelves', against: 'back', along: 0.85 },
              { thing: 'workBench', against: 'left', along: 0.4, bears: [['solderStation', -0.4, 0], ['smallDrawers', 0.5, -0.4]] }, // prettier-ignore
              { thing: 'viceBench', against: 'left', along: 0.75 },
              { thing: 'steelShelves', against: 'right', along: 0.6 },
              { thing: 'stockedShelves', next: 0.05 },
              { thing: 'lockers', against: 'right', along: 0.2 },
              { thing: 'lockers', next: 0.01 },
              { thing: 'filingCabinet', against: 'back', along: 0.68 },
              // a floor of their own for them to find their way over, with things in the way
              { thing: 'rug', along: [0.5, 0.88], told: { wide: 4.6, deep: 2.2, fringe: 0, border: 0x1f2326, cloth: 0x3c5f56 } },
              { thing: 'crate', along: [0.36, 0.86], yaw: 0.5 },
              { thing: 'wheeledRobot', along: [0.47, 0.9], yaw: 1.2 },
              { thing: 'wheeledRobot', along: [0.62, 0.85], yaw: -0.7, told: { mast: 0.5, wide: 0.34, deep: 0.42 } },
            ],
            'corridorSouth',
            '103',
            { serves: 'laboratory' },
          ),
          east: {
            cut: 'z',
            at: [-6.8],
            parts: [
              {
                name: 'eastHall',
                ...hallFloor,
                doors: [
                  { to: 'corridorEast', wide: 1.8, kind: 'open', high: 2.4 },
                  { at: [48, -9.4], wide: 1.8, leaves: 2, name: 'east', look: { panes: true, color: 0x4a5056, of: 'iron' } },
                ],
                things: [
                  board(ENGINEERING, [40.4, -6.91, Math.PI], [40.4, -16.09, 0]),
                  standing(ENGINEERING, [45.6, -14, -Math.PI / 2]),
                  seats([43.4, -7.14, Math.PI], [45.6, -7.14, Math.PI], [36.6, -15.86, 0], [44, -15.86, 0]),
                  ...lounge(BLUE, [42.6, -12]),
                  { thing: 'drinksCabinet', places: [[33.6, -15.75, 0]] },
                  { thing: 'sortingBins', places: [[34.9, -15.98, 0]] },
                  { thing: 'doormat', wide: 1.8, deep: 1.2, places: [[47, -9.4, -Math.PI / 2]] },
                  pots([47.4, -7.4], [47.4, -15.6]),
                ],
              },
              {
                name: 'conference',
                ...{ serves: 'lectureRoom', hall: { foot: [35.4, 0.75], yaw: -Math.PI / 2, rows: 8, wide: 13.6 } },
                wall: { surface: 'wood', colour: 0x8f6540, wear: 0.06 },
                floor: { surface: 'cloth', colour: 0x3c4650, wear: 0.15 },
                doors: [{ to: 'eastHall', at: [33.8, -6.8], wide: 1.6, high: 2.3, leaves: 2, sign: 'EE-01' }],
              },
            ],
          },
          // the shop of machines under the court
          court: {
            name: 'workshop',
            ...shopFloor,
            use: 'machineShop',
            doors: [{ to: 'corridorWest', wide: 1.6, leaves: 2, sign: 'ATÖLYE' }],
          },
        },
        { words: { floor: 1 } },
      ),
      stairs: STAIRS,
    },
    {
      height: 4.2,
      front: { windows: {} },
      rooms: storeyRooms(
        ROUND,
        {
          ...SEATS_MORE,
          corridorSouth: { things: [] }, // the café is behind glass there
          west: {
            cut: 'z',
            at: [-20.4, -8.4],
            parts: [
              { name: 'lab', use: 'electronicsLab', doors: [{ to: 'computers', wide: 1.2, leaves: 2 }] },
              room('computers', 'computerRoom', 'corridorWest', '211'),
              {
                name: 'studyHall',
                use: [
                  {
                    ...{ thing: 'tubeTable', along: [0.5, 0.45], rows: [4, 4], beside: 0.9, aisle: 1, sides: 2, askew: 0.8 },
                    seats: ['shellChair', { shell: 0x3f6a7a }],
                    bears: [['laptop', -0.3, -0.3, undefined, 0.5], ['openBook', 0.35, 0.3, undefined, 0.5]], // prettier-ignore
                    left: { many: 1.4, of: [['papers'], ['cup'], ['books'], ['waterBottle']] },
                    down: { many: 0.7, of: [['dayPack', { color: 0x2d3a4a }], ['dayPack', { color: 0x6a3a30 }], ['clothBag']] }, // prettier-ignore
                  },
                  { thing: 'whiteboard', against: 'left', along: 0.4, off: 0, up: 0.9 },
                  { thing: 'bookcase', against: 'back', along: 0.2 },
                  { thing: 'bookcase', against: 'back', along: 0.35 },
                  { thing: 'lockers', against: 'back', along: 0.7 },
                  { thing: 'lockers', next: 0.01 },
                  { thing: 'sortingBins', against: 'front', along: 0.1 },
                ],
                serves: 'library',
                doors: [{ to: 'corridorSouth', wide: 1.8, leaves: 2, look: { panes: true }, sign: 'ÇALIŞMA SALONU' }],
              },
            ],
          },
          north: pair('classroom', [12, 14]),
          south: {
            name: 'cafe',
            sides: { corridorSouth: 'glass' },
            floor: { surface: 'wood', colour: 0x6d4a30, wear: 0.2 },
            wall: { surface: 'paint', colour: 0xd9c9a4, wear: 0.08, dado: { high: 1.05, surface: 'wood', colour: 0x7c5230 } },
            lamps: { every: 3.4, colour: 0xffdfae, power: 0.55 },
            doors: [{ to: 'corridorSouth', wide: 1.8, leaves: 2, look: { panes: true }, sign: 'KAFE' }],
            use: coffeeHouse({ chairs: [0x5a3a24, 0xb8863a], counter: WOOD, top: 0x8d5f38, rows: [4, 3] }),
            things: [
              // slats before both side walls, and lamps of yellow glass over the tables
              { thing: 'slatPanel', wide: 9, high: 2.7, wood: WOOD, places: [[18.62, 0.6, Math.PI / 2], [32.28, 0.6, -Math.PI / 2]] }, // prettier-ignore
              {
                ...{ thing: 'shadeLamp', y: 3.18, wide: 0.3, high: 0.26, drop: 1, shape: 'bell', glass: true, color: AMBER },
                places: [20.2, 23.7, 27.2, 30.7].flatMap(x => [-3.4, -1.3, 0.8].map(z => [x, z, 0])),
              },
            ],
          },
          east: {
            cut: 'z',
            at: [-12.6, -10.4, -6.8],
            parts: [
              BESIDE_STAIR,
              { name: 'way', ...way, things: EASTERN, sides: { corridorEast: 'open' } },
              {
                cut: 'x',
                at: [36.3, 40.2, 44.1],
                parts: ['23', '24', '25', '26'].map(number => ({ name: `office${number}`, use: 'office', doors: [{ to: 'way', sign: `EE-2${number}` }] })), // prettier-ignore
              },
              { name: 'conferenceAbove', over: 'conference', wall: { surface: 'wood', colour: 0x8f6540, wear: 0.06 }, windows: null },
            ],
          },
          court: {
            name: 'court',
            sky: true,
            floor: { surface: 'brick', colour: 0xa5654c, wear: 0.34 },
            sides: { corridorNorth: 'glass', corridorSouth: 'glass', corridorWest: 'glass' },
            doors: [
              { to: 'corridorSouth', wide: 1.8, leaves: 2, look: { panes: true } },
              { to: 'corridorNorth', wide: 1.8, leaves: 2, look: { panes: true } },
            ],
            things: COURT,
          },
        },
        { words: { floor: 2 } },
      ),
      stairs: STAIRS,
    },
    {
      height: 4.2,
      rooms: storeyRooms(
        ROUND,
        {
          ...UPPER,
          ...CASE_MORE,
          corridorWest: { things: [] }, // the high hall is behind glass there
          west: {
            cut: 'z',
            at: [-8.4],
            parts: [
              {
                cut: 'x',
                at: [11],
                parts: [
                  { cut: 'z', into: 5, part: { name: 'west', use: 'office', doors: ['passage'] } },
                  {
                    ...{ name: 'passage', ...way, sides: { corridorNorth: 'open', corridorWest: 'open', entrance: 'glass' } },
                    things: [
                      board(ENGINEERING, [13.59, -26, -Math.PI / 2]),
                      seats([13.36, -29, -Math.PI / 2]),
                      posters(STUDIES, ...[-21.2, -22.4, -23.6].map(z => [13.6, z, -Math.PI / 2])),
                      pots([13.2, -32.2]),
                    ],
                  },
                ],
              },
              {
                name: 'entrance',
                floor: { surface: 'granite', colour: 0x968872, wear: 0.26 },
                wall: { surface: 'paint', colour: 0xe8dfcd, wear: 0.12, dado: { high: 1.2, surface: 'stone', colour: 0xc9bd9f } },
                doors: [
                  {
                    at: [0, 0],
                    glazed: { wide: 12, high: 11.6, across: [1, 1, 1, 1.35, 1, 1, 1], up: [2.4, 3, 3.2, 3], frame: FRAME, coat: 0x3d5b70 },
                    wide: 1.8,
                    leaves: 2,
                    look: { color: 0xe8e8e6, panes: true },
                    name: 'main',
                  },
                  { to: 'corridorSouth', wide: 2.2, high: 2.6, kind: 'open' },
                ],
                things: [
                  { thing: 'doormat', wide: 2.6, deep: 1.7, places: [[1.1, 0, Math.PI / 2]] },
                  ...porterDesk([11.6, 3.9, -Math.PI / 2], { color: 0x8d6a45 }),
                  ...PROJECTS,
                  ...lounge(BLUE, [3.4, 5.6]),
                  ...lounge(0x8a4a38, [3.4, -5.6]),
                  ...studyTables(0x3b5a78, [6.4, 2.3], [8.7, 0.6]),
                  { thing: 'hungScreen', wide: 1.1, places: [[6.6, 7.5, Math.PI]] }, // the posters of last year's projects
                  // slats of wood up the wall across from the glass, through all three storeys, and the students' pictures on them
                  { thing: 'slatPanel', wide: 11.6, high: 8.2, wood: 0xa8743f, y: 3.1, places: [[13.59, 0, -Math.PI / 2]] },
                  { thing: 'wallClock', wide: 0.6, y: 2.5, places: [[13.66, 3.9, -Math.PI / 2]] },
                  { thing: 'drinksCabinet', wide: 0.8, places: [[13.3, -2.3, -Math.PI / 2]] },
                  { thing: 'wetFloorSign', places: [[1.9, 2.4, 1.1]] },
                  standing(ENGINEERING, [6.6, -6.9, 0]),
                  seats([10.2, -8.06, 0]),
                  { thing: 'sortingBins', places: [[13.45, -4, -Math.PI / 2]] },
                  pots([0.8, -7.8], [0.8, 7.7], [13.1, 7.7]),
                ],
              },
            ],
          },
        },
        { words: { floor: 3 } },
      ),
      stairs: STAIRS,
    },
    {
      height: 4.2,
      rooms: storeyRooms(
        ROUND,
        { ...UPPER, ...SEATS_MORE, west: storeyRooms(UPPER_WEST, loftIn(BLUE)) },
        { words: { floor: 4, westBelow: 'entrance', eastBelow: 'entrance' } },
      ),
      stairs: STAIRS,
    },
    {
      height: 4.2,
      rooms: storeyRooms(
        ROUND,
        { ...UPPER, ...CASE_MORE, west: storeyRooms(UPPER_WEST, loftIn(0x8a4a38)) },
        { words: { floor: 5, westBelow: 'voidWest', eastBelow: 'voidEast' } },
      ),
    },
  ],
  front: {
    wall: { surface: 'stone', colour: TRAVERTINE, wear: 0.14 },
    thick: 0.45,
    windows: { every: 3.2, width: 0.7, group: 2, gap: 0.35, sill: 0.6, head: 3.2, sunk: 0.3, frame: 0x3e4a52 },
    crown: { kind: 'parapet', high: 1, surface: 'stone', colour: TRAVERTINE },
  },
  fronts: [
    { near: [0, -16.4], storeys: [0, 1], windows: null }, // under the ground there
    { near: [23.2, 8.3], storeys: [0], windows: null },
    { near: [23.2, -32.9], storeys: [0], windows: null },
    // the court's east side: a wall of blue glass that leans over it; its others are white, with open galleries to the north and south
    {
      near: [29.6, -12.8],
      storeys: [1, 2, 3, 4],
      lean: 0.04,
      wall: { surface: 'paint', colour: FRAME },
      glazed: { across: 6, up: [1, 2, 1], frame: FRAME, bar: 0.06 },
    },
    {
      near: [16.5, -12.8],
      storeys: [1, 2, 3, 4],
      wall: WHITE,
      windows: { band: true, every: 1.45, sill: 1, head: 2.7, frame: 0x3e4a52, sunk: 0.15 },
    },
    ...[-17.4, -8.2].map(z => ({ near: [23, z], storeys: [1, 2, 3, 4], wall: WHITE })),
  ],
};

/** What stands before its doors: the level bridge to the portal, and steps on the east where the land lies lower. */
export const around = {
  decks: [
    {
      outline: [
        [-8.8, -6.4],
        [0, -6.4],
        [0, 6.6],
        [-8.8, 6.6],
      ],
      y: 0,
      thick: 0.5,
      surface: 'granite',
      colour: 0x9a958c,
      parapet: { high: 0.9, surface: 'granite', colour: 0x8d877d },
      rail: { colour: 0xa9adb0 },
      open: [
        [0, 0],
        [-8.8, 0],
      ], // to the door, and to the land
    },
  ],
  aprons: [
    // the land kept under the bridge, and the paved landing where one steps on to it from the road
    {
      outline: [
        [-8.4, -6.2],
        [0, -6.2],
        [0, 6.4],
        [-8.4, 6.4],
      ],
      y: -0.8,
      surface: 'gravel',
    },
    {
      outline: [
        [-9.9, -6.4],
        [-8.6, -6.4],
        [-8.6, 6.6],
        [-9.2, 6.6],
        [-9.9, 5],
      ],
      y: -0.02,
      surface: 'granite',
      colour: 0x9a958c,
    },
    // where the bicycles stand, beside the bridge
    {
      outline: [
        [-8.6, 6.8],
        [-3.4, 6.8],
        [-3.4, 11.8],
        [-8.2, 11.8],
      ],
      y: -0.02,
      surface: 'setts',
      colour: 0x8b8781,
      wear: 0.5,
    },
  ],
  services: { pipes: 20, boxes: 0.1, units: 4, hoods: 6, bare: [[0, 0]], seed: 9 },
  things: [
    ...atDoor([-0.05, 0, -Math.PI / 2], { wide: 1.8, bins: null }),
    ...[[-1.3, -5.5], [-1.3, 5.7], [-7.8, -5.6], [-7.8, 5.8]].map(([x, z]) => ({ thing: 'plantTub', box: { wide: 0.75, high: 0.55 }, plant: { high: 1.7, wide: 0.8 }, places: [[x, z, 0]] })), // prettier-ignore
    { thing: 'wallName', text: 'EE', high: 0.8, color: FRAME, y: 2.4, places: [[-0.04, 7.2, -Math.PI / 2]] },
    { thing: 'wallGlobe', y: 2.3, places: [[-0.04, -6.7, -Math.PI / 2], [48.04, -7.9, Math.PI / 2]] }, // prettier-ignore
    { thing: 'doorCanopy', wide: 3, deep: 1.6, high: 2.7, y: -8.4, places: [[48.02, -9.4, Math.PI / 2]] },
  ],
  flights: [{ from: [51.6, -9.4], to: [48.6, -9.4], y0: -9.3, y1: -8.4, width: 3, steps: 6 }],
};

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'front', eye: [-34, 1.7, 14], look: [0, 5, -4] },
  { name: 'door', eye: [-12, 1.7, 2], look: [0, 3, 0] },
  { name: 'entrance', eye: [2, 1.7, 5], look: [12, 2, -5] },
  { name: 'hall', eye: [1.4, 5.9, -7.2], look: [12, 4.6, 3], fov: 70 },
  { name: 'bridge', eye: [9.9, 5.9, 5.6], look: [6, 3.6, -8], fov: 70 },
  { name: 'court', eye: [17.2, -2.5, -9.4], look: [27, -2.4, -15.5], fov: 68 },
  { name: 'cafe', eye: [30.8, -2.5, -4.4], look: [21, -3.2, 6], fov: 68 },
  { name: 'corridor', eye: [30.2, 1.7, -7.4], look: [14, 1.3, -6.7] },
  { name: 'workshop', eye: [17.3, -6.7, -9], look: [27, -7.9, -16], fov: 68 },
  { name: 'robots', eye: [31.6, -6.7, -4.6], look: [21, -7.8, 6], fov: 68 },
  { name: 'lecture', eye: [47, -3.6, 7.2], look: [33, -7.4, -2], fov: 68 },
  { name: 'laboratory', eye: [11.6, 5.9, -22.4], look: [4, 5, -30], fov: 68 },
  { name: 'office', eye: [42, 5.9, -9.6], look: [47.4, 4.9, -7], fov: 68 },
  { name: 'spine', eye: [40.2, 5.9, -11.4], look: [40.2, 5.4, 8] },
];

/** Drawn after the map and pictures of the place, each with its year where one is told. */
export const known = [
  'outline and court (map)',
  'travertine cube, three storeys to the west; portal of 12 m over the full height, blue-grey curtain wall, white double doors; level forecourt like a bridge, granite parapet, steel rail; conifers in tubs; upright slots (street view 2014)',
  'the glass corridor round the court: red-brown brick, wicker chairs, steel tables, white walls four floors high with open galleries',
  'the Mozart Café on one side of the court',
  'numbers EE-01, 03 to 05, 101 to 103, 211, 214, 317, 412, 517',
];
/** Nobody could look these up: mend them here when somebody has been there. */
export const guessed = [
  'floor at -17 m, storeys of 4.2 m, two of them under the entrance on the west',
  'which number lies on which floor',
  'all walls but those round the court, the bridges across the high hall, what every room holds',
  'the east door',
  'on which side of the court the leaning wall of blue glass and the white pebbles are',
];
