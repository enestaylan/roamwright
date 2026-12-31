/**
 * The main sports hall (OpenStreetMap way 194726815; map data © OpenStreetMap contributors, ODbL). [0, 0] is its north-west corner, x along its north wall.
 * Known: the outline; the tall box over the court and the low wing round its east and south; two stairs of 14 steps up from the street to doors in the glass
 * wall of the upper floor, one of 14 steps down along the wall to the lower doors; the court with its stand; table tennis under it; the conditioning room.
 * Guessed: which of the rooms lies where in the wing, the changing rooms, the stair within.
 *
 * @module
 */
import { COURT_SITE } from '../data/sports-garden.js';
import { COURT, COURT_AIR, COURT_LID, DARK_TERRAZZO, LINO, PASSAGE_LID } from '../data/sports-court.js';
import { FITNESS, GALLERY, LANDING, LOBBY, MACHINES, STUDIO, WEIGHTS } from '../data/sports-rooms.js';
import { ANNEX, BOX, CORNER, COURT_ROOF, UP, front, fronts, roof } from '../around/sports-hall.js';

export { around, street } from '../around/sports-hall.js';

const BLACK = 0x1f2022,
  LEFT = Math.PI / 2, // on a wall one has at one's left, looking north
  RIGHT = -Math.PI / 2,
  PLANKS = { surface: 'parquet', colour: 0xb98a58, wear: 0.2 },
  [EAST, SOUTH] = [29.2, BOX[1]]; // the lines of the passage's wall and of the south wing

const changing = (name, sign) => ({
  name,
  use: 'changingRoom',
  doors: [{ to: 'corridor', along: 0.2, sign }],
  floor: { surface: 'tile', colour: 0xcfcac0 },
  wall: { surface: 'tile', colour: 0xe4e4e0, dado: { high: 2, surface: 'tile', colour: 0x9fb3ba, wear: 0.4 }, skirting: null },
});

// The passage beside the tables under the stand.
const CORRIDOR = {
  name: 'corridor',
  sides: { entrance: 'open' },
  floor: { ...DARK_TERRAZZO, patches: [{ outline: [[26, 0], [26, 10.2], [27.2, 10.2], [27.2, 0]], ...LINO }] }, // prettier-ignore
  lamps: { every: 3.2, size: [0.3, 1.25] },
  things: [
    // between the tables and those who pass
    { thing: 'ballNet', wide: 9.6, high: 3.88, places: [[27.2, 5.2, LEFT]] },
    { thing: 'noticeBoard', y: 0.9, wide: 2.4, places: [[29.08, 12.6, RIGHT]] },
    { thing: 'hoseCabinet', y: 0.7, places: [[29.08, 7.6, RIGHT], [29.08, 24.4, RIGHT]] }, // prettier-ignore
    { thing: 'extinguisher', y: 0.45, places: [[29.08, 6.8, RIGHT]] },
    { thing: 'alarmBox', places: [[29.08, 23.7, RIGHT]] },
    { thing: 'framedPicture', wide: 0.8, high: 1.1, y: 1.5, places: [[29.06, 15.6, RIGHT], [29.06, 22.3, RIGHT]] }, // prettier-ignore
    { thing: 'wallClock', y: 2.4, places: [[27.6, 0.354, 0]] },
    { thing: 'lightSwitch', places: [[29.08, 5.2, RIGHT]] },
    { thing: 'exitSign', y: 2.5, places: [[28.4, 32.224, Math.PI]] },
  ],
};

