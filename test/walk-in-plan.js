/** The small house of `walk-in-building.html` and its tests: two storeys and a cellar, a hall through both with a gallery, a stair that turns. @module */

export const SMALL_HOUSE = {
  name: 'The small house',
  at: [0, 0],
  outline: [[0, 0], [0, 12], [20, 12], [20, 0]], // prettier-ignore
  cellars: 1,
  front: {
    wall: { surface: 'render', colour: 0xd8cdb8, wear: 0.4 },
    windows: { every: 2.5, width: 1.3, sill: 0.85, head: 2.6, panes: [2, 1] },
    base: { high: 0.5, surface: 'stone', colour: 0x8d877b },
  },
  fronts: [{ near: [10, 12], windows: { every: 2.5, width: 1.7, head: 2.8 } }],
  storeys: [
    {
      height: 2.9,
      rooms: {
        cut: 'x',
        at: [6, 14],
        parts: [{ name: 'store', doors: ['below'] }, { name: 'below' }, { name: 'plant', doors: ['below'] }],
      },
      stairs: [{ area: [6.4, 0.6, 9, 5.4], up: '-z', turns: 1 }],
    },
    {
      height: 3.4,
      rooms: {
        ...{ cut: 'x', at: [6, 14] },
        parts: [
          { cut: 'z', into: 2, part: { name: 'class', use: 'classroom', doors: [{ to: 'hall', along: 0.3 }] } },
          {
            ...{ name: 'hall', floor: { surface: 'granite', colour: 0xa39c90 } },
            doors: [
              { at: [10, 12], kind: 'revolving', radius: 1.1, name: 'main' },
              { at: [12.6, 12], wide: 0.95, leaves: 1, name: 'beside' },
              { at: [11, 0], name: 'garden' },
            ],
          },
          { name: 'reading', sides: { hall: 'glass' }, doors: [{ to: 'hall', along: 0.8 }], floor: { surface: 'wood', colour: 0x9a7448 } },
        ],
      },
      stairs: [{ area: [6.4, 0.6, 9, 5.4], up: '-z', turns: 1 }],
    },
    {
      height: 3.2,
      rooms: {
        ...{ cut: 'x', at: [6, 14] },
        parts: [
          { name: 'office', use: 'office', doors: [{ to: 'gallery', along: 0.7 }] },
          {
            cut: 'z',
            at: [6.6],
            parts: [
              { name: 'gallery', sides: { void: 'open' } },
              { name: 'void', over: 'hall' },
            ],
          },
          { name: 'seminar', use: 'seminarRoom', doors: ['gallery'] },
        ],
      },
    },
  ],
};

/** The same page's second form: a hall of rising rows under a pitched roof, turned in the land, with a glazed front and a sliding door. */
export const HALL_WING = {
  name: 'The hall wing',
  ...{ at: [2, 14], y: 0, turn: Math.PI / 5 },
  outline: [[0, 0], [0, 14], [24, 14], [24, 0]], // prettier-ignore
  roof: { kind: 'pitched', slope: 0.35, eave: 0.8, surface: 'tile', colour: 0x9a5038 },
  front: { wall: { surface: 'brick', colour: 0xa8644a }, windows: { every: 3.4, width: 1, group: 2, gap: 0.2, head: 2.6 } },
  storeys: [
    {
      height: 6,
      rooms: {
        ...{ cut: 'x', at: [8] },
        parts: [
          {
            ...{ name: 'foyer', columns: { every: [4, 5], round: true }, floor: { surface: 'stone', colour: 0xb9b0a0 } },
            doors: [
              { at: [4, 14], wide: 2.4, high: 2.5, leaves: 2, kind: 'sliding', glazed: { wide: 5.6, high: 3.6 } },
              { to: 'hall', along: 0.2, wide: 1.6, leaves: 2 },
            ],
            wall: { dado: { high: 1.1, surface: 'wood', colour: 0x7a5a3c } },
          },
          { name: 'hall', hall: { rows: 7, rise: 0.22, wide: 9, foot: [21, 7], yaw: Math.PI / 2 } },
        ],
      },
    },
  ],
};

// A storey round a court: rooms to the west and the east of it, a way along the south.
const roundCourt = ({ court, west, east }) => ({
  ...{ cut: 'z', at: [16] },
  parts: [
    { cut: 'x', at: [5, 15], parts: [west, court, east] },
    { name: 'way', sides: { court: 'open' } },
  ],
});

/** The third: two storeys round a court open to the sky, a canteen with a glazed front of four doors, one wall blind below. */
export const COURT_HOUSE = {
  name: 'The court house',
  outline: [[0, 0], [0, 21], [5, 21], [30, 21], [30, 0]], // prettier-ignore
  front: { wall: { surface: 'stone', colour: 0xcabd9f }, windows: { every: 3, width: 1 }, crown: { kind: 'eave', high: 0.3, out: 0.4 } },
  fronts: [{ near: [0, 10], storeys: [0], windows: null }],
  storeys: [
    {
      height: 3.4,
      rooms: roundCourt({
        west: { name: 'office', use: 'office', doors: ['way'] },
        court: {
          name: 'court',
          sky: true,
          floor: { surface: 'brick', colour: 0x8a4a38 },
          sides: { canteen: 'glass' },
          things: [{ thing: 'table', places: [[10, 7]] }],
        },
        east: {
          name: 'canteen',
          use: [{ thing: 'table', rows: [4, 5], along: [0.5, 0.5], beside: 1, aisle: 1.4, seats: 'chair', sides: 2 }],
          style: { table: { wood: 0x5a2a18 } },
          doors: [{ to: 'way', wide: 2, high: 2.5, kind: 'open', along: 0.8 }],
        },
      }),
      stairs: [{ area: [25, 1, 28, 7], up: '-z', turns: 1 }],
    },
    {
      height: 3.4,
      rooms: roundCourt({
        west: { name: 'class', use: 'classroom', doors: ['way'] },
        court: { name: 'court', sky: true, over: 'court' },
        east: { name: 'reading', doors: ['way'] },
      }),
    },
  ],
};
COURT_HOUSE.storeys[0].rooms.parts[1].doors = [
  { at: [3, 21], wide: 1.6, name: 'side' },
  { at: [18, 21], wide: 1.6, high: 2.3, leaves: 2, glazed: { wide: 14, high: 3, across: 10, doors: [0.1, 0.35, 0.65, 0.9] }, name: 'main' },
];

export const FORMS = { small: SMALL_HOUSE, wing: HALL_WING, court: COURT_HOUSE };
