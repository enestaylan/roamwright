/**
 * The floors of 77. Yurt, as `residenceHouse` reads them: two wings at a right angle, each with rooms along both its corridors and what a floor shares between them, and at the corner
 * the hall behind the door to the road, with the ladies' hairdresser beside it. A second door leads to the lawn. Metres from the corner of the wall along the lawn. Nobody has shown
 * its inside: it is planned by its windows and by the university's table of rooms, and furnished as 78 is.
 * @module
 */
const EAST = Math.PI / 2,
  KITCHENS = ['studyHall', 'sharedKitchen'], // on every other floor
  STUDIES = ['televisionRoom', 'studyHall'],
  BY_CORNERS = [1, 2].map(first => [first, ...Array(8).fill(3)]), // a second window takes a wall of the first room of a row
  GLASS = { panes: [1, 1] },
  WHITE = 0xf1efe9,
  CARPET = 0x33353a;

// baths, a store and a shared room between two corridors, `a` to one side and `b` to the other
const shared = (a, b, n) => [
  { name: `wc${n}`, use: 'washroom', doors: [a] },
  { name: `shower${n}`, use: 'showerRoom', doors: [b] },
  { name: `common${n}`, uses: KITCHENS, doors: [{ to: a, wide: 1 }] },
  { name: `store${n}`, use: 'store', doors: [b], sign: 'Depo' },
  { name: `wc${n + 1}`, use: 'washroom', doors: [b] },
  { name: `shower${n + 1}`, use: 'showerRoom', doors: [a] },
];

// along the lawn
const LAWN = {
  ...{ cut: 'x', at: [-3.3] },
  parts: [
    {
      ...{ cut: 'z', at: [-13.2, -7.4] },
      parts: [
        { name: 'corner', uses: STUDIES, doors: [{ to: 'wayNorth', wide: 1, at: [-3.3, -14.7] }] },
        { row: 'z', lines: [-13.2, -7.4], window: -7.5, walk: -3.3, to: 'wayLink', first: 1, most: 2 },
        { name: 'stairsWest', doors: [{ to: 'landing', wide: 1, at: [-3.3, -3.7] }] },
      ],
    },
    {
      ...{ cut: 'z', at: [-15.6, -13.8, -6.9] },
      parts: [
        {
          ...{ cut: 'x', at: [0, 2.8, 5.6] },
          parts: [
            { row: 'x', lines: [-3.3, 0], window: -20.7, walk: -15.6, to: 'wayNorth', first: 2 },
            { name: 'stairsLawn', opens: ['wayNorth'] },
            {
              ground: { name: 'porch', opens: ['wayNorth'], doors: [{ at: [4.2, -17.6], wide: 1.4, high: 2.15, leaves: 2, name: 'lawn', look: { ...GLASS, handle: 'pull', color: WHITE } }] },
              above: { name: 'porch', opens: ['wayNorth'] },
            },
            { row: 'x', lines: { wall: [20.65, -20.7], from: 5.6, to: 35.7 }, window: -20.7, walk: -15.6, to: 'wayNorth', first: 3, most: BY_CORNERS[0] },
          ],
        },
        { name: 'wayNorth', opens: ['wayNorthEast'] },
        { cut: 'x', at: [-1.5, 4.5, 10.5, 18, 21, 27], parts: [{ name: 'wayLink', opens: ['wayNorth', 'landing'] }, ...shared('wayNorth', 'waySouth', 1)] },
        {
          ...{ cut: 'x', at: [0] },
          parts: [
            { name: 'landing', opens: ['waySouth'] },
            {
              ...{ cut: 'z', at: [-5.1] },
              parts: [{ name: 'waySouth', opens: ['waySouthEast'] }, { row: 'x', lines: { wall: [17.85, 0], from: 0, to: 35.7 }, window: 0, walk: -5.1, to: 'waySouth', first: 11, most: BY_CORNERS[1], last: { most: 1 } }],
            },
          ],
        },
      ],
    },
  ],
}; // prettier-ignore

// along the road, before the corner
const ROAD = {
  ...{ cut: 'z', at: [-60.86] },
  parts: [
    {
      ...{ cut: 'x', at: [43, 49.2] },
      parts: [
        { name: 'cornerNorth', uses: STUDIES, doors: [{ to: 'wayWest', wide: 0.95, at: [41.7, -60.86] }] },
        { name: 'loungeNorth', use: 'televisionRoom', doors: ['wayCross'] },
        { name: 'stairsNorth', doors: [{ to: 'wayCross', wide: 1, at: [50.1, -60.86] }] },
      ],
    },
    {
      ...{ cut: 'x', at: [40.8] },
      parts: [
        { row: 'z', lines: { wall: [35.7, -43.4], from: -60.86, to: -20.7 }, window: 35.7, walk: 40.8, to: 'wayWest', first: 31, last: { most: 1 } },
        {
          ...{ cut: 'z', at: [-23.6] },
          parts: [
            {
              ...{ cut: 'x', at: [42.6, 51.4] },
              parts: [
                { name: 'wayWest', opens: ['wayCross', 'wayReturn', 'wayMiddle'] },
                {
                  ...{ cut: 'z', at: [-59.06, -25.4] },
                  parts: [
                    { name: 'wayCross', opens: ['wayEast', 'wayEnd'] },
                    { cut: 'x', at: [49.6], parts: [{ cut: 'z', at: [-54, -48.4, -41.4, -37.4, -31.4], parts: shared('wayWest', 'wayEast', 3) }, { name: 'wayEast', opens: ['wayReturn', 'wayEnd'] }] },
                    { name: 'wayReturn' },
                  ],
                },
                {
                  ...{ cut: 'z', at: [-58.6] },
                  parts: [{ name: 'wayEnd' }, { row: 'z', lines: { wall: [56.5, -41.1], from: -58.6, to: -23.6 }, window: 56.5, walk: 51.4, to: 'wayEast', first: 51, most: BY_CORNERS[0] }],
                },
              ],
            },
            {
              ...{ cut: 'x', at: [42.6, 47] },
              parts: [{ name: 'wayMiddle', opens: ['wayInner'] }, { name: 'store9', use: 'store', doors: ['wayMiddle'], sign: 'Depo' }, { name: 'stairsEast', opens: ['spine'], doors: [{ to: 'wayReturn', wide: 1.2, at: [48.1, -23.6] }] }],
            },
          ],
        },
      ],
    },
  ],
}; // prettier-ignore

