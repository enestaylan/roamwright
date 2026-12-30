/**
 * The Marmara canteen (OpenStreetMap way 266737081; map data © OpenStreetMap contributors, ODbL), in metres from its main door.
 * Known: outline, the two glass walls on the west, the upper room along the east front with its stair at the window. Guessed: the lower hall, the kitchen under it.
 *
 * @module
 */
import { tableWithChairs } from 'roamwright/geometry/rooms/cafe-tables.js';

const TRAVERTINE = 0x958f79,
  PURPLE = { cloth: 0x4b2a63, figures: [], border: 0.02 },
  WALNUT = 0x80533a,
  BEECH = 0xb98d5e,
  STEEL = 0x8f969a,
  LEAF = { color: 0x7e868a, panes: true },
  GLASS_WALL = { wide: 5, high: 6.6, across: 4, up: [2.4, 2.1, 2.1], frame: STEEL, coat: 0x36464e, doors: [0.125, 0.375, 0.625, 0.875] };

/** The glass door from the lower hall to the terrace, in the plan's frame. */
export const TERRACE_DOOR = [21.7, -13.9];

const SLOT = { group: 1, width: 0.45, sill: 1.5, head: 3.25, panes: [1, 1] };

const TABLES = { table: { wide: 2.6, deep: 0.9, wood: WALNUT, legs: { shape: 'turned' } }, chair: { wood: BEECH } };

// The long tables share a setting. The two banks differ in position and upholstery.
const DINING_ROWS = { rows: [6, 4], askew: 0.6, beside: 5.4, aisle: 1.7 };
const TABLE_SETTING = {
  sides: 2,
  told: { wide: 2.6 },
  bears: [
    ['tableStand', 0.1, 0, {}, 1],
    ['mealTray', -0.62, 0.56],
    ['usedTray', 0.02, 0.56],
    ['mealTray', 0.62, 0.56],
    ['mealTray', -0.3, -0.56, { yaw: Math.PI }],
    ['usedTray', 0.4, -0.56, { yaw: Math.PI }],
  ],
  laid: 0.32,
};

// The upper room's ceiling: boards that rise from the counters to the wall of glass, with a row of lights in them that go up through the roof.
const CEILING = { x: 14.85, z: -18.2, y: 3.35, wide: 56.4, deep: 13.2, slope: 0.045 },
  LIGHTS = { x: 11.6, wide: 1.3, long: 3.4, at: [-42.75, -34.75, -26.75, -18.75, -10.75, -2.75, 5.25] },
  HOOPS = [
    ...[-43.5, -38.2, -32.9, -17.8, -12.5, -7.2, -1.9, 3.4].flatMap(z => [15, 19].map(x => [x, z, 0])),
    [14.6, -27.9, 0],
    [14.6, -22.9, 0],
  ];

const UPPER_ROOM = [
  { thing: 'paddedBench', against: 'front', along: 0.35 },
  { thing: 'paddedBench', next: 0.1 },
  { thing: 'paddedBench', next: 0.1 },
  { thing: 'table', along: [0.4, 0.5], ...DINING_ROWS, seats: ['paddedChair', { cloth: 0x8e2222 }], ...TABLE_SETTING },
  { thing: 'table', along: [0.6, 0.5], ...DINING_ROWS, seats: ['paddedChair', { cloth: 0x24211f }], ...TABLE_SETTING },
  { thing: 'trayTrolley', against: 'front', along: 0.98, off: 0.08 },
  { thing: 'trayTrolley', next: 0.05 },
  { thing: 'sortingBins', against: 'front', along: 0.9, off: 0.05 },
];

const BOARDS = { surface: 'wood', colour: 0xdcae78 }, // over the upper room and both gates
  STRIPES = { colour: 0x8b8984, wide: [0.9, 0.45], along: 'x' }, // two greys of stone
  WORN = { dado: { high: 1.15, surface: 'wood', colour: 0xa9794c, wear: 0.5 } }, // where chairs and trolleys rub the walls
  TILED = { surface: 'tile', colour: 0xefe9da, wear: 0.3, dado: null },
  KITCHEN_FLOOR = { surface: 'tile', colour: 0xa9a499, wear: 0.6, stripes: null };

// what hangs on the halls' walls, `[x, z, turn]`: how high, and what
const hung = (thing, y, places, told = {}) => ({ thing, y, places, ...told }),
  EAST = Math.PI / 2, // its face to the east
  WEST = -Math.PI / 2;

const SLIPPERY = { wetFloorSign: { text: 'KAYGAN\nZEMİN' } };

// the low wall one goes along with one's tray, open where the line begins and ends
const LINE_WALLS = [
  hung(
    'lowWall',
    0,
    [
      [7.75, -26.4, EAST],
      [7.75, -13.2, EAST],
    ],
    { wide: 8.6, color: 0xe6d9bd, cap: 0x6a432c },
  ),
  // along it, to be taken on the way to the counters: trays, cutlery, plates; and on the way back tea, juice, glasses, bread
  hung('cutleryStand', 0, [
    [7.2, -29.4, WEST],
    [7.2, -16.4, WEST],
  ]),
  hung('plainCounter', 0, [[7.05, -27.2, WEST]], { wide: 2.6 }),
  hung('trayPile', 0.9, [
    [7.1, -28.1, WEST],
    [7.1, -27.4, WEST],
  ]),
  hung('platePile', 0.9, [[7.1, -26.5, WEST]], { piles: 3 }),
  hung('plainCounter', 0, [[7.05, -12.4, WEST]], { wide: 3.4 }),
  hung('teaUrn', 0.9, [[7.1, -13.7, WEST]], { tanks: 2 }),
  hung('juiceTap', 0.9, [[7.1, -12.7, WEST]], { tanks: 3 }),
  hung('glassRack', 0.9, [[7.1, -11.9, WEST]], { racks: 3 }),
  hung('breadBasket', 0.9, [[7.1, -11.2, 0]]),
  hung('roundBin', 0, [
    [7.2, -9.9, WEST],
    [7.2, -23.4, WEST],
  ]),
  hung('pottedPlant', 0, [
    [7.2, -21.6, 0.4],
    [7.2, -18.2, 2],
  ]),
  hung(
    'queueRail',
    0,
    [
      [4.6, -24.6, EAST],
      [4.6, -15.4, EAST],
    ],
    {
      line: [
        [-3, 0],
        [0, 0],
        [3, 0],
      ],
    },
  ),
];

