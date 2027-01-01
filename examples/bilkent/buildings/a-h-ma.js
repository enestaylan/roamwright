/**
 * A, H and MA: economics and administration round a long hall open through all floors, the arm H to the east along the lane, and the Faculty of Business
 * Administration at the south-east. The land rises along it by a storey: from the west, from the lane and down a few steps from the avenue one comes in on the
 * lowest floor, from the promenade on the one above. MA's rooms to the south lie in the earth on the lowest; the photograph of its door (south-middle 49), the nine
 * steps down to it on the map and the numbers of its rooms (MAZ and three floors over it) say so.
 *
 * The plan lies along the house's own walls, [0, 0] in the middle of A's west side; T (t.js) stands wall to wall with it and has the same frame. Its outline is
 * from OpenStreetMap (© OpenStreetMap contributors, ODbL). Known: the outline, the doors, the long hall with its galleries, parapets, pale blue columns, dado and
 * the two broad flights of marble, MA's high white hall and its café with a black counter, the numbers of many rooms. How the rooms lie, the other stairs, the
 * insides of H and what is taught where are a guess.
 *
 * @module
 */
import { storeyRooms } from 'roamwright/geometry/premises/storey-pattern.js';
import { lounge, seatedRound, studyTables } from 'roamwright/geometry/rooms/furniture-groups.js';
import { COURT_WALL, courtFront } from '../court-front.js';
import { FACULTY_WALL } from '../data/houses.js';
import { AUDIENCE, board, dressedAs, hose, picture, pots, seats, standing } from '../dress.js';
import { entrances } from '../faculty-entrances.js';
import { forUse } from '../house-uses.js';
import { CHANGES, DAY, EVENING, LECTURES, OFFICE } from '../hours.js';
import { TRADE } from '../notices.js';

const ROUGHCAST = FACULTY_WALL.A,
  PALE = 0xe2e4e6,
  TRAVERTINE = 0xcdbfa4,
  TILES = 0xb0573a,
  BLUE = 0x8fb6c9,
  DARK = 0x181d1a,
  OAK = 0x9a6b3c,
  BRICK_RED = 0xa8443a,
  LEATHER = 0x3a3634,
  MARBLE = 0xdedad0,
  QUARTER = Math.PI / 2;

const STEPS = { turns: 1, surface: 'stone', colour: 0xd8d4ca },
  // the broad ones of the long hall, straight up to its two ends, between closed white sides
  BROAD = { ...STEPS, turns: 0, wide: 2.5, rail: { high: 1, colour: 0xf0eee9, hand: 0xe4dcc4, filled: true } };

const open = (to, more) => ({ to, kind: 'open', wide: 2, high: 2.6, ...more }),
  easy = (thing, cloth, ...middles) => [
    { thing: 'roundTable', wide: 0.8, high: 0.45, places: middles },
    ...middles.map(middle => seatedRound(thing, middle, 4, 1.05, { cloth })),
  ];

// Each of the three wings has its own ways: A of white marble with a grey foot, H of warm tiles and oak, MA of travertine and white.
const MARBLED = {
    floor: { surface: 'stone', colour: MARBLE, wear: 0.12 },
    wall: { dado: { high: 1.1, surface: 'granite', colour: 0x8f9090 } },
  },
  OAKEN = {
    floor: { surface: 'tile', colour: 0xb58f6a, wear: 0.2 },
    wall: { surface: 'paint', colour: 0xf2ead9, wear: 0.08, dado: { high: 1, surface: 'wood', colour: OAK } },
  },
  WHITE = { floor: { surface: 'stone', colour: TRAVERTINE, wear: 0.1 }, wall: { surface: 'paint', colour: 0xf7f6f2, wear: 0.03 } };

const KIOSK = { slats: 0x4a322a, top: 0xb9a78c, board: 0x6e2227 };
const BLACK_COUNTERS = [
  { thing: 'coffeeCounter', against: 'back', along: 0.36, off: 1.1, told: { wide: 2.6, color: DARK } },
  { thing: 'cakeCounter', next: 0.02, told: { wide: 2, color: DARK } },
  { thing: 'shopCounter', next: 0.02, told: { color: DARK } },
  { thing: 'menuBoard', against: 'back', along: 0.5, off: 0, up: 1.75 },
  { thing: 'drinksCabinet', against: 'back', along: 0.08 },
  { thing: 'tubeTable', told: { wide: 0.75, deep: 0.75, top: { color: OAK } }, along: [0.5, 0.7], rows: [3, 4], beside: 1.25, aisle: 1.3, seats: ['shellChair', { shell: 0x5a5f58 }], sides: 2, many: 1, bears: [['cup', -0.3, 0.3], ['cup', 0.3, -0.3]] }, // prettier-ignore
  { thing: 'sortingBins', against: 'front', along: 0.95 },
];

const HALL = { north: -20.2, south: 13, west: 8, east: 15.6 },
  ALL = [
    ...[[0.5, -48.6], [30.2, -48.6], [30.2, -46.2], [59.3, -46.1], [59.2, -48.5], [64.1, -48.7], [64.1, -47], [69.7, -46.8], [69.4, -39.4], [72, -39.2]], // prettier-ignore
    ...[[71.7, -34.8], [69, -34.7], [68.7, -28.6], [66, -26.3], [57.1, -26.1], [53.1, -21.6], [44.9, -22], [44.6, -27.1], [40.2, -27.1], [36.1, -22.7]], // prettier-ignore
    ...[[32.2, -22.7], [30.2, -20.2], [30.2, -11.9], [26.2, -8.3], [26.4, -5.1], [29.9, -4.9], [32, -2.9], [32.1, 2.6], [27.1, 7], [20.9, 7.3]], // prettier-ignore
    ...[[20.8, 11.6], [23, 14.1], [23.1, 19.8], [18.7, 22.7], [18.6, 26.1], [22.9, 29.4], [23.4, 35.2]], // prettier-ignore
  ],
  SOUTH = [
    ...[[18.6, 38.2], [18.6, 40], [31.4, 39.4], [31.4, 35.2], [63.8, 35.2], [63.6, 19.1], [86.2, 19.1], [87, 40.4], [82.6, 40.2], [82.7, 46]], // prettier-ignore
    ...[[77.6, 46.1], [77.6, 53.2], [70.1, 53.1], [64.7, 58.7], [60.1, 58.9], [57.7, 56.3], [57.6, 52.4], [54.6, 52.4], [48.9, 59], [44.1, 59]], // prettier-ignore
    ...[[41.9, 56.6], [41.7, 52.3], [38.9, 52.2], [32.7, 58.9], [28.2, 59.2], [25.4, 57], [25, 53], [19.2, 53.1], [15.2, 49], [3.2, 48.9]], // prettier-ignore
    ...[[2.6, 41.6], [0.8, 41.2]], // prettier-ignore
  ],
  WEST = [[-2.2, -25.6], [-2.1, -30.9], [0.8, -31], [0.5, -38.2]]; // prettier-ignore

