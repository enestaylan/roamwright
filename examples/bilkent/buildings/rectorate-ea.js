/**
 * The rectorate, EA (the eastern bar of OpenStreetMap way 195602068; map data © OpenStreetMap contributors, ODbL). The plan's frame is the bar's own: z along it, its
 * [0, 0] in the middle of the porch. Known: outline, eight storeys over the drive, sixteen bays, the plant room and the low red roof on top, the two revolving doors, the hall through two storeys with its gallery, relief, brown boards and black floor,
 * the three lifts in their black wall, the numbers of some classrooms, the radio 20 steps over the fifth floor, the red tiles on top. Guessed: every other inner wall.
 *
 * @module
 */
import { flown, hung } from '../flags.js';
import { lounge, porterDesk } from 'roamwright/geometry/rooms/furniture-groups.js';
import { DRESSED, board, hose, picture, pots, seats, standing } from '../dress.js';
import { forUse } from '../house-uses.js';
import { COMPUTING, ENGINEERING } from '../notices.js';

const CREAM = 0xe6dfcd,
  PIER = 0xcdc3ad, // the porch, of rough beige render
  BROWN = 0x4a3a2e,
  OAK = 0x6b4128, // of the doors, the boards under the ceilings and the strips on the columns
  WHITE = 0xeeeae0,
  BOARDS = { surface: 'wood', colour: 0x5a3a26 },
  TERRAZZO = { surface: 'granite', colour: 0x4a4540, wear: 0.08 },
  LIFTS_AT = [-7.6, -5.2, -2.8], // each 2.4 m, side by side across the hall from the revolving doors
  EAST = Math.PI / 2,
  WEST = -EAST,
  STONE = { surface: 'stone', colour: 0xb9ad98 };
const LIFT_WALLS = LIFTS_AT.map(z => ({ near: [-12.4, z + 1.2], surface: 'granite', colour: 0x1b1a1a, wear: 0.03 }));

/**
 * Its two long sides, by their photographs (north/37, 99, 102, 115): sixteen bays between piers. Over a ground floor of large windows lies a storey closed but for two small ones in each bay, over that
 * five rows of open balconies, whose windows, a broad and a narrow one, change places from bay to bay. The parapet of each bay is a piece of its own, before the piers, its ends cut back.
 */
const BAY = 81.4 / 16,
  LIT = 0xe4dfd2, // the parapets, weathered
  SHADED = 0xe2cda6, // the wall behind them, warmer
  RENDER = { surface: 'render', colour: LIT, wear: 0.34 },
  LARGE = { of: [{ at: BAY / 2 }], width: 3.9, sill: 0.55, head: 2.75, panes: [4, 1], frame: BROWN, sunk: 0.2 },
  SMALL = { sill: 1.25, head: 1.85, panes: [1, 1], frame: BROWN, of: [{ at: BAY / 2 - 0.62, width: 0.72 }, { at: BAY / 2 + 0.62, width: 0.72 }] }, // prettier-ignore
  PAIR = { at: null, every: BAY, mirror: true, sill: 0.95, head: 2.5, frame: BROWN, sunk: 0.2, of: [{ at: 1.05, width: 0.85, panes: [1, 1] }, { at: 3.2, width: 2.6, panes: [3, 1] }] }, // prettier-ignore
  PIERS = { every: BAY, width: 0.34, out: 1.1, ...RENDER, past: 0.95 },
  PIECES = { pieces: { slant: 0.22, gap: 0.015 } };
const bayLines = (...lines) => lines.map(i => -40.6 + i * BAY);
// Storey zero here is the closed row of small windows, a floor higher on the downhill side.
const CLOSED = { out: 1.25, storeys: [0], ...RENDER, ...PIECES };
const BANDS = [
  { low: -0.25, high: SMALL.sill, ...CLOSED },
  { low: SMALL.sill, high: SMALL.head, ...CLOSED },
  { low: SMALL.head, high: 2.93, ...CLOSED },
  { low: -0.45, high: 0, out: 1.1, storeys: [1, 2, 3, 4, 5, 6], ...RENDER },
  { low: -0.45, high: 1, back: 1.1, out: 1.25, storeys: [1, 2, 3, 4, 5], ...RENDER, ...PIECES },
  { low: -0.45, high: 1.05, back: 1.1, out: 1.25, storeys: [6], past: true, ...RENDER, ...PIECES },
];
const LONG_SIDE = {
  wall: { surface: 'render', colour: SHADED, wear: 0.3 },
  windows: PAIR,
  piers: PIERS,
  crown: { kind: 'parapet', high: 0.9, out: 0.06, ...RENDER },
};
const longSide = closed => ({
  ...LONG_SIDE,
  bands: BANDS.map(band => ({ ...band, storeys: band.storeys.map(i => closed + i) })),
});

