/**
 * Engineering, EB, with the Mithat Çoruh lecture hall (the western wing of OpenStreetMap way 195602068; map data © OpenStreetMap contributors, ODbL), in the frame of
 * rectorate-ea.js, whose cellar its upper storey meets. Known: outline, the door on the west with its porch, the hall, EB-101 to EB-204. Guessed: inner walls, 300 seats.
 *
 * @module
 */
const TRAVERTINE = 0xe0d6be,
  BROWN = 0x3d2a20,
  CREEPER = [0x46642f, 0x54753a, 0x3a5529, 0x4b6d33, 0x5f7f3c, 0x3f5c2b, 0x4f6f36, 0x66763a]; // of May

// Six rooms on both sides of an aisle: 01 to 04 of 110 square metres for 75, as the university's lecture halls are, and two small ones at the end.
const side = (floor, [first, second, third], more) => ({
  cut: 'z',
  at: [0.4, 8.4],
  parts: [
    { name: `room${first}`, use: 'classroom', doors: [{ to: 'aisle', along: 0.2, sign: `EB-${floor}0${first}` }] },
    { name: `room${second}`, use: 'classroom', doors: [{ to: 'aisle', along: 0.2, sign: `EB-${floor}0${second}` }] },
    { name: `room${third}`, use: more, doors: [{ to: 'aisle', along: 0.2 }] },
  ],
});
const classes = floor => ({
  cut: 'z',
  at: [-7.6],
  parts: [
    { name: 'corridor' },
    {
      cut: 'x',
      at: [-51, -48.4],
      parts: [
        side(floor, [1, 3, 5], floor === 1 ? 'electronicsLab' : 'computerRoom'),
        { name: 'aisle', sides: { corridor: 'open' } },
        side(floor, [2, 4, 6], floor === 1 ? 'seminarRoom' : 'electronicsLab'),
      ],
    },
  ],
});

/** Lecture rooms along a broad corridor, and a hall of rising rows at the end. */
export default {
  name: 'Mühendislik (EB)',
  at: [85, -228.2],
  y: -17.3,
  turn: -Math.PI / 6,
  outline: [
    [-33, -27.6],
    [-33, -61.2],
    [-52.2, -61.2],
    [-55.7, -66.1],
    [-66.3, -66.1],
    [-70.6, -61.4],
    [-70.6, -51.4],
    [-65.5, -47.4],
    [-65, -29],
    [-52.8, -29],
    [-52.8, -24.2],
    [-61.7, -24.2],
    [-64.2, -26.8],
    [-69.9, -26.7],
    [-72.8, -24.4],
    [-72.8, -16.2],
    [-70.7, -13.1],
    [-64.4, -13.1],
    [-61.7, -15.8],
    [-51.7, -15.8],
    [-51.7, -10.3],
    [-59.9, -10.3],
    [-59.9, -4.8],
    [-66, -4.8],
    [-66, 14.6],
    [-60.5, 14.6],
    [-60.5, 19.5],
    [-36.2, 19.5],
    [-36.2, 14.8],
    [-33, 14.8],
  ],
  style: {
    floor: { surface: 'stone', colour: 0xb4a78f },
    wall: { surface: 'paint', colour: 0xe8e0cf },
    ceiling: { surface: 'panel', colour: 0xe8e5dd },
    door: { color: BROWN },
  },
  storeys: [
    {
      height: 5.1,
      rooms: {
        cut: 'z',
        at: [-29, -10.3],
        parts: [
          {
            cut: 'x',
            at: [-52.2, -44],
            parts: [
              {
                name: 'mithatCoruh',
                hall: { foot: [-61, -62], yaw: Math.PI, seats: 300 },
                wall: { surface: 'wood', colour: 0x8a5c36 },
                floor: { surface: 'cloth', colour: 0x5b1f22 },
                doors: [{ to: 'foyer', at: [-52.2, -58], wide: 1.8, high: 2.3, leaves: 2, sign: 'Mithat Çoruh Amfisi' }],
              },
              {
                name: 'foyer',
                floor: { surface: 'granite', colour: 0x77706a },
                things: [
                  {
                    thing: 'paddedBench',
                    places: [
                      [-44.6, -52, -Math.PI / 2],
                      [-44.6, -38, -Math.PI / 2],
                    ],
                  },
                ],
              },
              {
                cut: 'z',
                at: [-50, -39],
                parts: [
                  { name: 'washroom', doors: ['foyer'] },
                  { name: 'speakers', use: 'meetingRoom', doors: ['foyer'] },
                  { name: 'office', use: 'office', doors: ['foyer'] },
                ],
              },
            ],
          },
          {
            name: 'entrance',
            floor: { surface: 'granite', colour: 0x77706a },
            doors: [
              {
                at: [-72.8, -20.3],
                glazed: { wide: 4.6, high: 3.1, across: [0.95, 2.7, 0.95], up: [2.6, 0.5], frame: BROWN },
                ...{ wide: 2.6, high: 2.55, leaves: 2, look: { color: BROWN, panes: true }, name: 'main' },
              },
              { to: 'foyer', wide: 3.6, high: 3, kind: 'open' },
              { to: 'corridor', at: [-46, -10.3], wide: 2.4, high: 2.6, kind: 'open' },
            ],
            things: [{ thing: 'noticeBoard', places: [[-58, -24, 0]], y: 1.1 }],
          },
          classes(1),
        ],
      },
      stairs: [{ area: [-41, -28.4, -34, -24.8], up: '+x', turns: 1, wide: 1.6 }],
    },
    {
      height: 4.4,
      rooms: {
        cut: 'z',
        at: [-29, -10.3],
        parts: [
          {
            cut: 'x',
            at: [-52.2, -44],
            parts: [
              { name: 'hallVoid', over: 'mithatCoruh' },
              { name: 'balcony', doors: [{ to: 'landing', wide: 2.4, high: 2.6, kind: 'open' }], use: 'waitingRoom' },
              { cut: 'z', into: 5, part: { name: 'office', use: 'office', doors: ['balcony'] } },
            ],
          },
          {
            cut: 'x',
            at: [-52.2],
            parts: [
              { name: 'reading', use: 'computerRoom', doors: ['landing'] },
              {
                name: 'landing',
                doors: [
                  { at: [-33, -20], wide: 1.8, leaves: 2, name: 'toEA' },
                  { to: 'corridor', wide: 2.4, high: 2.6, kind: 'open' },
                ],
              },
            ],
          },
          classes(2),
        ],
      },
    },
  ],
  front: {
    wall: { surface: 'stone', colour: TRAVERTINE, wear: 0.16 },
    base: { high: 0.55, out: 0.04, surface: 'stone', colour: 0xb9ae96 },
    thick: 0.45,
    windows: { every: 3.4, width: 0.9, sill: 1, head: 2.6, sunk: 0.25, frame: BROWN },
    crown: { kind: 'parapet', high: 0.9, surface: 'stone', colour: TRAVERTINE },
  },
  fronts: [
    [-61, -66.1],
    [-70.6, -56],
    [-65.3, -38],
    [-68.4, -64],
    [-54, -63.6],
    [-68, -49.4],
    [-59, -29],
  ].map(near => ({ near, windows: null })), // the hall is blind
};