// A's north end, where one comes in, and H beside it.
const NORTH = {
  ...{ cut: 'x', at: [30.2] },
  parts: [
    {
      ...{ cut: 'z', at: [-38.2, -30.6] },
      parts: [
        {
          cut: 'x',
          at: [7, 16.7, 26.4],
          parts: [{ slot: 'link', to: 'foyer' }, { slot: 'classes', to: 'foyer', towards: '+x' }, { slot: 'lane' }],
        },
        {
          ...{ name: 'foyer', ...MARBLED, sides: { northHall: 'open' } },
          doors: [open('corridorH')],
          things: [
            board(TRADE, [11.4, -38.09], [21, -38.09]),
            seats([18.2, -37.86]),
            ...studyTables(BLUE, [22.6, -32.6], [26, -32.6]),
            ...lounge(BRICK_RED, [9.4, -33.6], [13.4, -33.6]),
            { thing: 'sortingBins', places: [[8.5, -37.8, 0]] },
            standing(TRADE, [18.6, -32.6, QUARTER]),
            pots([29.5, -31.4]),
          ],
        },
        {
          ...{ cut: 'x', at: [5.6, 18] },
          parts: [
            { name: 'stairNorth', ...MARBLED, doors: [open('foyer')] },
            {
              ...{ name: 'northHall', ...MARBLED, sides: { hall: 'open' } },
              things: [
                picture([5.63, -28.4, QUARTER], [5.63, -26.2, QUARTER], [5.63, -24, QUARTER]),
                board(TRADE, [17.89, -26.4, -QUARTER]),
                pots([17.3, -21], [17.3, -29.8]),
              ],
            },
            { slot: 'eastRoom', to: 'northHall', sign: '{name}' },
          ],
        },
      ],
    },
    {
      ...{ cut: 'z', at: [-36.4, -33.8] },
      parts: [
        {
          cut: 'x',
          at: [40, 49.6, 59.2, 66.9],
          parts: [{ slot: 'laneSide', to: 'corridorH', towards: '+x' }, { slot: 'end' }],
        },
        {
          ...{ name: 'corridorH', ...OAKEN },
          things: [
            board(TRADE, [43.6, -36.29], [62.4, -36.29]),
            board(TRADE, [51, -33.91, Math.PI]),
            seats([35, -36.06], [53.4, -36.06], [62.4, -34.14, Math.PI]),
            hose([41.2, -36.29]),
            pots([71.2, -35.3]),
          ],
        },
        {
          ...{ cut: 'x', at: [40, 44.7, 57] },
          parts: [
            { slot: 'laneDoor', to: 'corridorH' },
            { name: 'stairEast', ...OAKEN, doors: [open('corridorH')] },
            { slot: 'southH', to: 'corridorH' },
          ],
        },
      ],
    },
  ],
};

// A's body: rooms along the west, the hall between its two galleries, and the bays to the east.
const WEST_ROOMS = [-20.2, -12, -4, 4, 12, 20];
const BODY = {
  ...{ cut: 'x', at: [5.6, HALL.west, HALL.east, 18] },
  parts: [
    {
      ...{ cut: 'z', at: [...WEST_ROOMS.slice(1), 28] },
      parts: [
        { slot: 'west', to: 'galleryWest', sign: '{name}' },
        { name: 'stairSouth', ...MARBLED, sides: { galleryWest: 'open' } },
      ],
    },
    {
      ...{ name: 'galleryWest', ...MARBLED, sides: { hall: 'open', northHall: 'open' } },
      things: [
        picture(...[-14.2, -6.2, 1.8, 9.8].map(z => [5.63, z, QUARTER])),
        seats([5.94, -16.4, QUARTER], [5.94, -0.4, QUARTER], [5.94, 15.8, QUARTER]),
        board(TRADE, [5.71, 24.4, QUARTER]),
        hose([5.71, -8.6, QUARTER]),
      ],
    },
    {
      ...{ cut: 'z', at: [HALL.south, 15.6] },
      parts: [
        { slot: 'hall' },
        { name: 'cross', ...MARBLED, sides: { hall: 'open', galleryWest: 'open', galleryEast: 'open' } },
        { slot: 'middle', to: 'cross', towards: '+z', sign: '{name}' },
      ],
    },
    {
      ...{ name: 'galleryEast', ...MARBLED, sides: { hall: 'open', northHall: 'open', bayNorth: 'open', baySouth: 'open' } },
      columns: { at: [-18, -13, -8, -3, 2, 7, 12].map(z => [16.1, z]), wide: 0.45, surface: 'paint', colour: BLUE },
      things: [picture([17.97, -14.6, -QUARTER], [17.97, -11, -QUARTER], [17.97, 0, -QUARTER]), hose([17.89, 3.4, -QUARTER])],
    },
    {
      ...{ cut: 'z', at: [-6.7, 7.2, 22.6] },
      parts: [
        { slot: 'bays', to: 'galleryEast', sign: '{name}' },
        { name: 'bayNorth', ...MARBLED, things: [...studyTables(BLUE, [20.8, 15], [20.8, 18.6]), pots([20, 8.2])] },
        { name: 'baySouth', ...MARBLED, things: [...easy('tubChair', BRICK_RED, [20.6, 31.4]), pots([22.6, 34.4])] },
      ],
    },
  ],
};

