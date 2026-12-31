/**
 * Electrical and electronics engineering, EE (OpenStreetMap relation 3102667; map data © OpenStreetMap contributors, ODbL), in metres from a point on its west wall.
 * Known: outline, court, the four fronts but the north one, the portal in the middle of the west with its high hall, the corridor of glass round the court, its café, the numbers of some rooms. Guessed: the
 * bridges across the hall, the other walls, which storey is which, what stands in each room.
 *
 * @module
 */
import { storeyRooms } from 'roamwright/geometry/premises/storey-pattern.js';
import { atDoor, coffeeHouse, lounge, porterDesk, studyTables } from 'roamwright/geometry/rooms/furniture-groups.js';
import { DRESSED, board, hose, picture, posters, pots, seats, standing } from '../dress.js';
import { EASTERN_FRONT, EASTERN_NAME } from '../ee-east.js';
import { COURT, COURT_LIFTS, TOWER, WINDOW_SEATS } from '../ee-court.js';
import { USES, forUse } from '../house-uses.js';
import { ENGINEERING, STUDIES } from '../notices.js';

const TRAVERTINE = 0xd1ccbf,
  METAL = 0xb1ada2, // of the roof
  PALE = { surface: 'paint', colour: 0xc9d3d0 }, // the panels between a window and the next one over it
  FRAME = 0x83888a, // of grey metal, round the court
  PORTAL = -12, // z of its middle, on the axis of the court
  BLUE = 0x34506b,
  AMBER = 0xffa300,
  WOOD = 0xb88c61,
  WHITE = { surface: 'render', colour: 0xefece3, wear: 0.16 }; // round the court

// The menu fits on the pier between two windows. Keep the cups clear of the machine.
const CAFE = coffeeHouse({ chairs: [0x5a3a24, 0xb8863a], counter: 0xd7dbdc, top: 0x8d5f38, rows: [4, 3] }).map(row => {
  if (row.thing === 'menuBoard') return { ...row, along: 0.52, told: { panels: 2, each: 0.72 } };
  if (row.thing !== 'coffeeCounter') return row;
  return {
    ...row,
    bears: [
      ['cupStacks', -0.7, -0.25, { stacks: 3, lids: 1 }],
      ['waterBottle', 0.56, 0.42],
      ['paperCup', 0.77, 0.18],
    ],
  };
});

// The office of the research assistants: desks in twos, back to back, with what each works on (inside/49).
const OPEN_OFFICE = [
  {
    ...{ thing: 'officeDesk', along: [0.5, 0.48], rows: [3, 4], beside: 0.9, aisle: 1.5, seats: 'swivelChair', sides: 1, askew: 0.6 },
    bears: [['laptop', -0.3, 0.1, undefined, 0.7], ['tryingBoard', 0.35, -0.1, undefined, 0.35]], // prettier-ignore
    left: { many: 1.8, of: [['papers'], ['cup'], ['books'], ['circuitBoard'], ['waterBottle']] },
    down: { many: 0.5, of: [['dayPack', { color: 0x2d3a4a }], ['clothBag'], ['dayPack', { color: 0x4d5a34 }]] }, // prettier-ignore
  },
  { thing: 'whiteboard', against: 'left', along: 0.5, off: 0, up: 0.9, told: { written: 0.6 } },
  { thing: 'bookcase', against: 'right', along: 0.25 },
  { thing: 'bookcase', next: 0.02 },
  { thing: 'filingCabinet', against: 'right', along: 0.7 },
  { thing: 'coatRail', against: 'front', along: 0.8, off: 0, up: 0.75, told: { wide: 1.2, coats: { there: 0.5 } } },
  { thing: 'widePrinter', against: 'front', along: 0.95 },
  { thing: 'pottedPlant', against: 'back', along: 0.03 },
];