/** Two halls over a kitchen on falling ground, behind walls of glass. */
export default {
  name: 'Marmara Yemekhanesi',
  grounded: true, // its lowest storey lies under one side alone
  at: [116, -142.25],
  y: -7.4,
  outline: [
    [21.4, 12.75],
    [11.7, 15.15],
    [1.8, 2.85],
    [-1.8, -2.85],
    [1.1, -46.65],
    [1.7, -57.15],
    [22.1, -60.55],
  ],
  cellars: 1,
  style: {
    floor: { surface: 'stone', colour: 0xa3a19b, wear: 0.45, stripes: STRIPES },
    wall: { surface: 'paint', colour: 0xf0dfbe, wear: 0.12, ...WORN },
    ceiling: { surface: 'panel', colour: 0xe8e6e0 },
    rail: { glass: true, colour: 0x6c7174, hand: 0x4c3526 },
  },
  storeys: [
    {
      name: 'kitchen',
      height: 3.6,
      rooms: {
        cut: 'x',
        at: [8],
        parts: [
          {
            cut: 'z',
            at: [-37.75, -31.75, -7.75],
            parts: [
              {
                name: 'plant',
                doors: [{ to: 'service', at: [6.7, -37.75] }],
                things: [
                  hung('teaUrn', 0, [[2.6, -41, EAST]], { tanks: 3, each: 1.2, deep: 1.3, high: 2.3, foot: 0.3 }), // the boilers
                  hung('equipmentRack', 0, [
                    [7.4, -42, WEST],
                    [7.4, -42.8, WEST],
                    [7.4, -43.6, WEST],
                  ]),
                  hung('airDuct', 3.3, [[4.6, -45, EAST]], { long: 13, wide: 0.7, high: 0.45, drop: 0.05 }),
                  hung('extinguisher', 0.85, [[7.86, -39, WEST]]),
                  hung('wheeledBin', 0, [[6.9, -52, WEST]]),
                ],
              },
              {
                name: 'service',
                doors: [{ to: 'kitchen', wide: 1.4, leaves: 2, swings: 'both' }],
                floor: KITCHEN_FLOOR,
                things: [
                  hung('mopBucket', 0, [[3, -37.2, 0]]),
                  hung('wheeledBin', 0, [[4, -37.3, 0]]),
                  hung('extinguisher', 0.85, [[7.86, -33, WEST]]),
                ],
              },
              {
                name: 'store',
                floor: KITCHEN_FLOOR,
                use: [
                  { thing: 'canShelves', rows: [6, 2], along: [0.5, 0.2], aisle: 1.1 },
                  { thing: 'potShelves', rows: [6, 1], along: [0.5, 0.85] },
                  { thing: 'crate', against: 'left', along: 0.5 },
                  { thing: 'crate', next: 0.1 },
                  { thing: 'extinguisher', against: 'right', along: 0.9, up: 0.85, off: 0, flat: true },
                ],
                doors: [{ to: 'kitchen', wide: 1.4, leaves: 2 }],
              },
              {
                name: 'coldStore',
                floor: KITCHEN_FLOOR,
                use: [
                  { thing: 'refrigerator', against: 'back', along: 0.2 },
                  { thing: 'refrigerator', next: 0.03 },
                  { thing: 'refrigerator', next: 0.03 },
                  { thing: 'crate', rows: [3, 1], along: [0.7, 0.6], beside: 0.3 },
                  { thing: 'trayTrolley', against: 'left', along: 0.5 },
                ],
                doors: ['store'],
              },
            ],
          },
          {
            cut: 'z',
            at: [-43.75, -20.75, -9.75],
            parts: [
              {
                name: 'delivery',
                use: [
                  { thing: 'crate', rows: [3, 2], along: [0.2, 0.3], beside: 0.3, aisle: 0.4 },
                  { thing: 'refrigerator', against: 'left', along: 0.8 },
                  { thing: 'refrigerator', next: 0.05 },
                  { thing: 'canShelves', against: 'left', along: 0.3 },
                  { thing: 'canShelves', next: 0.05 },
                  { thing: 'wheeledBin', against: 'right', along: 0.2, off: 0.1 },
                  { thing: 'wheeledBin', next: 0.08, told: { color: 0x2f6a3f } },
                  { thing: 'wheeledBin', next: 0.08, told: { color: 0x2456a0 } },
                  { thing: 'noticeBoard', against: 'right', along: 0.6, up: 1.1, off: 0, flat: true, told: { wide: 1.2, high: 0.9 } },
                  { thing: 'extinguisher', against: 'right', along: 0.75, up: 0.85, off: 0, flat: true },
                ],
                floor: KITCHEN_FLOOR,
                // what has just come in, on its pallets before the door, and what carries it to the stores
                things: [
                  {
                    thing: 'palletPile',
                    places: [
                      [18.6, -46.2, 0.06],
                      [16.9, -46.1, -0.04],
                      [18.2, -57, 0.1],
                      [12.4, -56.2, 1.52],
                    ],
                  },
                  { thing: 'palletPile', deep: 1, places: [[14.9, -57.4, -0.08]] },
                  {
                    thing: 'trolley',
                    wide: 1.1,
                    deep: 0.65,
                    high: 0.92,
                    places: [
                      [17.2, -49.4, 0.5],
                      [12.6, -47.6, EAST],
                    ],
                  },
                  {
                    thing: 'trayTrolley',
                    places: [
                      [13.9, -45, Math.PI],
                      [13.1, -45, Math.PI],
                    ],
                  },
                  { thing: 'handBaskets', places: [[20.2, -46.4, 0.2]] },
                  { thing: 'table', wide: 1.2, deep: 0.6, places: [[20.4, -55.2, WEST]] },
                  { thing: 'papers', y: 0.76, places: [[20.4, -55.4, WEST]] },
                  { thing: 'shellChair', places: [[19.6, -55.2, EAST]] },
                  { thing: 'doormat', wide: 2.2, places: [[21.1, -51.75, WEST]] },
                ],
                doors: [
                  { at: [22, -51.75], wide: 2.4, leaves: 2 },
                  { to: 'kitchen', wide: 1.8, leaves: 2, swings: 'both' },
                ],
              },
              {
                name: 'kitchen',
                use: 'kitchen',
                style: SLIPPERY,
                floor: KITCHEN_FLOOR,
                wall: TILED,
                things: [
                  hung(
                    'airDuct',
                    3.3,
                    [
                      [11.4, -32.2, EAST],
                      [18.6, -32.2, EAST],
                    ],
                    { long: 21, wide: 0.55, high: 0.35, drop: 0.04 },
                  ),
                ],
              },
              {
                name: 'scullery',
                use: 'scullery',
                style: SLIPPERY,
                floor: KITCHEN_FLOOR,
                wall: TILED,
                doors: [{ to: 'kitchen', wide: 1.8, leaves: 2, swings: 'both' }, 'store'],
                things: [hung('airDuct', 3.3, [[14.5, -15.2, 0]], { long: 12, wide: 0.45, high: 0.3, drop: 0.04 })],
              },
              {
                name: 'staffRoom',
                use: 'waitingRoom',
                doors: ['scullery'],
                things: [
                  // where they change, and eat before the noon rush
                  {
                    thing: 'lockers',
                    places: [
                      [9.4, -9.4, 0],
                      [10.35, -9.4, 0],
                      [11.3, -9.4, 0],
                      [15.4, -9.4, 0],
                      [16.35, -9.4, 0],
                      [17.3, -9.4, 0],
                    ],
                  },
                  {
                    thing: 'changingBench',
                    places: [
                      [10.4, -7.9, 0],
                      [16.4, -7.9, 0],
                    ],
                  },
                  {
                    thing: 'table',
                    wide: 1.8,
                    deep: 0.8,
                    places: [
                      [14.6, -2.2, 0],
                      [14.6, 1.4, 0.04],
                    ],
                  },
                  {
                    thing: 'shellChair',
                    shell: 0xd96a24,
                    places: [-2.2, 1.4].flatMap(z => [
                      [14.1, z - 0.75, 0.1],
                      [15.2, z - 0.7, -0.2],
                      [14.2, z + 0.75, Math.PI],
                      [15.1, z + 0.85, 2.9],
                    ]),
                  },
                  {
                    thing: 'teaGlass',
                    y: 0.76,
                    places: [
                      [14.3, -2.4, 0],
                      [15, -2, 1],
                      [14.8, 1.2, 0],
                    ],
                  },
                  { thing: 'waterBottle', y: 0.76, places: [[14.6, 1.6, 0]] },
                  hung('apronHooks', 1.65, [
                    [8.12, -5, EAST],
                    [8.12, -3.4, EAST],
                  ]),
                  hung('noticeBoard', 1.1, [[8.12, 1, EAST]], { wide: 1.8 }),
                  hung('extinguisher', 0.85, [[8.12, 3, EAST]]),
                  hung('roundBin', 0, [[8.6, 4, EAST]]),
                ],
              },
            ],
          },
        ],
      },
      stairs: [{ area: [2, -37.6, 5, -33.1], up: '-z', turns: 1, wide: 1.3 }],
    },
    {
      name: 'lower hall',
      height: 4,
      rooms: {
        cut: 'x',
        at: [8],
        parts: [
          {
            cut: 'z',
            at: [-37.75, -31.75, -7.75],
            parts: [
              {
                name: 'northHall',
                doors: [
                  { at: [0.9, -43.15], glazed: GLASS_WALL, wide: 1.15, high: 2.3, leaves: 2, look: LEAF, name: 'north' },
                  { to: 'lowerHall', wide: 2.4, high: 2.6, kind: 'open' },
                ],
                things: [
                  hung('noticeBoard', 1.1, [[7.86, -50.75, WEST]], { wide: 2.4 }),
                  hung('menuBoard', 1.5, [[7.86, -42.4, WEST]]),
                  hung('doormat', 0, [[2.4, -43, -1.6]], { wide: 4.6, deep: 1.6 }),
                  hung('pottedPlant', 0, [
                    [1.9, -47.6, 0.4],
                    [1.7, -38.6, 1],
                  ]),
                  hung('sortingBins', 0, [[4.6, -38, Math.PI]]),
                  hung('extinguisher', 0.85, [[7.86, -40.2, WEST]]),
                  hung(
                    'framedPicture',
                    1.3,
                    [
                      [7.86, -53.6, WEST],
                      [7.86, -55.2, WEST],
                    ],
                    { wide: 1.1, high: 0.8 },
                  ),
                  hung('wetFloorSign', 0, [[3.8, -44.6, -1.2]], SLIPPERY.wetFloorSign),
                ],
              },
              {
                name: 'service',
                doors: [{ to: 'servery', at: [6.7, -31.75] }],
                floor: KITCHEN_FLOOR,
                things: [
                  hung('trayTrolley', 0, [
                    [1.6, -37.2, 0],
                    [6.6, -37.2, 0],
                  ]),
                  hung('apronHooks', 1.65, [[7.86, -35, WEST]]),
                ],
              },
              {
                name: 'servery',
                use: 'servery',
                style: SLIPPERY,
                towards: '-x',
                sides: { lowerHall: 'open' },
                floor: KITCHEN_FLOOR,
                wall: TILED,
                things: LINE_WALLS,
              },
              {
                name: 'southHall',
                doors: [
                  { at: [0, 0], glazed: GLASS_WALL, wide: 1.15, high: 2.3, leaves: 2, look: LEAF, name: 'main' },
                  { to: 'lowerHall', wide: 2.4, high: 2.6, kind: 'open' },
                ],
                things: [
                  hung('noticeBoard', 1.1, [[7.86, -4.6, WEST]], { wide: 3, heading: 0x1f3358 }),
                  hung('menuBoard', 1.5, [[7.86, 5.4, WEST]]),
                  hung('doormat', 0, [[1.5, -0.9, -1.007]], { wide: 5, deep: 1.8 }),
                  hung('pottedPlant', 0, [
                    [-0.4, -6.9, 0.3],
                    [2.7, 1.9, 2],
                  ]),
                  hung('sortingBins', 0, [[5.9, -7.45, 0]]),
                  hung('paddedBench', 0, [[2.9, -7.4, 0]], { wide: 2 }),
                  hung('extinguisher', 0.85, [[7.86, -2, WEST]]),
                  hung('framedPicture', 1.3, [[7.86, 7.4, WEST]], { wide: 1.1, high: 0.8 }),
                ],
                columns: { at: [[4.5, 0.25]], round: true, wide: 0.6, surface: 'paint', colour: 0x1f3358 },
              },
            ],
          },
          {
            name: 'lowerHall',
            use: 'refectory',
            style: TABLES,
            doors: [{ at: TERRACE_DOOR, wide: 1.8, high: 2.3, leaves: 2, look: LEAF, name: 'terrace' }],
            columns: { every: [7, 8], wide: 0.45 },
            // where one washes one's hands before the counters, under the mirrors
            things: [
              { thing: 'washbasins', places: [[8.4, -5.6, Math.PI / 2]] },
              { thing: 'towelBox', y: 1.1, up: 0, places: [[8.14, -3.9, Math.PI / 2]] },
              { thing: 'noticeBoard', y: 1.1, wide: 2.4, glazed: true, places: [[8.14, 6.4, Math.PI / 2]] },
              hung('soapBox', 1.12, [[8.14, -6.9, EAST]], { up: 0 }),
              hung('framedPicture', 1.3, [[8.14, -1.9, EAST]], { wide: 1.2, high: 0.85 }),
              hung('noticeBoard', 1.1, [[8.14, -2.95, EAST]], { wide: 0.6, high: 0.8 }),
              hung('roundBin', 0, [[8.5, -7.2, EAST]]),
              hung('extinguisher', 0.85, [
                [8.14, -33, EAST],
                [8.14, 4.4, EAST],
              ]),
              hung('sortingBins', 0, [[8.35, -35, EAST]]),
              hung(
                'framedPicture',
                1.3,
                [
                  [8.14, -37.4, EAST],
                  [8.14, -39, EAST],
                  [8.14, -40.6, EAST],
                  [8.14, -52, EAST],
                  [8.14, -53.6, EAST],
                ],
                { wide: 1.2, high: 0.85 },
              ),
              hung('noticeBoard', 1.1, [[8.14, -43, EAST]], { wide: 1.8 }),
              hung('mopBucket', 0, [[8.5, -56.8, EAST]]),
              hung('wetFloorSign', 0, [[10.2, -6.4, 1.2]], SLIPPERY.wetFloorSign),
            ],
          },
        ],
      },
      stairs: [
        { area: [2, -37.6, 5, -33.1], up: '-z', turns: 1, wide: 1.3 },
        { area: [17.4, -28.75, 20.6, -23.15], up: '-z', turns: 1, wide: 1.5 },
      ],
    },
    {
      name: 'upper room',
      height: 4,
      rooms: {
        cut: 'x',
        at: [8],
        parts: [
          {
            cut: 'z',
            at: [-37.75, -31.75, -7.75],
            parts: [
              { name: 'northVoid', over: 'northHall', ceiling: BOARDS, sides: { quietRoom: 'glass' } },
              {
                name: 'service',
                doors: [
                  { to: 'upperRoom', at: [8, -34.75] },
                  { to: 'servery', at: [6.7, -31.75] },
                ],
              },
              {
                name: 'servery',
                use: 'servery',
                style: SLIPPERY,
                towards: '-x',
                sides: { upperRoom: 'open' },
                floor: KITCHEN_FLOOR,
                wall: TILED,
                things: LINE_WALLS,
              },
              { name: 'southVoid', over: 'southHall', ceiling: BOARDS, sides: { upperRoom: 'open' } },
            ],
          },
          {
            cut: 'z',
            at: [-46.75],
            parts: [
              {
                name: 'quietRoom',
                use: 'refectory',
                style: TABLES,
                doors: [{ to: 'upperRoom', wide: 1.8, leaves: 2, look: { panes: true } }],
              },
              {
                name: 'upperRoom',
                use: UPPER_ROOM,
                style: { ...TABLES, paddedBench: { wide: 3 } },
                floor: { colour: 0x8f8e8a, stripes: { ...STRIPES, colour: 0x7a7975 } },
                ceiling: BOARDS,
                lamps: null,
                rooflights: { at: LIGHTS.at.map(z => [LIGHTS.x, z, LIGHTS.wide, LIGHTS.long]), lining: 0xe4ddcd },
                things: [
                  {
                    thing: 'boardedCeiling',
                    y: CEILING.y,
                    places: [[CEILING.x, CEILING.z, -Math.PI / 2]],
                    ...{
                      wide: CEILING.wide,
                      deep: CEILING.deep,
                      slope: CEILING.slope,
                      across: true,
                      board: 0.3,
                      gap: 0.02,
                      pierced: 0.13,
                      color: 0xdcae78,
                    },
                    openings: LIGHTS.at.map(z => [z - CEILING.z, CEILING.x - LIGHTS.x, LIGHTS.long, LIGHTS.wide]),
                    ...{ shaft: 0.42, pane: false },
                  },
                  { thing: 'hoopLamp', y: 3.36, drop: 0.7, light: 3.2, places: HOOPS },
                  hung('pottedPlant', 0, [
                    [20.2, 11.6, 0.5],
                    [12.6, 13.2, 1.4],
                    [20.8, -45.8, 2],
                    [8.7, -32.6, 0],
                    [8.7, -7, 1],
                  ]),
                  hung('extinguisher', 0.85, [[8.14, -36.2, EAST]]),
                  hung('noticeBoard', 1.1, [[8.14, -38.6, EAST]], { wide: 1.8 }),
                  hung(
                    'framedPicture',
                    1.3,
                    [
                      [8.14, -41, EAST],
                      [8.14, -42.6, EAST],
                      [8.14, -44.2, EAST],
                    ],
                    { wide: 1.2, high: 0.85 },
                  ),
                ],
              },
            ],
          },
        ],
      },
    },
  ],
  front: {
    wall: { surface: 'travertinePanels', colour: TRAVERTINE, wear: 0.19 },
    thick: 0.5,
    windows: { every: 4.5, width: 0.45, group: 3, gap: 0.45, sill: 0.5, head: 3, panes: [1, 2], bar: 0.035, frame: 0x3c3a36 },
    crown: { kind: 'none' },
  },
  fronts: [
    // slots as they are strewn over the west wall: upright ones under the eave, by ones, twos and threes, and panes as tall as doors between narrower ones below
    { near: [-0.4, -24], storeys: [2], windows: { at: [9.4, 10.5, 11.6, 14, 16.9, 18, 21, 23.2, 24.4, 25.6, 28.2, 31.3, 32.4, 36.2, 37.3, 39.1, 40.9, 42], ...SLOT } }, // prettier-ignore
    {
      near: [-0.4, -24],
      storeys: [1],
      windows: {
        ...{ at: [{ at: 10, width: 0.5 }, 12, { at: 14.4, width: 0.5 }, 16.4, { at: 18.6, width: 0.5 }, 20.5, { at: 23, width: 0.5 }, 25, { at: 27.4, width: 0.5 }, { at: 29, width: 1.9 }, { at: 31, width: 0.5 }, { at: 32.2, width: 1.15 }], group: 1 }, // prettier-ignore
        ...{ width: 1.5, sill: 0.03, head: 3.2, panes: [2, 2] },
      },
    },
    { near: [6.7, 9], storeys: [2], windows: { at: [1.3, { at: 3.6, width: 0.45, sill: 0.2, head: 3.25 }, 9.4, 10.6], ...SLOT } },
    { near: [6.7, 9], storeys: [1], windows: { at: [{ at: 2.3, width: 0.6, sill: 0.4, head: 2.7 }], group: 1 } },
    { near: [16.5, 14], windows: null }, // the south end is bare
    { near: [21.8, -23.75], piers: { every: 6.4, width: 0.16, out: 0.7, surface: 'metal', colour: 0xa8301f, wear: 0.1 } },
    {
      near: [21.8, -23.75],
      storeys: [1, 2],
      glazed: { across: 24, up: [1, 2.4], frame: 0x55595c },
    },
    { near: [21.8, -23.75], storeys: [0], windows: { every: 3.2, width: 1.6, sill: 1.6, head: 2.6 } },
  ],
  // pale sheet in one low fold, its eave far out over the walk in the west; its openings are over the lights of the upper room
  roof: {
    ...{ kind: 'folded', ridge: [[10.4, -61], [10.4, 15]], slope: 0.055, thick: 0.34 }, // prettier-ignore
    eave: [0.9, 1.5, 1.5, 2.1, 1.4, 0.9, 1.2], // from the north end round by the west; its corner stands far out over the main door
    wall: { surface: 'stone', colour: TRAVERTINE },
    openings: LIGHTS.at.map(z => [LIGHTS.x, z, LIGHTS.wide + 0.6, LIGHTS.long + 0.6]),
    dormers: [[7.8, -44.9], [7.2, -35.1], [7.3, -2.8], [15.8, 11]].map(at => ({ at, wide: 4.2, deep: 1.9, high: 1.05, turn: 0.12 })), // prettier-ignore
    // two by two over the kitchen's shafts, and the stack of the stoves
    boxes: [
      ...[-36.5, -33.6, -26.6, -10.8, -8, -3.7, -0.8].flatMap(z =>
        [13.8, 15.4].map(x => ({ at: [x, z], wide: 1.25, deep: 0.75, high: 0.36 })),
      ),
      { at: [9.6, -16.4], wide: 2.2, deep: 1.5, high: 1.7 },
    ],
  },
};