const CAFE = {
  ...{
    use: BLACK_COUNTERS,
    towards: '-z',
    sides: { galleryMA: 'glass' },
    floor: { surface: 'wood', colour: 0x6b4a30 },
  },
  ...{
    wall: { surface: 'paint', colour: 0xe9e3d6, dado: { high: 1.2, surface: 'tile', colour: 0x2f3432 } },
    lamps: { every: 3.4, power: 0.7 },
  },
  doors: [{ to: 'corridorMA', at: [58.7, 45.2], wide: 1.6, high: 2.3, leaves: 2, look: { panes: true, color: DARK } }],
};
// The auditorium (inside 103, 128): rust-brown tip seats that rise from a stage with a wood front, cream panels, the screen between rust curtains.
const AUDITORIUM = {
  ...{ towards: '+z', serves: 'lectureRoom', dressing: AUDIENCE },
  hall: {
    ...{ foot: [46.5, 57.32], yaw: 0, kind: 'auditorium', rows: 7, wide: 7.6, deep: 0.92, rise: 0.12, gap: 3.9, radius: 16 },
    floor: { floor: 0x676b98 },
    seats: { cloth: 0x893619, welt: 0xac7351 },
    stage: { wide: 4.44, deep: 2.64, high: 0.5, wood: 0xcdbfa4 }, // back to the wall
    boards: { thing: 'rollScreen', wide: 3.35, high: 2.1, y: 0, from: 1.1, color: DARK },
  },
  // The projection wall is only 4.49 m across. The front of the stage widens between the splayed side walls.
  raised: {
    area: [43, 53.7, 50, 56],
    high: 0.5,
    steps: [
      { at: [43, 54.55], wide: 1.1 },
      { at: [50, 54.55], wide: 1.1 },
    ],
    wall: null,
    wood: 0xcdbfa4,
    side: 0xcdbfa4,
  },
  things: [
    { thing: 'curtain', wide: 4.2, long: 2.88, y: 3.44, cloth: 0x7a3023, places: [[46.5, 58.65, Math.PI]] },
    { thing: 'lectern', wood: OAK, places: [[48.68, 55, Math.PI]], y: 0.5 },
    {
      thing: 'roundSpeaker',
      y: 2.4,
      places: [
        [40.375, 50.5, QUARTER],
        [54.625, 50.5, -QUARTER],
      ],
    },
  ],
  floor: { surface: 'cloth', colour: 0x676b98 },
  wall: { surface: 'panel', colour: 0xe2d9c6, dado: null, skirting: null },
  lamps: { size: 0.18, every: 2.6, power: 0.5 },
  doors: [{ to: 'corridorMA', at: [42, 45.2], wide: 1.6, leaves: 2, look: { color: OAK } }],
};

// Between two bays of MA one looks out.
const NOOK = { name: 'nook', ...WHITE, sides: { corridorMA: 'open' } },
  SEATED_NOOK = { things: [...easy('tubChair', BLUE, [56.1, 49.6]), pots([57, 51.8])] };

// The south end of A with its lobby, and MA: rooms on both sides of a corridor, between whose bays one looks out, and the high hall at the avenue.
const SOUTH_END = {
  ...{ cut: 'x', at: [31.4] },
  parts: [
    {
      ...{ cut: 'x', at: [14] },
      parts: [
        { slot: 'corner', to: 'lobbySouth', towards: '-z' },
        {
          ...{ name: 'lobbySouth', ...MARBLED, sides: { galleryEast: 'open' } },
          things: [
            board(TRADE, [14.11, 42.6, QUARTER], [14.11, 46.2, QUARTER]),
            ...studyTables(BLUE, [28, 48], [28, 52]),
            ...easy('tubChair', LEATHER, [18.6, 46.6]),
            pots([30.6, 40.4], [14.8, 39.2]),
          ],
        },
      ],
    },
    {
      ...{ cut: 'x', at: [66] },
      parts: [
        {
          ...{ cut: 'z', at: [42.6, 45.2] },
          parts: [
            {
              ...{ cut: 'x', at: [40, 50, 60] },
              parts: [
                { slot: 'northMA', to: 'corridorMA', towards: '+x' },
                { name: 'stairMA', ...WHITE, doors: [open('corridorMA')] },
              ],
            },
            {
              ...{ name: 'corridorMA', ...WHITE, doors: [open('lobbySouth'), open('galleryMA')] },
              things: [
                board(TRADE, [35, 42.71]),
                board(TRADE, [50.4, 45.09, Math.PI]),
                seats([44.6, 42.94], [37, 44.86, Math.PI]),
                hose([54.6, 42.71]),
              ],
            },
            {
              cut: 'x',
              at: [40.3, 54.7, 57.5],
              parts: [{ slot: 'baysMA', to: 'corridorMA', towards: '-x' }, NOOK, { slot: 'last', to: 'corridorMA', towards: '-x' }],
            },
          ],
        },
        {
          ...{ cut: 'x', at: [69] },
          parts: [
            {
              ...{ name: 'galleryMA', ...WHITE, sides: { hallMA: 'open', landingMA: 'open' } },
              things: [picture([66.03, 38, QUARTER], [66.03, 40.4, QUARTER])],
            },
            {
              ...{ cut: 'z', at: [38] },
              parts: [
                {
                  name: 'landingMA',
                  ...WHITE,
                  sides: { hallMA: 'open' },
                  doors: [open('corridorNorthMA')],
                  things: [picture([71.4, 35.23], [79, 35.23], [81.4, 35.23])],
                },
                { name: 'hallMA', ...WHITE },
              ],
            },
          ],
        },
      ],
    },
  ],
};

