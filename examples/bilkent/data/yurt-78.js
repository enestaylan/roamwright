/**
 * The floors of 78. Yurt, as `residenceHouse` reads them: a hall with white columns behind the door in the court, the study hall beside it, and in three wings bedrooms along two
 * corridors, with what a floor shares between them: kitchen and television on the first and third floor, places to study on the second and fourth. Metres from the end of the
 * court's wall. The hall is after photograph 42, a room after 130 to 133, the kitchens after 107 and 110; the stairs, baths and what lies between the corridors are inferred.
 * @module
 */
const EAST = Math.PI / 2,
  COURT = [-8.7, -4.2, 0.2, 4.55, 8.9, 14.4],
  KITCHENS = ['studyHall', 'sharedKitchen'], // on every other floor
  CORNER = { most: 1 }, // a second window takes a wall of the room at a corner of the house
  PORCH = { panes: [1, 1] },
  WHITE = 0xf1efe9,
  RED_CARPET = 0x55302f;

// the wing along the lawn, its rooms to both sides and what is shared down its middle
const LAWN = {
    ...{ cut: 'x', at: [-15.6] },
    parts: [
      {
        ...{ cut: 'z', at: [-21.5] },
        parts: [
          { name: 'corner', uses: ['studyHall', 'eatingRoom'], doors: [{ to: 'wayLink', wide: 1, at: [-15.6, -22.6] }] },
          { row: 'z', lines: [-21.5, -17.3, -13.05, -8.7], window: -20, walk: -15.6, to: 'wayLink', first: 1, last: { doors: [{ to: 'wayLinkEnd', wide: 0.9 }] } },
        ],
      },
      {
        ...{ cut: 'z', at: [-14.3] },
        parts: [
          {
            ...{ cut: 'x', at: [37.5] },
            parts: [
              {
                ...{ cut: 'z', at: [-24.9, -23.1, -16] },
                parts: [
                  { row: 'x', lines: { wall: [8.75, -30], from: -15.6, to: 37.5 }, window: -30, walk: -24.9, to: 'wayNorth', first: 11, ends: [0.075, 0.35], last: CORNER },
                  { name: 'wayNorth', opens: ['wayLink', 'wayCross'] },
                  {
                    ...{ cut: 'x', at: [-13.8, -6, 0, 6, 12, 13.8, 21, 29] },
                    parts: [
                      { name: 'wayLink', opens: ['wayLawn'] },
                      { name: 'wc1', use: 'washroom', doors: ['wayNorth'] },
                      { name: 'shower1', use: 'showerRoom', doors: ['wayNorth'] },
                      { name: 'store1', use: 'store', doors: ['wayLawn'], sign: 'Depo' },
                      { name: 'wc2', use: 'washroom', doors: ['wayLawn'] },
                      { name: 'wayCross', opens: ['wayLawn'] },
                      { name: 'shower2', use: 'showerRoom', doors: ['wayLawn'] },
                      { name: 'kitchen2', uses: KITCHENS, doors: [{ to: 'wayNorth', wide: 1 }] },
                      { name: 'laundry', use: 'laundry', doors: ['wayNorth'] },
                    ],
                  },
                  { name: 'wayLawn', opens: ['wayEast', 'wayCourt'] },
                ],
              },
              {
                ...{ cut: 'z', at: [-21.4, -16] },
                parts: [{ name: 'stairsEast', doors: [{ to: 'wayNorth', wide: 1.2 }] }, { name: 'lounge2', use: 'televisionRoom', doors: ['wayEast'] }, { name: 'wayEast' }],
              },
            ],
          },
          {
            ...{ cut: 'x', at: [-13.8, -7.1, -5.3, 0] },
            parts: [
              { name: 'wayLinkEnd', opens: ['wayLawn'] },
              { name: 'wc3', use: 'washroom', doors: ['wayLawn'] },
              { name: 'wayMiddle', opens: ['wayLawn', 'wayCourt'] },
              { name: 'shower3', use: 'showerRoom', doors: ['wayMiddle'] },
              {
                ...{ row: 'x', lines: { wall: [22.2, -8.6], from: 0, to: 44.4 }, window: -8.6, walk: -14.3, to: 'wayLawn', first: 31, ends: [0.075, 0.35] },
                last: { ...CORNER, doors: [{ to: 'wayEast', wide: 0.9, at: [41.5, -14.3] }] },
              },
            ],
          },
        ],
      },
    ],
  },
  ROAD = {
    ...{ cut: 'x', at: [-59.3, -55.4] },
    parts: [
      {
        ...{ cut: 'z', at: [-1.45, 3.9] },
        parts: [
          { row: 'z', lines: [-8.8, -1.45], window: -63.5, walk: -59.3, to: 'lobby', first: 41, last: { doors: [{ to: 'lobby', wide: 0.9, at: [-59.3, -2.4] }] } },
          { row: 'z', lines: [-1.45, 3.9], window: -63.5, walk: -59.3, to: 'lobby', first: 42 },
          { name: 'stairsWest', doors: [{ to: 'lobby', wide: 0.95, at: [-59.3, 4.6] }] },
        ],
      },
      {
        ...{ cut: 'z', at: [-3.7] },
        parts: [
          { row: 'x', lines: [-59.3, -55.4], window: -8.8, walk: -3.7, to: 'lobby', first: 43 },
          { name: 'lobby', use: 'televisionRoom', opens: ['wayBack', 'wayRoad'] },
        ],
      },
      {
        ...{ cut: 'z', at: [-3.7, -1.9, 5.8, 7.6] },
        parts: [
          { row: 'x', lines: { wall: [-41.75, -8.8], from: -55.4, to: -21 }, window: -8.8, walk: -3.7, to: 'wayBack', first: 44 },
          { name: 'wayBack', opens: ['wayFlat', 'wayTurn'] },
          {
            ...{ cut: 'x', at: [-48, -42, -36, -34.2, -28] },
            parts: [
              { name: 'wc4', use: 'washroom', doors: ['wayBack'] },
              { name: 'shower4', use: 'showerRoom', doors: ['wayRoad'] },
              { name: 'quiet', uses: KITCHENS, doors: [{ to: 'wayRoad', wide: 1 }] },
              { name: 'wayTurn', opens: ['wayRoad'] },
              { name: 'wc5', use: 'washroom', doors: ['wayBack'] },
              { name: 'store2', use: 'store', doors: ['wayRoad'], sign: 'Depo' },
            ],
          },
          { name: 'wayRoad', opens: ['wayHall'] },
          { row: 'x', lines: { wall: [-38.2, 12.7], from: -55.4, to: -21 }, window: 12.7, walk: 7.6, to: 'wayRoad', first: 61, ends: [0.35, 0.075] },
        ],
      },
    ],
  }; // prettier-ignore