// Where those who teach here sit, beside the way to the courts.
const COACHES = {
  name: 'coaches',
  sign: 'ANTRENÖRLER',
  doors: [{ to: 'corridor', along: 0.7 }],
  floor: { surface: 'tile', colour: 0xa9a59b },
  things: [
    // four desks in two pairs, lockers and a cupboard, a place to sit down over a plan of play
    {
      thing: 'officeDesk',
      wide: 1.4,
      deep: 0.7,
      color: 0xb08a5c,
      places: [
        [34.2, 3.2, 0],
        [34.2, 3.92, Math.PI],
        [38.6, 3.2, 0],
        [38.6, 3.92, Math.PI],
      ],
    },
    {
      thing: 'swivelChair',
      places: [
        [34.2, 2.5, 0],
        [34.3, 4.65, Math.PI],
        [38.5, 2.45, 0],
        [38.6, 4.7, Math.PI],
      ],
    },
    {
      thing: 'monitor',
      y: 0.75,
      places: [
        [34.2, 3.42, Math.PI],
        [38.6, 3.7, 0],
      ],
    },
    { thing: 'lockers', across: 5, tiers: 2, high: 1.9, ajar: 0, places: [[42.2, 0.7, 0]] },
    { thing: 'noticeBoard', y: 0.95, wide: 2.4, places: [[36.4, 8.24, Math.PI]] },
    { thing: 'paddedBench', places: [[31.4, 7.9, Math.PI]] },
    { thing: 'sportsBag', color: 0x2b3f66, places: [[41.2, 7.7, 0.3]] },
    { thing: 'wallClock', y: 2.4, places: [[36.4, 0.354, 0]] },
  ],
};

// What the games need, on the court's own level in the low corner of the house.
const STORE = {
  name: 'store',
  floor: { surface: 'concrete', colour: 0x8e8b84 },
  doors: [{ to: 'court', at: [2.6, SOUTH], wide: 1.8, high: 2.2, leaves: 2, look: { color: 0xa8303a } }],
  things: [
    { thing: 'ballRack', caged: true, places: [[4.6, 40.4, Math.PI]] },
    { thing: 'ballRack', down: 2, balls: [0xe6e2d4, 0x2f5f9a, 0xd9b52a], ball: 0.21, places: [[8, 40.4, Math.PI]] },
    { thing: 'steelShelves', places: [[9.9, 38, RIGHT], [9.9, 36.4, RIGHT]] }, // prettier-ignore
    { thing: 'matPile', many: 9, places: [[1.4, 38.6, LEFT], [1.4, 36.2, LEFT]] }, // prettier-ignore
    { thing: 'bench', wide: 2.4, places: [[6.4, 33, 0]] },
  ],
};

// The studio for programmes of every kind: judo mats, a rack of balls, benches along the wall.
const PROGRAMMES = {
  name: 'martialArts',
  sign: 'ÇOK AMAÇLI PROGRAM STÜDYOSU',
  floor: PLANKS,
  doors: [
    { to: 'corridor', at: [27.4, SOUTH], wide: 1.6, leaves: 2, look: { color: 0xe3dcc8 } },
    { to: 'entrance', at: [EAST, 38.6], wide: 1.6, leaves: 2, look: { color: 0xe3dcc8, panes: true } },
  ],
  things: [
    { thing: 'courtLines', places: [[20.6, 36.9, 0]], court: { long: 6, wide: 6, lines: [] }, floor: 0x2f5f8a, around: 0.8 },
    { thing: 'paddedBench', places: [[25.4, 40.6, Math.PI], [14.2, 40.6, Math.PI]] }, // prettier-ignore
    { thing: 'waterBottle', places: [[26.6, 40.4, 0], [13, 40.3, 0]] }, // prettier-ignore
    { thing: 'sportsBag', color: 0x7a2f33, places: [[27.4, 40.6, 0.1]] },
    { thing: 'dayPack', color: 0x23252a, places: [[12.6, 40.6, 0.4]] },
    { thing: 'wallClock', wide: 0.45, y: 2.8, places: [[20.6, 32.44, 0]] },
    { thing: 'wallMirror', y: 0.3, wide: 6, panes: 6, places: [[10.552, 36.8, LEFT]] },
    { thing: 'framedPicture', shows: 'poster', wide: 0.9, high: 1.2, y: 1.5, places: [[23.6, 32.44, 0], [17.4, 32.44, 0]] }, // prettier-ignore
    { thing: 'ballRack', ball: 0.24, across: 5, down: 2, places: [[14, 32.9, 0]] },
    { thing: 'extinguisher', y: 0.45, places: [[25.6, 32.44, 0]] },
    { thing: 'lightSwitch', places: [[26.3, 32.42, 0]] },
  ],
};

