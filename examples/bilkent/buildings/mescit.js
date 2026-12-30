/**
 * The prayer house on 8th Street (OpenStreetMap way 194727475; map data © OpenStreetMap contributors, ODbL). [0, 0] is its north-west corner, x along its north wall.
 * It is not the Doğramacızade mosque, which stands by itself. Known: the outline, one storey half sunk beside the street, walls of a plain dull cream, groups of small
 * slots high under the eaves of the west wall, a gabled roof of white ribbed sheet with a brown edge, the glazed porch with racks for shoes at the north end, the cage
 * for bags of rubbish at the street. No minaret is seen. Guessed: the slots of the south and east walls, where the plain west door is, and all that is within. The
 * house was not built towards the qibla (159.8 degrees from north here), so the rows of its carpets lie aslant, 19 degrees off its walls, and the niche is turned.
 *
 * @module
 */
const CREAM = 0xc7c2a3,
  BROWN = 0x6b4a38,
  GREEN = 0x3a7d5c,
  OAK = 0xa9804f,
  PAVING = 0x79766b,
  // The cage roof is level with the heads of the low slots from the street.
  WALK = 1.6,
  RAIL = { at: [0, 1], colour: 0x8b8e90 },
  QIBLA = 0.3316, // radians from the way of the long walls towards the east
  WEST = Math.PI / 2, // the turn of what stands with its back to the west wall
  EAST = -Math.PI / 2;

const CARPET = { surface: 'cloth', colour: GREEN, wear: 0.1 },
  PANELLED = { surface: 'paint', colour: 0xebe7dc, dado: { high: 1.1, surface: 'wood', colour: OAK } },
  // small slots high under the eaves; `at` in metres along the wall
  slots = at => ({ at, width: 0.62, sill: 2.85, head: 3.2, panes: [1, 1], frame: BROWN });