const HALL = {
  name: 'hall',
  doors: [{ at: [0, 6.4], wide: 1.9, high: 2.15, leaves: 2, name: 'main', glazed: { wide: 4.4, high: 2.6, across: [0.9, 2, 0.9], up: [2.2, 0.4], frame: WHITE }, look: { ...PORCH, handle: 'pull', color: WHITE } }],
  floor: { surface: 'flags', colour: 0xc1b7ac, wear: 0.12, seed: 33, turn: Math.PI / 4, inlays: [{ line: [[-7.6, 1.4], [-1.4, 1.4], [-1.4, 13], [-7.6, 13], [-7.6, 1.4]], wide: 0.33, surface: 'granite', colour: 0x7a5a43 }] },
  columns: { at: [[-4.6, 3.4], [-4.6, 11.4], [-9.4, 11.4]], wide: 0.45, surface: 'paint', colour: 0xefede7 },
  lamps: { every: 2.6, size: 0.18, colour: 0xfff1dc },
  things: [
    { thing: 'receptionDesk', wide: 2.8, places: [[-6.8, 12.9, Math.PI]] },
    { thing: 'swivelChair', places: [[-6.8, 13.7, Math.PI]] },
    { thing: 'sofa', places: [[-0.95, 1.9, -EAST], [-3.2, 0.85, 0]] },
    { thing: 'footTable', wide: 0.9, deep: 0.6, high: 0.42, places: [[-2.7, 2.1, 0]] },
    { thing: 'pottedPlant', places: [[-0.8, 13.6, 0], [-0.8, 3.5, 0]] },
    { thing: 'doormat', wide: 2, deep: 1.4, cloth: RED_CARPET, places: [[-1.3, 6.4, EAST]] },
    { thing: 'noticeBoard', wide: 1.6, high: 1, y: 1.1, places: [[-3.4, 14.32, Math.PI]] },
  ],
}; // prettier-ignore