// The hall one comes in to by the lower doors, with its desk.
const ENTRANCE = {
  name: 'entrance',
  walls: [
    { near: [37, 41.3], colour: 0xd9a81e },
    { near: [44.6, 32.7], colour: 0xe9e6dc },
  ],
  doors: [
    { at: [44.6, 39.5], wide: 1.8, leaves: 2, look: { color: BLACK, panes: true }, name: 'lower' },
    { at: [44.6, 36.9], wide: 1.8, leaves: 2, look: { color: BLACK, panes: true }, name: 'main' },
  ],
  things: [
    // one holds a card to a gate, or is let by at the desk
    { thing: 'armGate', places: [35.6, 36.8, 38, 39.2, 40.4].map(z => [41, z, LEFT]) },
    { thing: 'receptionDesk', places: [[37, 38.6, Math.PI]] },
    { thing: 'monitor', y: 0.74, places: [[36.2, 38.75, 0]] },
    { thing: 'papers', y: 0.74, places: [[37.4, 38.5, 0.3]] },
    {
      thing: 'foldedCloth',
      y: 0.74,
      places: [
        [38, 38.5, 0],
        [38, 38.75, 0.1],
      ],
    },
    { thing: 'deskPhone', y: 0.74, places: [[37.8, 38.8, 0.2]] },
    { thing: 'teaGlass', y: 0.74, places: [[37.2, 38.85, 0]] },
    { thing: 'swivelChair', places: [[37, 39.6, Math.PI]] },
    { thing: 'paddedBench', places: [[31.5, 40.6, Math.PI]] },
    {
      ...{ thing: 'glassRefrigerator', wide: 2, doors: 3 },
      places: [[34.4, 40.571, Math.PI]],
    },
    { thing: 'wallScreen', y: 1.5, screen: { shows: 'chart' }, places: [[39.4, 40.946, Math.PI]] },
    { thing: 'wallClock', wide: 0.4, y: 2.5, places: [[37, 40.946, Math.PI]] },
    { thing: 'sortingBins', places: [[42.3, 40.75, Math.PI]] },
    {
      thing: 'pottedPlant',
      wide: 0.55,
      places: [
        [29.9, 40.264, 0],
        [43.8, 34.9, 1],
      ],
    },
    { thing: 'noticeBoard', y: 0.95, wide: 2.4, places: [[39.6, 25.34, 0]] },
    { thing: 'standingBoard', places: [[42.6, 32.2, LEFT]] },
    // the corner one waits in: round tables, chairs left as they were, somebody's bags
    {
      thing: 'footTable',
      places: [
        [33, 34.4, 0],
        [37.6, 33.4, 0],
      ],
    },
    {
      thing: 'tubChair',
      cloth: 0x2f5f9a,
      places: [
        [32.1, 34.5, LEFT + 0.2],
        [33.9, 34.2, RIGHT - 0.3],
        [33.1, 35.4, Math.PI + 0.1],
        [36.7, 33.2, LEFT - 0.2],
        [38.5, 33.6, RIGHT + 0.15],
        [37.4, 32.4, 0.2],
      ],
    },
    {
      thing: 'paperCup',
      y: 0.74,
      places: [
        [33.1, 34.2, 0],
        [37.4, 33.5, 0],
      ],
    },
    { thing: 'waterBottle', y: 0.74, full: 0.5, places: [[32.8, 34.6, 0]] },
    { thing: 'book', y: 0.74, places: [[37.8, 33.3, 0.5]] },
    { thing: 'dayPack', places: [[34.3, 35.1, 2.4]] },
    {
      thing: 'sportsBag',
      places: [
        [32.1, 39.9, 0.2],
        [38.7, 32.6, 1],
      ],
    },
    { thing: 'playBall', places: [[31, 39.8, 0]] },
    // the teams of other years over the desk, and the house's hours beside them
    {
      thing: 'framedPicture',
      shows: 'fields',
      wide: 3.6,
      high: 1.3,
      broad: 0.04,
      mount: 0,
      y: 1.75,
      places: [[33.4, 40.946, Math.PI]],
    },
    { thing: 'framedPicture', wide: 0.6, high: 0.45, y: 1.6, places: [37.9, 38.6].map(x => [x, 40.946, Math.PI]) },
    {
      thing: 'framedPicture',
      wide: 0.6,
      high: 0.45,
      y: 1.6,
      places: [30.3, 31.1].flatMap(x => [
        [x, 25.34, 0],
        [x - 0.1, 40.946, Math.PI],
      ]),
    },
    // low shelves with what is lent out, and plants, part off the corner one waits in
    { thing: 'bookDisplay', high: 1.1, shelves: 3, metal: 0xd9d9d4, edge: 0x2f5f9a, places: [[35.3, 33.2, LEFT]] },
    {
      thing: 'pottedPlant',
      wide: 0.5,
      places: [
        [35.3, 31.8, 0],
        [35.3, 34.7, 1],
      ],
    },
    {
      thing: 'rug',
      cloth: 0x3a4148,
      border: 0x2f5f9a,
      bands: [0.12],
      fringe: 0,
      wide: 3.4,
      deep: 3,
      places: [[33, 34.6, 0]],
    },
    { thing: 'standingNotices', board: { roofed: false, of: 'iron', frame: 0x8e9499 }, places: [[39.7, 31.4, 0.7]] },
    { thing: 'paddedBench', places: [[43.9, 27.4, RIGHT]] },
    // the cups that were won
    {
      thing: 'showcase',
      wide: 1.3,
      places: [
        [41.9, 25.6, 0],
        [34.6, 25.6, 0],
      ],
    },
    ...[0.732, 1.157, 1.582].flatMap((y, i) => [
      {
        thing: 'wonCup',
        y,
        high: [0.3, 0.34, 0.24][i],
        metal: [0xc7a24a, 0xb9bec2, 0xc7a24a][i],
        places: [
          [41.5, 25.6, 0],
          [41.9, 25.58, 0],
          [42.3, 25.62, 0],
          [34.2, 25.6, 0],
          [34.9, 25.6, 0],
        ],
      },
    ]),
    {
      thing: 'framedPicture',
      shows: 'poster',
      wide: 0.8,
      high: 1.1,
      y: 1.6,
      places: [
        [33, 25.34, 0],
        [36.4, 25.34, 0],
        [44.246, 27.2, RIGHT],
        [44.246, 33.4, RIGHT],
      ],
    },
    {
      thing: 'lightSwitch',
      places: [
        [44.246, 31, RIGHT],
        [44.246, 35.7, RIGHT],
      ],
    },
    {
      thing: 'wallSocket',
      places: [
        [35.2, 40.946, Math.PI],
        [40.8, 40.946, Math.PI],
        [44.246, 32, RIGHT],
      ],
    },
    {
      thing: 'exitSign',
      y: 2.35,
      places: [
        [44.246, 36.9, RIGHT],
        [44.246, 39.5, RIGHT],
      ],
    },
    { thing: 'radiator', places: [[44.28, 30.2, RIGHT]] },
    {
      thing: 'doormat',
      places: [
        [43.6, 36.9, -Math.PI / 2],
        [43.6, 39.5, -Math.PI / 2],
      ],
    },
    { thing: 'extinguisher', y: 0.45, places: [[43, 25.34, 0]] },
  ],
};

