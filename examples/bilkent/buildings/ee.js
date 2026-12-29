/**
 * Electrical and electronics engineering, EE (OpenStreetMap relation 3102667; map data © OpenStreetMap contributors, ODbL), in metres from its main door.
 * Known: outline, court, the portal on the west, the corridor of glass round the court, its café, the numbers of some rooms. Guessed: the other walls, which storey is which.
 *
 * @module
 */
const TRAVERTINE = 0xe6dbc2,
  FRAME = 0x6d8494,
  WHITE = { surface: 'paint', colour: 0xe8e7e3 };

const STAIRS = [
  { area: [14.3, -3.2, 17.9, 2.8], up: '+z', turns: 1, wide: 1.6 },
  { area: [41.4, -19.7, 47.4, -16.6], up: '+x', turns: 1, wide: 1.4 },
];

// A storey round the court: a corridor on its four sides, and four sides of rooms.
const round = ({ west, north, south, east, court }) => ({
  cut: 'x',
  at: [13.7, 32.4],
  parts: [
    west,
    {
      cut: 'z',
      at: [-20.2, -17.4, -8.2, -5.4],
      parts: [
        north,
        { name: 'corridorNorth', sides: { corridorWest: 'open', corridorEast: 'open' } },
        { cut: 'x', at: [16.5, 29.6], parts: [{ name: 'corridorWest' }, court, { name: 'corridorEast' }] },
        { name: 'corridorSouth', sides: { corridorWest: 'open', corridorEast: 'open' } },
        { cut: 'x', at: [18.5], parts: [{ name: 'stair', doors: [{ to: 'corridorSouth', wide: 1.8, kind: 'open', high: 2.4 }] }, south] },
      ],
    },
    { cut: 'z', at: [-20.2, -16.2, -6.8], parts: [east[0], { name: 'eastStair', doors: ['corridorNorth'] }, east[1], east[2]] },
  ],
});
const room = (name, use, to, sign) => ({ name, use, doors: [{ to, along: 0.2, sign }] });
const overCourt = { name: 'court', sky: true, over: 'court', sides: { corridorNorth: 'open', corridorSouth: 'open' } };
const offices = (name, into, corridor) => ({ cut: 'z', into, part: { name, use: 'office', doors: [corridor] } });
const upperWest = floor => ({
  cut: 'z',
  at: [-8.4],
  parts: [
    {
      cut: 'z',
      at: [-20.4],
      parts: [
        { name: 'lab', use: 'electronicsLab', doors: [{ to: 'westMiddle', wide: 1.2, leaves: 2 }] },
        { name: 'westMiddle', use: 'computerRoom', doors: [{ to: 'corridorWest', along: 0.5, sign: `EE-${floor}11` }] },
      ],
    },
    { name: 'portal', over: floor === 4 ? 'entrance' : 'portal', sides: { corridorSouth: 'open' } },
  ],
});

