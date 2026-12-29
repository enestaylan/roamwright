/**
 * The rectorate, EA (the eastern bar of OpenStreetMap way 195602068; map data © OpenStreetMap contributors, ODbL). The plan's frame is the bar's own: z along it, its
 * [0, 0] in the middle of the porch. Known: outline, eight storeys, the two revolving doors, the numbers of some classrooms, the radio 20 steps over the fifth floor, the
 * terrace on the roof. Guessed: every inner wall.
 *
 * @module
 */
const CREAM = 0xe3dac6,
  BROWN = 0x4a3a2e,
  STONE = { surface: 'stone', colour: 0xb9ad98 };

const STAIR_TOWERS = [
  { area: [-12.9, -46.2, -9.7, -42], up: '-z', turns: 1, wide: 1.3 },
  { area: [-13, 42.1, -9.8, 46.1], up: '+z', turns: 1, wide: 1.3 },
];
const MAIN_STAIR = { area: [-13.3, 0.6, -9.9, 6], up: '+z', turns: 1, wide: 1.6 };
const LIFTS = [-7.6, -5.2, -2.8].map(z => ({ area: [-14.4, z, -12.4, z + 2], door: '+x' }));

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
        { name: 'liftHall', sides: { corridorWest: 'open', corridorEast: 'open' } },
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
  parts: rooms.map(([name, use], i) => ({ name, use, doors: [i % 2 ? 'corridorEast' : 'corridorWest'] })),
});
const NORTH = [-28, -18],
  SOUTH = [18, 28];
const upper = main => ({ height: 3.5, outline: BAR, rooms: withTowers(ring(main)), stairs: [...STAIR_TOWERS, MAIN_STAIR], lifts: LIFTS });
const numbered = (name, sign, corridor) => ({ name, use: 'classroom', doors: [{ to: corridor, along: 0.12, sign }] });

const ofOffices = upper({
  west: offices('west', 'corridorWest', 14),
  east: offices('east', 'corridorEast', 14),
  north: inner(NORTH, ['meeting', 'meetingRoom'], ['washroom', undefined], ['tea', 'waitingRoom']),
  south: inner(SOUTH, ['waiting', 'waitingRoom'], ['copies', 'office'], ['archive', SHELVED]),
});
// classes of 47 square metres for 30, as the university's own totals have them; odd numbers on one side, even on the other
const TEN = Array.from({ length: 10 }, (_, i) => i),
  NINE_CUTS = TEN.slice(1).map(i => -40.6 + i * 8.14),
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
    north: inner(NORTH, ['computersOne', 'computerRoom'], ['washroom', undefined], ['computersTwo', 'computerRoom']),
    south: inner(SOUTH, ['waiting', 'waitingRoom'], ['assistants', 'office'], ['seminar', 'seminarRoom']),
  });

/** Eight storeys of offices and classes along two corridors, over a cellar and under a terrace. */
export default {
  name: 'Rektörlük (EA)',
  at: [85, -228.2],
  y: -8.7,
  turn: -Math.PI / 6,
  outline: WITH_LINK,
  cellars: 1,
  style: {
    floor: { surface: 'stone', colour: 0xa9a294 },
    wall: { surface: 'paint', colour: 0xe8e2d6 },
    ceiling: { surface: 'panel', colour: 0xe8e6e0, high: 2.8 },
    door: { color: 0x6b4a30 },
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
                  { name: 'plant', doors: ['corridorWest'] },
                  {
                    name: 'cloakroom',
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
                into: 6,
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
      lifts: LIFTS,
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
            at: [-9, 9],
            parts: [
              {
                cut: 'x',
                at: [-17.2, -14.8, -8.4, -6],
                parts: [
                  {
                    cut: 'z',
                    at: [-32.7, -24.8, -16.9],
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
                          { name: 'washroom', doors: ['corridorWestN'] },
                          { name: 'studentDesk', use: 'office', doors: ['corridorEastN'] },
                        ],
                      },
                    ],
                  },
                  { name: 'corridorEastN', sides: { lobby: 'open' } },
                  { cut: 'z', into: 5, part: { name: 'registry', use: 'office', doors: ['corridorEastN'] } },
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
                    floor: { surface: 'granite', colour: 0x6f675e },
                    wall: { surface: 'stone', colour: 0xd4c7ad },
                    doors: [
                      { at: [0.1, -1.9], kind: 'revolving', radius: 1.25, look: { color: BROWN }, name: 'main' },
                      { at: [0.1, 1.9], kind: 'revolving', radius: 1.25, look: { color: BROWN }, name: 'mainToo' },
                    ],
                    things: [
                      { thing: 'receptionDesk', places: [[-3.2, 6.6, Math.PI]] },
                      { thing: 'swivelChair', places: [[-3.2, 7.7, Math.PI]] },
                      { thing: 'paddedBench', places: [[-4.5, -8.2, 0]] },
                    ],
                  },
                ],
              },
              {
                cut: 'x',
                at: [-17.2, -14.8, -8.4, -6],
                parts: [
                  { cut: 'z', into: 5, part: { name: 'accounts', use: 'office', doors: ['corridorWestS'] } },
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
                  { cut: 'z', into: 5, part: { name: 'bursar', use: 'office', doors: ['corridorEastS'] } },
                ],
              },
            ],
          }),
        ],
      },
      stairs: [...STAIR_TOWERS, MAIN_STAIR],
      lifts: LIFTS,
    },
    ofOffices,
    ofOffices,
    ofClasses(3),
    ofOffices,
    ofClasses(5),
    upper({
      west: {
        cut: 'z',
        at: [-26, -14, 9],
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
          { cut: 'z', into: 5, part: { name: 'west', use: 'office', doors: ['corridorWest'] } },
        ],
      },
      east: {
        cut: 'z',
        at: [-18, -6, 6, 18],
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
    {
      height: 3.5,
      outline: BAR,
      rooms: withTowers({
        cut: 'x',
        at: [-14.8, -8.4],
        parts: [
          { name: 'terrace', sky: true, floor: { surface: 'flags', colour: 0x3c4146 }, doors: [{ to: 'liftHall', wide: 1.8, leaves: 2 }] },
          {
            cut: 'z',
            at: [-38, -8, 8, 38.2],
            parts: [
              { name: 'crossNorth', doors: ['terrace'] },
              { name: 'fans', doors: ['crossNorth'] },
              { name: 'liftHall', sides: { terraceEast: 'glass' } },
              { name: 'tanks', doors: ['crossSouth'] },
              { name: 'crossSouth', doors: ['terrace'] },
            ],
          },
          { name: 'terraceEast', sky: true, floor: { surface: 'flags', colour: 0x3c4146 }, doors: [{ to: 'crossNorth' }] },
        ],
      }),
      lifts: LIFTS,
    },
  ],
  front: {
    wall: { surface: 'concrete', colour: CREAM },
    windows: { band: true, sill: 1, head: 2.7, panes: [2, 1], frame: BROWN },
    bands: { low: -0.3, high: 0.95, out: 0.9, surface: 'concrete', colour: CREAM },
    piers: { every: 7, width: 0.7, out: 1.3, surface: 'concrete', colour: CREAM },
    crown: { kind: 'parapet', high: 1.1, out: 0.9, surface: 'concrete', colour: CREAM },
  },
  fronts: [
    { near: [-4.5, -40.6], bands: { low: -0.285, high: 0.935, out: 1.2, surface: 'concrete', colour: 0xb5673a } },
    { near: [-18, -40.6], bands: { low: -0.285, high: 0.935, out: 1.2, surface: 'concrete', colour: 0xb5673a } },
  ],
};

