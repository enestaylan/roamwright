/**
 * The food court with the bookshop at its north end (OpenStreetMap way 194726816; map data © OpenStreetMap contributors, ODbL). [0, 0] is its north-west corner, x
 * along its north wall. Known: outline, the two main doors in the east front, where the map has the students' centre, the bookshop, the stationer's and the
 * restaurant at the south end; the wall of plants, the ceiling of slats, the hall with a red ceiling, brown tiles and olive seats. Guessed: the walls between them. The map's steps put the bookshop
 * lower than the food court: six up to its doors, fourteen from the terrace down to the bookshop's street; so these are two houses, wall to wall.
 *
 * @module
 */
import {
  FOOD_SITE as LIES,
  COURT_FLOOR,
  SHOP_FLOOR,
  STREET,
  outsideTables,
  terrace,
  shades,
  shopSteps,
  streetPaving,
} from '../data/food-terrace.js';

const CREAM = 0xe9e3d2,
  BEIGE = 0xc3b394,
  WHITE = 0xebeae5,
  BROWN = { surface: 'tile', colour: 0x7a5a42, wear: 0.2 },
  WALL = {
    ...{ surface: 'paint', colour: 0xe9e2d2, wear: 0.25 },
    dado: { high: 1.15, colour: 0xb9a07c, wear: 0.6, line: { colour: 0x6d4f38 } },
    ...{ skirting: { colour: 0x54402f }, casing: { colour: 0xe6e4de } },
  };

const LEFT = Math.PI / 2, // on a wall one has at one's left, looking north
  RIGHT = -Math.PI / 2;

// Sheets of paper in piles, a colour to each.
const PAPER = { form: 'pack', wide: [0.21, 0.22], high: [0.03, 0.09], deep: 0.29, gap: 0.012, stuff: 'cloth' },
  PAPERS = [0xc8372d, 0xe07b2a, 0xe8c22f, 0x8fb53a, 0x2f8a55, 0x2f8fa8, 0x2f5fa8, 0x5a3f8f, 0xa83f7f, 0xe59ab0, 0xe9e6dc, 0x33363a];

// What is on the tables between two rushes: tea, coffee, a tray nobody took back, somebody's work.
const ON_TABLES = [['teaGlass'], ['teaGlass'], ['paperCup'], ['usedTray'], ['waterBottle', { full: 0.4 }], ['openBook'], ['laptop']];

// And by the chairs, for whoever keeps a table while they queue.
const BAGS = [
  ['dayPack'],
  ['dayPack', { color: 0x23252a }],
  ['dayPack', { color: 0x6d2f35 }],
  ['dayPack', { color: 0x4c5a44 }],
  ['clothBag'],
  ['clothBag', { color: 0x2b2d33 }],
];

const table = (rows, chairs, across = 0.5, down = 0.5, many = 0.7) => ({
  ...{ thing: 'footTable', along: [across, down], rows, beside: 0.8, aisle: 1, seats: chairs, sides: 2, tuck: 0.1 },
  ...{ askew: 0.8, strewn: 0.7, joined: 0.3, fewer: 0.08, left: { many, of: ON_TABLES }, down: { many: 0.22, of: BAGS } },
});

// a lamp of one clean band of metal, the light inside it
const RING = { hoop: { strips: 1, strip: 0.07, thick: 0.02, loose: 0, of: 'iron' }, color: 0x2a2c2f };
const SLATS = { ceiling: { surface: 'wood', colour: 0xb58a5c, high: 3.8 } },
  SEATS = { footTable: { wide: 0.95, top: 0x26221f } };

const toilets = (name, sign) => ({
  ...{ name, use: 'washroom', sign },
  ...{
    floor: { surface: 'tile', colour: 0xb9b6ae },
    wall: { surface: 'tile', colour: 0xe4e4e0, dado: { high: 1.5, surface: 'tile', colour: 0xb08d72, wear: 0.4 }, skirting: null },
  },
  doors: [{ to: 'redHall', along: 0.5, sign }],
});

const CARPET = { surface: 'cloth', colour: 0x6b6f74, wear: 0.2 },
  // a poster as it comes off the press, with no frame
  POSTER = { shows: 'poster', wide: 0.7, high: 1, broad: 0, mount: 0, y: 1.6 };

const STUDY = [9.5, 10.8, 13.7, 15]; // metres down the students' hall: the desks along the clubs' glass

const FRONT = {
    wall: { surface: 'render', colour: CREAM, wear: 0.1 },
    windows: null,
    base: { high: 0.4, out: 0.04, surface: 'concrete', colour: 0x9c968a },
    crown: { high: 0.4, out: 0.8, surface: 'metal', colour: 0x7e8c96, kind: 'eave' },
  },
  STYLE = { floor: BROWN, wall: WALL, ceiling: { surface: 'panel', colour: 0xebe8e1 }, door: { color: WHITE, panes: true } },
  ROOF = { kind: 'flat', surface: 'metal', colour: 0x7e8c96 };