// All the floors but the lowest: MA's northern wing lies beside A's body.
const WHOLE = {
  ...{ cut: 'z', at: [HALL.north, 35.2] },
  parts: [
    NORTH,
    {
      ...{ cut: 'x', at: [50] },
      parts: [
        BODY,
        {
          ...{ cut: 'x', at: [74, 76.4] },
          parts: [
            { cut: 'z', at: [27], parts: [{ slot: 'aheadWest', to: 'corridorNorthMA' }] },
            {
              ...{ name: 'corridorNorthMA', ...WHITE },
              things: [seats([74.34, 22, QUARTER]), picture([76.37, 30.4, -QUARTER], [74.03, 29.6, QUARTER]), pots([75.2, 19.9])],
            },
            { cut: 'z', at: [27], parts: [{ slot: 'aheadEast', to: 'corridorNorthMA' }] },
          ],
        },
      ],
    },
    SOUTH_END,
  ],
};
// The lowest: MA's northern rooms look out under the ceiling, those to the south lie in the earth, with the auditorium in the broadest bay.
const LOWEST = {
  ...{ cut: 'z', at: [HALL.north, 35.2] },
  parts: [
    NORTH,
    WHOLE.parts[1],
    {
      ...{ cut: 'x', at: [31.4] },
      parts: [
        {
          ...{ cut: 'x', at: [14] },
          parts: [
            { name: 'plantSouth', ...forUse('plant'), doors: [{ to: 'lobbySouth', at: [14, 40.2] }] },
            {
              ...{ cut: 'z', at: [45.2] },
              parts: [
                {
                  ...{ name: 'lobbySouth', ...MARBLED, sides: { galleryEast: 'open' } },
                  things: [board(TRADE, [14.11, 42.6, QUARTER]), pots([30.6, 36.4], [14.8, 36.4])],
                },
                { name: 'storeSouth', ...forUse('store'), doors: [{ to: 'lobbySouth', at: [22, 45.2] }] },
              ],
            },
          ],
        },
        {
          ...{ cut: 'x', at: [66] },
          parts: [
            {
              ...{ cut: 'z', at: [42.6, 45.2] },
              parts: [
                SOUTH_END.parts[1].parts[0].parts[0],
                SOUTH_END.parts[1].parts[0].parts[1],
                {
                  ...{ cut: 'x', at: [40.3, 54.7, 57.5] },
                  parts: [
                    { slot: 'baysMA', to: 'corridorMA', towards: '-x' },
                    { name: 'auditorium', ...AUDITORIUM },
                    { name: 'washroomMA', ...forUse('washroom'), doors: [{ to: 'corridorMA', at: [56.1, 45.2] }] },
                    { name: 'cafe', ...CAFE },
                  ],
                },
              ],
            },
            SOUTH_END.parts[1].parts[1],
          ],
        },
      ],
    },
  ],
};

const STAIRS = [
    { ...STEPS, area: [0.6, -29.2, 3.9, -22.8], up: '+z' },
    { ...STEPS, area: [0.8, 29.4, 5.3, 32.6], up: '-x' },
    { ...STEPS, area: [40.7, -32.3, 44, -27.3], up: '+z', surface: 'granite', colour: 0x8a7a68 },
  ],
  STAIR_MA = { ...STEPS, area: [61.2, 35.5, 64.5, 40.9], up: '-z' };

// The rooms along the west side of A, by their uses from the north.
const alongWest = (...uses) => uses.map((use, i) => [`{A}${i + 10}`, use, [5.6, WEST_ROOMS[i] + 1.4]]),
  washroomH = { name: 'washroomH', ...forUse('washroom'), doors: ['corridorH'] };