/** The house as a plan. */
export default {
  name: 'Merkez Spor Salonu',
  ...COURT_SITE,
  y: 10.1,
  outline: [
    [0, 0],
    [0, 41.3],
    [44.6, 41.3],
    [44.6, 0],
  ],
  style: {
    floor: DARK_TERRAZZO,
    // plain cream plaster to a dark skirting
    wall: { surface: 'paint', colour: 0xe0d9c8, wear: 0.22, skirting: { colour: 0x4a4541 }, casing: { colour: 0x5b554c } },
    ceiling: { surface: 'paint', colour: 0xecebe6 },
    door: { color: 0xe3dcc8 },
  },
  front,
  fronts,
  roof,
  storeys: [
    {
      height: UP,
      rooms: {
        cut: 'x',
        at: [EAST],
        parts: [
          {
            cut: 'z',
            at: [SOUTH],
            parts: [
              { cut: 'x', at: [26], parts: [COURT, CORRIDOR] },
              { cut: 'x', at: [CORNER], parts: [STORE, PROGRAMMES] },
            ],
          },
          { cut: 'z', at: [8.4, 16.8, 25.2], parts: [COACHES, changing('women', 'Kadın'), changing('men', 'Erkek'), ENTRANCE] },
        ],
      },
      stairs: [
        { area: [31.4, 26.6, 37, 29.8], up: '+x', turns: 1, wide: 1.5, ...DARK_TERRAZZO, rail: { colour: BLACK } },
        // from the court along the north wall up to the head of the stand
        { area: [18.5, 0.36, 26, 2.9], up: '+x', turns: 0, wide: 2.3, surface: 'concrete', colour: 0x8f8f8c, rail: { colour: BLACK } },
      ],
    },
    {
      height: ANNEX - UP,
      // all but the low corner in the south-west, whose flat roof lies at this level
      outline: [
        [0, 0],
        [0, SOUTH],
        [CORNER, SOUTH],
        [CORNER, 41.3],
        [44.6, 41.3],
        [44.6, 0],
      ],
      rooms: {
        cut: 'z',
        at: [SOUTH],
        parts: [
          {
            cut: 'x',
            at: [26, EAST],
            parts: [COURT_AIR, GALLERY, { cut: 'z', at: [7, 15.4, 25.2], parts: [STUDIO, LOBBY, MACHINES, LANDING] }],
          },
          { cut: 'x', at: [19], parts: [WEIGHTS, FITNESS] },
        ],
      },
    },
    // The box alone goes on: over the court, over the passage behind the stand, and an empty loft over the lobby.
    {
      height: COURT_ROOF - ANNEX,
      outline: [
        [0, 0],
        [0, SOUTH],
        [BOX[0], SOUTH],
        [BOX[0], 0],
      ],
      rooms: { cut: 'x', at: [26, EAST], parts: [COURT_LID, PASSAGE_LID, { name: 'loft', blind: true, lamps: null, sign: null }] },
    },
  ],
};

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'street', eye: [62, 3.9, 0], look: [44, 5, 20] },
  { name: 'door', eye: [47.4, 3.8, 33.6], look: [44.8, 0.9, 38.2] },
  { name: 'lower doors', eye: [45.9, 1.6, 40.8], look: [44.9, 1.3, 34] },
  { name: 'upper door', eye: [55, 4, 13.5], look: [44, 5.8, 11.2] },
  { name: 'from the south', eye: [58, 3.9, 54], look: [36, 5.4, 36] },
  { name: 'lane', eye: [-12, 4, 36], look: [2, 6.4, 14] },
  { name: 'from the air', eye: [-22, 38, 66], look: [22, 4, 20] },
  { name: 'entrance', eye: [43.2, 1.7, 33.7], look: [34, 1.2, 37.4] },
  { name: 'passage', eye: [28.2, 1.7, 31.2], look: [26, 1.4, 12] },
  { name: 'table tennis', eye: [26.2, 1.6, 3.4], look: [25.6, 1.2, 14] },
  { name: 'ball net', eye: [28.4, 1.65, 1.3], look: [24.6, 1.3, 8] },
  { name: 'court', eye: [3, 1.8, 30], look: [19, 2.6, 10] },
  { name: 'stand', eye: [23.4, 4.9, 14.5], look: [6, 3.2, 1.5] },
  { name: 'gallery', eye: [27.2, 5.9, 25.6], look: [9, 2.6, 12] },
  { name: 'landing', eye: [40.6, 5.8, 26.6], look: [38.2, 5.3, 33.4] },
  { name: 'fitness room', eye: [43.4, 5.9, 35.4], look: [24, 5.3, 37] },
  { name: 'machines', eye: [36.8, 5.8, 15.6], look: [39.8, 5.2, 25] },
  { name: 'studio', eye: [43.6, 5.9, 6.2], look: [33, 5.1, 1.6] },
  { name: 'out of the fitness room', eye: [30, 5.9, 34], look: [34, 4.6, 48] },
];