// The tiled way from the glass doors runs between two banks of tables.
const diningRow = (rows, seats, across, wide) => ({
  ...table(rows, seats, across, 0.52, 1.1),
  ...{ thing: 'tubeTable', told: { wide }, beside: 1.35, aisle: 1.67, strewn: 0.32, joined: 0.12, askew: 0.63 },
});
const foodCourt = {
  name: 'Yemek alanı',
  ...LIES,
  y: COURT_FLOOR,
  outline: [
    [0, 0],
    [0, 17.8],
    [5.7, 17.8],
    [5.7, 43.8],
    [0, 43.8],
    [0, 60.3],
    [41.6, 60.3],
    [41.6, 44.9],
    [38.6, 44.9],
    [38.6, 39],
    [41.6, 39],
    [41.6, 22.4],
    [38, 22.4],
    [38, 17.8],
    [22, 17.8],
    [22, 0],
  ],
  style: STYLE,
  front: FRONT,
  fronts: [
    { near: [0, 9], wall: { surface: 'panel', colour: BEIGE }, windows: { at: [3, 5, 7, 9, 11, 13, 15], width: 1, sill: 3.4, head: 4.2 } }, // a row high up, to the lane
    { near: [0, 52], wall: { surface: 'panel', colour: BEIGE }, windows: { every: 2.2, width: 1, sill: 3.4, head: 4.2 } },
    { near: [22, 9], wall: { surface: 'panel', colour: BEIGE } },
    { near: [41.6, 50], windows: { every: 2.6, width: 2.2, sill: 0.4, head: 3.2, frame: WHITE } },
    {
      near: [20, 60.3],
      windows: {
        at: [2.1, 5.5, 8.9],
        width: 2,
        sill: 2,
        head: 3.3,
        frame: WHITE,
        rows: [
          {
            at: [14.25, 16.2, 18.15, 20.1, 22.05, 24, 25.95, 30.8, 32.75, 34.7, 36.65, 38.6],
            width: 1.16,
            sill: 1.02,
            head: 2.65,
            panes: [1, 1],
          },
        ],
      },
    },
  ],
  roof: ROOF,
  storeys: [
    {
      height: 5,
      rooms: {
        cut: 'z',
        at: [17.8, 43.8],
        parts: [
          // the students' centre: four societies behind glass, a room to play in, and the hall they all sit in
          {
            cut: 'x',
            at: [6.4],
            parts: [
              {
                cut: 'z',
                at: [4.4, 8.8, 13.2],
                parts: ['Dağcılık', 'Tiyatro', 'Fotoğraf', 'Satranç'].map((sign, i) => ({
                  ...{ name: `club${i + 1}`, use: 'clubRoom', sides: { students: 'glass', games: 'glass' } },
                  ...{ floor: CARPET, walls: [{ near: [0, 2.2 + i * 4.4], colour: [0x8fb0b8, 0xb86a50, 0xd2b25e, 0x8aa27a][i] }] },
                  ...{ towards: '-x', doors: [{ to: i ? 'students' : 'games', along: 0.2, look: { panes: true }, sign }] },
                })),
              },
              {
                cut: 'z',
                at: [6],
                parts: [
                  {
                    name: 'games',
                    floor: { surface: 'wood', colour: 0xa88257, wear: 0.3 },
                    sides: { students: 'open' },
                    things: [
                      {
                        thing: 'tableTennis',
                        places: [
                          [9.8, 3.1, 0],
                          [14.6, 3.1, 0],
                        ],
                      },
                      {
                        thing: 'bookcase',
                        places: [
                          [17.6, 0.5, 0],
                          [18.9, 0.5, 0],
                        ],
                      },
                      {
                        thing: 'noticeBoard',
                        y: 0.9,
                        places: [
                          [9, 0.35, 0],
                          [15, 0.35, 0],
                        ],
                      },
                      {
                        thing: 'framedPicture',
                        ...POSTER,
                        places: [
                          [11.4, 0.352, 0],
                          [12.4, 0.352, 0],
                          [13.4, 0.352, 0],
                          [21.648, 2, RIGHT],
                          [21.648, 3.1, RIGHT],
                        ],
                      },
                      { thing: 'footTable', wide: 0.8, places: [[19.6, 3.4, 0]] },
                      {
                        thing: 'shellChair',
                        places: [
                          [19.6, 2.5, 0.1],
                          [19.6, 4.3, 3],
                          [20.5, 3.5, 4.6],
                        ],
                      },
                      { thing: 'paddedBench', places: [[12.2, 0.72, 0]] },
                      {
                        thing: 'dayPack',
                        places: [
                          [13.4, 0.8, 0.4],
                          [11, 0.75, 2],
                        ],
                      },
                      { thing: 'waterBottle', places: [[13.1, 1.3, 0]] },
                      { thing: 'playBall', places: [[18.2, 1.1, 0]] },
                      { thing: 'extinguisher', y: 0.45, places: [[16.4, 0.354, 0]] },
                    ],
                  },
                  {
                    name: 'students',
                    floor: { surface: 'cloth', colour: 0x5d7a6c, wear: 0.25 },
                    doors: [{ to: 'plants', at: [20, 17.8], wide: 1.6, leaves: 2, sign: 'Öğrenci Merkezi' }],
                    lamps: { every: 5, power: 0.7 },
                    ...SLATS,
                    // tables of several together in the middle
                    use: [table([3, 2], 'tubChair', 0.38, 0.32, 1.4)],
                    things: [
                      {
                        thing: 'hoopLamp',
                        ...RING,
                        y: 3.8,
                        wide: 1.3,
                        places: [
                          [10, 9, 0],
                          [14, 9, 0],
                          [19.6, 10.2, 0],
                        ],
                      },
                      // a row to work at along the clubs' glass
                      { thing: 'desk', wide: 1.2, deep: 0.6, wood: 0xb08a5c, places: STUDY.map(z => [6.95, z, LEFT]) },
                      {
                        thing: 'shellChair',
                        shell: 0x35424d,
                        places: STUDY.map((z, i) => [7.6 + 0.1 * (i % 2), z + 0.06 * (i % 3), RIGHT + 0.25 * (i % 2)]),
                      },
                      {
                        thing: 'laptop',
                        y: 0.76,
                        places: [
                          [6.95, STUDY[0], LEFT],
                          [6.95, STUDY[3], LEFT],
                        ],
                      },
                      { thing: 'openBook', y: 0.76, places: [[6.95, STUDY[1], LEFT]] },
                      {
                        thing: 'dayPack',
                        places: [
                          [7.5, STUDY[0] + 0.72, 1.2],
                          [7.6, STUDY[3] - 0.75, 2],
                        ],
                      },
                      // low shelves and plants part off the corner with the rug, under the clubs' painted wall
                      {
                        thing: 'bookDisplay',
                        high: 1.1,
                        shelves: 3,
                        metal: 0xb08a5c,
                        edge: 0xb08a5c,
                        places: [
                          [16.7, 8.9, LEFT],
                          [16.7, 11.5, LEFT],
                        ],
                      },
                      {
                        thing: 'pottedPlant',
                        wide: 0.55,
                        places: [
                          [16.7, 7.5, 0],
                          [16.7, 12.9, 1],
                          [21.18, 6.6, 0],
                          [21.101, 13.7, 1],
                          [7, 6.7, 0],
                        ],
                      },
                      {
                        thing: 'rug',
                        cloth: 0x8a3b32,
                        border: 0xd8c9a4,
                        bands: [0.12],
                        fringe: 0,
                        wide: 3.2,
                        deep: 4.6,
                        places: [[19.6, 10.2, 0]],
                      },
                      {
                        thing: 'paddedBench',
                        places: [
                          [21.2, 9.2, RIGHT],
                          [21.2, 11.3, RIGHT],
                        ],
                      },
                      {
                        thing: 'tubChair',
                        places: [
                          [18.4, 9.3, 1.7],
                          [18.5, 11, 1.3],
                          [19.7, 12.6, 3],
                        ],
                      },
                      { thing: 'footTable', wide: 0.9, high: 0.45, top: 0xa9835a, places: [[20, 10.2, 0]] },
                      {
                        thing: 'teaGlass',
                        y: 0.45,
                        places: [
                          [20.1, 10, 0],
                          [19.8, 10.4, 1],
                        ],
                      },
                      { thing: 'openBook', y: 0.45, places: [[20.2, 10.4, 0.4]] },
                      {
                        thing: 'framedPicture',
                        shows: 'fields',
                        wide: 5.4,
                        high: 1.7,
                        broad: 0,
                        mount: 0,
                        y: 2.45,
                        places: [[21.648, 10.2, RIGHT]],
                      },
                      { thing: 'wallBanner', wide: 1.1, long: 2, y: 3.5, cloth: 0x2f5f9a, places: [[21.646, 14.2, RIGHT]] },
                      { thing: 'wallBanner', wide: 1.1, long: 2, y: 3.5, cloth: 0xa3283a, places: [[21.646, 15.7, RIGHT]] },
                      // the tea corner
                      { thing: 'coffeeCounter', places: [[13.6, 15.8, Math.PI]] },
                      { thing: 'cakeCounter', places: [[15.2, 15.8, Math.PI]] },
                      { thing: 'glassRefrigerator', places: [[12.4, 17.3, Math.PI]] },
                      { thing: 'canShelves', places: [[14.4, 17.471, Math.PI]] },
                      { thing: 'menuBoard', y: 2.2, places: [[14.4, 17.67, Math.PI]] },
                      { thing: 'highTable', places: [[11.4, 14.7, 0]] },
                      {
                        thing: 'highStool',
                        places: [
                          [10.8, 14.6, LEFT],
                          [11.9, 15.1, RIGHT],
                        ],
                      },
                      {
                        thing: 'paperCup',
                        y: 1.08,
                        places: [
                          [11.3, 14.6, 0],
                          [11.55, 14.85, 0],
                        ],
                      },
                      // what the societies pin up
                      {
                        thing: 'noticeBoard',
                        y: 0.9,
                        places: [
                          [8.4, 17.67, Math.PI],
                          [10.6, 17.67, Math.PI],
                        ],
                      },
                      {
                        thing: 'framedPicture',
                        ...POSTER,
                        places: [
                          [16.6, 17.68, Math.PI],
                          [17.5, 17.68, Math.PI],
                        ],
                      },
                      { thing: 'standingNotices', board: { roofed: false, of: 'iron', frame: 0x8e9499 }, places: [[17.8, 15.4, 2.6]] },
                      { thing: 'sortingBins', places: [[17, 17.45, Math.PI]] },
                      { thing: 'wallClock', y: 2.7, places: [[18.8, 17.68, Math.PI]] },
                      { thing: 'doormat', wide: 1.6, places: [[20, 16.9, 0]] },
                      { thing: 'extinguisher', y: 0.45, places: [[18.9, 17.66, Math.PI]] },
                      { thing: 'exitSign', y: 2.5, places: [[20, 17.66, Math.PI]] },
                    ],
                  },
                ],
              },
            ],
          },
          {
            cut: 'x',
            at: [12.4, 18.6],
            parts: [
              {
                name: 'kitchen',
                use: [
                  { thing: 'busyStove', against: 'back', along: 0.5 },
                  { thing: 'stove', against: 'back', along: 0.2 },
                  { thing: 'steelSink', against: 'left', along: 0.5 },
                  { thing: 'steelTable', along: [0.5, 0.5], rows: [1, 5], aisle: 1.4 },
                  { thing: 'refrigerator', against: 'right', along: 0.1 },
                  { thing: 'wireShelves', against: 'left', along: 0.1 },
                ],
                floor: { surface: 'tile', colour: 0xc9c5bc },
                wall: { surface: 'tile', colour: 0xe9e8e4, dado: null },
                doors: [{ to: 'servery', wide: 1.2, leaves: 2 }],
              },
              {
                name: 'servery',
                sides: { plants: 'open', hall: 'open', corner: 'open' },
                floor: { surface: 'tile', colour: 0x5d4636 },
                things: [
                  { thing: 'plainCounter', wide: 1.2, places: [[16.6, 18.7, LEFT]] },
                  {
                    thing: 'trayPile',
                    y: 0.9,
                    places: [
                      [16.6, 18.5, LEFT],
                      [16.6, 19, LEFT],
                    ],
                  },
                  {
                    thing: 'waterBottle',
                    y: 0.9,
                    full: 0.95,
                    places: [29.4, 29.55, 29.7, 29.85, 30].flatMap(z => [
                      [16.5, z, 0],
                      [16.65, z, 0],
                    ]),
                  },
                  {
                    thing: 'trayTrolley',
                    places: [
                      [13.1, 20, LEFT],
                      [13.1, 32, LEFT],
                    ],
                  },
                  { thing: 'steelSink', places: [[13, 25.5, LEFT]] },
                  { thing: 'extinguisher', y: 0.45, places: [[12.52, 34, LEFT]] },
                  { thing: 'wallClock', wide: 0.4, y: 2.9, places: [[12.52, 31.6, LEFT]] },
                  { thing: 'warmCounter', places: [20.6, 23, 25.4].map(z => [16.6, z, Math.PI / 2]) },
                  { thing: 'coldCounter', places: [[16.6, 27.8, Math.PI / 2]] },
                  {
                    thing: 'plainCounter',
                    places: [
                      [16.6, 29.8, Math.PI / 2],
                      [16.6, 31.4, Math.PI / 2],
                    ],
                  },
                  { thing: 'cakeCounter', places: [[16.6, 34.6, Math.PI / 2]] },
                  { thing: 'coffeeCounter', places: [[16.6, 36.2, Math.PI / 2]] },
                  { thing: 'shopCounter', places: [[16.6, 37.8, Math.PI / 2]] },
                  {
                    thing: 'menuBoard',
                    places: [
                      [12.53, 23, Math.PI / 2],
                      [12.53, 28, Math.PI / 2],
                      [12.53, 36, Math.PI / 2],
                    ],
                    y: 2.2,
                  },
                  {
                    thing: 'glassRefrigerator',
                    places: [
                      [13, 41, Math.PI / 2],
                      [13, 42.2, Math.PI / 2],
                    ],
                  },
                ],
              },
              {
                cut: 'z',
                at: [22.4, 39],
                parts: [
                  {
                    name: 'plants',
                    ...SLATS,
                    sides: { hall: 'open' },
                    walls: [20, 30].map(x => ({ near: [x, 17.8], surface: 'paint', colour: 0x2f4a28, wear: 0, dado: null })),
                    // the wall of plants, from the door to the students to the corner
                    things: [
                      { thing: 'cutleryStand', places: [[20.4, 19.2, LEFT]] },
                      { thing: 'plantWall', wide: 16.4, high: 3.7, seed: 4, places: [[29.3, 18.154, 0]] },
                    ],
                    use: [
                      table([8, 1], 'tubChair', 0.5, 0.75),
                      { thing: 'pottedPlant', against: 'right', along: 0.1 },
                      { thing: 'hoseCabinet', against: 'right', along: 0.55, off: 0, up: 0.7, flat: true },
                    ],
                    style: { ...SEATS, tubChair: { cloth: 0xcdb892 }, paddedBench: { cloth: 0xcdb892 } },
                  },
                  {
                    name: 'hall',
                    ...SLATS,
                    columns: { at: [26, 34].flatMap(x => [26, 35.4].map(z => [x, z])), wide: 0.45, surface: 'paint', colour: WHITE },
                    use: [table([10, 6], 'tubChair', 0.42, 0.5)],
                    style: { ...SEATS, tubChair: { cloth: 0xa5382e } },
                    things: [
                      { thing: 'sortingBins', places: [[41.066, 23.502, RIGHT]] },
                      { thing: 'trayTrolley', places: [[40.9, 37.9, RIGHT]] },
                      {
                        thing: 'doormat',
                        wide: 2,
                        places: [
                          [40.4, 27.6, RIGHT],
                          [40.4, 33.6, RIGHT],
                        ],
                      },
                      {
                        thing: 'pottedPlant',
                        wide: 0.55,
                        places: [
                          [40.79, 25, 0],
                          [40.66, 30.6, 1],
                        ],
                      },
                      {
                        thing: 'hoopLamp',
                        ...RING,
                        y: 3.8,
                        wide: 1.5,
                        places: [
                          [24, 27, 0],
                          [30, 27, 0],
                          [24, 34, 0],
                          [30, 34, 0],
                        ],
                      },
                    ],
                    doors: [27.6, 33.6].map((z, i) => ({
                      at: [41.6, z],
                      glazed: { wide: 5.8, high: 3.3, across: 5, up: [2.3, 1], frame: WHITE },
                      wide: 1.8,
                      high: 2.3,
                      leaves: 2,
                      look: { color: WHITE, panes: true },
                      name: ['main', 'main south'][i],
                    })),
                  },
                  {
                    name: 'corner',
                    ...SLATS,
                    floor: { surface: 'wood', colour: 0xa78059, wear: 0.4 },
                    things: [
                      {
                        thing: 'doorCanopy',
                        ...{ wide: 5.6, deep: 3.2, high: 3.72, thick: 0.09, posts: 0, lamps: 6 },
                        ...{ of: 'wood', soffit: 'slats', slatPitch: 0.16, color: 0x211f1b, under: 0x40382d },
                        places: [[28, 43.68, Math.PI]],
                      },
                      { thing: 'plantWall', wide: 2.36, high: 2.55, y: 0.93, grown: 0.76, seed: 19, places: [[24.36, 43.68, Math.PI]] },
                      { thing: 'radiator', wide: 1.7, high: 0.65, color: 0xb74042, places: [[24.36, 43.68, Math.PI]] },
                      {
                        thing: 'shopSign',
                        ...{ wide: 3.1, high: 0.8, deep: 0.14, color: 0x111013, lit: true, glass: 0xffd091 },
                        lines: [
                          {
                            text: 'KIRAÇ',
                            high: 0.54,
                            broad: 1.28,
                            stroke: 0.2,
                            bulbs: 0.062,
                            channel: { color: 0x774429, rim: 0.2, rimColor: 0xbb7947 },
                          },
                        ],
                        y: 2.85,
                        places: [[28, 43.68, Math.PI]],
                      },
                    ],
                    sides: { hall: 'open' },
                    use: [
                      table([7, 2], 'tubChair', 0.5, 0.5, 1.3),
                      { thing: 'sortingBins', against: 'right', along: 0.98 },
                      { thing: 'pottedPlant', against: 'right', along: 0.05 },
                      { thing: 'extinguisher', against: 'back', along: 0.97, off: 0, up: 0.45, flat: true },
                    ],
                    style: { ...SEATS, tubChair: { cloth: 0x3f6e4e } },
                  },
                ],
              },
            ],
          },
          {
            cut: 'x',
            at: [12.4],
            parts: [
              {
                cut: 'z',
                at: [52.4, 56.4],
                parts: [
                  {
                    name: 'grill',
                    use: [
                      { thing: 'busyStove', against: 'back', along: 0.5 },
                      { thing: 'steelTable', along: [0.5, 0.5], rows: [2, 3], beside: 1, aisle: 1.3 },
                      { thing: 'refrigerator', against: 'left', along: 0.1 },
                      { thing: 'steelSink', against: 'left', along: 0.6 },
                    ],
                    floor: { surface: 'tile', colour: 0xc9c5bc },
                    wall: { surface: 'tile', colour: 0xe9e8e4, dado: null },
                    doors: [{ to: 'redHall', wide: 1.2, leaves: 2 }],
                  },
                  toilets('women', 'Kadın'),
                  toilets('men', 'Erkek'),
                ],
              },
              {
                name: 'redHall',
                towards: '-z',
                floor: {
                  surface: 'wood',
                  colour: 0xb78549,
                  wear: 0.3,
                  stripes: { along: 'z', wide: [26.8, 2.4], turn: Math.PI / 4, surface: 'tile', seed: 26, colour: 0xad915d, wear: 0.27 },
                },
                wall: { surface: 'paint', colour: 0x9b9587, dado: null, skirting: { colour: 0x664831 }, casing: { colour: 0xede5d6 } },
                ceiling: { surface: 'paint', colour: 0x802821, high: 3.62 },
                lamps: { size: 0.16, every: 2.95, power: 0.85, colour: 0xffefce },
                doors: [
                  {
                    to: 'corner',
                    at: [28, 43.8],
                    wide: 2.4,
                    high: 2.42,
                    kind: 'open',
                    glazed: { wide: 4.8, high: 2.8, across: 4, frame: 0x898881, bar: 0.035 },
                  },
                ],
                things: [
                  {
                    thing: 'framedPicture',
                    wide: 1.1,
                    high: 0.8,
                    y: 1.5,
                    places: [
                      [33, 43.93, 0],
                      [35.2, 43.93, 0],
                      [37.4, 43.93, 0],
                      [12.56, 46, LEFT],
                    ],
                  },
                  {
                    thing: 'framedPicture',
                    shows: 'poster',
                    wide: 1.02,
                    high: 1.45,
                    y: 1.05,
                    places: [27.1, 28.36, 29.62].map(x => [x, 59.94, Math.PI]),
                  },
                  {
                    thing: 'cupboard',
                    wide: 1.6,
                    places: [
                      [18, 44.2, 0],
                      [20, 44.2, 0],
                    ],
                  },
                  { thing: 'wallClock', wide: 0.4, y: 2.8, places: [[23.6, 43.96, 0]] },
                  { thing: 'extinguisher', y: 0.45, places: [[25.2, 43.96, 0]] },
                  {
                    thing: 'pottedPlant',
                    wide: 0.6,
                    places: [
                      [40.6, 59.3, 0],
                      [40.6, 46, 2],
                    ],
                  },
                ],
                use: [
                  diningRow([3, 5], 'shellChair', 0.24, 1.45),
                  diningRow([1, 4], 'shellChair', 0.445, 0.94),
                  diningRow([3, 5], 'shellChair', 0.755, 0.94),
                  diningRow([1, 5], 'tubChair', 0.94, 0.92),
                  { thing: 'shopCounter', against: 'left', along: 0.5, off: 0.9 },
                  { thing: 'warmCounter', against: 'left', along: 0.85, off: 0.9 },
                ],
                style: {
                  tubeTable: { deep: 0.8, top: { color: 0xcd9959, edge: 0xb27d46 } },
                  shellChair: { shell: 0xa49a61, color: 0xbabbb7 },
                  tubChair: { cloth: 0x34456a },
                },
              },
            ],
          },
        ],
      },
    },
  ],
};