// What every floor has over the lowest, and what each has besides. MA's lowest is Z, as A's.
const EVERY = {
  link: [['{A}24', 'office', [1.9, -38.2]]],
  classes: [['{A}25', 'classroom', [15.7, -38.2]], ['{A}26', 'classroom', [25.4, -38.2]]], // prettier-ignore
  lane: { name: 'storeLane', ...forUse('store'), doors: [{ to: 'foyer', at: [28.3, -38.2] }] },
  eastRoom: [['{A}27', 'seminarRoom', [18, -22]]],
  laneSide: [['{H}32', 'classroom', [39, -36.4]], ['{H}33', 'classroom', [48.6, -36.4]], ['{H}34', 'classroom', [58.2, -36.4]], ['{H}35', 'classroom', [65.9, -36.4]]], // prettier-ignore
  end: washroomH,
  laneDoor: [['{H}01', 'office', [31.6, -33.8]]],
  southH: [['{H}02', 'office', [46, -33.8]], ['{H}03', 'seminarRoom', [58.4, -33.8]]], // prettier-ignore
  hall: { name: 'hall', over: 'hall' },
  middle: [['{A}28', 'classroom', [9.2, 15.6]]],
  bays: [['{A}29', 'seminarRoom', [18, -18.8]], ['{A}30', 'bayClass', [18, -5.3]]], // prettier-ignore
  aheadWest: [['deanMA{floor}', 'office', [74, 25.6]], ['officeMA{floor}A', 'office', [74, 33.8]]], // prettier-ignore
  aheadEast: [['meetingMA{floor}', 'meetingRoom', [76.4, 25.6]], ['officeMA{floor}B', 'office', [76.4, 33.8]]], // prettier-ignore
  corner: [['{A}31', 'classroom', [14, 36.6]]],
  northMA: [['{MA}02', 'classroom', [39, 42.6]], ['{MA}03', 'classroom', [49, 42.6]], ['{MA}04', 'classroom', [59, 42.6]]], // prettier-ignore
  baysMA: [['{MA}05', 'classroom', [32.4, 45.2]], ['{MA}06', 'classroom', [41.3, 45.2]]], // prettier-ignore
  nook: SEATED_NOOK,
  last: [['{MA}01', 'classroom', [58.5, 45.2]]],
};
const EASY_MA = [
  { thing: 'rug', wide: 4, deep: 4, places: [[73.6, 43]] },
  ...easy('tubChair', LEATHER, [73.6, 43]),
  pots([70, 39], [77, 45.4], [85.8, 39.2]),
];
const FIRST = {
  west: alongWest('office', 'office', 'meetingRoom', 'office', 'office', 'seminarRoom'),
  // one goes on from here over the lane into G
  end: {
    ...{ name: 'bridgeWay', ...OAKEN },
    doors: [open('corridorH', { wide: 1.8 }), { at: [69.6, -42.7], wide: 1.8, high: 2.4, kind: 'open', name: 'to G' }],
  },
  lobbySouth: {
    doors: [{ at: [22.1, 53], wide: 0.95, high: 2.3, leaves: 1, name: 'south-west', glazed: { wide: 5.2, high: 2.9, across: 5, up: [2.4, 0.5], frame: DARK, doors: [0.1, 0.3, 0.5, 0.7, 0.9] } }], // prettier-ignore
  },
  hallMA: { over: 'hallMA' },
};
const SECOND = {
  west: alongWest('office', 'meetingRoom', 'office', 'office', 'office', 'office'),
  southH: [['{H}02', 'meetingRoom', [46, -33.8]], EVERY.southH[1]],
  middle: [['{A}28', 'computerRoom', [9.2, 15.6]]],
  // over the promenade a glazed bridge begins there
  nook: { doors: [{ at: [56.2, 52.4], wide: 1.8, high: 2.4, kind: 'open', name: 'to V' }] },
  hallMA: { things: [...studyTables(BLUE, [79.6, 43]), pots([70, 39], [85.8, 39.2])] },
};
const THIRD = {
  west: alongWest('office', 'office', 'office', 'office', 'meetingRoom', 'office'),
  hallMA: { things: [...studyTables(BRICK_RED, [79.6, 43]), ...EASY_MA] },
};
// The gallery wall takes the board and screen. The window bay belongs behind the last row.
const classroom = { use: 'classroom', sign: '{name}' },
  // A narrow board on castors fits beside the desk without blocking the wall board.
  LIKE_ALL = { classroom, bayClass: { ...classroom, towards: '-x', style: { standingBoard: { wide: 1.4 } } } };
const rooms = (pattern, told, words) => storeyRooms(pattern, told, { uses: LIKE_ALL, use: 'classroom', words });

const BLIND = {
  base: null,
  wall: { surface: 'render', colour: 0x9e968d, wear: 0.2 },
  windows: null,
  bands: { low: -0.03, high: 0, out: 0.012, colour: 0x7d766e },
};

// Glass under the ceiling of the lowest storey, where the land stands against its wall.
const STRIP = { band: true, every: 1.5, sill: 2.6, head: 3.4, panes: [1, 1], bar: 0.07, frame: DARK, under: null };