// troughs of the same stone as the walls on either side of its two gates, each with a clipped spiral
const troughs = {
  thing: 'planter',
  box: { wide: 2.4, deep: 0.9, high: 0.7, rim: 0.05, color: TRAVERTINE },
  plant: { high: 1.9, wide: 0.75 },
  places: [
    [-3.6, -6.15, 1.03],
    [1.8, 5.65, 0.68],
    [-0.4, -38.75, 1.5],
    [-0.1, -47.75, 1.5],
  ],
};

// the bank's machine in the west wall, between two groups of windows
const cashpoint = { thing: 'cashMachine', sign: 'ATM', band: 0x1f4e8c, y: -0.12, places: [[-1.2, -11.82, -Math.PI / 2 - 0.066]] };

// The terrace over the valley, a storey above the land: slate, a rail of glass, cream parasols in a row at its edge, tables of cane chairs, two flat white roofs along the wall.
const TERRACE = [[21.47, 5.3], [28.7, 5.3], [28.7, -25.6], [26.2, -25.6], [26.2, -39.8], [21.9, -39.8]]; // prettier-ignore
const PARASOLS = [-22.7, -19.1, -15.8, -12.3, -9, -5.2, -1.6, 2].map((z, i) => [28.05, z, -(Math.PI / 4 + 0.05 * Math.sin(i * 7))]);
const DARK = { surface: 'metal', colour: 0x474c50 };