const SHELVING = { metal: 0xe6dfc8, edge: 0xf1eee6 },
  STATIONERY = [
    { form: 'carton', wide: [0.09, 0.16], high: [0.13, 0.22], deep: 0.14, run: 3, gap: 0.008 },
    { form: 'pack', wide: [0.16, 0.21], high: [0.03, 0.05], deep: 0.24, layers: 4, gap: 0.015 },
  ];

const NEW_BOOKS = [2.9, 5.3, 11.7, 14.1]; // where its tables stand, metres down the room

// The bookshop at its north end lies as low as its own street, 2.7 metres under the food court's floor.
const bookshop = {
  name: 'Kitabevi',
  ...LIES,
  y: SHOP_FLOOR,
  outline: [
    [22, 0],
    [22, 17.8],
    [38, 17.8],
    [38, 16.9],
    [40.5, 16.9],
    [40.5, 0],
  ],
  style: STYLE,
  front: FRONT,
  fronts: [
    {
      near: [40.5, 14],
      wall: { surface: 'panel', colour: 0xcab9ac, wear: 0.24 },
      bands: { low: 3.35, high: 3.42, out: 0.12, storeys: [0], surface: 'concrete', colour: 0xd6c9b1 },
      windows: {
        ...{ at: [3.25, 13.55], width: 4.48, panes: [4, 1], sill: 0.42, head: 2.56, frame: WHITE, bar: 0.075 },
        guard: { bars: 10, colour: 0xcbd0cd },
        rows: [
          {
            at: Array.from({ length: 10 }, (_, i) => 1.25 + i * 1.6),
            width: 0.78,
            panes: [1, 1],
            sill: 3.49,
            head: 4.27,
            bar: 0.045,
            guard: null,
          },
        ],
      },
    },
    { near: [30, 0], windows: { every: 3, width: 1, sill: 2.6, head: 3.4, frame: WHITE } },
  ],
  roof: ROOF,
  storeys: [
    {
      height: 4.4,
      rooms: {
        name: 'books',
        floor: { surface: 'granite', colour: 0xa29d8d, wear: 0.23 },
        ceiling: { surface: 'paint', colour: 0xd8d2c6, high: 3.68 },
        lamps: { size: [1.62, 0.16], every: 2.85, colour: 0xf5f8ff, power: 0.83 },
        columns: {
          at: [26.2, 33.8].flatMap(x => [6.48, 10.52].map(z => [x, z])),
          wide: 0.52,
          round: true,
          surface: 'paint',
          colour: WHITE,
        },
        wall: { surface: 'paint', colour: 0xe9e6de, wear: 0.08, dado: null },
        style: { metal: 0xebebe8, wood: 0xe9e6de },
        things: [
          // new books on low tables down the middle, some open, a card with each
          { thing: 'table', wide: 1.6, deep: 0.9, places: NEW_BOOKS.map(z => [30, z, 0]) },
          { thing: 'books', y: 0.76, places: NEW_BOOKS.flatMap(z => [-0.42, 0.42].map(x => [30 + x, z - 0.12, 0])) },
          { thing: 'openBook', y: 0.76, places: NEW_BOOKS.map((z, i) => [29.7 + i * 0.2, z + 0.2, 0.2 - i * 0.15]) },
          { thing: 'standingCard', y: 0.76, text: 'YENİ', places: NEW_BOOKS.map(z => [30.6, z + 0.2, -0.1]) },
          // what stands where, in letters over the shelves
          ...[
            ['KİTAP', 31.25, 0.354, 0],
            ['KÂĞIT', 22.354, 8.3, LEFT],
            ['KIRTASİYE', 26.4, 17.446, Math.PI],
            ['DERS KİTAPLARI', 36, 17.446, Math.PI],
          ].map(([text, x, z, yaw]) => ({ thing: 'wallName', text, high: 0.26, y: 2.75, color: 0x2f5fa8, places: [[x, z, yaw]] })),
          // islands of white shelves on both sides of the way from the street to the hall
          {
            thing: 'bookDisplay',
            bays: 0.9,
            sides: 2,
            ...SHELVING,
            places: [3, 5.4, 11.6, 14].flatMap((z, k) => [25.1, 27.3, 32.7, 34.9].map(x => [x, z, 0]).slice(0, k > 1 ? 3 : 4)),
          },
          // Short returns across the ends of the runs carry notebooks and stationery.
          {
            thing: 'displayShelves',
            ...SHELVING,
            ...{ wide: 0.84, deep: 0.34, high: 1.44, shelves: 4, goods: STATIONERY, colors: PAPERS },
            places: [
              [35.88, 3, LEFT],
              [35.88, 5.4, LEFT],
              [33.68, 11.6, LEFT],
              [33.68, 14, LEFT],
            ],
          },
          {
            thing: 'displayShelves',
            ...SHELVING,
            goods: 'books',
            high: 2.1,
            shelves: 6,
            places: Array.from({ length: 9 }, (_, i) => [23.6 + i * 1.82, 0.36, 0]),
          },
          // the paper, sheet on sheet in every colour, across the back wall
          {
            thing: 'displayShelves',
            ...SHELVING,
            goods: PAPER,
            colors: PAPERS,
            wide: 2.4,
            high: 2.3,
            shelves: 12,
            places: [2.2, 4.65, 7.1, 9.55, 12, 14.45].map(z => [22.36, z, LEFT]),
          },
          {
            thing: 'displayShelves',
            ...SHELVING,
            goods: 'boxes',
            high: 1.9,
            shelves: 5,
            places: [
              [24.6, 17.44, Math.PI],
              [26.45, 17.44, Math.PI],
              [28.3, 17.44, Math.PI],
              [34.95, 17.44, Math.PI],
              [36.8, 17.44, Math.PI],
            ],
          },
          { thing: 'shopCounter', places: [[37.7, 13.6, RIGHT]] },
          { thing: 'globe', y: 0.9, places: [[38, 15.4, 0]] },
          { thing: 'plainCounter', wide: 1.4, places: [[38, 15.4, RIGHT]] },
          { thing: 'standingBoard', places: [[38.2, 4.6, LEFT]] },
          { thing: 'doormat', wide: 1.8, places: [[39.6, 8.5, RIGHT]] },
          { thing: 'wallClock', wide: 0.4, y: 2.8, places: [[33.6, 17.446, Math.PI]] },
          { thing: 'exitSign', y: 2.5, places: [[30, 17.446, Math.PI]] },
          { thing: 'extinguisher', y: 0.45, places: [[31.6, 17.446, Math.PI]] },
          {
            thing: 'framedPicture',
            wide: 0.7,
            high: 1,
            y: 1.6,
            places: [
              [32.6, 17.446, Math.PI],
              [33.4, 17.446, Math.PI],
            ],
          },
          { thing: 'pottedPlant', wide: 0.55, places: [[39.6, 1.2, 0]] },
          {
            thing: 'basket',
            places: [
              [39.7, 11.6, 0],
              [39.7, 12.1, 0],
            ],
          },
        ],
        doors: [
          {
            at: [40.5, 8.5],
            glazed: { wide: 5, high: 2.56, across: 5, frame: WHITE },
            wide: 1.8,
            leaves: 2,
            look: { color: WHITE, panes: true },
            name: 'books',
            sign: 'Kitabevi',
          },
        ],
      },
    },
  ],
};