/** The house as a plan. */
export default {
  name: 'Mescit',
  at: [133.1, 182.5],
  y: 5.2,
  turn: -0.0209,
  outline: [
    [0, 0],
    [0, 35.2],
    [15.2, 35.2],
    [15.2, 0],
  ],
  style: {
    floor: CARPET,
    wall: PANELLED,
    ceiling: { surface: 'wood', colour: 0xc9b28c },
    door: { color: 0x5a3b26 },
    lamps: { every: 3.6, colour: 0xebd7b5 },
  },
  front: { wall: { surface: 'render', colour: CREAM, wear: 0.25 }, windows: null },
  roof: {
    ...{ kind: 'gabled', slope: 0.3, eave: 0.35, verge: 0.3, surface: 'paint', colour: 0xe8eff2, wear: 0.35, seams: 0.3 },
    soffit: { surface: 'paint', colour: BROWN },
    gable: { surface: 'render', colour: CREAM },
  },
  fronts: [
    { near: [7.6, 0], glazed: { across: 9, up: 2, frame: 0xebeae5 } },
    { near: [0, 17.6], windows: slots([12.1, 13.1, 14.2, 16.2, 17.2, 20.2, 21.3, 29.2, 30.2, 31.1, 32.1]) },
    { near: [7.6, 35.2], windows: slots([2, 3.1, 12.1, 13.2]) },
    { near: [15.2, 17.6], windows: slots([3.1, 4.1, 5.1, 13.9, 15, 18, 19, 22.2, 23.2, 27, 28]) },
  ],
  storeys: [
    {
      height: 4,
      rooms: {
        cut: 'z',
        at: [3.6, 15.2],
        parts: [
          {
            name: 'porch',
            use: 'shoePorch',
            floor: { surface: 'stone', colour: 0xb9b0a0 },
            wall: { surface: 'paint', colour: 0xebe7dc },
            doors: [{ at: [7.6, 0], wide: 1.8, leaves: 2, look: { color: 0xebeae5, panes: true }, name: 'main' }],
          },
          {
            cut: 'x',
            at: [4.4, 7],
            parts: [
              {
                name: 'ablution',
                floor: { surface: 'tile', colour: 0xc7c4ba },
                wall: { surface: 'tile', colour: 0xe2e6e2 },
                ceiling: { surface: 'paint', colour: 0xebeae4 },
                doors: ['porch', { at: [0, 8.6], wide: 1, leaves: 1, name: 'side' }],
                things: [{ thing: 'tapRow', places: [[4.05, 8, -Math.PI / 2]], taps: 7, stools: true }],
              },
              { name: 'way', doors: ['porch', { to: 'prayer', wide: 1.6, leaves: 2 }] },
              {
                name: 'women',
                doors: ['way'],
                things: [
                  { thing: 'rowedCarpet', places: [[10.975, 9.4, Math.PI]], wide: 7.7, deep: 11.4, aslant: QIBLA, cloth: GREEN },
                  { thing: 'openShelves', wide: 1.4, high: 1.2, places: [[14.6, 6.4, EAST]] },
                  { thing: 'books', y: 1.2, places: [[14.62, 6.1, EAST], [14.62, 6.7, EAST]] }, // prettier-ignore
                  { thing: 'coatRail', wide: 1.2, y: 1.7, places: [[14.846, 9, EAST]] },
                  { thing: 'wallClock', wide: 0.36, y: 2.2, places: [[14.846, 11.2, EAST]] },
                  { thing: 'radiator', places: [[14.75, 12.6, EAST]] },
                  { thing: 'stool', high: 0.4, places: [[7.6, 4.2, 0], [8.2, 4.1, 0.5]] }, // prettier-ignore
                ],
              },
            ],
          },
          {
            name: 'prayer',
            things: [
              { thing: 'rowedCarpet', places: [[7.6, 25.075, Math.PI]], wide: 14.45, deep: 19.5, aslant: QIBLA, cloth: GREEN },
              { thing: 'wallNiche', places: [[9.6, 34.85, Math.PI]], aslant: QIBLA, wide: 1.3, high: 2.5 },
              { thing: 'speakingSteps', places: [[7.1, 33.3, Math.PI + QIBLA]], steps: 6, wide: 0.9 },
              { thing: 'openShelves', wide: 1.8, high: 1.3, places: [[2.6, 15.5, 0], [11.2, 15.5, 0]] }, // prettier-ignore
              { thing: 'books', y: 1.3, places: [[2.2, 15.52, 0], [3, 15.52, 0.2], [10.8, 15.52, 0], [11.7, 15.52, -0.1]] }, // prettier-ignore
              { thing: 'coatRail', wide: 1.4, y: 1.7, places: [[8.9, 15.306, 0]] },
              { thing: 'noticeBoard', wide: 1.2, high: 0.8, y: 1.3, places: [[13.4, 15.306, 0]] },
              { thing: 'extinguisher', y: 0.45, places: [[1.1, 15.306, 0]] },
              { thing: 'stool', high: 0.4, places: [[12.7, 15.9, 0], [13.3, 16, 0.4], [13.9, 15.8, 0.9]] }, // prettier-ignore
              { thing: 'wallClock', wide: 0.45, y: 2.2, places: [[14.846, 20.6, EAST]] },
              { thing: 'radiator', places: [[14.75, 24.6, EAST], [14.75, 31, EAST], [0.45, 19, WEST], [0.45, 25, WEST], [0.45, 30.6, WEST]] }, // prettier-ignore
            ],
          },
        ],
      },
    },
  ],
};