const WARM = { every: 2.6, colour: 0xffdcae, power: 0.9 };
// What hangs in the upper half of the hall: ivy over the parapet, the relief on its side wall, lamps like globes on the columns.
const GALLERY = [
  ...[-7.4, -4.9, 5.3, 7.6].map((z, i) => ({ thing: 'hangingIvy', ivy: { wide: 1.7, long: [1.5, 0.9, 1.1, 1.7][i] }, y: 0.98, places: [[-5.86, z, EAST]] })),
  { thing: 'wallGlobe', y: 0.4, places: [[-5.86, -7.2, EAST], [-5.86, 1.2, EAST]] },
]; // prettier-ignore
// (the walls round the roof are thicker: the floor before their doors is broad enough there too)
const STAIR_TOWERS = [
  { area: [-12.9, -46.2, -9.7, -42.2], up: '-z', turns: 1, wide: 1.3 },
  { area: [-13, 42.3, -9.8, 46.1], up: '+z', turns: 1, wide: 1.3 },
];
const MAIN_STAIR = { area: [-13.3, 0.6, -9.9, 6], up: '+z', turns: 1, wide: 1.6 };
const LIFTS = LIFTS_AT.map(z => ({
  ...{ area: [-14.4, z, -12.4, z + 2.4], door: '+x', cabin: { walls: 'wood', mirror: true } },
  look: { color: 0xc3bcae },
}));
// What tells from afar where they are, on every storey.
const LIFT_SIGN = { thing: 'wordSign', sign: { wide: 2.4, high: 0.3 }, words: { text: 'ASANSÖR / LIFT', high: 0.15, fit: 2.2 }, y: 2.62, places: [[-12.3, -4, EAST]] }; // prettier-ignore
const LIFT_HALL = {
  walls: LIFT_WALLS,
  things: [LIFT_SIGN, seats([-9.1, -7.5, 0]), pots([-9, 0.2]), { thing: 'sortingBins', places: [[-11.4, -7.55, 0]] }],
};

const BAR = [
  [0.1, -40.6],
  [0.1, 40.8],
  [-9.1, 40.8],
  [-9.1, 46.5],
  [-13.7, 46.5],
  [-13.7, 40.8],
  [-23, 40.8],
  [-23, -40.6],
  [-13.4, -40.6],
  [-13.4, -46.6],
  [-9.2, -46.6],
  [-9.2, -40.6],
];
const WITH_LINK = [...BAR.slice(0, 7), [-23, 9.2], [-33, 9.2], [-33, -27.6], [-23, -27.6], ...BAR.slice(7)];

// A storey of the bar: rooms on both long sides, two corridors, and between them what needs no daylight round the lifts.
const ring = ({ west, east, north, south }) => ({
  cut: 'x',
  at: [-17.2, -14.8, -8.4, -6],
  parts: [
    west,
    { name: 'corridorWest' },
    {
      cut: 'z',
      at: [-38, -8, 8, 38.2],
      parts: [
        { name: 'crossNorth', sides: { corridorWest: 'open', corridorEast: 'open' } },
        north,
        { name: 'liftHall', ...LIFT_HALL, sides: { corridorWest: 'open', corridorEast: 'open' } },
        south,
        { name: 'crossSouth', sides: { corridorWest: 'open', corridorEast: 'open' } },
      ],
    },
    { name: 'corridorEast' },
    east,
  ],
});
const withTowers = main => ({
  cut: 'z',
  at: [-40.6, 40.8],
  parts: [{ name: 'northStair', doors: ['crossNorth'] }, main, { name: 'southStair', doors: ['crossSouth'] }],
});
const offices = (name, corridor, into) => ({ cut: 'z', into, part: { name, use: 'office', doors: [corridor] } });
const SHELVED = [{ thing: 'steelShelves', rows: [5, 3], along: [0.5, 0.5], aisle: 1.1 }];
// three rooms in a row between the corridors, on one side of the lifts
const inner = (at, ...rooms) => ({
  cut: 'z',
  at,
  parts: rooms.map(([name, use], i) => ({ name, ...forUse(use), doors: [i % 2 ? 'corridorEast' : 'corridorWest'] })),
});
const NORTH = [-28, -18],
  SOUTH = [18, 28];