/** The two houses as plans, wall to wall. */
export default [foodCourt, bookshop];

const aroundFoodCourt = {
  services: { pipes: 0, boxes: 0, units: 0, hoods: 0, lights: 0, stairs: 0, networks: false, seed: 67 },
  aprons: terrace,
  // the wide grey steps under the roof, to a landing before the doors
  decks: [
    shopSteps.lip,
    {
      outline: [
        [41.6, 22.4],
        [41.6, 39],
        [43.1, 39],
        [43.1, 22.4],
      ],
      y: 0,
      thick: 1.2,
      surface: 'granite',
      colour: 0x8d8c89,
    },
  ],
  flights: [
    shopSteps.flight,
    {
      from: [44.9, 30.7],
      to: [43.1, 30.7],
      y0: STREET,
      y1: 0,
      width: 16.6,
      steps: 6,
      surface: 'granite',
      colour: 0x8d8c89,
      rail: { at: [0.5], colour: 0xc9cccd },
    },
  ],
  porches: [
    {
      ...{
        outline: [
          [41.6, 22.4],
          [45.4, 22.4],
          [45.4, 39],
          [41.6, 39],
        ],
        y: STREET,
        under: 4.3,
        thick: 0.18,
        surface: 'metal',
        colour: 0x7e8c96,
      },
      piers: { places: [22.7, 26.7, 30.7, 34.7, 38.7].map(z => [45.1, z]), size: [0.16, 0.16], surface: 'paint', colour: WHITE },
    },
  ],
  parasols: shades,
  things: [
    ...outsideTables,
    {
      thing: 'roofUnit',
      y: 5.02, // over the plane of the roof's edge, past which its duct goes
      wide: 3.6,
      fans: 2,
      duct: 2,
      places: [
        [6.5, 24, LEFT],
        [6.5, 33, LEFT],
      ],
    },
    {
      thing: 'roofUnit',
      y: 5,
      wide: 1.5,
      fans: 1,
      places: [
        [12, 9, 0],
        [14.4, 9, 0],
        [28, 52, 0],
        [30.4, 52, 0],
      ],
    },
    {
      thing: 'ventHood',
      y: 5,
      wide: 0.9,
      high: 1.4,
      places: [
        [8, 21, 0],
        [9.6, 21, 0],
        [6, 48, 0],
        [7.4, 48, 0],
      ],
    },
    {
      thing: 'ventHood',
      y: 5,
      places: [
        [4, 54.4, 0],
        [4, 58, 0],
        [18, 9, 0],
        [22, 30, 0],
        [32, 34, 0],
      ],
    },
    // The drains go into the ground, which climbs over two metres along the west wall.
    ...[
      [0, 1, 13.91],
      [0, 16.8, 14.2],
      [0, 44.8, 14.43],
      [0, 59.4, 16.03],
      [41.6, 45.6, 15.34],
      [41.6, 59.6, 16.05],
    ].map(([x, z, grade]) => {
      const y = grade - COURT_FLOOR - 0.08;
      return {
        thing: 'drainpipe',
        y,
        high: 4.95 - y,
        reach: 0.65,
        spills: false,
        ...(x && { square: true, color: WHITE }),
        places: [[x, z, x ? LEFT : RIGHT]],
      };
    }),
    {
      thing: 'coolingBox',
      y: 2.4,
      places: [
        [5.7, 20, RIGHT],
        [5.7, 21.6, RIGHT],
        [5.7, 40, RIGHT],
      ],
    },
    { thing: 'sortingBins', y: STREET, places: [[46.6, 23, 0]] },
  ],
};