const EAST_STAIRS = { area: [41.4, -19.7, 47.4, -16.6], up: '+x', turns: 1, wide: 1.4 },
  STAIRS = [{ area: [14.3, -3.2, 17.9, 2.8], up: '+z', turns: 1, wide: 1.6 }, EAST_STAIRS];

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
    picture([32.37, -16.9, -Math.PI / 2]),
    posters(STUDIES, [32.29, -8.9, -Math.PI / 2], [32.29, -9.9, -Math.PI / 2]),
    // a year's plate on a dark mount in a frame of silver (inside-north/81)
    ...[
      { plate: { wide: 1, high: 0.74, thick: 0.02, color: 0xb9bab8, second: 0xb9bab8 }, name: { text: '' }, under: { text: '' } },
      { plate: { wide: 0.92, high: 0.66, thick: 0.024, color: 0x45433f, second: 0x45433f }, name: { text: '' }, under: { text: '' } },
      {
        plate: { wide: 0.46, high: 0.26, thick: 0.03, band: 0.55, color: 0xdfe3e2, second: 0xdfe3e2 },
        name: { text: 'CLASS OF 2019', high: 0.035, fit: 0.4, color: 0x26262a },
        under: { text: 'Department of\nElectrical and Electronics\nEngineering', high: 0.026, fit: 0.42, color: 0x26262a },
      },
    ].map(row => ({ thing: 'roomSign', ...row, places: [[32.29, -14.7, -Math.PI / 2]] })),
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