// The first two roofs cover the tables, the third the delivery door on the lower level.
const ROOF_SPANS = [
  [-14, 0.6],
  [-39.6, -24.8],
  [-56.6, -44.6],
];
const WHITE_ROOF = { under: 3.35, thick: 0.2, surface: 'paint', colour: 0xdedcd4, wear: 0.4 };
const POSTS = { size: [0.12, 0.12], surface: 'metal', colour: 0x3a3d3f };
const SHELTERS = ROOF_SPANS.map(([from, to]) => ({
  outline: [[22.1, from], [22.1, to], [25.5, to], [25.5, from]], // prettier-ignore
  ...WHITE_ROOF,
  piers: { places: [0.03, 0.35, 0.67, 0.97].map(share => [25.4, from + (to - from) * share]), ...POSTS },
}));

// Leave the pole side free, and space by the door to join the aisle.
const BY_GLASS = [-11.6, -8.6, -5.6, -2.6, -28.4, -31.6, -34.8];
const TABLES_THERE = [...PARASOLS.map(([x, z]) => [x - 1.38, z, 3, 0.26]), ...BY_GLASS.map((z, i) => [23.15, z, i ? 4 : 3, 0.35])];

/** Tables and their chairs, in plan metres. The first two seats face each other, parallel to the aisle. */
export const TERRACE_TABLES = TABLES_THERE.map(([x, z, chairs, apart]) =>
  tableWithChairs([x, z], {
    wide: 1.06,
    deep: 1.06,
    chairs,
    apart,
    turn: Math.PI,
    table: { thing: 'table', wood: 0x817e78 },
    chair: { thing: 'wovenChair', cane: 0x2a2725, metal: 0x232323 },
  }),
);