/** The three houses as `readBuilding` takes them: one building, for one walks from each into the next on every floor. */
export default {
  name: 'İktisadi, İdari ve Sosyal Bilimler Fakültesi (A, H, MA)',
  ...{ at: [20, 150], y: 5.1, turn: -0.05 },
  outline: [...ALL, ...SOUTH, ...WEST],
  style: {
    ...dressedAs(TRADE, ['wonCup', 'book', 'globe', 'books', 'openBook']),
    wall: { surface: 'paint', colour: 0xf0eee9, wear: 0.1, skirting: { colour: 0x8f8c82, surface: 'granite' } },
    floor: { surface: 'tile', colour: 0xbfbbb0, wear: 0.2 },
    rail: { high: 1.05, colour: 0xf0eee9, hand: 0xe4dcc4 },
    door: { color: DARK },
  },
  front: {
    wall: { surface: 'render', colour: ROUGHCAST, wear: 0.06 },
    windows: {
      band: true,
      every: 1.5,
      sill: 0.95,
      head: 2.35,
      panes: [1, 1],
      bar: 0.07,
      frame: DARK,
      under: { surface: 'render', colour: PALE },
    },
    base: { high: 0.5, surface: 'concrete', colour: 0x8f8b82 },
    crown: { kind: 'parapet', high: 0.9, out: 0.03, overRoof: true }, // the tiles lie behind it
  },
  fronts: [
    { near: [0.5, -43], windows: null }, // against T
    // The olive frame on the north court, under its thin eave, ends at the turn towards the avenue. T stands against the west end of A's wall.
    ...courtFront([17, -48.6], { long: 29.7, bays: 8, top: 3, free: [0, 24.5] }),
    ...courtFront([44, -46.1], { long: 29.1, bays: 8, top: 3 }),
    ...[[30.2, -47.4], [59.2, -47.3], [61, -48.6], [64.1, -47.8], [67, -46.9]].map(near => ({ near, ...COURT_WALL })), // prettier-ignore
    { near: [0.6, -34.9], storeys: [0], windows: null },
    { near: [34, -22.7], storeys: [0], windows: null },
    { near: [31, -21.2], base: null, windows: null },
    { near: [22.1, 53], storeys: [1], windows: null },
    // the south ends of the bays, blind, a thin joint in the render at each floor
    ...[[25.2, 55], [26.8, 58.1], [30.4, 59], [43, 57.8], [46.5, 59], [58.9, 57.6], [62.4, 58.8]].map(near => ({ near, ...BLIND })), // prettier-ignore
    // left of the door to the lane a blind wall with a joint at each floor, right of it dark glass down to the ground
    { near: [30.2, -16], base: null, windows: null, bands: BLIND.bands },
    {
      near: [38, -25],
      storeys: [0],
      windows: {
        band: true,
        every: 1.5,
        sill: 0.95,
        head: 3.4,
        panes: [1, 2],
        bar: 0.07,
        frame: DARK,
        under: { surface: 'metal', colour: 0x20242a },
      },
    },
    // the land rises along the lowest storey: its windows are strips under the ceiling
    ...[
      [-1, 0],
      [28.2, -10],
      [26.3, -6.7],
      [28, -5],
      [31, -4],
      [32, 0],
      [29.6, 4.8],
      [24, 7.1],
      [20.9, 9.5],
      [21.9, 12.8],
      [23, 17],
      [20.9, 21.2],
      [18.6, 24.4],
      [20.7, 27.7],
      [23.1, 32],
      [42.4, -27.1],
      [44.7, -24.5],
      [49, -21.8],
      [55, -23.9],
      [61, -26.2],
      [67, -27.5],
      [68.8, -31.6],
    ].map(near => ({
      // prettier-ignore
      ...{ near, storeys: [0] },
      windows: STRIP,
    })),
    // MA: recessed strips of glass in the roughcast
    ...[
      [82.7, 43],
      [80, 46],
      [77.6, 50],
      [74, 53.1],
      [67.4, 55.9],
      [87, 30],
      [84.8, 40.3],
      [75, 19.1],
      [63.7, 27],
      [48, 35.2],
      [51.7, 55.7],
      [35.8, 55.5],
    ].map(near => ({
      // prettier-ignore
      near,
      wall: { surface: 'render', colour: 0x9e968d, wear: 0.2 },
      windows: {
        band: true,
        every: 1.4,
        sill: 0.6,
        head: 2.8,
        panes: [1, 2],
        bar: 0.06,
        frame: 0x212226,
        under: null,
      },
    })),
    // over the door of MA a dark grid of glass
    {
      near: [82.7, 43],
      storeys: [1],
      windows: { band: false, at: [2.9], width: 3.4, sill: 0.35, head: 2.8, panes: [6, 3], bar: 0.05, frame: 0x212226, under: null },
    },
    // the two walls in the corner by the door are green from the ground up to the third floor, without a window (south-middle 49)
    ...[[80, 46], [77.6, 50]].map(near => ({ near, storeys: [0, 1], windows: null })), // prettier-ignore
    // On the lowest floor those to the court have strips under the ceiling, and to the south, where the land lies higher than that floor, there is none.
    ...[[75, 19.1], [63.7, 27], [48, 35.2]].map(near => ({ ...{ near, storeys: [0] }, windows: { ...STRIP, sill: 2.9, head: 3.5 } })), // prettier-ignore
    ...[
      ...[[0.6, 45], [2.9, 45], [1.7, 41.4], [9, 48.9], [17, 51], [22.1, 53], [25.2, 55], [26.8, 58.1], [30.4, 59], [35.8, 55.5], [40.3, 52.2], [41.8, 54.5], [43, 57.8], [46.5, 59], [51.7, 55.7], [56, 52.4], [57.6, 54], [58.9, 57.6], [62.4, 58.8], [67.4, 55.9], [74, 53.1], [77.6, 50]], // prettier-ignore
    ].map(near => ({ near, storeys: [0], windows: null, base: null, bands: null })),
  ],
  // tiles over each wing and each bay; what lies under none of them is flat
  roof: {
    ...{ kind: 'pitched', slope: 0.3, eave: 0.6, surface: 'pantiles', colour: TILES, soffit: { surface: 'render', colour: 0x4b463a } },
    parts: [
      [
        [0, -48.6],
        [18.6, -48.6],
        [18.6, 48.6],
        [2.6, 48.6],
        [0.8, 41.2],
        [-2.2, -25.6],
      ], // A
      [
        [10, -48.6],
        [30.2, -48.6],
        [30.2, -20.2],
        [10, -20.2],
      ],
      [
        [16, -20.2],
        [30.2, -20.2],
        [30.2, -11.9],
        [26.2, -8.3],
        [16, -8.3],
      ], // its bays
      [
        [16, -8.3],
        [26.4, -5.1],
        [29.9, -4.9],
        [32, -2.9],
        [32.1, 2.6],
        [27.1, 7],
        [16, 7.3],
      ],
      [
        [14, 7.3],
        [20.8, 11.6],
        [23, 14.1],
        [23.1, 19.8],
        [18.7, 22.7],
        [14, 22.7],
      ],
      [
        [14, 26.1],
        [18.6, 26.1],
        [22.9, 29.4],
        [23.4, 40],
        [14, 40],
      ],
      [
        [20, -46.2],
        [69.6, -46.2],
        [69.4, -39.4],
        [72, -39.2],
        [71.7, -34.8],
        [68.7, -28.6],
        [66, -26.3],
        [20, -26.3],
      ], // H
      [
        [58, -48.4],
        [64.1, -48.7],
        [69.7, -46.8],
        [69.6, -36],
        [58, -36],
      ],
      [
        [30.2, -34],
        [44.6, -34],
        [44.6, -27.1],
        [36.1, -22.7],
        [32.2, -22.7],
        [30.2, -20.2],
      ],
      [
        [42, -34],
        [59, -34],
        [57.1, -26.1],
        [53.1, -21.6],
        [44.9, -22],
      ],
      [
        [14, 39.8],
        [66, 35.2],
        [66, 52.4],
        [14, 52.9],
      ], // MA, and its bays
      [
        [15.2, 44],
        [25.4, 44],
        [22, 53],
        [19.2, 53.1],
        [15.2, 49],
      ],
      [
        [25, 44],
        [41.7, 44],
        [41.7, 52.3],
        [32.7, 58.9],
        [28.2, 59.2],
        [25.4, 57],
      ],
      [
        [41.7, 44],
        [54.6, 44],
        [54.6, 52.4],
        [48.9, 59],
        [44.1, 59],
        [41.9, 56.6],
      ],
      [
        [57.6, 44],
        [70.1, 44],
        [70.1, 53.1],
        [64.7, 58.7],
        [60.1, 58.9],
        [57.7, 56.3],
      ],
      [
        [63.7, 19.1],
        [86.2, 19.1],
        [86.8, 40.3],
        [82.7, 46],
        [77.6, 53.2],
        [63.7, 53.1],
      ],
    ],
  },
  lifts: [{ area: [18, 5, 20.2, 7.2], door: '-x' }], // off the gallery on the east side of the hall
  storeys: [
    {
      height: 3.9,
      rooms: rooms(
        LOWEST,
        {
          ...{ classes: EVERY.classes, eastRoom: EVERY.eastRoom, end: washroomH, middle: [['{A}28', 'computerRoom', [9.2, 15.6]]], bays: EVERY.bays }, // prettier-ignore
          foyer: {
            doors: [
              open('corridorH'),
              {
                at: [0.6, -34.9],
                wide: 1.8,
                high: 2.4,
                leaves: 2,
                name: 'court',
                glazed: { wide: 5.4, high: 2.9, across: [0.9, 0.9, 1.8, 0.9, 0.9], up: [2.4, 0.5], frame: DARK },
              },
            ],
          },
          link: { name: 'link', ...MARBLED, sides: { foyer: 'open' }, doors: [{ at: [0.5, -43], wide: 3.2, high: 2.8, kind: 'open', name: 'from T' }], things: [picture([6.97, -41, -QUARTER], [6.97, -43.4, -QUARTER])] }, // prettier-ignore
          lane: {
            ...{ name: 'laneWay', ...MARBLED },
            doors: [open('foyer', { wide: 1.6 }), { at: [30.2, -47.2], wide: 1, high: 2.2, leaves: 1, name: 'lane' }],
          },
          laneSide: [['HZ57', 'classroom', [39, -36.4]], ['HZ58', 'classroom', [48.6, -36.4]], ['HZ59', 'classroom', [58.2, -36.4]], ['HZ60', 'classroom', [65.9, -36.4]]], // prettier-ignore
          laneDoor: {
            ...{ name: 'lobbyH', ...OAKEN },
            doors: [
              open('corridorH', { at: [34.2, -33.8] }),
              {
                at: [34.2, -22.7],
                wide: 1.6,
                high: 2.3,
                leaves: 2,
                name: 'lane main',
                glazed: { wide: 3.2, high: 2.42, across: [0.8, 1.6, 0.8], up: [2.3, 0.12], frame: DARK },
              },
            ],
            things: [
              { thing: 'doormat', wide: 2, deep: 1.2, places: [[34.2, -23.7]] },
              board(TRADE, [30.31, -29, QUARTER]),
              seats([30.54, -25.6, QUARTER], [39.66, -30.6, -QUARTER]),
              pots([39.2, -33]),
            ],
          },
          northMA: EVERY.northMA,
          baysMA: [['{MA}05', 'classroom', [32.4, 45.2]]],
          aheadWest: [['{MA}21', 'office', [74, 25.6]], ['{MA}22', 'office', [74, 33.8]]], // prettier-ignore
          aheadEast: [['{MA}23', 'office', [76.4, 25.6]], ['{MA}24', 'office', [76.4, 33.8]]], // prettier-ignore
          hallMA: {
            doors: [{ at: [82.7, 43.1], wide: 1.8, high: 2.4, leaves: 2, name: 'east main', glazed: { wide: 3.6, high: 2.4, across: [0.9, 1.8, 0.9], up: 1, frame: 0x212226 } }], // prettier-ignore
            things: [
              { thing: 'doormat', wide: 2.4, deep: 1.4, places: [[81.5, 43.1, QUARTER]] },
              standing(TRADE, [83.6, 39.2, Math.PI]),
              ...EASY_MA,
            ],
          },
          southH: [['HZ02', 'computerRoom', [46, -33.8]], EVERY.southH[1]],
          west: alongWest('office', 'office', 'meetingRoom', 'office', 'office', 'office'),
          hall: {
            ...{ name: 'hall', ...MARBLED },
            things: [
              ...studyTables(BLUE, [9.9, -8.6], [13.7, -8.6], [9.9, -0.2], [13.7, -0.2]),
              ...easy('tubChair', BRICK_RED, [10, -4.4], [13.6, -4.4]),
              pots([8.8, 4], [14.8, 4], [8.8, -11.8], [14.8, -11.8]),
              standing(TRADE, [11.8, 3.6, Math.PI]),
            ],
          },
          // the kiosk with its red board (south-middle/86); on which floor of A it stands, and in which corner, no picture tells
          baySouth: {
            things: [
              { thing: 'coffeeCounter', wide: 2.2, color: KIOSK.slats, top: KIOSK.top, places: [[20.5, 24.4, 0]] },
              { thing: 'cakeCounter', wide: 1.7, color: KIOSK.slats, places: [[22.5, 24.4, 0]] },
              { thing: 'drinksCabinet', places: [[22.9, 23.1, 0]] },
              { thing: 'menuBoard', y: 1.35, places: [[20.6, 22.71, 0]] },
              {
                thing: 'roomSign',
                plate: { from: 2.45, wide: 3.8, high: 0.5, thick: 0.08, color: KIOSK.board, second: KIOSK.board },
                name: { text: 'FIERO', high: 0.2, fit: 1.2, color: 0xf1ead9 },
                under: { text: '' },
                places: [[20.9, 22.71, 0]],
              },
              ...easy('tubChair', BRICK_RED, [20.6, 31.4]),
              pots([22.6, 34.4]),
            ],
          },
        },
        { A: 'AZ', H: 'HZ', MA: 'MA-Z' },
      ),
      stairs: [
        ...STAIRS,
        STAIR_MA,
        { ...BROAD, area: [69.1, 49.4, 75.9, 51.9], up: '-x' },
        { ...BROAD, area: [10.55, -20.1, 13.05, -12.7], up: '-z' },
        { ...BROAD, area: [10.55, 5.5, 13.05, 12.9], up: '+z' },
      ],
    },
    {
      height: 3.6,
      rooms: rooms(WHOLE, { ...EVERY, ...FIRST }, { A: 'A1', H: 'H1', MA: 'MA-1', floor: '1' }),
      stairs: [...STAIRS, STAIR_MA],
    },
    {
      height: 3.6,
      rooms: rooms(WHOLE, { ...EVERY, ...SECOND }, { A: 'A2', H: 'H2', MA: 'MA-2', floor: '2' }),
      stairs: [...STAIRS, STAIR_MA],
    },
    {
      height: 3.6,
      rooms: rooms(WHOLE, { ...EVERY, ...THIRD }, { A: 'A3', H: 'H3', MA: 'MA-3', floor: '3' }),
      front: { windows: { sill: 1.5, head: 2.3, under: null } }, // narrow strips at the top
    },
  ],
};