const aroundBookshop = {
  services: { pipes: 0, boxes: 0, units: 0, hoods: 0, lights: 0, stairs: 0, networks: false, seed: 71 },
  aprons: streetPaving,
  things: [
    {
      thing: 'shopSign',
      ...{ wide: 5.18, high: 0.74, deep: 1.26, frame: 0.028, frameColor: 0x777e80, of: 'glow', color: 0x9e9f9f },
      ...{ arms: 3, armOut: 0.44, armUp: 0.19, lit: true, glass: 0xffefd0 },
      lines: [
        { text: 'METEKSAN', high: 0.41, broad: 1.48, stroke: 0.22, color: 0x305542, out: 0.018, y: 0.26 },
        { text: 'KİTAP & KIRTASİYE', high: 0.135, gap: 0.84, broad: 1.38, color: 0x692e2b, y: 0.06 },
      ],
      ends: [
        { text: 'METEKSAN', high: 0.16, stroke: 0.19, color: 0x305542 },
        { text: 'KİTAP & KIRTASİYE', high: 0.085, color: 0x692e2b },
      ],
      y: 2.59,
      places: [[40.5, 8.5, LEFT]],
    },
    {
      thing: 'drainpipe',
      square: true,
      high: 4.35,
      reach: 0.65,
      color: WHITE,
      places: [
        [40.5, 0.6, LEFT],
        [40.5, 16.2, LEFT],
      ],
    },
    {
      thing: 'roofUnit',
      y: 4.4,
      wide: 1.5,
      fans: 1,
      places: [
        [30, 9, 0],
        [32.4, 9, 0],
      ],
    },
    {
      thing: 'ventHood',
      y: 4.4,
      places: [
        [26, 5, 0],
        [36, 12, 0],
      ],
    },
    { thing: 'coolingBox', y: 2.4, places: [[25, 0, Math.PI]] },
    // what is set out before the door in the morning
    { thing: 'standingBoard', wide: 0.9, places: [[42.2, 5.2, LEFT]] },
    { thing: 'bookDisplay', high: 1.1, shelves: 3, places: [[40.95, 4.4, LEFT]] },
    { thing: 'sortingBins', places: [[41, 2.15, LEFT]] },
    { thing: 'pottedPlant', wide: 0.55, places: [[41.4, 5.84, 0]] },
  ],
};