/** What stands before its doors, in the plan's frame: the porch over the road, its steps, ramp and flags. */
export const around = {
  porches: [
    {
      outline: [
        [0.2, -4.3],
        [17.2, -4.3],
        [17.2, 4.4],
        [0.2, 4.4],
      ],
      y: -1.8, // the road and the lawn fall away under it
      under: 6.4,
      thick: 1.1,
      surface: 'concrete',
      colour: 0x5b4636,
      piers: {
        places: [
          [14.6, -3.2],
          [14.6, 3.3],
        ],
        size: [0.6, 1.6],
        surface: 'concrete',
        colour: 0x5b4636,
      },
    },
  ],
  flights: [{ from: [3.4, 0], to: [2.2, 0], y0: -0.6, y1: 0, width: 7, steps: 4, colour: 0x3f4043 }],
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
    { thing: 'wallName', text: 'EA', high: 0.7, color: 0xe8dfca, y: 1.6, places: [[14.92, 3.3, Math.PI / 2]] },
    { thing: 'flagpole', high: 9, stripes: [0xffffff], places: [[19, -7, 0]] },
    { thing: 'flagpole', high: 9, cloth: 0x1f3f8f, places: [[19, -9.4, 0]] },
  ],
};

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'street', eye: [48, 1.7, -34], look: [0, 12, 2] },
  { name: 'doors', eye: [13, 1.7, 0], look: [0, 1.8, 0] },
  { name: 'lobby', eye: [-2.5, 1.7, 7], look: [-21, 1.6, -5] },
  { name: 'corridor', eye: [-7.2, 8.7, -30], look: [-7.2, 8.4, 20] },
  { name: 'terrace', eye: [-2, 26.2, 36], look: [-12, 25.5, 0] },
];

/** Drawn after the map and pictures of the place, each with its year where one is told. */
export const known = [
  'outline (map)',
  'eight storeys, 28 m: long bands of cream balconies, projecting piers every 7 m, brown frames; the tall north end with orange-brown stripes (street view 2014)',
  'two revolving doors in brown frames side by side under the deep brown porch over the road, dark steps, dark ribbed rubber, a ramp behind a wall, two white flagpoles of 9 m',
  'rooms Z01, Z03, 302, 502; the radio 20 steps over the fifth floor',
  'the roof terrace: grey wall slabs, dark slate, white and blue tube rail',
];
/** Nobody could look these up: mend them here when somebody has been there. */
export const guessed = [
  'floor at -8.7 m, storeys of 3.5 m',
  'offices of 34 m2 on both long sides, two corridors, the lifts and inner rooms between them',
  "classes of 47 m2 for 30 (the university's totals)",
  'the lobby through the whole depth, reception and guard',
  "the rector's rooms, council and senate on the sixth floor beside the radio",
  'the cellar and its way into EB',
  'four steps (one picture shows five)',
];