const upper = main => ({ height: 3.5, outline: BAR, rooms: withTowers(ring(main)), stairs: [...STAIR_TOWERS, MAIN_STAIR] });
const numbered = (name, sign, corridor) => ({ name, use: 'classroom', doors: [{ to: corridor, along: 0.12, sign }] });

// The first floor is a gallery round the upper half of the entrance hall.
const overTheHall = {
  cut: 'z',
  at: bayLines(6, 10),
  parts: [
    offices('eastNorth', 'corridorEast', 6),
    { name: 'hallOver', over: 'lobby', ceiling: BOARDS, wall: { surface: 'paint', colour: WHITE }, sides: { corridorEast: 'open' }, lamps: WARM, things: GALLERY }, // prettier-ignore
    offices('eastSouth', 'corridorEast', 6),
  ],
};
const ofOffices = (east = offices('east', 'corridorEast', 16)) =>
  upper({
    west: offices('west', 'corridorWest', 16),
    east,
    north: inner(NORTH, ['meeting', 'meetingRoom'], ['washroom', 'washroom'], ['tea', 'waitingRoom']),
    south: inner(SOUTH, ['waiting', 'waitingRoom'], ['copies', 'office'], ['archive', SHELVED]),
  });
// classes of 47 square metres for 30, as the university's own totals have them; odd numbers on one side, even on the other
const TEN = Array.from({ length: 10 }, (_, i) => i),
  // each has one bay or two
  NINE_CUTS = bayLines(2, 4, 5, 7, 8, 10, 11, 13, 14),
  twoDigits = n => String(n).padStart(2, '0');
const ofClasses = floor =>
  upper({
    west: {
      cut: 'z',
      at: NINE_CUTS,
      parts: TEN.map(i => numbered(`class${i * 2 + 1}`, `EA-${floor}${twoDigits(i * 2 + 1)}`, 'corridorWest')),
    },
    east: {
      cut: 'z',
      at: NINE_CUTS,
      parts: TEN.map(i => numbered(`class${i * 2 + 2}`, `EA-${floor}${twoDigits(i * 2 + 2)}`, 'corridorEast')),
    },
    north: inner(NORTH, ['computersOne', 'computerRoom'], ['washroom', 'washroom'], ['computersTwo', 'computerRoom']),
    south: inner(SOUTH, ['waiting', 'waitingRoom'], ['assistants', 'office'], ['seminar', 'seminarRoom']),
  });

// On top (north/37, 99, 102, and 136 from above): a white plant room over the four middle bays, a low loft under red tiles to both sides of it, and a way round them under the open sky.
const TERRACE = 24.5,
  [PLANT_NORTH, PLANT_SOUTH] = bayLines(6, 10),
  [PLANT_WEST, PLANT_EAST] = [-18.5, -4.5],
  LOFT = {
    west: -21.6,
    east: -1.4,
    north: -39.2,
    south: 39.4,
    low: TERRACE + 0.9,
    high: TERRACE + 3.3,
    ridge: { x: -11.5, north: -33, south: 33.2 },
  },
  FELT = { surface: 'felt', colour: 0x77736a, wear: 0.4 },
  SKY = { sky: true, floor: { surface: 'flags', colour: 0x3c4146 } },
  // what an administration puts away under its roof: old files on shelves, chairs and desks nobody needs, flags and boxes. No picture shows it.
  UNDER_TILES = {
    ceiling: { follows: 'roof', high: 2.6 },
    use: [
      { thing: 'steelShelves', along: [0.3, 0.5], rows: [3, 5], beside: 0.05, aisle: 1.5, strewn: 0.1 },
      { thing: 'fileShelves', along: [0.75, 0.3], rows: [2, 3], beside: 0.05, aisle: 1.6 },
      { thing: 'officeDesk', along: [0.74, 0.62], rows: [2, 2], beside: 0.3, aisle: 0.5, strewn: 0.6 },
      { thing: 'swivelChair', along: [0.76, 0.8], rows: [4, 2], beside: 0.15, aisle: 0.3, strewn: 1 },
      { thing: 'crate', along: [0.4, 0.88], rows: [6, 2], beside: 0.35, aisle: 0.3, strewn: 1 },
      { thing: 'filingCabinet', along: [0.15, 0.12], rows: [4, 1], beside: 0.03 },
      { thing: 'ladder', against: 'back', along: 0.6 },
      { thing: 'extinguisher', against: 'front', along: 0.3, off: 0 },
    ],
    serves: 'store',
  };
