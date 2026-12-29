/**
 * The prayer house (OpenStreetMap way 194727475; map data © OpenStreetMap contributors, ODbL). [0, 0] is its north-west corner, x along its north wall.
 * Known: outline, one storey, the glazed porch with racks for shoes at the north end, a plain door in the west wall 12 m from the corner, slit windows, a light metal
 * roof. Guessed: every wall within. The house was not built towards the qibla (159.8 degrees from north here), so the rows of its carpet lie aslant, 20 degrees off its walls.
 *
 * @module
 */
const CREAM = 0xe6dfca,
  GREEN = 0x2f6b4f,
  QIBLA = 0.3316; // radians from the way of the long walls towards the east

const CARPET = { surface: 'cloth', colour: GREEN, wear: 0.1 };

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
    wall: { surface: 'paint', colour: 0xebe7dc },
    ceiling: { surface: 'wood', colour: 0xc9b28c },
    door: { color: 0x5a3b26 },
    lamps: { every: 3.6, colour: 0xebd7b5 },
  },
  front: {
    wall: { surface: 'render', colour: CREAM, wear: 0.2 },
    windows: { every: 2.6, width: 0.4, sill: 0.8, head: 3, panes: [1, 1] },
    base: { high: 0.5, out: 0.04, surface: 'stone', colour: 0xb7ab93 },
  },
  roof: { kind: 'pitched', slope: 0.3, eave: 0.7, surface: 'metal', colour: 0xe9eae8 },
  fronts: [{ near: [7.6, 0], glazed: { across: 9, up: 2, frame: 0xebeae5 } }],
  storeys: [
    {
      height: 4,
      rooms: {
        cut: 'z',
        at: [3.6, 14],
        parts: [
          {
            name: 'porch',
            use: 'shoePorch',
            floor: { surface: 'stone', colour: 0xb9b0a0 },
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
                doors: ['porch', { at: [0, 12], wide: 1, leaves: 1, name: 'side' }],
                things: [{ thing: 'tapRow', places: [[4.05, 8, -Math.PI / 2]], taps: 7, stools: true }],
              },
              { name: 'way', doors: ['porch', { to: 'prayer', wide: 1.6, leaves: 2 }] },
              {
                name: 'women',
                doors: ['way'],
                things: [{ thing: 'rowedCarpet', places: [[11.05, 8.8, -QIBLA]], wide: 6, deep: 7.2, cloth: GREEN }],
              },
            ],
          },
          {
            name: 'prayer',
            things: [
              { thing: 'openShelves', wide: 1.8, high: 1.3, places: [[4.4, 14.3, 0]] },
              { thing: 'books', y: 1.3, places: [[4, 14.32, 0], [4.8, 14.32, 0.2]] }, // prettier-ignore
              { thing: 'stool', high: 0.4, places: [[12.6, 14.6, 0], [13.2, 14.7, 0.4]] }, // prettier-ignore
              { thing: 'wallClock', wide: 0.45, y: 2.2, places: [[14.846, 18.9, -Math.PI / 2]] },
              { thing: 'radiator', places: [[14.75, 24, -Math.PI / 2], [0.45, 22, Math.PI / 2], [0.45, 29, Math.PI / 2]] }, // prettier-ignore
              { thing: 'extinguisher', y: 0.45, places: [[1.4, 14.1, 0]] },
              { thing: 'rowedCarpet', places: [[7.6, 24.4, Math.PI + QIBLA]], wide: 9.4, deep: 16.8, cloth: GREEN },
              { thing: 'wallNiche', places: [[10.9, 33.9, Math.PI + QIBLA]], wide: 1.3, high: 2.5 },
              { thing: 'speakingSteps', places: [[8.3, 34.2, Math.PI + QIBLA]], steps: 5 },
            ],
          },
        ],
      },
    },
  ],
};

/** What stands outside it: paving before the porch, six low steps and a ramp down to the path. */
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
      colour: 0xbdb6a8,
    },
    {
      outline: [
        [-1.6, 10.6],
        [0, 10.6],
        [0, 13.4],
        [-1.6, 13.4],
      ],
      y: 0,
      surface: 'flags',
      colour: 0xbdb6a8,
    },
  ],
  flights: [
    {
      from: [7.6, -5.9],
      to: [7.6, -2.6],
      y0: -1.5,
      y1: 0,
      width: 5,
      steps: 10,
      surface: 'stone',
      colour: 0xc2bcae,
      rail: { at: [0, 1], colour: 0x8b8e90 },
    },
    { from: [-2.7, 12], to: [-1.6, 12], y0: 0.45, y1: 0, width: 2, steps: 3, surface: 'stone', colour: 0xc2bcae },
  ],
  ramps: [{ from: [1.6, -13.4], to: [1.6, -2.6], y0: -1.6, y1: 0, width: 1.6, rail: { colour: 0x8b8e90 }, surface: 'concrete' }],
  things: [
    { thing: 'wallName', text: 'MESCİT', high: 0.42, y: 2.78, places: [[7.6, -0.06, Math.PI]], color: GREEN },
    { thing: 'bench', places: [[12.8, -0.8, Math.PI]] },
  ],
};

/** Where one sees it best: `eye` and `look` as `[x, height over its ground floor, z]` in the plan's frame. */
export const views = [
  { name: 'path', eye: [22, 1.2, -16], look: [8, 2, 4] },
  { name: 'porch from outside', eye: [5, 0.9, -8], look: [7.8, 1.6, 0] },
  { name: 'west side', eye: [-14, 2, 34], look: [2, 2.4, 14] },
  { name: 'porch', eye: [1.2, 1.7, 1.6], look: [9, 1.1, 2.4] },
  { name: 'washing place', eye: [0.9, 1.7, 5], look: [3.8, 0.9, 10] },
  { name: 'prayer room', eye: [3, 1.6, 15.2], look: [10.6, 1.5, 33] },
  { name: 'niche', eye: [8.6, 1.6, 26], look: [10.9, 1.4, 34] },
];

/** Its name over its roof and on the maps: `h`, metres over the ground at which it stands. */
export const place = { name: 'Mescit', x: 140.3, z: 200.3, h: 8, desc: 'The prayer house of the campus, one storey under a light roof.' };

/** What the map and the pictures tell of it. */
export const known = [
  'outline (map)',
  'one storey, cream, a light roof of ribbed metal, slit windows; at the north end a glazed porch with racks for shoes; a plain dark door in the west wall 12 m from the corner',
];
/** What no source shows and is made up here. */
export const guessed = [
  'every wall within: the place to wash, the room for women, the prayer room',
  'the rows of the carpet lie towards the qibla, 159.8 degrees from north, which the house itself was not built to',
  'the steps, the ramp and the bench',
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