/** Its name over its roof and on the maps: `h`, metres over the ground at which it stands. */
export const place = {
  name: 'Merkez Spor Salonu',
  x: -66.3,
  z: 271.1,
  h: 15,
  desc: 'The sports hall: one court for basketball, volleyball and badminton before a stand of red and yellow seats, table tennis under it, a conditioning room behind the glass.',
};

/** What the map and the pictures tell of it. */
export const known = [
  'outline; two stairs of 14 steps up from the street to the glass wall of the upper floor, and one of 14 steps down along the wall to the lower doors (map)',
  'a tall box of grey concrete that rises from west to east, five groups of high west lights between piers, a stack beside it; a low wing round its east and south under an orange eave, with yellow posts between black glass (photographs, air view)',
  'the upper doors at the head of straight stairs 3.4 m wide, parted by a black rail; the ledge over the lower doors, the sloping way past them with a black rail',
  'a raked stand of nine rows of plastic seats on the east, yellow at its north end and in the top rows, red elsewhere; blue run-off on maple, a salmon band up to the lights over a pale base, red pads, scoreboard and flags, pale trusses, ochre and red ducts',
  'table tennis under the high end of the stand, between raking legs with red pads, behind a hung white net',
  'the conditioning room: yellow frame and three round ducts, white machines with red pads, mirrors, a black mat at its far end; a second room of machines across the landing, tall red-brown lockers by its glazed door',
  'the landing with a veneer desk, a blue bin and a black glazed door',
  'one court for basketball, volleyball and badminton; a studio, a room for several programmes, table tennis',
];
/** What no source shows and is made up here. */
export const guessed = [
  'the walls of the changing rooms, the store and the studio, the stair within',
  'the court’s place on the lower level, 28 x 15 m; floor heights from the steps the map counts, the roof levels and the position of the stack',
  'the side door of the north wall, one storey up by the map: not built; the stair along that wall within is made up',
  'the number of rows and seats, the exact roof spans, the score and the order of the machines',
  'the middle banner in pale fabric only, without its portrait or lettering',
];