/** What stands round each of the two. */
export const around = [aroundFoodCourt, aroundBookshop];

/** How high the land lies before each, metres over its ground floor: for the page that shows a building by itself. */
export const street = [STREET, 0];

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  [
    { name: 'street', eye: [60, 0.9, 16], look: [42, 2, 32] },
    { name: 'door', eye: [50.6, 0.9, 30.9], look: [41, 2, 31.6] },
    { name: 'terrace', eye: [46.9, 0.7, 44.4], look: [48.6, 0.6, 32] },
    { name: 'lane', eye: [-7, 0.9, 70], look: [0, 2, 42] },
    { name: 'hall', eye: [39.6, 1.7, 36], look: [22, 1.4, 26] },
    { name: 'green wall', eye: [27, 1.7, 21.4], look: [30.4, 1.7, 18.2] },
    { name: 'servery', eye: [21, 1.7, 40], look: [16, 1.3, 26] },
    { name: 'red hall', eye: [28, 1.7, 45], look: [24, 1.6, 58] },
    { name: "students' centre", eye: [20.6, 1.7, 16.6], look: [9, 1.2, 8] },
    { name: 'out of the door', eye: [36, 1.7, 26.4], look: [52, 0.6, 30] },
  ],
  [
    { name: 'bookshop door', eye: [51, 1.7, 13], look: [40.5, 1.8, 7.6] },
    { name: 'bookshop', eye: [39.5, 1.7, 14.5], look: [28, 1.3, 5] },
    { name: 'paper', eye: [30.4, 1.7, 9.2], look: [22, 1.3, 7.4] },
  ],
];