const inRow = (cut, at, ...parts) => ({ cut, at, parts });
const level = ([x0, z0, x1, z1], y) => [[x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0]]; // prettier-ignore
const ON_TOP = withTowers(
  inRow(
    'z',
    [PLANT_NORTH, PLANT_SOUTH],
    inRow(
      'x',
      [LOFT.west, LOFT.east],
      { name: 'gutterWest', ...SKY, sides: { crossNorth: 'open', plantWest: 'open' } },
      inRow(
        'z',
        [LOFT.north],
        { name: 'crossNorth', ...SKY, sides: { gutterEast: 'open' } },
        { name: 'loftNorth', ...UNDER_TILES, doors: ['tanks'] },
      ),
      { name: 'gutterEast', ...SKY, sides: { plantEast: 'open' } },
    ),
    inRow(
      'x',
      [PLANT_WEST, -14.8, -8.4, PLANT_EAST],
      { name: 'plantWest', ...SKY, sides: { gutterSouthWest: 'open' }, things: [{ thing: 'roofUnit', wide: 1.1, deep: 0.6, high: 0.9, places: [-6.5, -5.2, -3.9, 5].map(z => [PLANT_WEST - 0.6, z, WEST]) }] }, // prettier-ignore
      { name: 'fans', doors: ['liftHall'] },
      inRow('z', [-8], { name: 'tanks', doors: ['liftHall'] }, { name: 'liftHall', doors: [{ to: 'loftSouth', wide: 1.8, leaves: 2 }] }),
      { name: 'coolers', doors: ['liftHall', 'plantEast'] },
      { name: 'plantEast', ...SKY, sides: { gutterSouthEast: 'open' } },
    ),
    inRow(
      'x',
      [LOFT.west, LOFT.east],
      { name: 'gutterSouthWest', ...SKY, sides: { crossSouth: 'open' } },
      inRow('z', [LOFT.south], { name: 'loftSouth', ...UNDER_TILES }, { name: 'crossSouth', ...SKY, sides: { gutterSouthEast: 'open' } }),
      { name: 'gutterSouthEast', ...SKY },
    ),
  ),
);
const ROOF = {
  ...{ kind: 'sloped', surface: 'pantiles', colour: 0x9c4a3c, wear: 0.4, thick: 0.25, gutter: null },
  edge: { high: 0.16, surface: 'metal', colour: 0x6f6a62, wear: 0.3 },
  slopes: [
    // each loft's three: to the west, to the east and hipped to its end
    ...[
      { from: LOFT.north, to: PLANT_NORTH, ridge: [LOFT.ridge.north, PLANT_NORTH] },
      { from: PLANT_SOUTH, to: LOFT.south, ridge: [PLANT_SOUTH, LOFT.ridge.south] },
    ].flatMap(({ from, to, ridge: [first, last] }) => [
      [[LOFT.west, LOFT.low, from], [LOFT.west, LOFT.low, to], [LOFT.ridge.x, LOFT.high, last], [LOFT.ridge.x, LOFT.high, first]], // prettier-ignore
      [[LOFT.east, LOFT.low, to], [LOFT.east, LOFT.low, from], [LOFT.ridge.x, LOFT.high, first], [LOFT.ridge.x, LOFT.high, last]], // prettier-ignore
    ]),
    [[LOFT.east, LOFT.low, LOFT.north], [LOFT.west, LOFT.low, LOFT.north], [LOFT.ridge.x, LOFT.high, LOFT.ridge.north]], // prettier-ignore
    [[LOFT.west, LOFT.low, LOFT.south], [LOFT.east, LOFT.low, LOFT.south], [LOFT.ridge.x, LOFT.high, LOFT.ridge.south]], // prettier-ignore
    { points: level([PLANT_WEST, PLANT_NORTH, PLANT_EAST, PLANT_SOUTH], TERRACE + 4.85), ...FELT },
    // over the stairs at both ends
    { points: level([-13.5, -46.7, -9.1, -40.6], TERRACE + 2.9), ...FELT },
    { points: level([-13.8, 40.8, -9, 46.6], TERRACE + 2.9), ...FELT },
  ],
};