// The high hall over the entrance: a gallery that goes on from the northern corridor, a bridge across, and a place to sit at its far end by the southern one. The
// same on both storeys, so that one bridge lies over the other; `{westBelow}` and `{eastBelow}` are what lies under its two halves.
const UPPER_WEST = {
  cut: 'z',
  at: [-20.4, -3.6],
  parts: [
    { name: 'lab', use: 'electronicsLab', doors: [{ to: 'gallery', wide: 1.2, leaves: 2, sign: 'EE-{floor}10' }] },
    {
      cut: 'z',
      at: [-17.4, -7], // the corner of the portal lies within the gallery
      parts: [
        {
          name: 'gallery',
          ...hallFloor,
          sides: { corridorNorth: 'open', bridge: 'open', voidWest: 'open', voidEast: 'open' },
          things: [board(ENGINEERING, [3.2, -20.29, 0]), seats([10.6, -20.06, 0]), pots([0.8, -19.9])],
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
        { name: 'loft', ...hallFloor, sides: { corridorSouth: 'open', voidWest: 'open', voidEast: 'open' } },
      ],
    },
    { name: 'westMiddle', use: 'computerRoom', doors: [{ to: 'loft', along: 0.3, sign: 'EE-{floor}11' }] },
  ],
};
// The place to sit at the end of the bridge, its chairs in one colour or another.
const loftIn = colour => ({
  loft: { things: [...lounge(colour, [6, -5]), picture([8.2, -3.71, Math.PI], [11.8, -3.71, Math.PI]), pots([1.2, -4.2], [13.2, -4.1])] },
});

// The large room to the south, of another use on every storey.
const southIn = use => ({ south: room('southRoom', use, 'corridorSouth', '{floor}17') });

// What every storey over the ground has, but for its west.
const UPPER = {
  north: pair('classroom', [12, 14]),
  ...southIn('seminarRoom'),
  east: UPPER_EAST,
  court: { name: 'court', sky: true, over: 'court', sides: { corridorNorth: 'open', corridorSouth: 'open' } },
};

// What the students have built, shown in the entrance hall: on plinths, under glass, and the large one on the floor behind a rail.
const PROJECTS = [
  { thing: 'plinth', wide: 0.6, high: 0.9, places: [[8.4, -17.6, 0], [10, -17.6, 0]] }, // prettier-ignore
  { thing: 'multicopter', y: 0.9, places: [[8.4, -17.6, 0.4]] },
  { thing: 'wheeledRobot', y: 0.9, places: [[10, -17.6, -0.5]] },
  { thing: 'instrumentCabinet', places: [[13.35, -13.6, -Math.PI / 2], [13.35, -15.1, -Math.PI / 2]] }, // prettier-ignore
  { thing: 'glassCase', places: [[6.8, -17.6, 0]] },
  { thing: 'wheeledRobot', wide: 0.8, deep: 1, mast: 0.7, places: [[7.4, -4.8, -2.6]] },
  { thing: 'queueRail', places: [[7.4, -5.9, 0]] },
];

// Over the ground the portal is cut into the west wall, its sides splayed towards the glass.
const DEEP = 3.6, // metres
  WITH_PORTAL = [
    ...[[0, 8.3], [0, PORTAL + 6], [DEEP, PORTAL + 3.8], [DEEP, PORTAL - 3.8], [0, PORTAL - 6]],
    ...[[0, -32.9], [48, -32.9], [48, 8.3]],
  ], // prettier-ignore
  // 1 m broad and one over the other, between the inner walls
  // the eight of a side, metres from its western end
  SLOTS = [19.1, 21.75, 24.4, 27.05, 29.7, 32.35, 35, 37.65],
  STAIR_BAY = { at: 11.55, width: 3.6, panes: [2, 3] },
  slots = (at, more) => ({ width: 1, sill: 0.35, head: 3.35, sunk: 0.42, panes: [1, 3], under: PALE, post: true, ...more, at });

// The roof falls inward: four slopes of sheet from the eaves, level all round, down to the court.
const EAVES = 15.9, // metres over the entrance (north/36, 94)
  AT_COURT = 13.4,
  TO_COURT = ((out, court) =>
    out.map(([ax, az], i) => {
      const next = (i + 1) % 4;
      return [[ax, EAVES, az], [out[next][0], EAVES, out[next][1]], [court[next][0], AT_COURT, court[next][1]], [court[i][0], AT_COURT, court[i][1]]]; // prettier-ignore
    }))(
    [[-0.12, 8.42], [48.12, 8.42], [48.12, -33.02], [-0.12, -33.02]], // prettier-ignore
    [[16.5, -8.2], [29.6, -8.2], [29.6, -17.4], [16.5, -17.4]], // prettier-ignore
  );

/** Six storeys round a court open to the sky. The land falls by three of them from west to east: one comes in on the fourth from the west, on the lowest from the east. */
export default {
  name: 'Elektrik ve Elektronik Mühendisliği (EE)',
  at: [126.8, -318.6],
  y: -15,
  outline: [
    [0, 8.3],
    [0, -32.9],
    [48, -32.9],
    [48, 8.3],
  ],
  cellars: 3,
  lifts: COURT_LIFTS,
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
      name: 'EE-', // as its doors are numbered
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
                doors: [{ to: 'corridorSouth', wide: 1.2, leaves: 2, sign: 'EE-06' }],
              },
            ],
          },
          north: pair('electronicsLab', ['03', '04']),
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
            '05',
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
                  { at: [48, -12.3], wide: 1.9, high: 2.5, leaves: 2, name: 'east', look: { panes: true, color: 0xecece8 } },
                ],
                things: [
                  board(ENGINEERING, [40.4, -6.91, Math.PI], [40.4, -16.09, 0]),
                  standing(ENGINEERING, [46.4, -15, -Math.PI / 2]),
                  seats([43.4, -7.14, Math.PI], [45.6, -7.14, Math.PI], [36.6, -15.86, 0], [44, -15.86, 0]),
                  ...lounge(BLUE, [41.4, -9.7]),
                  { thing: 'drinksCabinet', places: [[33.6, -15.75, 0]] },
                  { thing: 'sortingBins', places: [[35.1, -15.98, 0]] },
                  { thing: 'doormat', wide: 1.8, deep: 1.2, places: [[47, -12.3, -Math.PI / 2]] },
                  // the second plate by the door of the hall, under its number (inside-north/84)
                  {
                    thing: 'roomSign',
                    plate: { wide: 0.3, high: 0.13, from: 1.33, color: 0xe6e7e4, second: 0xe6e7e4 },
                    name: { text: 'LECTURE HALL', high: 0.03, fit: 0.26 },
                    under: { text: '' },
                    places: [[34.86, -6.91, Math.PI]],
                  },
                  pots([47.4, -7.4], [47.4, -15.6]),
                ],
              },
              {
                name: 'conference',
                ...{
                  serves: 'lectureRoom',
                  hall: { foot: [34.65, 0.75], yaw: -Math.PI / 2, rows: 8, wide: 13.6, stage: { wide: 10.4, deep: 4.1 } },
                },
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
            doors: [{ to: 'corridorSouth', at: [24.2, -8.2], wide: 1.6, leaves: 2, sign: 'ATÖLYE' }],
          },
        },
        { words: { floor: '' } },
      ),
      stairs: STAIRS,
    },
    {
      name: 'EE-1',
      height: 4.2,
      front: { windows: {} },
      rooms: storeyRooms(
        ROUND,
        {
          ...SEATS_MORE,
          corridorSouth: { things: [] }, // the café is behind glass there
          corridorEast: {
            things: [...EAST, ...WINDOW_SEATS],
            doors: [
              {
                to: 'court',
                at: [29.6, -12.8],
                wide: 1,
                high: 2.26,
                leaves: 1,
                swings: 'in',
                glazed: { wide: 7.08, high: 3.68, across: 6, up: [2.26, 1.42], doors: [0.08, 0.92], frame: FRAME, bar: 0.045 },
                look: { panes: true, color: FRAME },
              },
            ],
          },
          west: {
            cut: 'z',
            at: [-20.4, -8.4],
            parts: [
              { name: 'lab', use: 'electronicsLab', doors: [{ to: 'computers', wide: 1.2, leaves: 2 }] },
              room('computers', 'computerRoom', 'corridorWest', '105'),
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
          north: pair('classroom', ['01', '02']),
          south: {
            name: 'cafe',
            sides: { corridorSouth: 'glass' },
            floor: { surface: 'wood', colour: 0x6d4a30, wear: 0.2 },
            wall: { surface: 'paint', colour: 0xd9c9a4, wear: 0.08, dado: { high: 1.05, surface: 'wood', colour: 0x7c5230 } },
            lamps: { every: 3.4, colour: 0xffdfae, power: 0.55 },
            doors: [{ to: 'corridorSouth', wide: 1.8, leaves: 2, look: { panes: true }, sign: 'KAFE' }],
            use: CAFE,
            things: [
              {
                thing: 'slatPanel',
                wide: 1.99,
                high: 0.64,
                broad: 0.09,
                gap: 0.17,
                deep: 0.014,
                lying: true,
                y: 0.17,
                board: 0xd7dbdc,
                wood: WOOD,
                places: [[25.442, 6.05, Math.PI]],
              },
              // Horizontal battens on the bright lining, and a row of bells over the two counters.
              { thing: 'slatPanel', wide: 9, high: 2.88, broad: 0.1, gap: 0.18, lying: true, board: 0xd5d3cc, wood: WOOD, places: [[18.62, 0.6, Math.PI / 2], [32.28, 0.6, -Math.PI / 2]] }, // prettier-ignore
              {
                thing: 'slatPanel',
                wide: 4.25,
                high: 0.14,
                broad: 0.14,
                deep: 0.43,
                lying: true,
                y: 3.06,
                wood: WOOD,
                places: [[26.35, 6.45, Math.PI]],
              },
              {
                thing: 'shadeLamp',
                y: 3.06,
                wide: 0.28,
                high: 0.25,
                drop: 0.62,
                shape: 'bell',
                of: 'cloth',
                color: AMBER,
                places: [24.6, 25.3, 26, 26.7, 27.4, 28.1].map(x => [x, 6.22]),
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
                parts: ['23', '24', '25', '26'].map(number => ({ name: `office${number}`, use: 'office', doors: [{ to: 'way', sign: `EE-1${number}` }] })), // prettier-ignore
              },
              { name: 'conferenceAbove', over: 'conference', wall: { surface: 'wood', colour: 0x8f6540, wear: 0.06 } },
            ],
          },
          court: {
            name: 'court',
            sky: true,
            floor: { surface: 'stone', colour: 0xccc8be, wear: 0.22 },
            sides: { corridorNorth: 'glass', corridorSouth: 'glass', corridorWest: 'glass' },
            doors: [
              { to: 'corridorSouth', at: [23.55, -8.2], wide: 1.8, leaves: 2, look: { panes: true } },
              { to: 'corridorNorth', at: [23.55, -17.4], wide: 1.8, leaves: 2, look: { panes: true } },
            ],
            things: COURT,
          },
        },
        { words: { floor: 1 } },
      ),
      stairs: STAIRS,
    },
    // under the ground on the west alone: classrooms, and those who write their theses, many to a room
    {
      name: 'EE-2',
      height: 4.2,
      front: { windows: {} },
      rooms: storeyRooms(
        ROUND,
        {
          ...UPPER,
          ...SEATS_MORE,
          ...southIn('classroom'),
          west: {
            cut: 'z',
            at: [-20.4, -8.4],
            parts: [
              {
                name: 'assistants',
                use: OPEN_OFFICE,
                ...{ serves: 'office', doors: [{ to: 'computers', along: 0.3, wide: 1.2, leaves: 2, sign: 'EE-209' }] },
              },
              room('computers', 'computerRoom', 'corridorWest', '211'),
              room('control', 'electronicsLab', 'corridorSouth', '215'),
            ],
          },
        },
        { words: { floor: 2 } },
      ),
      stairs: STAIRS,
    },
    {
      name: 'EE-3',
      height: 4.2,
      outline: WITH_PORTAL,
      rooms: storeyRooms(
        ROUND,
        {
          ...UPPER,
          ...CASE_MORE,
          west: {
            cut: 'z',
            at: [-20.4, -3.6],
            parts: [
              {
                cut: 'x',
                at: [11],
                parts: [
                  { cut: 'z', into: 3, part: { name: 'west', use: 'office', doors: ['passage'] } },
                  {
                    ...{ name: 'passage', ...way, sides: { entrance: 'open' } },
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
                floor: { surface: 'granite', colour: 0x817565, wear: 0.16 },
                wall: { surface: 'paint', colour: 0xe8dfcd, wear: 0.12, dado: { high: 1.2, surface: 'stone', colour: 0xc9bd9f } },
                doors: [
                  {
                    at: [DEEP, PORTAL],
                    glazed: {
                      wide: 7,
                      high: 9.4,
                      across: [1, 1, 1.15, 1.15, 1, 1],
                      up: [2.7, 2.5, 1, 2.2, 1],
                      frame: 0xc4cbca,
                      coat: 0x93a5ab,
                    },
                    wide: 1.9,
                    leaves: 2,
                    look: { color: 0xecece8, panes: true },
                    name: 'main',
                  },
                  { to: 'corridorNorth', wide: 2.2, high: 2.6, kind: 'open' },
                  { to: 'corridorSouth', wide: 2.2, high: 2.6, kind: 'open' },
                ],
                things: [
                  // The inner pair stands open against the fixed lights. The street doors swing clear of it in both directions.
                  {
                    thing: 'windLobby',
                    wide: 4.1,
                    way: 2.08,
                    deep: 2.68,
                    high: 2.52,
                    color: 0xe6d9c6,
                    doors: { color: 0x888167 },
                    lights: { color: 0x888167 },
                    places: [[DEEP + 0.47, PORTAL, Math.PI / 2]],
                  },
                  { thing: 'downlight', wide: 0.15, out: 0.06, y: 2.52, places: [[4.35, -12.78], [4.35, -11.22], [5.7, -12.78], [5.7, -11.22]] }, // prettier-ignore
                  {
                    thing: 'doormat',
                    wide: 1.56,
                    deep: 1.36,
                    thick: 0.003,
                    cloth: 0x43221a,
                    rib: 0x522922,
                    places: [[4.56, -11.19, Math.PI / 2]],
                  },
                  {
                    thing: 'weepingFig',
                    high: 1.99,
                    trunk: { reach: 0.82 },
                    pot: { color: 0xa77224 },
                    leaf: [0x526121, 0x3f501e, 0x7c8a2f],
                    places: [[4.85, -8.64]],
                  },
                  { thing: 'wheeledBin', color: 0x061f17, places: [[6.21, -9.54, 1.47]] },
                  {
                    thing: 'rubberPlant',
                    pot: { wide: 0.5, color: 0x8c4727 },
                    plant: { high: 1.86, trunk: 0.91, leaves: 13, broad: 0.12 },
                    places: [[4.66, -14.96]],
                  },
                  { thing: 'bladePlant', pot: { color: 0x974f2f }, places: [[5.36, -14.54]] },
                  ...porterDesk([11.6, -10, -Math.PI / 2], { color: 0x8d6a45 }),
                  ...PROJECTS,
                  ...lounge(BLUE, [5, -5.6]),
                  ...lounge(0x8a4a38, [4.4, -18]),
                  ...studyTables(0x3b5a78, [7.6, -8.2], [8.7, -15.4]),
                  { thing: 'hungScreen', wide: 1.1, places: [[11.5, -3.75, Math.PI]] }, // the posters of last year's projects
                  // slats of wood up the wall across from the glass, through all three storeys, and the students' pictures on them
                  { thing: 'slatPanel', wide: 8.6, high: 8.2, wood: 0xa8743f, y: 3.1, places: [[13.59, -12.8, -Math.PI / 2]] },
                  { thing: 'wallClock', wide: 0.6, y: 2.5, places: [[13.62, -10, -Math.PI / 2]] },
                  { thing: 'drinksCabinet', wide: 0.8, places: [[13.3, -16.6, -Math.PI / 2]] },
                  { thing: 'wetFloorSign', places: [[5.43, -13.47, 1.1]] },
                  standing(ENGINEERING, [12, -18.6, 0]),
                  seats([10.2, -20.06, 0]),
                  { thing: 'sortingBins', places: [[12.8, -3.9, Math.PI]] },
                  pots([0.9, -19.8], [0.9, -4.2], [13.2, -4.2]),
                ],
              },
              { name: 'southLab', use: 'electronicsLab', doors: [{ to: 'entrance', along: 0.3, wide: 1.2, leaves: 2, sign: 'EE-310' }] },
            ],
          },
        },
        { words: { floor: 3 } },
      ),
      stairs: STAIRS,
    },
    {
      name: 'EE-4',
      height: 4.2,
      outline: WITH_PORTAL,
      rooms: storeyRooms(
        ROUND,
        { ...UPPER, ...SEATS_MORE, ...southIn('electronicsLab'), west: storeyRooms(UPPER_WEST, loftIn(BLUE)) },
        { words: { floor: 4, westBelow: 'entrance', eastBelow: 'entrance' } },
      ),
      stairs: STAIRS,
    },
    {
      name: 'EE-5',
      height: 4.2,
      outline: WITH_PORTAL,
      rooms: storeyRooms(
        ROUND,
        {
          ...UPPER,
          ...CASE_MORE,
          ...southIn('computerRoom'),
          west: storeyRooms(UPPER_WEST, { ...loftIn(0x8a4a38), westMiddle: { use: 'seminarRoom' } }),
        },
        { words: { floor: 5, westBelow: 'voidWest', eastBelow: 'voidEast' } },
      ),
    },
  ],
  roof: {
    ...{ kind: 'sloped', slopes: TO_COURT, surface: 'metal', colour: METAL, wear: 0.2, seams: 0.5, thick: 0.14 },
    ...{ gutter: null, caps: null, edge: { high: 0.13, surface: 'metal', colour: 0x4d5052, wear: 0.2 } },
  },
  front: {
    wall: { surface: 'travertinePanels', colour: TRAVERTINE, wear: 0.14 },
    thick: 0.45,
    margin: 0.3,
    windows: { width: 1, sill: 0.6, head: 3.2, sunk: 0.4, frame: 0x59646a },
    crown: { kind: 'parapet', high: 0.35, surface: 'travertinePanels', colour: TRAVERTINE },
  },
  fronts: [
    // smooth stone to both sides of the portal, with rows of windows one over the other: two before the laboratories, one by the corner of the offices (north/36, 60, 61)
    { near: [0, PORTAL], storeys: [0, 1, 2], windows: null, crown: { kind: 'none' } }, // under the ground there
    { near: [0, -25], storeys: [3, 4, 5], windows: { ...slots([1.4, 13.25]), width: 1.3, sill: 0.5, panes: [1, 3] } },
    { near: [0, 1], storeys: [3, 4, 5], windows: { ...slots([1.7]), sill: 0.5, panes: [1, 3] } },
    ...[-7, -17].map(z => ({ near: [1.8, z], windows: null })),
    { near: [DEEP, PORTAL], windows: null },
    // the south and the north: a broad bay, eight slots and a broader one at the end of the way behind it (inside/49, north/24, 61, 96)
    { near: [23.2, 8.3], windows: slots([STAIR_BAY, ...SLOTS, { at: 40.2, width: 1.7 }]) },
    { near: [23.2, 8.3], storeys: [0], windows: null },
    {
      near: [23.2, -32.9],
      windows: slots([{ at: 7.8, width: 1.7 }, ...SLOTS.map(at => 48 - at), { ...STAIR_BAY, at: 48 - STAIR_BAY.at }, 39.6, 42.4, 46.4]),
    },
    { near: [23.2, -32.9], storeys: [0], windows: null },
    ...EASTERN_FRONT,
    ...TOWER,
    // A white wall above the café and open galleries to either side.
    { near: [29.6, -12.8], storeys: [1, 2, 3, 4, 5], wall: WHITE, windows: null },
    ...[-16.6, -9].map(z => ({
      near: [16.5, z],
      storeys: [1, 2, 3, 4, 5],
      wall: WHITE,
      windows: { band: true, every: 1.45, sill: 0.4, head: 3.6, frame: FRAME, sunk: 0.15, panes: [1, 4] },
    })),
    ...[-17.4, -8.2].map(z => ({ near: [23, z], storeys: [1, 2, 3, 4, 5], wall: WHITE, parapet: false })),
  ],
};

// Its name, in Turkish on the one splayed side of the portal and in English on the other.
const EE_NAMES = [
  ['ELEKTRİK VE ELEKTRONİK', 'MÜHENDİSLİĞİ BÖLÜMÜ', -4.87, -0.548],
  ['DEPARTMENT OF ELECTRICAL', 'AND ELECTRONICS ENGINEERING', 4.87, -2.594],
].flatMap(([upper, lower, off, yaw]) =>
  [upper, lower].map((text, i) => ({
    thing: 'wallName',
    text,
    high: 0.17,
    color: 0x77736b,
    y: 2.75 - i * 0.28,
    places: [[1.78, PORTAL + off, yaw]],
  })),
);

/** What stands before its doors: the level bridge to the portal, and steps on the east where the land lies lower. */
export const around = {
  decks: [
    {
      outline: [[-8.8, PORTAL - 6.4], [0, PORTAL - 6.4], [0, PORTAL - 6], [DEEP, PORTAL - 3.8], [DEEP, PORTAL + 3.8], [0, PORTAL + 6], [0, PORTAL + 6.6], [-8.8, PORTAL + 6.6]], // prettier-ignore
      y: 0.02,
      thick: 1.5, // down into the land, which falls away beside it
      surface: 'granite',
      colour: 0xa7a298,
      parapet: { high: 0.9, surface: 'granite', colour: 0xafaba4 },
      rail: { colour: 0xa9adb0, hand: 0xa9adb0 },
      // to the door past the sides of the portal, and to the land
      open: [[DEEP, PORTAL], [1.8, PORTAL - 4.9], [1.8, PORTAL + 4.9], [0, PORTAL - 6.2], [0, PORTAL + 6.3], [-8.8, PORTAL]], // prettier-ignore
    },
  ],
  aprons: [
    // the land kept under the bridge, and the paved landing where one steps on to it from the road
    { outline: [[-7.4, PORTAL - 6.2], [0, PORTAL - 6.2], [0, PORTAL + 6.4], [-7.4, PORTAL + 6.4]], y: -0.8, surface: 'gravel' }, // prettier-ignore
    { outline: [[-10, PORTAL - 6.7], [-10, PORTAL - 3], [-10.15, PORTAL - 0.5], [-10.15, PORTAL + 4.5], [-10.1, PORTAL + 6.8], [-7.6, PORTAL + 6.8], [-7.6, PORTAL - 6.7]], y: -0.1, surface: 'granite', colour: 0xa7a298 }, // prettier-ignore
    // where the bicycles stand, by the road
    { outline: [[-8.6, 6.8], [-3.4, 6.8], [-3.4, 11.8], [-8.2, 11.8]], y: -0.02, surface: 'setts', colour: 0x8b8781, wear: 0.5 }, // prettier-ignore
    // the landing before the east door
    { outline: [[48, -19.3], [52.4, -19.3], [52.4, -5.3], [48, -5.3]], y: -12.62, surface: 'granite', colour: 0xb0aca2 }, // prettier-ignore
    // and the one between it and the wide steps by the road
    { outline: [[54.6, -17.6], [57.6, -17.6], [57.6, -15.3], [61.8, -13.3], [61.8, -7], [54.6, -7]], y: -13.6, surface: 'granite', colour: 0xa9a59b }, // prettier-ignore
  ],
  porches: [
    // the wall over the portal, and the beams under it, each lower than the one before it
    { outline: [[0, PORTAL + 6], [DEEP, PORTAL + 3.8], [DEEP, PORTAL - 3.8], [0, PORTAL - 6]], under: 10.3, thick: 4.8, surface: 'travertinePanels', colour: TRAVERTINE }, // prettier-ignore
    // and on up to the eaves, before the roof that falls away behind it
    { outline: [[0, PORTAL + 6], [0.3, PORTAL + 5.82], [0.3, PORTAL - 5.82], [0, PORTAL - 6]], under: 15.1, thick: 0.6, surface: 'travertinePanels', colour: TRAVERTINE }, // prettier-ignore
    // the first a little behind the wall it bears
    ...[0.02, 0.75, 1.5, 2.25, 3].map((x, i) => {
      const half = 6 - (x + 0.35) * (2.2 / DEEP);
      return { outline: [[x, PORTAL + half], [x + 0.35, PORTAL + half], [x + 0.35, PORTAL - half], [x, PORTAL - half]], under: 9.95 - i * 0.1, thick: 0.45 + i * 0.1, surface: 'stone', colour: 0xe9e4d9 }; // prettier-ignore
    }),
  ],
  services: { pipes: 0, boxes: 0, units: 0, hoods: 0 },
  things: [
    ...atDoor([DEEP - 0.05, PORTAL, -Math.PI / 2], { wide: 1.9, bins: null }),
    ...[[2.7, -3.2], [2.7, 3.2], [1.7, 4], [0.7, 4.5]].map(([x, off]) => ({ thing: 'plantTub', box: { wide: 0.6, high: 0.45, color: 0x8a5a3c }, plant: { high: 1.7, wide: 0.7 }, places: [[x, PORTAL + off, 0]] })), // prettier-ignore
    { thing: 'bench', places: [[0.75, PORTAL - 5, -0.55], [0.75, PORTAL + 5, -2.59]] }, // prettier-ignore
    // on the splayed sides
    ...EE_NAMES,
    ...EASTERN_NAME,
    { thing: 'wallGlobe', y: -10.5, places: [[48.04, -14.1, Math.PI / 2], [48.04, -10.45, Math.PI / 2]] }, // prettier-ignore
    { thing: 'bench', y: -12.62, places: [[49, -6.6, Math.PI / 2], [49, -17.8, Math.PI / 2]] }, // prettier-ignore
  ],
  // down to the landing over the wide steps by the road (north/89, road/84)
  flights: [
    {
      ...{ from: [54.6, -12.3], to: [52.4, -12.3], y0: -13.58, y1: -12.62 },
      width: 6.4,
      steps: 7,
      cheeks: { width: 0.3, rise: 0.75, surface: 'render', colour: 0xe4e2dc },
      rail: { at: [0, 1] },
      surface: 'granite',
      colour: 0xa9a59b,
    },
  ],
};

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'front', eye: [-34, 1.7, 2], look: [0, 5, -13] },
  { name: 'door', eye: [-12, 1.7, -10], look: [3.6, 3, -12] },
  { name: 'entrance', eye: [5.4, 1.7, -7.6], look: [12, 2, -17] },
  { name: 'hall', eye: [1.6, 5.9, -19.2], look: [12, 4.6, -9], fov: 70 },
  { name: 'bridge', eye: [9.9, 5.9, -6.4], look: [6, 3.6, -20], fov: 70 },
  { name: 'court', eye: [28.78, -6.7, -9.24], look: [18.3, -3.5, -13.8], fov: 68 },
  { name: 'cafe', eye: [30.8, -6.7, -4.4], look: [21, -7.4, 6], fov: 68 },
  { name: 'corridor', eye: [30.2, 1.7, -7.4], look: [14, 1.3, -6.7] },
  { name: 'workshop', eye: [17.3, -10.9, -9], look: [27, -12.1, -16], fov: 68 },
  { name: 'robots', eye: [31.6, -10.9, -4.6], look: [21, -12, 6], fov: 68 },
  { name: 'lecture', eye: [47, -7.8, 7.2], look: [33, -11.6, -2], fov: 68 },
  { name: 'laboratory', eye: [11.6, 5.9, -22.4], look: [4, 5, -30], fov: 68 },
  { name: 'office', eye: [42, 5.9, -9.6], look: [47.4, 4.9, -7], fov: 68 },
  { name: 'assistants', eye: [11, -2.5, -21.4], look: [2, -3.4, -30], fov: 72 },
  { name: 'spine', eye: [40.2, 5.9, -11.4], look: [40.2, 5.4, 8] },
];