/** Its name over its roof and on the maps: `h`, metres over the ground at which it stands. */
export const place = {
  name: 'Yemek Alanı · Kitabevi',
  x: -69.0,
  z: 334.9,
  h: 9,
  desc: 'The food court behind its long terrace, with the students’ centre and the bookshop at its north end.',
};

/** What the map and the pictures tell of it. */
export const known = [
  'outline, the two main doors, six steps up to one and fourteen between the terrace and the street before the other (map)',
  'one storey, cream shed, blue-grey metal roof on white posts, white glazed doors, wide grey steps along the front, a terrace with crimson parasols (pictures of 2014 and 2016)',
  'the row of small windows high in the west wall',
  'the wall of plants, the ceiling of slats, the hall with a red ceiling, tub chairs in red and beige',
  'the students’ centre, the bookshop and the restaurant, by the map',
];
/** What no source shows and is made up here. */
export const guessed = [
  'the walls between the rooms',
  'the kitchen and the grill',
  'the second row of tables in green',
  'the length of the tiled walk and how many tables and windows flank it',
  'the number and positions of the shop columns, light strips, shelves and stationery',
  'how many posts and parasols; the landings and the terrace lawn, 1.9 m from the shop to the terrace by the steps and the land',
];

/**
 * Who is where at which hours of a working day in term, for the people of the campus to be taken from: `{ storey, room, does, hours, people }`, hours in pairs of
 * clock time, `people` at the fullest. `outside` is what stands around the house.
 */
