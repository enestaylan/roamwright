/**
 * The west wall opens into the lower arcade of Sofa Cafe (dorms/81 and 148). Single rooms as in the
 * university list, furnished after the one of 70 in dorms/85. The positions of the laundry and cleaner
 * are inferred. The end stairs are behind the two vertical slots seen in dorms/80.
 * @module
 */
const LANDINGS = [
  { name: 'west', doors: [{ to: 'corridor', at: [3.4, -6.1], wide: 1.25 }] },
  { name: 'east', doors: [{ to: 'corridor', at: [48.6, -6.1], wide: 1.25 }] },
];
const NORTH = {
  cut: 'x', at: [22.6, 29.4],
  parts: [
    { row: 'x', lines: [3.4, 7.4, 11.4, 14.6, 18.6, 22.6], window: -14.8, walk: -7.3, first: 1, to: 'corridor' },
    { name: 'study', uses: ['studyHall', 'sharedKitchen'], doors: ['corridor'] },
    { row: 'x', lines: [29.4, 33.4, 37.4, 40.6, 44.6, 48.6], window: -14.8, walk: -7.3, first: 6, to: 'corridor' },
  ],
}; // prettier-ignore

const HALL = {
  name: 'hall',
  doors: [{ at: [30.5, 2.2], wide: 1.9, high: 2.25, name: 'main', leaves: 2, look: { panes: [1, 1], color: 0x4a3426, handle: 'pull' } }],
  opens: ['corridor'], blind: true,
  things: [
    { thing: 'receptionDesk', wide: 2.4, places: [[27.75,-1.5,Math.PI/2]] },
    { thing: 'swivelChair', places: [[26.96,-1.5,Math.PI/2]] },
    { thing: 'sofa', places: [[33.95,-2,-Math.PI/2]] },
    { thing: 'pottedPlant', places: [[33.8,1,0]] },
    { thing: 'doormat', deep: 1.2, wide: 2, places: [[30.5,0.95,0]] },
  ],
}; // prettier-ignore

// Pick-up counter with the finished clothes on rails and a pair of machines at the back.
const CLEANER = [
  { thing: 'plainCounter', against: 'front', along: 0.05, off: 1.4, bears: [['till', 0, 0]] },
  { thing: 'laundryTower', against: 'back', along: 0.12 },
  { thing: 'laundryTower', next: 0.08 },
  { thing: 'steelTable', against: 'back', along: 0.85 },
  { thing: 'clothesRail', against: 'right', along: 0.5, every: 1.9 },
];

// For the first three floors the crescent covers the long side to the east of the stair tower.
const SOUTH = {
  cut: 'x', at: [19.5, 26.4, 34.6, 41.4],
  parts: [
    { row: 'x', lines: [3.4, 7.5, 11.4, 15.4, 19.5], window: 2.2, walk: -4.9, first: 11, to: 'corridor' },
    { name: 'baths', use: 'washroom', doors: ['corridor'], blind: true },
    { ground: HALL, above: { name: 'common', uses: ['eatingRoom', 'studyHall'], doors: ['corridor'], blind: true } },
    { name: 'showers', use: 'showerRoom', doors: ['corridor'], blind: true },
    { ground: { name: 'cleaner', use: CLEANER, sign: 'Kuru Temizleme', doors: ['corridor'], blind: true },
      above: { name: 'linen', uses: ['laundry','store'], doors: ['corridor'], blind: true } },
  ],
}; // prettier-ignore

const ROOMS = {
  cut: 'x', at: [3.4,48.6],
  parts: [LANDINGS[0], { cut: 'z', at: [-7.3,-4.9], parts: [NORTH, { name: 'corridor' }, SOUTH] }, LANDINGS[1]],
}; // prettier-ignore
const SUNNY = {
  ...SOUTH,
  parts: [
    ...SOUTH.parts.slice(0, 2),
    { name: 'common', uses: ['eatingRoom', 'studyHall'], doors: ['corridor'] },
    SOUTH.parts[3],
    { row: 'x', lines: [41.4,45.2,48.6], window: 2.2, walk: -4.9, first: 15, to: 'corridor' },
  ],
}; // prettier-ignore
const ABOVE = {
  ...ROOMS,
  parts: [LANDINGS[0], { cut: 'z', at: [-7.3,-4.9], parts: [NORTH, {name:'corridor'}, SUNNY] }, LANDINGS[1]],
}; // prettier-ignore

/** From the ground floor to the setback under the vault. */
export const FLOORS = [ROOMS, ROOMS, ROOMS, ABOVE, ABOVE, ABOVE];

/** Stairs at either gable, with 1.225 m to turn between each top tread and the corridor wall. */
export const STAIRS = [
  { area: [-2.45,-11.7,2.1,-8.45], up: '-x', wide: 1.45, rise: 0.17, turns: 1, surface: 'granite', colour: 0xbeb7a8 },
  { area: [49.9,-3.8,54.4,-0.5], up: '+x', wide: 1.45, rise: 0.17, turns: 1, surface: 'granite', colour: 0xbeb7a8 },
]; // prettier-ignore