/** Drawn after the map and pictures of the place, each with its year where one is told. */
export const known = [
  'outline and court (map)',
  'a cube of pale stone, three storeys to the west, with a splayed portal of 12 m in the middle under a beamed soffit, curtain wall and white double doors; level forecourt, granite parapet, steel rail; conifers in tubs (street view 2014)',
  'the south and the north front: one broad bay, eight upright slots and a broader one (plan of the architect, pictures from the road and the air); the east front: six storeys, two rows of windows, four rows of balconies in three framed bays, two strips of glass, the name over the door, broad steps (pictures of the place)',
  'a roof of grey sheet in four slopes that fall inward to the court, nothing standing on it (picture from the air, 2022)',
  'the plaster vestibule inside the curtain wall, aluminium glazed doors, red mat, potted fig and green bin',
  'the glass corridor round the court: slatted tiles in basket weave, a tree in a stone surround, chairs of cane, steel tables, white walls four floors high with open galleries',
  'three lifts opening west from their glazed tower in the court',
  'the Mozart Café on one side of the court',
  'numbers EE-01, 03 to 05, 101 to 103, 211, 214, 317, 412, 517',
];
/** Nobody could look these up: mend them here when somebody has been there. */
export const guessed = [
  'floor at -15 m: between what the height file and the pictures from the road give',
  'which number lies on which floor, the workshop door and the lowest lift stop',
  'all walls but those round the court, the bridges across the high hall, what every room holds',
  'how high the edge of the roof at the court lies',
  'the service counter to the south of the window seats and the extent of the white gravel',
];
