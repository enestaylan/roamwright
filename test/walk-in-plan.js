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

/** The fourth: a hall open to a skylight, with a round stair and a straight one up to its gallery, a wall of arches, a library with a bay, a cellar with windows. */
export const GATE_HOUSE = {
  name: 'The gate house',
  outline: [[0, 0], [0, 4], [-3, 4], [-3, 10], [0, 10], [0, 14], [24, 14], [24, 0]], // prettier-ignore
  cellars: 1,
  front: {
    wall: { surface: 'render', colour: 0xd9cfba },
    windows: { every: 3, width: 1.4, sill: 0.9, head: 2.7 },
    base: { high: 0.4, surface: 'stone', colour: 0x8d877b },
    piers: { every: 8, width: 0.5, out: 0.3 },
  },
  fronts: [{ near: [12, 14], storeys: [0], windows: { every: 3, width: 1.2, sill: 2, head: 2.7 } }],
  roof: { kind: 'pitched', slope: 0.4, eave: 0.6, surface: 'tile', colour: 0x9a5038, parts: [[[0, 0], [0, 14], [7, 14], [7, 0]]] }, // prettier-ignore
  storeys: [
    { height: 3, rooms: { name: 'stores' }, stairs: [{ area: [17.4, 8, 18.6, 13], up: '-z' }] },
    {
      height: 3.6,
      rooms: {
        ...{ cut: 'x', at: [7, 16] },
        parts: [
          { name: 'library', use: 'office', doors: ['hall'], sides: { hall: 'wall' } },
          {
            ...{ name: 'hall', floor: { surface: 'granite', colour: 0xa39c90 } },
            ...{ sides: { nave: { arches: { across: 3, tiers: [{ foot: 0, high: 2.9, wide: 2.6 }] } } } },
            doors: [{ at: [11.5, 14], wide: 1.8, leaves: 2, name: 'main' }],
          },
          { name: 'nave', doors: [{ at: [24, 4], wide: 1.8, kind: 'open', name: 'through' }] },
        ],
      },
      stairs: [
        { round: [10, 2.4], well: 0.5, wide: 1.1, turn: 4.6, from: 0.2 },
        { area: [14.2, 5, 15.4, 10.4], up: '-z' },
      ],
    },
    {
      height: 3.4,
      rooms: {
        ...{ cut: 'x', at: [7, 16] },
        parts: [
          { name: 'class', use: 'classroom', doors: ['gallery'] },
          {
            ...{ cut: 'z', at: [5] },
            parts: [
              { name: 'gallery', sides: { light: 'open' }, doors: [{ at: [12.8, 0], kind: 'open', name: 'over' }] },
              { name: 'light', over: 'hall', ceiling: 'open' },
            ],
          },
          { name: 'office', use: 'office', doors: ['gallery'] },
        ],
      },
    },
  ],
};

/** What stands round it: every word of "Around a house". */
export const ROUND_GATE_HOUSE = {
  things: [
    { thing: 'barrelSkylight', y: 7, wide: 9, long: 9, rise: 1.8, every: 1.5, places: [[11.5, 9.5]] },
    { thing: 'wallName', letters: { text: 'GATE', high: 0.5, out: 0.05, color: 0x4a4642 }, y: 3.5, places: [[11.5, 14.02]] },
  ],
  flights: [
    { from: [11.5, 18.4], to: [11.5, 17.2], y0: -0.64, y1: 0, width: 5, steps: 4, rail: { at: [0, 1] } },
    { from: [-10.2, 7], to: [-9, 7], y0: -0.64, y1: 0.1, width: 4, steps: 5 },
  ],
  ramps: [{ from: [18.4, 15], to: [14.4, 15], y0: -0.64, y1: 0, width: 1.5, rail: { at: [0] }, wall: { high: 0.15 } }],
  aprons: [{ outline: [[8.6, 14], [8.6, 17.2], [14.4, 17.2], [14.4, 14]], y: 0 }], // prettier-ignore
  porches: [{ outline: [[8.6, 14.1], [8.6, 17], [14.4, 17], [14.4, 14.1]], under: 3, thick: 0.35, piers: { places: [[9, 16.6], [14, 16.6]], size: [0.45, 0.45] } }], // prettier-ignore
  decks: [{ outline: [[-9, 4], [-9, 10], [-3.1, 10], [-3.1, 4]], y: 0.1, rail: {}, parapet: { high: 0.5 }, open: [[-9, 7]] }], // prettier-ignore
  colonnades: [
    {
      line: [[36, 17], [30, 18], [24, 18], [17, 18]], // prettier-ignore
      ...{ foot: -0.65, high: 3.6, every: 3.5, pair: 0.8, column: { kind: 'round', broad: 0.42 }, roof: 'wall' },
      gap: { near: [27, 18], wide: 3, columns: { kind: 'fluted', broad: 0.34, many: 2 } },
    },
  ],
  bridges: [{ from: [12.8, 0], to: [12.8, -10], y: 3.6, wide: 2.4, high: 2.8, glazed: true }],
};