/** Eight storeys of offices and classes along two corridors, over a cellar and under red tiles. */
export default {
  name: 'Rektörlük (EA)',
  at: [85, -228.2],
  y: -8.7,
  turn: -Math.PI / 6,
  outline: WITH_LINK,
  cellars: 1,
  style: {
    ...DRESSED,
    floor: { surface: 'stone', colour: 0xb9ad98, wear: 0.16 }, // beige marble, trodden dull along its middle
    wall: {
      surface: 'paint',
      colour: 0xe9e3d6,
      wear: 0.1,
      skirting: { colour: OAK, surface: 'wood' },
      casing: { wide: 0.09, out: 0.02, colour: OAK },
    },
    ceiling: { surface: 'panel', colour: 0xe8e6e0, high: 2.8 },
    door: { color: OAK },
    rail: { high: 1, filled: true, colour: WHITE, hand: 0xa8843c },
  },
  storeys: [
    {
      height: 3.5,
      rooms: {
        cut: 'x',
        at: [-23],
        parts: [
          { name: 'link', floor: STONE, doors: [{ at: [-33, -20], wide: 1.8, leaves: 2, kind: 'open', name: 'toEB' }] },
          withTowers(
            ring({
              west: {
                cut: 'z',
                at: [-27, 9],
                parts: [
                  { name: 'plant', ...forUse('plant'), doors: ['corridorWest'] },
                  {
                    name: 'computers',
                    use: 'computerRoom',
                    things: [board(COMPUTING, [-17.31, 0, WEST])],
                    doors: [
                      { to: 'corridorWest', wide: 1.8, leaves: 2 },
                      { to: 'link', wide: 1.8, leaves: 2 },
                    ],
                  },
                  {
                    name: 'store',
                    use: [{ thing: 'steelShelves', rows: [4, 12], along: [0.5, 0.5], aisle: 1.1 }],
                    doors: ['corridorWest'],
                  },
                ],
              },
              east: {
                cut: 'z',
                into: 8,
                part: {
                  name: 'archive',
                  use: [{ thing: 'steelShelves', rows: [4, 4], along: [0.5, 0.5], aisle: 1 }],
                  doors: ['corridorEast'],
                },
              },
              north: inner(NORTH, ['workshop', 'electronicsLab'], ['spares', SHELVED], ['porters', 'waitingRoom']),
              south: inner(SOUTH, ['staffRoom', 'waitingRoom'], ['post', 'office'], ['papers', SHELVED]),
            }),
          ),
        ],
      },
      stairs: [...STAIR_TOWERS, MAIN_STAIR],
    },
    {
      height: 3.5,
      rooms: {
        cut: 'x',
        at: [-23],
        parts: [
          {
            name: 'gallery',
            floor: STONE,
            things: [
              {
                thing: 'paddedBench',
                places: [
                  [-28, -18, 0],
                  [-28, -4, 0],
                ],
              },
            ],
          },
          withTowers({
            cut: 'z',
            at: bayLines(6, 10),
            parts: [
              {
                cut: 'x',
                at: [-17.2, -14.8, -8.4, -6],
                parts: [
                  {
                    cut: 'z',
                    at: [...bayLines(2), -23.7, -16.9],
                    parts: ['01', '03', '05', '07'].map(n => numbered(`z${n}`, `EA-Z${n}`, 'corridorWestN')),
                  },
                  { name: 'corridorWestN', sides: { corridorWest2: 'open' } },
                  {
                    cut: 'z',
                    at: [-38],
                    parts: [
                      { name: 'crossNorth', sides: { corridorWestN: 'open', corridorEastN: 'open' } },
                      {
                        cut: 'z',
                        at: [-28, -18],
                        parts: [
                          { name: 'files', use: SHELVED, doors: ['corridorEastN'] },
                          { name: 'washroom', ...forUse('washroom'), doors: ['corridorWestN'] },
                          { name: 'studentDesk', use: 'office', doors: ['corridorEastN'] },
                        ],
                      },
                    ],
                  },
                  { name: 'corridorEastN', sides: { lobby: 'open' } },
                  { cut: 'z', into: 6, part: { name: 'registry', use: 'office', doors: ['corridorEastN'] } },
                ],
              },
              {
                cut: 'x',
                at: [-17.2, -14.8],
                parts: [
                  {
                    cut: 'z',
                    at: [4],
                    parts: [
                      { name: 'waiting', use: 'waitingRoom', doors: ['corridorWest2'] },
                      { name: 'passage', floor: STONE, sides: { corridorWest2: 'open', gallery: 'open' } },
                    ],
                  },
                  { name: 'corridorWest2', sides: { lobby: 'open' } },
                  {
                    name: 'lobby',
                    floor: TERRAZZO,
                    wall: { surface: 'paint', colour: WHITE, wear: 0.06, skirting: { colour: 0x34302c, surface: 'granite' } },
                    walls: LIFT_WALLS,
                    ceiling: { ...BOARDS, high: 3.05 },
                    lamps: WARM,
                    columns: { at: [[-6.2, -7.2], [-6.2, 1.2], [-6.2, 7.6]], wide: 0.6, surface: 'paint', colour: WHITE }, // prettier-ignore
                    doors: [
                      { at: [0.1, -1.9], kind: 'revolving', radius: 1.25, look: { color: BROWN }, name: 'main' },
                      { at: [0.1, 1.9], kind: 'revolving', radius: 1.25, look: { color: BROWN }, name: 'mainToo' },
                    ],
                    things: [
                      LIFT_SIGN,
                      ...porterDesk([-3.4, 6.9, Math.PI], { color: OAK, wide: 2.6 }),
                      ...lounge(0x6b4a3a, [-3, -6.4]),
                      {
                        thing: 'wallRelief',
                        relief: { wide: 2.5, thick: 0.16, color: 0xa9874f, ground: 0x8a744c },
                        y: 2.1,
                        places: [[-3.1, -9.98, 0]],
                      },
                      standing(ENGINEERING, [-8.4, 7.9, Math.PI]),
                      picture([-9.15, -9.97, 0]),
                      pots([-0.9, -9.1], [-0.9, 9.3], [-9.2, -9]),
                      hose([-10.6, -9.96, 0]),
                      { thing: 'doormat', wide: 5.6, deep: 1.5, cloth: 0x2b2a2a, places: [[-3.1, 0, EAST]] },
                      {
                        thing: 'standingFlag',
                        ...hung,
                        places: [[-1.3, 5.9, 0]],
                      },
                    ],
                  },
                ],
              },
              {
                cut: 'x',
                at: [-17.2, -14.8, -8.4, -6],
                parts: [
                  { cut: 'z', into: 6, part: { name: 'accounts', use: 'office', doors: ['corridorWestS'] } },
                  { name: 'corridorWestS', sides: { corridorWest2: 'open' } },
                  {
                    cut: 'z',
                    at: [38.2],
                    parts: [
                      {
                        cut: 'z',
                        at: [18, 28],
                        parts: [
                          { name: 'guards', use: 'office', doors: ['corridorEastS'] },
                          { name: 'post', use: SHELVED, doors: ['corridorEastS'] },
                          { name: 'copies', use: 'office', doors: ['corridorWestS'] },
                        ],
                      },
                      { name: 'crossSouth', sides: { corridorWestS: 'open', corridorEastS: 'open' } },
                    ],
                  },
                  { name: 'corridorEastS', sides: { lobby: 'open' } },
                  { cut: 'z', into: 6, part: { name: 'bursar', use: 'office', doors: ['corridorEastS'] } },
                ],
              },
            ],
          }),
        ],
      },
      stairs: [...STAIR_TOWERS, MAIN_STAIR],
    },
    ofOffices(overTheHall),
    ofOffices(),
    ofClasses(3),
    ofOffices(),
    ofClasses(5),
    upper({
      west: {
        cut: 'z',
        at: bayLines(3, 5, 10),
        parts: [
          {
            name: 'studio',
            use: 'soundStudio',
            wall: { surface: 'cloth', colour: 0x5a5550 },
            sides: { control: 'glass' },
            doors: [{ to: 'corridorWest', along: 0.15, sign: 'Radyo Bilkent' }],
          },
          { name: 'control', use: 'soundStudio', doors: [{ to: 'corridorWest', along: 0.15 }] },
          { name: 'records', use: [{ thing: 'steelShelves', rows: [4, 6], along: [0.5, 0.5], aisle: 1.1 }], doors: ['corridorWest'] },
          { cut: 'z', into: 6, part: { name: 'west', use: 'office', doors: ['corridorWest'] } },
        ],
      },
      east: {
        cut: 'z',
        at: bayLines(4, 7, 9, 12),
        parts: [
          { name: 'rector', use: 'office', doors: ['corridorEast'] },
          { name: 'secretary', use: 'office', doors: ['corridorEast', 'rector'] },
          { name: 'reception', use: 'waitingRoom', doors: ['corridorEast', 'secretary'] },
          { name: 'council', use: 'meetingRoom', floor: { surface: 'cloth', colour: 0x5b2e2a }, doors: ['corridorEast'] },
          { name: 'senate', use: 'meetingRoom', floor: { surface: 'cloth', colour: 0x5b2e2a }, doors: ['corridorEast'] },
        ],
      },
      north: inner(NORTH, ['guests', 'waitingRoom'], ['files', SHELVED], ['tea', 'waitingRoom']),
      south: inner(SOUTH, ['waiting', 'waitingRoom'], ['copies', 'office'], ['archive', SHELVED]),
    }),
    { height: 4.8, outline: BAR, rooms: ON_TOP },
  ],
  roof: ROOF,
  lifts: LIFTS,
  // its ends are blind (north/37)
  front: {
    wall: { surface: 'render', colour: LIT, wear: 0.34 },
    windows: null,
    crown: { kind: 'parapet', high: 1.05, out: 0.08, ...RENDER },
  },
  fronts: [
    { near: [0.1, 25], ...longSide(1) },
    { near: [0.1, 25], storeys: [0, 1], windows: LARGE },
    { near: [0.1, 25], storeys: [2], windows: SMALL },
    // the low walls beside the way to EB stand on the same lines as the bays over them
    { near: [-23, 25], windows: { ...LARGE, at: [1, 2, 3, 4, 5, 6].map(i => (i - 0.29) * BAY) }, piers: { ...PIERS, past: 0, at: [0, 1, 2, 3, 4, 5, 6].map(i => (i + 0.21) * BAY) } }, // prettier-ignore
    { near: [-23, -34], windows: { ...LARGE, at: [0.5 * BAY, 1.5 * BAY] }, piers: { ...PIERS, past: 0, at: [0, BAY, 2 * BAY] } },
    { near: [-23, -10], ...longSide(0) },
    { near: [-23, -10], storeys: [2], windows: SMALL },
    { near: [-33, -10], windows: { every: 3.25, width: 2.5, sill: 0.95, head: 2.5, panes: [3, 1], frame: BROWN } },
    ...[[PLANT_WEST, 0], [PLANT_EAST, 0], [-11, PLANT_SOUTH]].map(near => ({ near, wall: { surface: 'render', colour: 0xe9e6dc, wear: 0.3 } })), // prettier-ignore
    { near: [PLANT_WEST, 0], windows: { at: [2.4, 5, 13, 17.6], width: 1.5, sill: 1.2, head: 1.9, panes: [2, 1], frame: BROWN } },
  ],
};