/** What stands outside it, in the plan's frame, heights over its ground floor: `things` as a room has them, `flights` as `layFlight` takes them (each foot is the
 *  land's level there), `colonnades` and `bridges` as the questions on the form of a plan have them. */
export const around = {
  services: {
    pipes: 15,
    boxes: 0.1,
    colour: 0x5b554c,
    bare: [
      [0.5, -43],
      [0.6, -34.9],
      [31, -21.2],
      [34, -22.7],
      [82.7, 43.1],
      [22.1, 53],
    ],
    seed: 11,
  }, // T stands against its west end
  ...entrances,
  ways: [
    {
      line: [
        [88.1, 30.4],
        [93.4, 30.1],
      ],
      width: 1.7,
    }, // from the pavement to MA without a step
    {
      line: [
        [30.3, -47.2],
        [31.8, -47.2],
        [31, -49.8],
      ],
      width: 1.6,
    }, // the small door in the shrubs of the lane
    {
      line: [
        [34.2, -17.4],
        [38.4, -15.6],
      ],
      width: 3,
    },
  ],
  bridges: [
    {
      from: [69.6, -42.7],
      to: [74.4, -53.6],
      y: 3.9,
      wide: 2.6,
      high: 3,
      wall: { surface: 'render', colour: ROUGHCAST },
      windows: { band: true, sill: 1, head: 2.3 },
      name: 'to G',
    }, // over the lane
    { from: [56.1, 52.4], to: [56.41, 68.96], y: 7.5, wide: 2.5, high: 3, glazed: true, name: 'to V' },
  ],
};