// Keep the middle clear for two diners' trays, one from each end.
const napkins = { thing: 'napkinBox', color: 0xe1e0d6, y: 0.76, places: TABLES_THERE.map(([x, z]) => [x + 0.41, z]) };
const tea = { thing: 'teaGlass', y: 0.76, places: TABLES_THERE.filter((_, i) => i % 3).map(([x, z]) => [x - 0.4, z]) };

/** What stands before its doors, for the land and the place; the plan has nothing of it. */
export const around = {
  things: [
    ...[troughs, cashpoint, ...TERRACE_TABLES.flat(), napkins, tea],
    { thing: 'planter', box: { wide: 2.1, deep: 0.8, high: 0.5, rim: 0.05, color: 0x8f8d88 }, plant: { high: 1.1, wide: 0.9 }, places: [-23.4, -20.9, -18.4].map(z => [22.7, z, Math.PI / 2]) }, // prettier-ignore
    // purple banners on the upper wall, and two flags on bowed rods by the doors
    { thing: 'wallBanner', y: 5.1, wide: 0.9, long: 2.8, cloth: PURPLE, places: [[-1.45, -8.4, -Math.PI / 2 - 0.066]] },
    { thing: 'wallBanner', y: 3.1, wide: 0.55, long: 1.8, cloth: PURPLE, places: [-16.1, -20.5, -24.8, -29.3].map(z => [(z + 2.85) * -0.0662 - 1.86, z, -Math.PI / 2 - 0.066]) }, // prettier-ignore
    { thing: 'featherFlag', flag: { cloth: 0x4b2a63 }, y: -0.7, places: [[-3.6, -50.6, 1.9]] },
    { thing: 'featherFlag', flag: { cloth: 0x4b2a63 }, places: [[-3.4, 1.6, 2.4]] },
    // bags put down beside the tables, out of the aisle
    {
      thing: 'dayPack',
      color: 0x30425a,
      places: [
        [27.5, -18.1, 0.65],
        [22.55, -7.6, -1.25],
      ],
    },
    { thing: 'clothBag', places: [[27.7, -6.2, -0.32]] },
    // what the cats are fed from, behind the trough
    {
      thing: 'bowl',
      wide: 0.19,
      high: 0.06,
      color: 0x9da3a6,
      places: [
        [0.95, 7.1, 0],
        [1.2, 7.35, 1],
      ],
    },
    // lamps on the wall under the white roofs, at the glass doors and over the yard
    { thing: 'wallGlobe', y: 2.55, places: [-15.6, -12.2, -6, -0.6, -27.6, -36].map(z => [21.53 - z * 0.0095, z, Math.PI / 2]) },
    { thing: 'wallGlobe', y: 2.9, places: [[-1.77, -3.5, -Math.PI / 2 - 0.066], [2.22, 3.41, -0.89], [0.59, -39.1, -Math.PI / 2 - 0.066], [1.12, -47.3, -Math.PI / 2 - 0.066]] }, // prettier-ignore
    { thing: 'wallGlobe', y: -1, places: [[22.01, -50, Math.PI / 2]] },
    // the yard before the delivery door
    { thing: 'wheeledBin', y: -3.6, places: [-55.6, -54.8, -54].map((z, i) => [22.75, z, Math.PI / 2 + 0.1 * (i - 1)]) },
    { thing: 'palletPile', y: -3.6, places: [[23.2, -48.2, 0.08], [24.7, -48.4, -0.12]] }, // prettier-ignore
    { thing: 'crate', y: -3.6, places: [[22.8, -46.6, 0.3], [23.5, -46.4, 1.2]] }, // prettier-ignore
  ],
  decks: [{ outline: TERRACE, y: 0, thick: 0.35, surface: 'flags', colour: 0x5a5e60, wear: 0.45, rail: { glass: true, colour: 0x9aa0a2, hand: 0x8f8b84 }, open: [[21.7, -17]] }], // prettier-ignore
  porches: [
    SHELTERS[0],
    // the column under the corner of the eave
    { outline: [[0.38, 3.36], [0.38, 3.84], [0.86, 3.84], [0.86, 3.36]], under: 7.74, thick: 0.1, ...DARK, piers: { places: [[0.62, 3.6]], size: [0.34, 0.34], round: true, ...DARK } }, // prettier-ignore
    SHELTERS[1],
    { ...SHELTERS[2], y: -3.6, under: 3.1 },
    // what carries the terrace
    {
      outline: TERRACE.map(([x, z]) => [x > 24 ? x - 0.4 : x + 0.35, z + (z > 0 ? -0.4 : 0.4)]),
      ...{ y: -6.2, under: 5.55, thick: 0.3, colour: 0xa29d92 },
      piers: { places: [4.4, -1.6, -7.6, -13.6, -19.6, -24.8].map(z => [28, z]).concat([[25.4, -32], [25.4, -38.8]]), size: [0.4, 0.4] }, // prettier-ignore
    },
  ],
  parasols: [{ places: PARASOLS, y: 0, reach: 2.1, sides: 4, height: 2.35, rise: 0.5, hem: 0.2, colours: [0xe6dfca], hemColour: 0xe2dac4, pole: 'metal' }], // prettier-ignore
  services: { pipes: 11, boxes: 0, units: 0, hoods: 0, lights: 0, stairs: 0, seed: 59, colour: 0x4a5054 },
  // the last one climbs the bank from the slate to the campus's footpath
  flights: [
    {
      from: [-1.7, -43],
      to: [0.3, -43.13],
      y0: -0.8,
      y1: 0,
      width: 7,
      steps: 5,
      colour: 0x4a4b4d,
      rail: { at: [0, 1], high: 0.9, bars: 1, surface: 'metal', colour: 0x55595c },
    },
    {
      from: [-6.45, 1],
      to: [-11.4, 1],
      y0: 0,
      y1: 2,
      width: 3,
      steps: 13,
      colour: 0x6b6a68,
      rail: { at: [0, 1], high: 0.9, bars: 1, surface: 'metal', colour: 0x55595c },
    },
  ],
  // slate flags before the main door and along the wall as far as the cash machine and the windows past it, and on either side of the steps to the north one, as far as the troughs stand
  aprons: [
    [
      [-6.5, 2.25],
      [-5.8, -5.4],
      [-4.3, -7.8],
      [-3.9, -13.4],
      [-1.2, -13.4],
      [-1.3, -7.4],
      [-1.9, -3],
      [1.7, 2.75],
      [3.9, 5.6],
      [2.6, 8.2],
      [-2.8, 8.65],
    ],
    [
      [-1.6, -39.6],
      [-1.6, -37.3],
      [0.45, -37.3],
      [0.6, -39.6],
    ],
    [
      [-1.4, -49.2],
      [-1.4, -46.7],
      [1, -46.7],
      [1.15, -49.2],
    ],
  ]
    .map(outline => ({ outline, y: 0, surface: 'flags', colour: 0x4b5056, edge: { width: 0.18, surface: 'granite', colour: 0x8d877d } }))
    .concat({ outline: [[22.2, -57], [22.1, -40.6], [30, -40.6], [30, -57]], y: -3.6, surface: 'concrete', colour: 0x9d988c }), // prettier-ignore
};

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'street', eye: [-26, 1.7, 6], look: [0, 4, -12] },
  { name: 'door', eye: [-9, 1.7, 7], look: [0, 3, 0] },
  { name: 'north gate', eye: [-14, 0.8, -46], look: [1, 3, -43] },
  { name: 'east front', eye: [52, 9, -52], look: [22, 3, -22] },
  { name: 'roof', eye: [-14, 17, 16], look: [14, 6, -20] },
  { name: 'hall', eye: [9.5, 1.7, 1], look: [15, 1.4, -28] },
  { name: 'upper room', eye: [15, 5.7, 5], look: [15, 5, -30] },
  { name: 'counters', eye: [9.2, 5.7, -27], look: [3, 5, -17] },
  { name: 'window', eye: [15.5, 5.7, -20], look: [40, 3, -34] },
  { name: 'basins', eye: [11.6, 1.7, -2.6], look: [8, 1.3, -5.8] },
  { name: 'kitchen', eye: [19.6, -1.9, -21.8], look: [11, -2.7, -36] },
  { name: 'scullery', eye: [19.6, -1.9, -10.6], look: [10, -2.7, -18] },
];