/** What stands before its door, in the plan's frame. */
export const around = {
  porches: [
    {
      outline: [
        [-81.9, -24.5],
        [-72.9, -24.3],
        [-72.9, -16.3],
        [-81.9, -16.3],
      ],
      under: 3.4,
      thick: 0.7,
      surface: 'concrete',
      colour: 0x5b4636,
      piers: {
        places: [
          [-81, -23.6],
          [-81, -17.2],
        ],
        size: [0.6, 0.6],
        surface: 'stone',
        colour: TRAVERTINE,
      },
    },
  ],
  flights: [{ from: [-76, -20.3], to: [-74.8, -20.3], y0: -0.6, y1: 0, width: 5, steps: 4, surface: 'stone', colour: 0xd5c6a8 }],
  services: { pipes: 26, boxes: 0.12, units: 3, hoods: 5, bare: [[-33, -6], [-72.8, -20], [-65.3, -38], [-70.6, -56]], seed: 4 }, // prettier-ignore
  things: [
    // Virginia creeper over the blind west side of the hall, thickest by the lawn
    ...[
      { wide: 17.6, high: 8.8, top: 0.92, y: -0.3, places: [[-65.28, -38.2, -1.544]] },
      { wide: 9.6, high: 10.2, top: 0.8, y: -1.7, places: [[-70.63, -56.4, -Math.PI / 2]] },
      { wide: 6, high: 8.6, top: 0.7, y: -1, places: [[-68.07, -49.38, -0.665]] },
      { wide: 4.6, high: 5.4, top: 0.2, y: -1.4, places: [[-68.47, -63.77, -2.31]] },
    ].map((row, seed) => ({ thing: 'climber', leaf: CREEPER, leafLong: 0.18, thick: 3, out: 0.2, seed, ...row })),
    { thing: 'wallName', text: 'EB', high: 0.46, color: 0xe8dfca, y: 3.52, places: [[-77.4, -24.45, Math.PI]] },
    { thing: 'plantBowl', y: -0.84, places: [[-75.5, -23.9, 0.4]] },
    { thing: 'sortingBins', y: -0.44, places: [[-73.3, -17, -Math.PI / 2]] },
    { thing: 'noticeBoard', y: 1, wide: 1.1, places: [[-72.84, -23.7, -Math.PI / 2]] },
    {
      thing: 'wallGlobe',
      y: 2.3,
      places: [
        [-72.9, -22.3, -Math.PI / 2],
        [-72.9, -18.3, -Math.PI / 2],
      ],
    },
  ],
};

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'street', eye: [-98, 1.7, -28], look: [-72, 4, -18] },
  { name: 'door', eye: [-79, 1.7, -20.3], look: [-72, 1.6, -20.3] },
  { name: 'foyer', eye: [-68, 1.7, -22], look: [-54, 1.6, -18] },
  { name: 'class', eye: [-64, 1.7, 1.5], look: [-53, 1.2, 7] },
];

/** Drawn after the map and pictures of the place, each with its year where one is told. */
export const known = [
  'outline (map)',
  'blind travertine under creeper, 10 to 12 m (street view 2014)',
  'the porch over the road, four beige marble steps, the brown glazed door of 2.6 m between side panels, two globe lamps, the stone bowl',
  'the Mithat Çoruh hall, rooms EB-101 to EB-204',
];
/** Nobody could look these up: mend them here when somebody has been there. */
export const guessed = [
  "floor at -17.3 m; its upper storey level with the rectorate's cellar",
  'the hall of 300 seats at the north end, blind, its stage to the north',
  'foyer, landing and classes',
  "everything seen from the hall's seats",
];
