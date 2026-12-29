/**
 * The main sports hall (OpenStreetMap way 194726815; map data © OpenStreetMap contributors, ODbL). [0, 0] is its north-west corner, x along its north wall.
 * Known: outline, two stairs of 14 steps up from the street to doors in the glass wall of the upper floor, one of 14 steps down along the wall to the lower
 * doors, the fitness room behind glass upstairs on the east, one floor for basketball, volleyball and badminton, a studio, a room for martial arts, table tennis.
 * Guessed: the walls, the floor of the court on the lower level, its 28 x 15 metres.
 *
 * @module
 */
const OLIVE = 0x86805f,
  YELLOW = 0xd9a81e,
  ORANGE = 0xc96a32,
  BLACK = 0x1f2022;

const COURT = [13, 20.6],
  PLANKS = { surface: 'wood', colour: 0xb98a58, wear: 0.2 },
  RUBBER = { surface: 'cloth', colour: 0x55524d, wear: 0.3 },
  TILE = { surface: 'tile', colour: 0xb9b4aa },
  LINES = [
    ['basketball', 0xebe8df],
    ['volleyball', 0x2f5f9a],
    ['badminton', 0x3f7a4a],
  ];

const STAND = 22.5; // metres east of the west wall: the first row of seats

const LEFT = Math.PI / 2, // on a wall one has at one's left, looking north
  RIGHT = -Math.PI / 2,
  WATER = ['waterBottle', { full: 0.3 }];

// The glass wall one comes to at the head of each stair, with its double leaf.
const UPPER_GLASS = { wide: 5, high: 3.9, across: 4, up: [2.4, 1.5], frame: BLACK };

const changing = (name, sign) => ({
  name,
  use: 'changingRoom',
  doors: [{ to: 'corridor', along: 0.2, sign }],
  floor: { surface: 'tile', colour: 0xcfcac0 },
  wall: { surface: 'tile', colour: 0xe4e4e0, dado: { high: 2, surface: 'tile', colour: 0x9fb3ba, wear: 0.4 }, skirting: null },
});