/** The fifth: a shop's hall with moving stairs, a pair and a single one with sides of metal through the floor over it, and a pair up to a gallery's edge. */
export const STORE_HOUSE = {
  name: 'The store',
  outline: [[0, 0], [0, 16], [30, 16], [30, 0]], // prettier-ignore
  front: { wall: { surface: 'render', colour: 0xc9c4b8 }, windows: { every: 3, width: 2, sill: 0.6, head: 3 } },
  storeys: [
    {
      height: 4.5,
      rooms: {
        name: 'hall',
        floor: { surface: 'granite', colour: 0xb9b4a8 },
        doors: [{ at: [15, 16], wide: 2.4, leaves: 2, name: 'main' }],
        things: [
          { thing: 'bankMachine', places: [[0.45, 6.6, Math.PI / 2]] },
          { thing: 'ticketMachine', places: [[0.45, 7.8, Math.PI / 2]] },
        ],
      },
      stairs: [
        { area: [5, 3, 12.8, 5.7], up: '+x', moving: {} },
        { area: [5, 9, 12.8, 10.34], up: '-x', moving: { filled: 1, lit: 1, color: 0xf0efe9 } },
        { area: [18, 6, 25.8, 9], up: '-x', moving: { lit: 1, color: 0x3a3d40 } },
      ],
    },
    {
      height: 3.6,
      rooms: {
        ...{ cut: 'x', at: [18] },
        parts: [
          { name: 'gallery', sides: { light: 'open' } },
          { name: 'light', over: 'hall', ceiling: 'open' },
        ],
      },
    },
  ],
};

/** Another house wall to wall with it, a door in the same place of both: one goes and sees from one into the other. */
export const TWIN_HOUSE = {
  name: 'The house beside it',
  at: [24, 0],
  outline: [[0, 0], [0, 14], [10, 14], [10, 0]], // prettier-ignore
  front: GATE_HOUSE.front,
  storeys: [{ height: 3.6, rooms: { name: 'shop', doors: [{ at: [0, 4], wide: 1.8, name: 'through' }] } }],
};

const GLASS_SHAFT = { walls: 'glass', floor: 0x5a4a3a, glow: 0xffe9c8, lamps: 1 };

/** A house for its lifts: one of steel, one of glass, and one for goods that goes to the cellar too. */
export const LIFT_HOUSE = {
  name: 'The house with the lifts',
  outline: [[0, 0], [0, 10], [14, 10], [14, 0]], // prettier-ignore
  cellars: 1,
  storeys: [
    { height: 3, rooms: { name: 'store' } },
    { height: 3.4, rooms: { name: 'hall', doors: [{ at: [7, 10], wide: 1.8 }] } },
    { height: 3.4, rooms: { name: 'landing' } },
    { height: 3.4, rooms: { name: 'attic' } },
  ],
  lifts: [
    { area: [2, 0, 4, 2.2], from: 0 },
    { area: [6.2, 0, 8.2, 2.2], from: 0, to: 1, cabin: GLASS_SHAFT },
    { area: [9.8, 0, 12.6, 3], wide: 1.3, high: 2.2, cabin: { plated: true, mirror: false, rail: 0.75, lamps: 3, color: 0x8f979b } },
  ],
};

export const FORMS = {
  small: SMALL_HOUSE,
  wing: HALL_WING,
  court: COURT_HOUSE,
  gate: { ...GATE_HOUSE, around: ROUND_GATE_HOUSE },
  store: STORE_HOUSE,
  lift: LIFT_HOUSE,
};