/** What stands outside it: paving before the porch, steps and a ramp down to the path, and the cage for bags of rubbish at the street. */
export const around = {
  aprons: [
    {
      outline: [
        [0, -2.6],
        [15.2, -2.6],
        [15.2, 0],
        [0, 0],
      ],
      y: 0,
      surface: 'flags',
      colour: PAVING,
    },
    {
      outline: [
        [-1.5, 7.4],
        [0, 7.4],
        [0, 9.8],
        [-1.5, 9.8],
      ],
      y: 0,
      surface: 'flags',
      colour: PAVING,
    },
    // The side entrance is down two treads from the turn, below the pavement along the slots.
    {
      outline: [
        [-3.4, 9.8],
        [-2.1, 9.8],
        [-0.1, 10.3],
        [-0.1, 11.2],
        [-3.4, 11.2],
      ],
      y: 0.3,
      surface: 'flags',
      colour: PAVING,
    },
    {
      outline: [
        [-2.9, 14.2],
        [0, 14.2],
        [0, 32.8],
        [-2.9, 32.8],
      ],
      y: WALK,
      surface: 'flags',
      colour: PAVING,
    },
  ],
  flights: [
    {
      from: [7.6, -5.9],
      to: [7.6, -2.6],
      y0: -1.5,
      y1: 0,
      width: 4,
      steps: 10,
      surface: 'stone',
      colour: 0xc2bcae,
      rail: RAIL,
    },
    { from: [-2.1, 8.6], to: [-1.5, 8.6], y0: 0.3, y1: 0, width: 2, steps: 2, rail: RAIL, surface: 'stone', colour: 0xc2bcae },
    { from: [-1.45, 11.2], to: [-1.45, 14.2], y0: 0.3, y1: WALK, width: 2.7, steps: 8, rail: RAIL, surface: 'stone', colour: 0xc2bcae },
  ],
  ramps: [{ from: [1.6, -13.4], to: [1.6, -2.6], y0: -1.6, y1: 0, width: 1.6, rail: { colour: 0x8b8e90 }, surface: 'concrete' }],
  things: [
    { thing: 'wallName', text: 'MESCİT', high: 0.42, y: 2.78, places: [[7.6, -0.06, Math.PI]], color: GREEN },
    { thing: 'bench', places: [[12.8, -0.8, Math.PI]] },
    // on the pavement at the street's side, where the bags are fetched
    {
      thing: 'barredCage',
      metal: 0x545336,
      wide: 2.9,
      deep: 1.1,
      high: 1.45,
      every: 0.42,
      thick: 0.045,
      ajar: 0.5,
      y: WALK,
      places: [[-0.65, 16, EAST]],
    },
    { thing: 'sack', wide: 0.55, long: 0.7, cloth: 0x444244, y: WALK, places: [[-0.45, 15.3, 0.4], [-0.8, 16.5, 2.1], [-0.4, 17, 1.2]] }, // prettier-ignore
    { thing: 'lyingSack', wide: 0.6, long: 0.8, cloth: 0x474749, y: WALK, places: [[-0.6, 15.95, 1.4]] },
  ],
};

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'path', eye: [22, 1.2, -16], look: [8, 2, 4] },
  { name: 'porch from outside', eye: [5, 0.9, -8], look: [7.8, 1.6, 0] },
  { name: 'west side', eye: [-18.2, 4.1, 17.5], look: [0, 3.4, 20] },
  { name: 'porch', eye: [1.2, 1.7, 1.6], look: [9, 1.1, 2.4] },
  { name: 'washing place', eye: [0.9, 1.7, 5], look: [3.8, 0.9, 10] },
  { name: 'prayer room', eye: [2.4, 1.6, 17], look: [10.2, 1.4, 34] },
  { name: 'niche', eye: [11.4, 1.6, 28.4], look: [9, 1.4, 34.4] },
];

/** Its name over its roof and on the maps: `h`, metres over the ground at which it stands. */
export const place = { name: 'Mescit', x: 140.3, z: 200.3, h: 8, desc: 'The prayer house of the campus, one storey under a white roof.' };

/** What the map and the pictures tell of it. */
export const known = [
  'outline (map)',
  'one storey half sunk beside the street, plain dull cream walls, groups of small slots high in the west wall, a gabled roof of white ribbed sheet with a brown edge (a view of the street, 2014)',
  'a glazed porch with racks for shoes at the north end; the cage of bars with bags of rubbish on the pavement; the steps with a rail down from the street at the south-west corner',
];
/** What no source shows and is made up here. */
export const guessed = [
  'every wall within: the place to wash, the room for women, the prayer room; no picture of the inside was found',
  'the rows of the carpets and the niche lie towards the qibla, 159.8 degrees from north, which the house itself was not built to',
  'the slots of the south and east walls, and where the plain door in the west wall is: north of the blank stretch that the street view shows',
  'the steps and the ramp before the porch, the turn and rise of the west path, and the bench',
];
/** Who is where at which hours. Nobody is shown at prayer; what is seen are people on their way to and from it. */
export const life = [
  {
    storey: 0,
    room: 'porch',
    does: 'they take off their shoes and put them on the rack, or put them on again',
    hours: [
      [12.6, 13.6],
      [15.3, 16],
      [17.5, 18.2],
      [19, 19.6],
    ],
    people: 5,
  },
  {
    storey: 0,
    room: 'ablution',
    does: 'two wash hands and face',
    hours: [
      [12.6, 13.4],
      [15.3, 15.8],
      [17.4, 18],
    ],
    people: 3,
  },
  {
    storey: 0,
    room: 'outside',
    does: 'one sits on the bench, two talk by the steps',
    hours: [
      [12.4, 14],
      [15.2, 16.2],
    ],
    people: 4,
  },
];