const HALL = {
  name: 'hall',
  doors: [{ at: [54.5, -8.3], wide: 1.9, high: 2.15, leaves: 2, name: 'main', glazed: { wide: 4.2, high: 2.55, across: [0.9, 1.9, 0.9], up: [2.2, 0.35], frame: WHITE }, look: { ...GLASS, handle: 'pull', color: WHITE } }],
  opens: ['foyer'],
  things: [
    { thing: 'receptionDesk', wide: 2.6, places: [[51.2, -5.1, Math.PI]] },
    { thing: 'swivelChair', places: [[51.2, -4.55, Math.PI]] },
    { thing: 'doormat', wide: 2, deep: 1.4, cloth: CARPET, places: [[53.2, -8.3, EAST]] },
    { thing: 'noticeBoard', wide: 1.6, high: 1, y: 1.1, places: [[51.6, -12.32, 0]] },
    { thing: 'pottedPlant', places: [[53.9, -11.8, 0]] },
  ],
}; // prettier-ignore

const FOYER = { name: 'foyer', opens: ['wayNorthEast', 'waySouthEast'] },
  SEATS = [
    { thing: 'sofa', places: [[45.4, -4.85, Math.PI]] },
    { thing: 'footTable', wide: 0.9, deep: 0.6, high: 0.42, places: [[45.4, -6.1, 0]] },
    { thing: 'pottedPlant', places: [[43.7, -4.8, 0]] },
  ],
  CORNER = {
    ...{ cut: 'x', at: [49] },
    parts: [
      {
        ...{ cut: 'z', at: [-15.6, -13.8, -4.2] },
        parts: [
          {
            ...{ cut: 'x', at: [40.8, 42.6, 47] },
            parts: [
              { name: 'store10', use: 'store', doors: ['wayInner'], sign: 'Depo' },
              { name: 'wayInner', opens: ['wayNorthEast'] },
              { name: 'laundry', use: 'laundry', doors: ['wayInner'] },
              { name: 'spine', opens: ['wayNorthEast'] },
            ],
          },
          { name: 'wayNorthEast' },
          {
            ...{ cut: 'x', at: [43] },
            parts: [
              { cut: 'z', at: [-6.9], parts: [{ name: 'study', use: 'studyHall', doors: [{ to: 'foyer', wide: 1.6, leaves: 2, look: GLASS }], sides: { foyer: 'glass' } }, { name: 'waySouthEast' }] },
              { ground: { ...FOYER, things: SEATS }, above: FOYER },
            ],
          },
          { cut: 'x', at: [43], parts: [{ name: 'stairsSouth', doors: [{ to: 'waySouthEast', wide: 1.2, at: [41.6, -4.2] }] }, { name: 'lounge', use: 'televisionRoom', doors: [{ to: 'foyer', wide: 1, at: [48.1, -4.2] }] }] },
        ],
      },
      {
        ...{ cut: 'z', at: [-12.4, -4.2] },
        parts: [
          {
            ground: { name: 'hairdresser', use: 'hairdresser', serves: 'shop', doors: [{ to: 'spine', wide: 1, look: GLASS }], sign: 'Bayan Kuaförü' },
            above: { row: 'z', lines: [-20.7, -16.55, -12.4], window: 56.4, walk: 49, to: 'spine', first: 61, most: 2, last: { doors: [{ to: 'wayNorthEast', wide: 0.9, at: [49, -14.7] }] } },
          },
          { ground: HALL, above: { name: 'kitchen', uses: KITCHENS, doors: [{ to: 'foyer', wide: 1 }] } },
          { name: 'cornerSouth', uses: ['eatingRoom', 'studyHall'], doors: [{ to: 'lounge', wide: 1 }] },
        ],
      },
    ],
  }; // prettier-ignore

/** Every floor, the ground floor told where it differs. */
export const FLOOR = { cut: 'x', at: [35.7], parts: [LAWN, { cut: 'z', at: [-20.7], parts: [ROAD, CORNER] }] };

const GRANITE = { rise: 0.18, surface: 'granite', colour: 0xc9c4b8, turns: 1 };
/** One by the hall, one at each end of the wings, and one by the door to the lawn. */
export const STAIRS = [
  { ...GRANITE, area: [49.3, -23.4, 54.1, -20.85], up: '+x', wide: 1.2, rise: 0.17 },
  { ...GRANITE, area: [38, 0.6, 41.95, 3.5], up: '-x', wide: 1.3 },
  { ...GRANITE, area: [50.9, -65.7, 53.5, -61.9], up: '-z', wide: 1.2 },
  { ...GRANITE, area: [-7.12, -7.2, -4.87, -3.82], up: '-z', wide: 1.05 },
  { ...GRANITE, area: [0.15, -20.3, 2.65, -16.6], up: '-z', wide: 1.15 },
];