/**
 * Who is where at which hours of a working day in term, for the people of the campus to be taken from: `{ storey, room, does, hours, people }`, hours in pairs of
 * clock time, `people` at the fullest. `outside` is what stands around the house.
 */
export const life = [
  {
    storey: 1,
    room: 'landing',
    does: 'they come up the stairs with bags, two sit on the benches and tie their shoes',
    hours: [[8.5, 22]],
    people: 5,
  },
  { storey: 0, room: 'court', does: 'basketball, five against five, and some on the stand who look on', hours: [[17.5, 21.5]], people: 22 },
  { storey: 0, room: 'court', does: 'a class of volleyball', hours: [[9.67, 12.5]], people: 14 },
  { storey: 0, room: 'court', does: 'badminton, two and two', hours: [[13.67, 17]], people: 8 },
  { storey: 0, room: 'corridor', does: 'two at each table, one waits', hours: [[11, 21]], people: 5 },
  {
    storey: 0,
    room: 'entrance',
    does: 'one at the desk; they come with bags over the shoulder, some wait on the bench',
    hours: [[8, 22]],
    people: 6,
  },
  { storey: 0, room: 'corridor', does: 'on the way between the changing rooms and the court', hours: [[8.5, 22]], people: 4 },
  {
    storey: 1,
    room: 'fitness',
    does: 'they walk on the trainers at the window, pull and push at the machines, stretch on the mat; fullest after five',
    hours: [[7.5, 22]],
    people: 16,
  },
  {
    storey: 1,
    room: 'studio',
    does: 'a class of gymnastics before the mirror',
    hours: [
      [12.5, 13.5],
      [17.5, 20],
    ],
    people: 12,
  },
  { storey: 0, room: 'martialArts', does: 'pairs practise on the mats, one teaches', hours: [[18, 20.5]], people: 11 },
  { storey: 1, room: 'gallery', does: 'one or two at the rail above the stand look down on the court', hours: [[13, 21.5]], people: 4 },
  { storey: 1, room: 'lobby', does: 'two in the chairs with a bottle of water', hours: [[9, 21.5]], people: 3 },
];
