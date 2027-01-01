/**
 * In 72–74 the university lists a games room below ground, a mezzanine with four common rooms
 * and six floors of four triple bedrooms each, 6.10 by 3.40 m. From the like windows and door in
 * dorms/91 we infer the same for 71. Only 73 has the office. The landings and baths are estimates.
 * @module
 */
const SIDE = [6.65, 16.1],
  DOOR = { to: 'hall', wide: 1.1 },
  HALL = { name: 'hall' },
  CORNER = { name: 'corner', use: 'washroom', doors: ['hall'] },
  KITCHEN = { name: 'kitchen', use: 'sharedKitchen', doors: [DOOR] },
  STUDY = { name: 'study', use: 'studyHall', doors: [DOOR] },
  TELEVISION = { name: 'tv', use: 'televisionRoom', doors: [DOOR] },
  EATING = { name: 'cafeteria', use: 'eatingRoom', doors: [DOOR] },
  GLASS = { color: 0xae8362, panes: [1, 2], handle: 'pull' };

/** Four equal lights below the hanging number panel, the central pair opening into the hall. */
export const STREET_DOOR = {
  name: 'main', at: [11.4,-13.7], wide: 1.8, high: 2.3, leaves: 2, look: GLASS,
  glazed: { wide: 3.6, high: 2.3, across: 4, up: 2, bar: 0.085, frame: GLASS.color },
}; // prettier-ignore

const ENTRY = {
  ...HALL,
  doors: [STREET_DOOR],
  things: [
    { thing: 'receptionDesk', wide: 2.1, places: [[8.55,-9.2,Math.PI/2]] },
    { thing: 'swivelChair', places: [[7.7,-9.65,Math.PI/2]] },
    { thing: 'pottedPlant', places: [[14.55,-12.85,0]] },
    { thing: 'sofa', places: [[15.2,-9.2,-Math.PI/2]] },
    { thing: 'doormat', wide: 2.1, deep: 1.3, places: [[11.4,-12.45,0]] },
  ],
}; // prettier-ignore
const WEST = {
  cut: 'z',
  at: [-7.8],
  parts: [
    { name: 'laundry', use: 'laundry', doors: [DOOR] },
    { name: 'games', use: 'clubRoom', doors: [DOOR] },
  ],
};
const EAST = {
  cut: 'z',
  at: [-7.8],
  parts: [CORNER, { name: 'lounge', use: 'televisionRoom', doors: [DOOR] }],
};
/** Game tables below the entrance. */
export const BASEMENT = { cut: 'x', at: SIDE, parts: [WEST, HALL, EAST] };

/** Ground floors with and without the manager's office. */
export const ENTRANCE = {
  cut: 'x', at: SIDE,
  parts: [
    { cut: 'z', at: [-7.8], parts: [STUDY, CORNER] },
    ENTRY,
    { cut: 'z', at: [-7.8], parts: [{ name: 'laundry', use: 'laundry', doors: [DOOR] }, TELEVISION] },
  ],
}; // prettier-ignore
/** 73. Yurt has the office just behind the front door. */
export const WITH_OFFICE = {
  ...ENTRANCE,
  parts: [
    { cut: 'z', at: [-7.8], parts: [{ name: 'office', use: 'office', doors: [DOOR] }, CORNER] },
    ENTRY,
    { cut: 'z', at: [-7.8], parts: [ENTRANCE.parts[2].parts[0], STUDY] },
  ],
}; // prettier-ignore

/** Kitchen and cafeteria on one side. Study hall and television room on the other. */
export const MEZZANINE = {
  cut: 'x', at: SIDE,
  parts: [
    { cut: 'z', at: [-7.8], parts: [KITCHEN, { ...EATING, doors: [DOOR, 'kitchen'] }] },
    HALL,
    { cut: 'z', at: [-7.8], parts: [TELEVISION, STUDY] },
  ],
}; // prettier-ignore

// A bedroom looks out across the street or into the garden. A gable can be a party wall.
const STREET = { row: 'x', window: -15, walk: -8.48 },
  GARDEN = { row: 'x', window: 0, walk: -6.52 },
  WEST_HALL = { name: 'west', opens: ['hall'] },
  EAST_HALL = { name: 'east', opens: ['hall'] };

/** The street bays are set in from the ends, opposite the two bedroom windows on the garden side. */
export const BED_FLOOR = {
  cut: 'z', at: [STREET.walk],
  parts: [
    { cut: 'x', at: [3.6,7,15.8,19.3], parts: [
      { ...CORNER, doors: ['west'] },
      { ...STREET, lines: [3.6,7], first: 1, to: 'west' },
      { name: 'reading', uses: ['studyHall','televisionRoom'], doors: [{ to: 'hall', at: [14.95, STREET.walk] }] },
      { ...STREET, lines: [15.8,19.3], first: 3, to: 'east' },
      { name: 'showers', use: 'showerRoom', doors: ['east'] },
    ] },
    { cut: 'x', at: SIDE, parts: [
      { cut: 'z', at: [GARDEN.walk], parts: [WEST_HALL,
        { cut: 'x', at: [3.25], parts: [
          { name: 'study', use:'studyHall', doors:['west'] },
          { ...GARDEN, lines: [3.25, SIDE[0]], first: 2, to: 'west' },
        ] },
      ] },
      { cut: 'z', at: [-2.1], parts: [HALL, {name:'lounge', uses:['televisionRoom','studyHall'], doors:['hall']}] },
      { cut: 'z', at: [GARDEN.walk], parts: [EAST_HALL,
        { cut: 'x', at: [19.5], parts: [
          { ...GARDEN, lines: [SIDE[1],19.5], first: 4, to: 'east' },
          { name: 'linen', use:'store', doors:['east'] },
        ] },
      ] },
    ] },
  ],
}; // prettier-ignore

/** A return stair in the middle of each floor, including the stairs to the games room. */
export const STAIRS = [
  { area: [8.85, -7.3, 13.95, -4.25], wide: 1.35, turns: 1, up: '+x', rise: 0.17, surface: 'granite', colour: 0xc6b8a3 },
];