/**
 * Who uses it and when, for those who live there: the room, what they do, on which things they sit or before which they stand, the hours it lasts
 * (`[from, to, share of the places taken]`), and by which doors they come. Between two of the hours it fills or empties.
 */
export const life = [
  { room: 'lowerHall', does: 'eat', on: 'chair', by: ['main', 'north'], hours: [[11.75, 12.25, 0.6], [12.25, 13.25, 0.95], [13.25, 13.75, 0.5], [17.5, 19.25, 0.55]] }, // prettier-ignore
  {
    room: 'upperRoom',
    does: 'eat',
    on: 'paddedChair',
    by: ['main', 'north'],
    hours: [
      [12, 13.5, 0.85],
      [13.5, 16.5, 0.12],
      [17.75, 19, 0.35],
    ],
  },
  { room: 'quietRoom', does: 'eat', on: 'chair', by: ['north'], hours: [[12.25, 13.5, 0.6]] },
  {
    room: 'servery',
    does: 'queue',
    before: 'warmCounter',
    carry: 'mealTray',
    hours: [
      [11.75, 13.5, 1],
      [17.5, 19, 0.6],
    ],
  }, // of both storeys: from the trays along the rail to the till
  {
    room: 'servery',
    does: 'serve',
    behind: ['warmCounter', 'coldCounter', 'till'],
    hours: [
      [11.5, 14, 1],
      [17.25, 19.25, 1],
    ],
  },
  {
    room: 'lowerHall',
    does: 'wash hands',
    before: 'washbasins',
    hours: [
      [11.75, 13.5, 0.7],
      [17.5, 19, 0.4],
    ],
  },
  {
    room: 'lowerHall',
    does: 'clear',
    at: 'trayTrolley',
    carry: 'usedTray',
    hours: [
      [12, 14, 1],
      [18, 19.5, 1],
    ],
  },
  {
    room: 'scullery',
    does: 'wash up',
    before: ['hoodWasher', 'steelSink'],
    hours: [
      [9, 11.5, 0.3],
      [12, 15.5, 1],
      [18, 20, 1],
    ],
  },
  {
    room: 'kitchen',
    does: 'cook',
    before: ['busyStove', 'steelTable', 'tiltKettle'],
    hours: [
      [7.5, 13, 0.8],
      [13, 15.5, 0.3],
      [15.5, 18.5, 0.7],
    ],
  },
  { room: 'southHall', does: 'read the board', before: 'noticeBoard', hours: [[8.5, 18, 0.3]] },
];