const CROSSINGS = [
  'foyer',
  'northHall',
  'galleryWest',
  'galleryEast',
  'cross',
  'corridorH',
  'corridorMA',
  'corridorNorthMA',
  'lobbySouth',
  'galleryMA',
];

/** Who is in it and when, for whoever lets people in: `use`, the things or the way of a room they use, `rooms` by name (all that have it, unless told), what they
 *  do, which `share` of the places is taken (or how `many` there are), and the hours of the clock. */
export const people = [
  { use: 'tabletChair', does: 'listen', with: ['book', 'laptop'], share: 0.6, hours: LECTURES },
  { use: 'whiteboard', does: 'teach', many: 1, hours: LECTURES },
  { use: 'computerPlace', does: 'write', share: 0.5, hours: [...DAY, ...EVENING] },
  { use: 'swivelChair', does: 'write', share: 0.6, hours: OFFICE },
  { rooms: CROSSINGS, use: 'corridor', does: 'walk', many: 45, hours: CHANGES },
  { rooms: CROSSINGS, use: 'corridor', does: 'walk', many: 9, hours: DAY },
  { use: 'stair', does: 'walk', many: 14, hours: CHANGES },
  { rooms: ['galleryWest', 'galleryEast', 'galleryMA'], use: 'rail', does: 'talk', many: 6, hours: DAY },
  {
    rooms: ['hall', 'foyer', 'bayNorth', 'lobbySouth'],
    use: 'shellChair',
    does: 'read',
    with: ['laptop', 'book', 'coffee'],
    share: 0.55,
    hours: [...DAY, ...EVENING],
  },
  {
    rooms: ['hall', 'baySouth', 'nook', 'hallMA', 'lobbySouth'],
    use: 'tubChair',
    does: 'talk',
    with: ['coffee', 'phone'],
    share: 0.5,
    hours: DAY,
  },
  { rooms: ['cafe'], use: 'shellChair', does: 'sit', with: ['coffee', 'phone', 'laptop'], share: 0.5, hours: [...DAY, ...EVENING] },
  { rooms: ['cafe'], use: 'coffeeCounter', does: 'serve', many: 2, hours: [...DAY, ...EVENING] },
  { use: 'beamSeats', does: 'wait', with: ['phone'], share: 0.3, hours: DAY },
];

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'avenue', eye: [101, 3.4, 47], look: [82, 4.2, 43] },
  { name: 'south-west', eye: [1.3, 5.6, 72], look: [26, 7.4, 52] },
  { name: 'lane', eye: [46, 4, -4], look: [34, 4.4, -24] },
  { name: 'hall', eye: [11.8, 1.7, -11.6], look: [11.6, 4, 12], fov: 72 },
  { name: 'gallery', eye: [6.8, 9.2, -18.4], look: [15, 6, 8], fov: 68 },
  { name: 'foyer', eye: [2.6, 1.7, -36.8], look: [22, 1.4, -31], fov: 68 },
  { name: 'hallMA', eye: [80.6, 1.7, 40.4], look: [70, 2.1, 50.4], fov: 72 },
  { name: 'cafe', eye: [64.5, 1.7, 56.9], look: [59.5, 1.1, 46], fov: 68 },
  { name: 'corridorH', eye: [31.4, 1.7, -35.1], look: [70, 1.4, -35.1] },
  { name: 'corridorMA', eye: [32.4, 1.7, 43.9], look: [66, 1.5, 43.9] },
];