/** The house as a plan. */
export default {
  name: 'Merkez Spor Salonu',
  at: [-87.2, 250.9],
  y: 10.1,
  turn: -0.0559,
  outline: [
    [0, 0],
    [0, 41.3],
    [44.6, 41.3],
    [44.6, 0],
  ],
  style: {
    floor: TILE,
    // a band of grey-green oil paint that shoulders and bags have rubbed, a dark line over it, skirting and door frames
    wall: {
      ...{ surface: 'paint', colour: 0xe4dfd2, wear: 0.3 },
      dado: { high: 1.2, colour: 0x8b9a92, wear: 0.6, line: { colour: 0x4d5a54 } },
      ...{ skirting: { colour: 0x4a4c4b }, casing: { colour: 0x3c4a58 } },
    },
    ceiling: { surface: 'metal', colour: 0xb9bcbd },
    door: { color: 0x3c4a58 },
  },
  front: {
    wall: { surface: 'render', colour: OLIVE, wear: 0.12 },
    windows: null,
    crown: { high: 0.9, out: 1.1, surface: 'metal', colour: ORANGE, kind: 'eave' },
  },
  fronts: [
    { near: [44.6, 20], storeys: [0], windows: { at: [3, 16, 19, 22], width: 1.6, sill: 2.6, head: 3.6, frame: BLACK } },
    {
      near: [44.6, 20],
      storeys: [1],
      wall: { surface: 'panel', colour: YELLOW },
      windows: { every: 1.5, width: 1.1, sill: 0.2, head: 4.4, panes: [1, 3], frame: BLACK },
    },
    {
      near: [20, 41.3],
      storeys: [1],
      wall: { surface: 'panel', colour: YELLOW },
      windows: { every: 3, width: 1.1, sill: 1.6, head: 4.4, panes: [1, 2], frame: BLACK },
    },
    { near: [0, 20], storeys: [1], windows: { every: 3, width: 2.2, sill: 3, head: 4.2, panes: [2, 1], frame: BLACK } }, // high up, to the lane
  ],
  storeys: [
    {
      height: 4.2,
      rooms: {
        cut: 'x',
        at: [26, 29.2],
        parts: [
          {
            name: 'court',
            floor: PLANKS,
            wall: { surface: 'paint', colour: 0xe6e1d2, dado: { high: 2, surface: 'wood', colour: 0xb58a58 } },
            lamps: { every: 6, power: 1.6 },
            things: [
              ...LINES.map(([court, color], i) => ({ thing: 'courtLines', places: [[...COURT, Math.PI / 2]], court, color, y: i * 0.002 })),
              {
                thing: 'postHoop',
                places: [
                  [COURT[0], 4.8, 0],
                  [COURT[0], 36.4, Math.PI],
                ],
                reach: 3,
              }, // the board 1.2 m within the end line
              {
                thing: 'wallBars',
                places: [
                  [0.7, 12, Math.PI / 2],
                  [0.7, 29, Math.PI / 2],
                ],
                bays: 5,
              },
              {
                thing: 'pointsBoard',
                wide: 2.8,
                high: 1.2,
                y: 2.7,
                home: 48,
                away: 52,
                left: '07:35',
                names: ['MAVİ', 'BEYAZ'],
                places: [[0.354, 20.6, LEFT]],
              },
              { thing: 'wallClock', wide: 0.6, y: 4.4, places: [[13, 0.354, 0]] },
              // nets that stop a ball behind either hoop
              {
                thing: 'volleyballNet',
                ...{ wide: 24, high: 5.6, deep: 5.3, mesh: 0.14, base: 0, cord: 0x3a4a42, band: 0x3a4a42 },
                places: [
                  [13, 0.75, 0],
                  [13, 40.55, 0],
                ],
              },
              // the banners of the halls that play here, each its colour, over the west wall's wood and the north end
              ...[0xa3283a, 0x2f4a7a, 0xd9a81e, 0x3f7a4a, 0x5a3f7a].flatMap((cloth, i) => [
                { thing: 'wallBanner', wide: 1.1, long: 2.2, cloth, y: 5.2, places: [[0.354, [5, 9, 14.6, 26.6, 34][i], LEFT]] },
              ]),
              // rows of seats on the boards, most of them tipped up, some left down
              ...[0, 1, 2, 3].map(row => ({
                ...{
                  thing: 'foldingSeats',
                  wide: 11.6,
                  y: 0.4 + row * 0.4,
                  tipped: [0.45, 0.6, 0.8, 0.9][row],
                  cloth: 0x2f5f9a,
                  filled: 'padded',
                },
                places: [14.4, 26.8].map(z => [STAND + row * 0.75, z, RIGHT]),
              })),
              { thing: 'ballRack', places: [[25.4, 1.2, RIGHT]] },
              { thing: 'ballRack', down: 2, balls: [0xe6e2d4, 0x2f5f9a, 0xd9b52a], ball: 0.21, places: [[25.4, 40, RIGHT]] },
              {
                thing: 'playBall',
                places: [
                  [8.3, 11.2, 0],
                  [16.5, 30.1, 2],
                  [24.2, 2.3, 1],
                ],
              },
              { thing: 'bench', wide: 3, places: [[0.8, 20.6, LEFT]] },
              {
                thing: 'sportsBag',
                places: [
                  [1.3, 22.6, 0.4],
                  [1.2, 18.6, 1.3],
                  [24.9, 9.6, 0.3],
                ],
              },
              { thing: 'dayPack', color: 0x6d2f35, places: [[1.3, 19, 1.8]] },
              {
                thing: 'waterBottle',
                full: 0.4,
                places: [
                  [1.4, 19.4, 0],
                  [1.3, 21.9, 0],
                ],
              },
              {
                thing: 'exitSign',
                y: 2.3,
                places: [
                  [25.88, 4, RIGHT],
                  [25.88, 37.5, RIGHT],
                ],
              },
              {
                thing: 'extinguisher',
                y: 0.45,
                places: [
                  [25.88, 5.9, RIGHT],
                  [25.88, 35.6, RIGHT],
                ],
              },
              { thing: 'firstAidCase', places: [[25.88, 6.4, RIGHT]] },
              { thing: 'openStand', places: [[22.1, 20.6, -Math.PI / 2]], wide: 26, rows: 4, deep: 0.75 },
            ],
          },
          {
            name: 'corridor',
            sides: { entrance: 'open' },
            doors: [
              { to: 'court', at: [26, 4], wide: 1.8, leaves: 2, look: { panes: true } },
              { to: 'court', at: [26, 37.5], wide: 1.8, leaves: 2, look: { panes: true } },
            ],
            things: [
              { thing: 'noticeBoard', y: 0.9, wide: 2.4, places: [[29.08, 12, RIGHT]] },
              {
                thing: 'hoseCabinet',
                y: 0.7,
                places: [
                  [26.12, 14, LEFT],
                  [26.12, 33, LEFT],
                ],
              },
              {
                thing: 'extinguisher',
                y: 0.45,
                places: [
                  [26.12, 15, LEFT],
                  [26.12, 34, LEFT],
                ],
              },
              {
                thing: 'alarmBox',
                places: [
                  [26.12, 14.6, LEFT],
                  [26.12, 33.6, LEFT],
                ],
              },
              {
                thing: 'radiator',
                places: [
                  [26.12, 9, LEFT],
                  [26.12, 19, LEFT],
                  [26.12, 28, LEFT],
                ],
              },
              {
                thing: 'framedPicture',
                wide: 0.8,
                high: 1.1,
                y: 1.6,
                places: [
                  [26.14, 11.2, LEFT],
                  [26.14, 17, LEFT],
                  [26.14, 22, LEFT],
                  [26.14, 24, LEFT],
                ],
              },
              { thing: 'wallClock', y: 2.4, places: [[27.6, 0.354, 0]] },
              {
                thing: 'lightSwitch',
                places: [
                  [26.12, 5.4, LEFT],
                  [26.12, 36.2, LEFT],
                ],
              },
              { thing: 'lockers', across: 8, tiers: 3, ajar: 0.05, doors: [0x3c5a7a, 0xb9bfc2], places: [[27.6, 40.936, Math.PI]] },
            ],
          },
          {
            cut: 'z',
            at: [8.4, 16.8, 25.2],
            parts: [
              {
                name: 'tableTennis',
                use: [
                  { thing: 'tableTennis', along: [0.5, 0.5], rows: [2, 2], beside: 2.2, aisle: 1.9 },
                  { thing: 'paddedBench', against: 'back', along: 0.5, left: { many: 1, of: [WATER] } },
                  { thing: 'wallClock', against: 'left', along: 0.5, up: 2.3, off: 0, flat: true },
                ],
                floor: RUBBER,
                doors: ['corridor'],
              },
              changing('women', 'Kadın'),
              changing('men', 'Erkek'),
              {
                name: 'entrance',
                walls: [
                  { near: [37, 41.3], colour: YELLOW },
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
                    thing: 'glassRefrigerator',
                    places: [
                      [34, 40.571, Math.PI],
                      [34.8, 40.571, Math.PI],
                    ],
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
              },
            ],
          },
        ],
      },
      stairs: [{ area: [31.4, 26.6, 37, 29.8], up: '+x', turns: 1, wide: 1.5, surface: 'granite', rail: { colour: BLACK } }],
    },
    {
      height: 5.3,
      rooms: {
        cut: 'x',
        at: [26, 29.2],
        parts: [
          { name: 'court', over: 'court', lamps: { every: 6 } },
          {
            name: 'gallery',
            sides: { court: 'open', lobby: 'open', landing: 'open' },
            floor: RUBBER,
            things: [
              {
                thing: 'beamSeats',
                count: 4,
                places: [[28.8, 37, RIGHT]],
              },
              { thing: 'extinguisher', y: 0.45, places: [[29.08, 1, RIGHT]] },
              { thing: 'hoseCabinet', y: 0.7, places: [[29.08, 1.8, RIGHT]] },
              { thing: 'pottedPlant', wide: 0.55, places: [[27.9, 0.95, 0]] },
            ],
          },
          {
            cut: 'z',
            at: [7, 15.4, 25.2, 33],
            parts: [
              {
                name: 'studio',
                use: 'exerciseStudio',
                floor: PLANKS,
                doors: [{ to: 'gallery', wide: 1.6, leaves: 2 }],
                things: [
                  {
                    thing: 'framedPicture',
                    ...{ shows: 'poster', wide: 0.9, high: 1.2, broad: 0, mount: 0, y: 1.9 },
                    places: [
                      [33.4, 0.352, 0],
                      [43.2, 0.352, 0],
                    ],
                  },
                  { thing: 'lightSwitch', places: [[29.32, 2.3, LEFT]] },
                ],
              },
              {
                name: 'lobby',
                doors: [
                  {
                    at: [44.6, 11.4],
                    glazed: UPPER_GLASS,
                    wide: 2,
                    high: 2.4,
                    leaves: 2,
                    look: { color: BLACK, panes: true },
                    name: 'upper',
                  },
                ],
                things: [
                  {
                    thing: 'tubChair',
                    places: [
                      [33, 14.4, Math.PI + 0.2],
                      [36.4, 14.3, Math.PI - 0.5],
                    ],
                  },
                  { thing: 'footTable', places: [[34.7, 14.4, 0]] },
                  { thing: 'paperCup', y: 0.74, places: [[34.9, 14.3, 0]] },
                  { thing: 'waterBottle', y: 0.74, places: [[34.5, 14.55, 0]] },
                  { thing: 'noticeBoard', y: 0.95, wide: 2.4, places: [[36, 7.14, 0]] },
                  {
                    thing: 'pottedPlant',
                    wide: 0.55,
                    places: [
                      [43.7, 14.5, 0],
                      [43.7, 7.9, 2],
                    ],
                  },
                  { thing: 'sortingBins', places: [[39.5, 14.95, Math.PI]] },
                  { thing: 'doormat', wide: 2, places: [[43.5, 11.4, RIGHT]] },
                  { thing: 'extinguisher', y: 0.45, places: [[41.6, 7.14, 0]] },
                  { thing: 'wallClock', wide: 0.4, y: 2.6, places: [[38, 15.26, Math.PI]] },
                ],
              },
              {
                name: 'fitness',
                use: 'gym',
                floor: RUBBER,
                sides: { gallery: 'glass' },
                doors: [{ to: 'gallery', wide: 1, look: { panes: true } }],
                things: [
                  {
                    thing: 'framedPicture',
                    ...{ shows: 'poster', wide: 0.8, high: 1.1, broad: 0, mount: 0, y: 1.9 },
                    places: [
                      [41.6, 25.06, Math.PI],
                      [42.8, 25.06, Math.PI],
                      [42.4, 15.54, 0],
                    ],
                  },
                  {
                    thing: 'waterBottle',
                    places: [
                      [37.2, 19.6, 0],
                      [33.9, 21.6, 0],
                    ],
                  },
                  { thing: 'wallClock', wide: 0.45, y: 2.8, places: [[35, 25.06, Math.PI]] },
                  {
                    thing: 'wallScreen',
                    y: 2,
                    screen: { shows: 'picture' },
                    places: [
                      [39, 25.06, Math.PI],
                      [39, 15.54, 0],
                    ],
                  },
                ],
              },
              {
                name: 'landing',
                doors: [
                  {
                    at: [44.6, 29.4],
                    glazed: UPPER_GLASS,
                    wide: 2,
                    high: 2.4,
                    leaves: 2,
                    look: { color: BLACK, panes: true },
                    name: 'upper south',
                  },
                ],
                things: [
                  { thing: 'doormat', wide: 2, places: [[43.5, 29.4, RIGHT]] },
                  {
                    thing: 'paddedBench',
                    places: [
                      [39.6, 32.4, Math.PI],
                      [41.9, 32.4, Math.PI],
                    ],
                  },
                  { thing: 'sportsBag', color: 0x2f4a6a, places: [[40.9, 32.3, 0.4]] },
                  { thing: 'paperCup', places: [[38.4, 32.6, 0]] },
                  { thing: 'sortingBins', places: [[40.4, 25.75, 0]] },
                  {
                    thing: 'pottedPlant',
                    wide: 0.55,
                    places: [
                      [43.8, 26, 0],
                      [30.1, 32.2, 1],
                    ],
                  },
                  { thing: 'noticeBoard', y: 0.95, wide: 2.4, places: [[35.6, 32.86, Math.PI]] },
                  {
                    thing: 'framedPicture',
                    shows: 'poster',
                    wide: 0.8,
                    high: 1.1,
                    y: 1.6,
                    places: [
                      [33.4, 32.86, Math.PI],
                      [42.4, 25.34, 0],
                    ],
                  },
                  { thing: 'wallClock', wide: 0.45, y: 2.7, places: [[38, 32.86, Math.PI]] },
                  { thing: 'extinguisher', y: 0.45, places: [[38.4, 25.34, 0]] },
                  { thing: 'exitSign', y: 2.6, places: [[44.246, 26.4, RIGHT]] },
                  { thing: 'lightSwitch', places: [[43.6, 32.86, Math.PI]] },
                ],
              },
              {
                name: 'martialArts',
                floor: PLANKS,
                sides: { gallery: 'glass' },
                doors: [{ to: 'gallery', along: 0.3, wide: 1.6, leaves: 2, look: { panes: true } }],
                things: [
                  { thing: 'courtLines', places: [[37.6, 37.2, 0]], court: { long: 6, wide: 6, lines: [] }, floor: 0x2f5f8a, around: 0.8 },
                  { thing: 'paddedBench', places: [[31.6, 40.671, Math.PI]] },
                  {
                    thing: 'waterBottle',
                    places: [
                      [32.9, 40.3, 0],
                      [30.4, 40.2, 0],
                    ],
                  },
                  { thing: 'sportsBag', color: 0x7a2f33, places: [[33.6, 40.6, 0.1]] },
                  { thing: 'dayPack', color: 0x23252a, places: [[30.2, 40.8, 0.4]] },
                  { thing: 'wallClock', wide: 0.45, y: 2.8, places: [[36.9, 33.14, 0]] },
                  {
                    thing: 'framedPicture',
                    shows: 'poster',
                    wide: 0.9,
                    high: 1.2,
                    y: 1.7,
                    places: [
                      [33.6, 33.14, 0],
                      [40.6, 33.14, 0],
                    ],
                  },
                  { thing: 'ballRack', ball: 0.24, across: 5, down: 2, places: [[42.9, 33.5, 0]] },
                  { thing: 'extinguisher', y: 0.45, places: [[30.6, 33.14, 0]] },
                  { thing: 'lightSwitch', places: [[31.4, 33.12, 0]] },
                ],
              },
            ],
          },
        ],
      },
    },
  ],
};

const ROOF = 9.5; // metres over the ground floor

const LAND = 2.1, // the street, metres over the lower floor: fourteen steps, and as many again to the upper one
  UP = 4.2;

// The two straight stairs to the doors of the upper floor, each parted by a rail, and the landings of concrete they arrive on.
const STAIRS = [11.4, 29.4], // metres along the east wall
  CONCRETE = { surface: 'concrete', colour: 0xa39d92 },
  FLIGHT = {
    ...{ y0: LAND, y1: UP, width: 3.4, steps: 14, surface: 'granite', colour: 0x86847f },
    ...{ rail: { at: [0, 0.5, 1], high: 0.95, colour: BLACK }, cheeks: { width: 0.25, rise: 0.12, ...CONCRETE } },
  },
  LANDING = { y: UP, thick: UP, ...CONCRETE, rail: { colour: BLACK, high: 1 } },
  acrossAt = z => [[44.6, z - 1.95], [46.6, z - 1.95], [46.6, z + 1.95], [44.6, z + 1.95]]; // prettier-ignore

/** Two stairs up to the doors of the upper floor; one down along the wall, in a court between a black rail and the house, to the two lower doors under a ledge. */
export const around = {
  areaways: [
    {
      ...{
        outline: [
          [44.6, 31.6],
          [46.5, 31.6],
          [46.5, 41.2],
          [44.6, 41.2],
        ],
        y: 0,
        top: LAND,
        open: [[45.5, 31.6]],
      },
      ...{ surface: 'concrete', colour: 0xa39d92, floor: { surface: 'flags', colour: 0x9d988e }, rail: { colour: BLACK } },
    },
  ],
  flights: [
    ...STAIRS.map(z => ({ ...FLIGHT, from: [50.9, z], to: [46.6, z] })),
    { from: [45.55, 31.6], to: [45.55, 35.9], y0: LAND, y1: 0, width: 1.8, steps: 14, surface: 'granite', colour: 0x86847f },
  ],
  decks: STAIRS.map(z => ({ ...LANDING, outline: acrossAt(z), open: [[44.6, z], [46.6, z]] })), // prettier-ignore
  things: [
    // what airs the court and the rooms, on the roof
    {
      thing: 'roofUnit',
      y: ROOF,
      wide: 4.2,
      deep: 2,
      high: 1.7,
      fans: 3,
      duct: 2,
      places: [
        [11, 12, 0],
        [11, 29, 0],
      ],
    },
    {
      thing: 'roofUnit',
      y: ROOF,
      fans: 1,
      wide: 1.5,
      places: [
        [34, 20.5, LEFT],
        [36.4, 20.5, LEFT],
      ],
    },
    {
      thing: 'ventHood',
      y: ROOF,
      places: [
        [32, 11, 0],
        [33.4, 11, 0],
        [32, 14, 0],
        [40, 34, 0],
        [22, 5, 0],
        [22, 36, 0],
      ],
    },
    { thing: 'ventHood', y: ROOF, wide: 0.8, high: 1.1, places: [[18, 20.6, 0]] },
    // the rain's way down the walls to the lane and to the south
    {
      thing: 'drainpipe',
      high: 9.4,
      reach: 0.9,
      places: [
        [0, 1, RIGHT],
        [0, 13.7, RIGHT],
        [0, 27, RIGHT],
        [0, 40.3, RIGHT],
        [1, 41.3, 0],
        [22.5, 41.3, 0],
        [43.8, 41.3, 0],
      ],
    },
    {
      thing: 'wallGlobe',
      y: 2.6,
      places: [
        [44.62, 35.3, LEFT],
        [44.62, 41, LEFT],
      ],
    },
    {
      thing: 'coolingBox',
      y: 3,
      places: [
        [44.62, 6.4, LEFT],
        [44.62, 7.9, LEFT],
      ],
    },
    // the blind north wall is green from end to end, up to the eaves; the lane before it falls to the street
    ...[
      [7.3, 2.45],
      [22.1, 1.95],
      [37, 1.4],
    ].map(([along, y], i) => ({
      ...{ thing: 'climber', wide: 16.5, high: 9.3 - y, top: 0.96, leafLong: 0.25, thick: 1.7, y, seed: i + 3 },
      places: [[along, 0, Math.PI]],
    })),
    // to the lane at the north-west corner
    {
      thing: 'wayBoard',
      y: 1.9,
      rows: ['SPOR SALONU >', '< İLERİ ARAŞTIRMA LABORATUVARI'],
      wide: 2.6,
      each: 0.36,
      high: 2.7,
      places: [[3.4, -3.4, Math.PI]],
    },
    { thing: 'bench', wide: 1.8, y: LAND, places: [[45.4, 14.6, LEFT]] },
    { thing: 'doorCanopy', wide: 5.6, deep: 1.3, posts: 0, lamps: 3, places: [[44.6, 38.2, Math.PI / 2]] },
    { thing: 'wallName', text: 'SPOR SALONU', high: 0.42, y: 8.25, places: [[44.75, 11.4, Math.PI / 2]] },
  ],
};

/** How high the land lies before it, metres over its ground floor: for the page that shows a building by itself. */
export const street = LAND;

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'street', eye: [62, 3.9, 0], look: [44, 5, 20] },
  { name: 'door', eye: [47.4, 3.8, 33.6], look: [44.8, 0.9, 38.2] },
  { name: 'lower doors', eye: [45.9, 1.6, 40.8], look: [44.9, 1.3, 34] },
  { name: 'upper door', eye: [55, 4, 13.5], look: [44, 5.8, 11.2] },
  { name: 'from the south', eye: [56, 3.9, 47], look: [44.6, 4.4, 28] },
  { name: 'lane', eye: [-9, 4, -9], look: [4, 4.6, 8] },
  { name: 'entrance', eye: [43.2, 1.7, 33.7], look: [34, 1.2, 37.4] },
  { name: 'corridor', eye: [27.6, 1.7, 31], look: [27.4, 1.4, 10] },
  { name: 'court', eye: [3, 1.8, 38], look: [20, 2, 12] },
  { name: 'gallery', eye: [27.4, 5.9, 30], look: [12, 0.5, 18] },
  { name: 'landing', eye: [30.4, 5.9, 32], look: [43, 5.4, 28] },
  { name: 'fitness room', eye: [30.4, 5.9, 24.4], look: [42, 5, 17] },
  { name: 'studio', eye: [43.6, 5.9, 6.2], look: [33, 5.1, 1.6] },
  { name: 'out of the fitness room', eye: [40, 5.9, 21], look: [56, 3.8, 16] },
];