/** What stands before its doors, in the plan's frame: the porch over the road, its steps, ramp and flags. */
export const around = {
  services: { pipes: 0, boxes: 0, units: 0, hoods: 0, lights: 0, stairs: 0, networks: false, bare: [[-33, -20]], seed: 47 },
  porches: [
    {
      outline: [
        [0.2, -4.3],
        [17.2, -4.3],
        [17.2, 4.4],
        [0.2, 4.4],
      ],
      y: -1.8, // the road and the lawn fall away under it
      under: 5.4, // a metre over the doors (north/04, 115)
      lamps: { places: [[1.7, -1.9], [1.7, 1.9], [8.6, 0]], size: 0.36, colour: 0xf4efe2, rim: { out: 0.03, deep: 0.03, colour: 0xd8d4ca } }, // prettier-ignore
      ceiling: { surface: 'paint', colour: WHITE },
      thick: 1.1,
      surface: 'concrete',
      colour: PIER,
      piers: {
        places: [
          [3.4, -3.9],
          [3.4, 3.9],
          [15, -3.8],
          [15, 3.9],
        ],
        size: [0.8, 0.8],
        surface: 'concrete',
        colour: PIER,
      },
    },
  ],
  flights: [{ from: [3.4, 0], to: [2.2, 0], y0: -0.6, y1: 0, width: 7, steps: 4, colour: 0x3f4043 }],
  // The dark approach fills the porch to the kerb. It follows the street's fall across the entrance (north/04).
  ways: [{ line: [[2.2, 0], [10, 0]], width: 8.6, surface: 'setts', seed: 3, follows: true, colour: 0x4d4d54, wear: 0.16 }], // prettier-ignore
  aprons: [
    {
      outline: [
        [0.1, -4.2],
        [2.2, -4.2],
        [2.2, 4.3],
        [0.1, 4.3],
      ],
      y: 0,
      surface: 'felt',
      colour: 0x26272a,
    },
  ],
  ramps: [{ from: [1.3, -13.4], to: [1.3, -4.2], y0: -0.6, y1: 0, width: 1.6, wall: { high: 0.9, surface: 'concrete', colour: CREAM } }],
  things: [
    { thing: 'wallName', letters: { text: 'EA', high: 0.28, out: 0.04, color: 0x262429 }, y: 1.6, places: [[3.81, 3.9, EAST]] },
    { thing: 'flagpole', high: 9, ...flown, places: [[19, -7, 0]] },
    { thing: 'flagpole', high: 9, cloth: 0x1f3f8f, flag: { high: 1.6, long: 2.4 }, places: [[19, -9.4, 0]] },
  ],
};

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'street', eye: [48, 1.7, -34], look: [0, 12, 2] },
  { name: 'doors', eye: [13, 1.7, 0], look: [0, 1.8, 0] },
  { name: 'lobby', eye: [-2.5, 1.7, 7], look: [-21, 1.6, -5] },
  { name: 'corridor', eye: [-7.2, 8.7, -30], look: [-7.2, 8.4, 20] },
  { name: 'roof', eye: [-22, 26.2, 5], look: [-19, 25.8, 36] },
];