export const life = [
  {
    storey: 0,
    room: 'hall',
    does: 'the tables are full at noon and half full at six; trays are carried, chairs drawn back; between them a few with books',
    hours: [
      [11.5, 14],
      [17.5, 20],
    ],
    people: 90,
  },
  {
    storey: 0,
    room: 'hall',
    does: 'tea and talk, one with a laptop',
    hours: [
      [9, 11.5],
      [14, 17.5],
      [20, 22],
    ],
    people: 18,
  },
  {
    storey: 0,
    room: 'servery',
    does: 'three or four behind the counters; a queue with trays along each',
    hours: [
      [11.4, 14],
      [17.3, 19.8],
    ],
    people: 24,
  },
  {
    storey: 0,
    room: 'servery',
    does: 'one at the coffee counter, two or three wait',
    hours: [
      [8.5, 11.4],
      [14, 17.3],
      [19.8, 22],
    ],
    people: 4,
  },
  { storey: 0, room: 'kitchen', does: 'cooks at the stoves and tables, one washes', hours: [[8, 19.5]], people: 6 },
  {
    storey: 0,
    room: 'grill',
    does: 'one at the fire, one hands over',
    hours: [
      [11.5, 14.5],
      [17, 21],
    ],
    people: 5,
  },
  {
    storey: 0,
    room: 'redHall',
    does: 'they are served at table',
    hours: [
      [12, 14.5],
      [18.5, 22],
    ],
    people: 24,
  },
  { storey: 0, room: 'corner', does: 'long talks in the tub chairs', hours: [[10, 22]], people: 9 },
  {
    storey: 0,
    room: 'plants',
    does: 'two before the wall of plants, waiting for others',
    hours: [
      [11.5, 14],
      [17, 20],
    ],
    people: 5,
  },
  {
    storey: 0,
    room: 'books',
    does: 'one at the till, some turn pages at the shelves; full in the first weeks of a term',
    hours: [[9, 18]],
    people: 8,
  },
  { storey: 0, room: 'students', does: 'a club makes a poster; at five a meeting', hours: [[10, 19]], people: 9 },
  {
    storey: 0,
    room: 'outside',
    does: 'they eat under the parasols in the sun, sit on the wide steps, a cat between the tables',
    hours: [[10, 18.5]],
    people: 30,
  },
];