const BATHS = [{ name: 'wc6', use: 'washroom', doors: ['wayFlat'] }, { name: 'shower5', use: 'showerRoom', doors: ['wayFlat'] }],
  COURT_ROW = { row: 'z', window: 0, walk: -5.3, to: 'wayCourt', first: 71, most: [3, 2, 3, 3, 3], ends: [0.25, 0.075] },
  GROUND = {
    ...{ cut: 'z', at: [0.2] },
    parts: [
      {
        ...{ cut: 'x', at: [-7.1, -5.3] },
        parts: [
          { cut: 'z', at: [-3.7], parts: [{ cut: 'x', at: [-14], parts: BATHS }, { name: 'wayFlat', opens: ['hall', 'wayCourt'] }] },
          { name: 'wayCourt', opens: ['hall'] },
          { ...COURT_ROW, lines: COURT.slice(0, 3) },
        ],
      },
      {
        ...{ cut: 'x', at: [-13.5] },
        parts: [
          {
            ...{ cut: 'z', at: [5.8, 7.6] },
            parts: [
              { name: 'office', use: 'office', doors: [{ to: 'hall', at: [-13.5, 1.35] }] },
              { name: 'wayHall', opens: ['hall'] },
              { name: 'study', use: 'studyHall', doors: [{ to: 'hall', wide: 1.6, leaves: 2, look: PORCH }], sides: { hall: 'glass' } },
            ],
          },
          HALL,
        ],
      },
    ],
  },
  ABOVE = {
    ...{ cut: 'x', at: [-7.1, -5.3] },
    parts: [
      {
        ...{ cut: 'z', at: [-3.7, -1.9, 5.8, 7.6] },
        parts: [
          { cut: 'x', at: [-14], parts: BATHS },
          { name: 'wayFlat', opens: ['wayCourt'] },
          { cut: 'x', at: [-13.5], parts: [{ name: 'store3', use: 'store', doors: ['wayFlat'], sign: 'Depo' }, { name: 'stairs', opens: ['wayCourt'] }] },
          { name: 'wayHall', opens: ['wayCourt'] },
          { name: 'kitchen', uses: KITCHENS, doors: [{ to: 'wayHall', wide: 1 }] },
        ],
      },
      { name: 'wayCourt' },
      { ...COURT_ROW, lines: COURT },
    ],
  },
  LANDING = { name: 'waySouth' }, // before the stairs of the south wing
  SOUTH = {
    ...{ cut: 'x', at: [-13, -5.3] },
    parts: [
      { name: 'stairsSouth', doors: [{ to: 'waySouth', wide: 1.1, at: [-13, 16.7] }] },
      {
        ground: { ...LANDING, doors: [{ to: 'hall', at: [-11.4, 14.4], wide: 1.2 }] },
        above: { ...LANDING, doors: [{ to: 'wayCourt', at: [-6.2, 14.4], wide: 1.2 }] },
      },
      { name: 'lounge', use: 'televisionRoom', doors: ['waySouth'] },
    ],
  }; // prettier-ignore

/** Every floor, the ground floor told where it differs. */
export const FLOOR = {
  line: [[-20, -8.8], [0, -8.6]],
  parts: [LAWN, { cut: 'x', at: [-21], parts: [ROAD, { cut: 'z', at: [14.4], parts: [{ ground: GROUND, above: ABOVE }, SOUTH] }] }],
}; // prettier-ignore

const GRANITE = { rise: 0.17, surface: 'granite', colour: 0xc9c4b8, turns: 1 };
/** One in the hall and one in each wing. */
export const STAIRS = [
  { ...GRANITE, area: [-13.3, 2.5, -8.9, 5.7], up: '-x', wide: 1.45 },
  { ...GRANITE, area: [39.2, -25.9, 44, -22.7], up: '+x', wide: 1.45 },
  { ...GRANITE, area: [-63.1, 4.95, -60.4, 8.72], up: '+z', wide: 1.25, rise: 0.18 },
  { ...GRANITE, area: [-17.72, 14.5, -14, 17.3], up: '-x', wide: 1.25, rise: 0.18 },
];