/** Drawn after the map and pictures of the place, each with its year where one is told. */
export const known = [
  'outline (map)',
  'sixteen bays of 5.1 m between piers: large windows on the ground floor, a closed storey with two small ones to a bay, five rows of open balconies with a broad and a narrow window, a parapet, the white plant room over the four middle bays (photographs of 2014, 2019, 2022 and 2026)',
  'two revolving doors in brown frames side by side under the deep brown porch over the road, dark steps, dark ribbed rubber, a ramp behind a wall, two flagpoles of 9 m',
  'rooms Z01, Z03, 302, 502; the radio 20 steps over the fifth floor',
  'red tiles to both sides of the plant room (pictures of 2022 and from the air, 2026)',
];
/** Nobody could look these up: mend them here when somebody has been there. */
export const guessed = [
  'floor at -8.7 m, storeys of 3.5 m',
  'offices of 34 m2 on both long sides, two corridors, the lifts and inner rooms between them',
  "classes of 47 m2 for 30 (the university's totals)",
  'the lobby through the whole depth, reception and guard',
  "the rector's rooms, council and senate on the sixth floor beside the radio",
  'the cellar and its way into EB',
  'what stands in the plant room and under the tiles, the way from the stairs to the roof',
  'four steps (one picture shows five)',
];