const upperStorey = (floor, more) => ({
  height: 4.2,
  rooms: round({
    west: upperWest(floor),
    north: {
      cut: 'x',
      at: [23],
      parts: [room('northA', 'classroom', 'corridorNorth', `EE-${floor}12`), room('northB', 'classroom', 'corridorNorth', `EE-${floor}14`)],
    },
    south: room('southRoom', 'seminarRoom', 'corridorSouth', `EE-${floor}17`),
    east: [
      { name: 'eastLab', use: 'electronicsLab', doors: ['eastStair'] },
      { name: 'eastMiddle', use: 'office', doors: ['corridorEast'] },
      { name: 'eastEnd', use: 'meetingRoom', doors: ['corridorSouth'] },
    ],
    court: overCourt,
  }),
  ...more,
});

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
    floor: { surface: 'tile', colour: 0xb8b2a6 },
    wall: WHITE,
    ceiling: { surface: 'panel', colour: 0xe8e8e6, high: 3.2 },
    door: { color: 0x9a7a54 },
  },
  storeys: [
    {
      height: 4.2,
      front: { windows: {} },
      rooms: round({
        west: {
          cut: 'z',
          at: [-8.4],
          parts: [
            room('plant', undefined, 'corridorWest'),
            {
              name: 'store',
              use: [{ thing: 'steelShelves', rows: [6, 5], along: [0.5, 0.5], aisle: 1.1 }],
              doors: [{ to: 'corridorSouth' }],
            },
          ],
        },
        north: {
          cut: 'x',
          at: [23],
          parts: [room('labOne', 'electronicsLab', 'corridorNorth', 'EE-101'), room('labTwo', 'electronicsLab', 'corridorNorth', 'EE-102')],
        },
        south: room('labThree', 'electronicsLab', 'corridorSouth', 'EE-103'),
        east: [
          { name: 'ee05', use: 'seminarRoom', doors: [{ to: 'eastStair', sign: 'EE-05' }] },
          {
            name: 'eastHall',
            doors: [
              { to: 'corridorEast', wide: 1.8, kind: 'open', high: 2.4 },
              { at: [48, -9.4], wide: 1.8, leaves: 2, name: 'east' },
            ],
          },
          { name: 'conference', use: 'classroom', doors: [{ to: 'eastHall', wide: 1.8, leaves: 2, sign: 'EE-01' }] },
        ],
        court: { name: 'workshop', use: 'electronicsLab', doors: ['corridorWest'] },
      }),
      stairs: STAIRS,
    },
    {
      height: 4.2,
      front: { windows: {} },
      rooms: round({
        west: {
          cut: 'z',
          at: [-8.4],
          parts: [
            room('computers', 'computerRoom', 'corridorWest', 'EE-211'),
            { name: 'studyHall', use: 'refectory', doors: [{ to: 'corridorSouth', wide: 1.8, leaves: 2 }] },
          ],
        },
        north: {
          cut: 'x',
          at: [23],
          parts: [room('northA', 'classroom', 'corridorNorth', 'EE-212'), room('northB', 'classroom', 'corridorNorth', 'EE-214')],
        },
        south: {
          name: 'cafe',
          sides: { corridorSouth: 'glass' },
          wall: { surface: 'wood', colour: 0xb07a45 },
          doors: [{ to: 'corridorSouth', wide: 1.8, leaves: 2, look: { panes: true }, sign: 'KAFE' }],
          use: [
            { thing: 'plainCounter', against: 'back', along: 0.5, off: 0.9, bears: [['till', 0.7, 0]] },
            { thing: 'wallShelves', against: 'back', along: 0.5, off: 0, up: 1.4 },
            { thing: 'roundTable', along: [0.5, 0.7], rows: [4, 3], beside: 1.3, aisle: 1.3, seats: 'chair', sides: 2 },
          ],
        },
        east: [
          { name: 'eastLab', use: 'electronicsLab', doors: ['eastStair'] },
          { name: 'eastMiddle', use: 'office', doors: ['corridorEast'] },
          { name: 'eastEnd', use: 'meetingRoom', doors: ['corridorSouth'] },
        ],
        court: {
          name: 'court',
          sky: true,
          floor: { surface: 'brick', colour: 0x8a4a38 },
          sides: { corridorNorth: 'glass', corridorSouth: 'glass', corridorWest: 'glass', corridorEast: 'glass' },
          doors: [
            { to: 'corridorSouth', wide: 1.8, leaves: 2, look: { panes: true } },
            { to: 'corridorNorth', wide: 1.8, leaves: 2, look: { panes: true } },
          ],
          things: [
            {
              thing: 'roundTable',
              places: [
                [19.6, -14.8],
                [23.2, -14.8],
                [26.8, -14.8],
                [21.2, -11],
                [25.2, -11],
              ].map(([x, z]) => [x, z, 0]),
            },
          ],
        },
      }),
      stairs: STAIRS,
    },
    upperStorey(3, {
      rooms: round({
        west: {
          cut: 'z',
          at: [-8.4],
          parts: [
            {
              cut: 'x',
              at: [11],
              parts: [
                offices('west', 5, 'passage'),
                { name: 'passage', sides: { corridorNorth: 'open', corridorWest: 'open', entrance: 'glass' } },
              ],
            },
            {
              name: 'entrance',
              floor: { surface: 'granite', colour: 0x8b8780 },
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
                { thing: 'receptionDesk', places: [[11.8, 4.6, -Math.PI / 2]] },
                { thing: 'paddedBench', places: [[7.2, 7.4, Math.PI]] },
              ],
            },
          ],
        },
        north: {
          cut: 'x',
          at: [23],
          parts: [room('northA', 'classroom', 'corridorNorth', 'EE-312'), room('northB', 'classroom', 'corridorNorth', 'EE-314')],
        },
        south: room('southRoom', 'seminarRoom', 'corridorSouth', 'EE-317'),
        east: [
          { name: 'eastLab', use: 'electronicsLab', doors: ['eastStair'] },
          { name: 'eastMiddle', use: 'office', doors: ['corridorEast'] },
          { name: 'eastEnd', use: 'meetingRoom', doors: ['corridorSouth'] },
        ],
        court: overCourt,
      }),
      stairs: STAIRS,
    }),
    upperStorey(4, { stairs: STAIRS }),
    upperStorey(5),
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
        [-9.9, 6.6],
      ],
      y: -0.02,
      surface: 'granite',
      colour: 0x9a958c,
    },
  ],
  services: { pipes: 20, boxes: 0.1, units: 4, hoods: 6, bare: [[0, 0]], seed: 9 },
  things: [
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
  { name: 'court', eye: [18, -2.5, -9], look: [27, 0, -17] },
  { name: 'laboratory', eye: [3, 5.9, -31], look: [11, 5, -22] },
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
  'all walls but those round the court',
  'the east door',
  'the leaning wall of blue glass and the white pebbles: not in the plan yet',
];