/** Drawn after the map and pictures of the place, each with its year where one is told. */
export const known = [
  'outline (map)',
  'two storeys, 8 m, honey travertine in courses, slots in groups, drainpipes (street view 2014)',
  'pale sheet roof in one low fold with seven roof lights and four dormers, eave 1.5 m out over grey boards (satellite 2026, photograph 2022)',
  'two glass walls 5 x 7 m on the west with four double steel leaves each: the south one level on dark slate, the north one up five dark steps that narrow',
  'the dark blue round column',
  'a terrace over the valley, 7 x 31 m, slate, rail of glass, cream parasols of 3 m, dark cane chairs, two flat white roofs along the wall (satellite 2026, photograph 2021)',
  'a cash machine in the west wall (street view 2014)',
  'upper room 50 x 14 m along the east: boards with roof lights, ring lamps of shavings 1.6 m, striped grey stone, long tables with turned legs, black and red chairs, dark bench, glass wall with red braces, servery on the west behind a low wall, stair well at the window',
];
/** Nobody could look these up: mend them here when somebody has been there. */
export const guessed = [
  'floor at -7.4 m, between the two doors of the land model',
  'the lower hall under the upper room, with a serving line of its own',
  'the kitchen, stores, staff room and delivery door in a storey under it, open to the east where the land falls',
  'the service stair',
  'the scullery beside the kitchen',
  'the steps from the slate up to the footpath',
  'what carries the terrace, the yard before the delivery door',
  'the room apart at the north end',
  'red braces drawn as upright piers',
  'the basins and boards in the lower hall',
  'the hours of its meals',
];