/** Its name over its roof and on the maps: `h`, metres over the ground at which it stands. */
export const place = {
  name: 'Merkez Spor Salonu',
  x: -66.3,
  z: 271.1,
  h: 12,
  desc: 'The sports hall: one court for basketball, volleyball and badminton under a gallery, a fitness room behind the glass.',
};

/** What the map and the pictures tell of it. */
export const known = [
  'outline; two stairs of 14 steps up from the street to the glass wall of the upper floor, and one of 14 steps down along the wall to the lower doors (map)',
  'orange eave, yellow panels, olive walls; the west wall’s windows high up',
  'the upper doors at the head of straight stairs 3.4 m wide, parted by a black rail; the ledge over the lower doors, the sloping way past them with a black rail',
  'a fitness room behind glass upstairs on the east; one court for basketball, volleyball and badminton; a studio, martial arts, table tennis',
];
/** What no source shows and is made up here. */
export const guessed = [
  'the walls within, the changing rooms, the stair',
  'the court’s floor on the lower level, 28 x 15 m; both storeys’ heights, from the steps the map counts',
  'the side door of the north wall, one storey up by the map: not built, for within lies the court’s height',
  'the stand of four rows',
  'the letters on the wall',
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
  { storey: 0, room: 'tableTennis', does: 'two at each table, one waits', hours: [[11, 21]], people: 5 },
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
    does: 'they run on the belts at the window, lift, stretch on the mats; fullest after five',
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
  { storey: 1, room: 'martialArts', does: 'pairs practise on the mats, one teaches', hours: [[18, 20.5]], people: 11 },
  { storey: 1, room: 'gallery', does: 'one or two at the rail look down on the court', hours: [[13, 21.5]], people: 4 },
  { storey: 1, room: 'lobby', does: 'two in the chairs with a bottle of water', hours: [[9, 21.5]], people: 3 },
];
