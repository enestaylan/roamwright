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
  GLASS = { color: 0x894929, panes: [1, 1], handle: 'pull' };
const ENTRY = {
  ...HALL,
  doors: [{ name: 'main', at: [11.375,3.8], wide: 1.7, high: 2.2, leaves: 2, look: GLASS,
    glazed: { wide: 3.3, high: 2.95, across: [0.8,1.7,0.8], up: [2.2,0.75], frame: GLASS.color } }],
  things: [
    { thing: 'receptionDesk', wide: 2.35, places: [[8.35,0.9,Math.PI/2]] },
    { thing: 'swivelChair', places: [[7.6,0.9,Math.PI/2]] },
    { thing: 'pottedPlant', places: [[15.3,2.95,0]] },
    { thing: 'sofa', places: [[15.2,1,-Math.PI/2]] },
    { thing: 'doormat', wide: 2.1, deep: 1.3, places: [[11.375,2.55,0]] },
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
    { cut: 'z', at: [-7.8], parts: [CORNER, STUDY] },
    ENTRY,
    { cut: 'z', at: [-7.8], parts: [{ name: 'laundry', use: 'laundry', doors: [DOOR] }, TELEVISION] },
  ],
}; // prettier-ignore
/** 73. Yurt has the office just behind the front door. */
export const WITH_OFFICE = {
  ...ENTRANCE,
  parts: [ENTRANCE.parts[0], ENTRY, { cut: 'z', at: [-7.8], parts: [ENTRANCE.parts[2].parts[0], { name: 'office', use: 'office', doors: [DOOR] }] }],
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

const WALLS = [-10.25, -6.85, -3.45],
  WEST_ROOMS = { row: 'z', lines: WALLS, window: 0, walk: SIDE[0], first: 1, to: 'hall' },
  EAST_ROOMS = { row: 'z', lines: WALLS, window: 22.8, walk: SIDE[1], first: 3, to: 'hall', seed: 200 };

/** Four rooms a floor, their partitions between the staggered windows of the gables. */
export const BED_FLOOR = {
  cut: 'x', at: SIDE,
  parts: [
    { cut: 'z', at: [-10.25,-3.45], parts: [CORNER, WEST_ROOMS, {name:'lounge', uses:['televisionRoom','studyHall'], doors:['hall']}] },
    HALL,
    { cut: 'z', at: [-10.25,-3.45], parts: [{name:'showers',use:'showerRoom',doors:['hall']}, EAST_ROOMS, {name:'study',uses:['studyHall','televisionRoom'],doors:['hall']}] },
  ],
}; // prettier-ignore

/** A return stair in the middle of each floor, including the stairs to the games room. */
export const STAIRS = [
  { area: [8.85, -7.3, 13.95, -4.25], wide: 1.35, turns: 1, up: '+x', rise: 0.17, surface: 'granite', colour: 0xc6b8a3 },
];
