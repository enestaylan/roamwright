/**
 * Library A, ground floor. The reference sets flank the red strip. Beyond them two ranks of tables give way
 * to divided desks beside the windows. The shorter banks follow the curve of the drum.
 * @module
 */
const AXIS = 1.9,
  MAPLE = { of: 'wood', color: 0xe2cfa9 },
  STEEL = { color: 0x888885 },
  CHAIR = { thing: 'shellChair', shell: { shell: 0x393a36, pad: 0x731f2b }, frame: STEEL },
  TALL = { thing: 'bookStack', wide: 3.6, wood: 0xe2a84e, full: 0.91 },
  COLUMN = { wide: 0.56, colour: 0xf9edc6, surface: 'paint' };

const low = (z, colors) => ({
  thing: 'bookStack',
  high: 1.16,
  wide: 2.7,
  shelves: 3,
  metal: 0xd0974d,
  full: 0.98,
  run: 6,
  goods: { form: 'book', wide: [0.036, 0.069], high: [0.245, 0.314], deep: 0.21, gap: 0.002, stuff: 'cloth' },
  colors,
  places: [[-29.5, z]],
});

// The stations on opposite sides share the same rail. Pull chairs back just clear of the table edge.
function study(tables, carrels) {
  const seats = (places, offsets, reach) =>
    places.flatMap(([x, z]) =>
      offsets.flatMap(dx => [
        [x + dx, z - reach],
        [x + dx, z + reach, Math.PI],
      ]),
    );
  return [
    { thing: 'tubeTable', wide: 1.46, deep: 0.94, top: MAPLE, frame: STEEL, places: tables },
    {
      thing: 'readingTable',
      top: MAPLE,
      frame: STEEL,
      divider: {
        high: 0.46,
        stations: 3,
        wing: 0.5,
        power: true,
        over: 0.09,
        coping: 0.024,
        cap: 0xc8c8bf,
        color: 0xbcbdb6,
        glass: 0xa7c6c3,
      },
      places: carrels,
    },
    { ...CHAIR, places: [...seats(tables, [-0.36, 0.36], 0.715), ...seats(carrels, [-0.8, 0, 0.8], 0.89)] },
  ];
}

const hall = {
  serves: 'readingRoom',
  use: undefined,
  floor: { surface: 'paint', colour: 0xf9edca, wear: 0.14 },
  lamps: { size: [1.22, 0.18], every: 2.55, colour: 0xffefc5, power: 1.24 },
  wall: { surface: 'paint', colour: 0xece6d9, dado: null },
};

/** The open centre of the hall. The east-west aisle stays clear through the doors to the entrance. */
export const reference = {
  ...hall,
  floor: {
    ...hall.floor,
    inlays: [
      {
        line: [
          [-20.5, AXIS],
          [-35, AXIS],
        ],
        wide: 1.55,
        colour: 0xe69158,
      },
    ],
  },
  columns: {
    ...COLUMN,
    at: [
      [-27, -3.5],
      [-27, 7.8],
      [-34.4, -3.5],
      [-34.4, 7.8],
    ],
  },
  things: [
    low(0.4, [0x403a31, 0x645039, 0x363841, 0x654027]),
    low(3.4, [0xd94332, 0xbc352e, 0x604037, 0xe0ba75]),
    { ...TALL, places: [-6.05, -4.2, -2.35, -0.5, 4.3, 6.15, 8, 9.85].map(z => [-24.25, z]) },
    ...study(
      [-4.6, -1.42, 5.22, 8.4].flatMap(z => [
        [-29.5, z],
        [-32.3, z],
      ]),
      [-4.6, -1.42, 5.22, 8.4].map(z => [-36.65, z]),
    ),
    {
      thing: 'computerPlace',
      top: MAPLE,
      places: [
        [-36.8, 1.25, Math.PI / 2],
        [-36.8, 2.55, Math.PI / 2],
      ],
    },
    {
      ...CHAIR,
      places: [
        [-36.17, 1.25, -Math.PI / 2],
        [-36.17, 2.55, -Math.PI / 2],
      ],
    },
    {
      thing: 'openBook',
      y: 0.74,
      places: [
        [-29.83, -1.64, 0.12],
        [-32, 8.64, 3.05],
        [-36.65, -4.9, 0.05],
      ],
    },
    {
      thing: 'papers',
      y: 0.74,
      places: [
        [-32.63, -4.38, 3.21],
        [-35.85, 5.52, 3.15],
      ],
    },
  ],
};

/**
 * Each end keeps its side entrance and a cross aisle from there to the windows.
 * @param {-1|1} side North (-1) or south (1) of the reference aisle.
 * @returns {object} The open wall, columns and furnishings of that end of the hall.
 */
export function referenceEnd(side) {
  const at = (x, d) => [x, AXIS + side * d];
  return {
    ...hall,
    sides: { reference: 'open' },
    columns: { ...COLUMN, at: [at(-27, 12), at(-27, 18), at(-32.8, 12)] },
    things: [
      { ...TALL, places: [10, 11.85, 13.7, 16.5, 18.35, 20.2, 22.05].map(d => at(-24.25, d)) },
      ...study(
        [at(-29.45, 10), at(-31.85, 10), at(-29.45, 13.15), at(-31.6, 13.15), at(-29.45, 16.7)],
        [at(-35.3, 10.2), at(-34.3, 13.15), at(-32.25, 16.7), at(-29.8, 19.95)],
      ),
      { thing: 'bookCart', places: [at(-22.7, 24.45)] },
      { thing: 'journalRack', places: [[...at(-21.12, 26), -Math.PI / 2]] },
      { thing: 'openBook', y: 0.74, places: [at(-29.8, 10.2), at(-34.5, 10.5), at(-29.8, 20.23)] },
    ],
  };
}
