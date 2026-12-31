/**
 * The floors of 76. Yurt, as `residenceHouse` reads them: past the porch a hall between the study hall and the canteen with Bilka in its nose, and over them four floors of rooms
 * for one, with two kitchens, a place to eat and baths on each. Metres from a corner of the bar. A room is after photographs 55 and 123, the corridor after 124, the kitchen after
 * 126 and 127, Bilka after 71 to 73; the ground floor, the stairs and the baths are inferred.
 * @module
 */
import { linesBetween } from 'roamwright/geometry/premises/residence-floor.js';

const LONG = 28.8, // metres
  FRONT = 15.7,
  WALKS = [-11.7, -9.9, -5.7, -3.9], // the two corridors, `walk` along the front and `back` behind the core
  BAYS = [2.6, 5.55, 8.5, 11.45, 14.4, 17.35, 20.3, 23.25, 26.2], // the middles of its windows
  LINES = linesBetween(BAYS, 0, LONG),
  EAST = Math.PI / 2,
  PORCH = { panes: [1, 1] },
  BROWN = 0x44291f,
  RED_CARPET = 0x4a2b2a,
  OAK = 0x9a7350,
  CREAM_TILES = { surface: 'flags', colour: 0xe9e6df, wear: 0.15, seed: 33 };

// what every floor has down its middle: baths at both ends, a link by each, and the stairs with their landing
const CORE = {
  ...{ cut: 'x', at: [4.2, 8.4, 10.2, 18.6, 20.4, 24.6] },
  parts: [
    { name: 'wc1', use: 'washroom', doors: ['walk'] },
    { name: 'shower1', use: 'showerRoom', doors: ['walk'] },
    { name: 'link1', opens: ['walk', 'back', 'stairs'] },
    { name: 'stairs' },
    { name: 'link2', opens: ['walk', 'back'] },
    { name: 'wc2', use: 'washroom', doors: ['back'] },
    { name: 'shower2', use: 'showerRoom', doors: ['back'] },
  ],
};

const FLOOR = {
  ...{ cut: 'z', at: WALKS },
  parts: [
    {
      ...{ cut: 'x', at: [LINES[1], LINES[3], LINES[8]] },
      parts: [
        { name: 'kitchen1', use: 'sharedKitchen', doors: ['walk'] },
        { name: 'eating', use: 'eatingRoom', doors: [{ to: 'walk', wide: 1 }, { to: 'kitchen1', kind: 'open' }], floor: CREAM_TILES },
        { row: 'x', lines: LINES.slice(3, 9), window: -FRONT, walk: WALKS[0], to: 'walk', first: 1 },
        { name: 'kitchen2', use: 'sharedKitchen', doors: ['walk'] },
      ],
    },
    { name: 'walk' },
    CORE,
    { name: 'back' },
    { row: 'x', lines: LINES, window: 0, walk: WALKS[3], to: 'back', first: 11, seed: 100 },
  ],
}; // prettier-ignore

const HALL = {
  name: 'hall',
  doors: [{ at: [23.6, -29.2], wide: 1.9, high: 2.15, leaves: 2, name: 'main', glazed: { wide: 3.2, high: 2.7, across: [0.6, 2, 0.6], up: [2.2, 0.5], frame: BROWN }, look: { ...PORCH, handle: 'pull', color: BROWN } }],
  opens: ['lobby'],
  columns: { at: [[21.2, -19.6], [21.2, -24.6], [26.2, -19.6], [26.2, -24.6]], wide: 0.42, surface: 'paint', colour: 0xefede7 },
  things: [
    { thing: 'receptionDesk', wide: 2.6, places: [[19.5, -21.6, EAST]] },
    { thing: 'swivelChair', places: [[18.75, -21.6, EAST]] },
    { thing: 'sofa', places: [[27.9, -17.6, -EAST], [25.4, -16.6, Math.PI]] },
    { thing: 'pottedPlant', places: [[19, -28.4, 0], [28, -29.6, 0]] },
    { thing: 'doormat', wide: 2, deep: 1.4, cloth: RED_CARPET, places: [[23.6, -27.8, 0]] },
    { thing: 'noticeBoard', wide: 1.6, high: 1, y: 1.1, places: [[18.18, -25.8, EAST]] },
  ],
}; // prettier-ignore

// Bilka, as it is within: a wall of cabinets and shelves beside the way in, dark woven chairs at square tables, pictures between the windows
const DARK_CHAIR = { shell: 0x2b2625 },
  BILKA = [
    { thing: 'drinksCabinet', against: 'front', along: 0.02, off: 0.02 },
    { thing: 'drinksCabinet', next: 0.03 },
    { thing: 'displayShelves', against: 'front', along: 0.2, off: 0.02 },
    { thing: 'cakeCounter', against: 'front', along: 0.12, off: 1.5 },
    { thing: 'menuBoard', against: 'front', anyway: true, along: 0.1, off: 0, up: 2.2, told: { panels: 4 } },
    {
      ...{ thing: 'footTable', told: { wide: 0.85, deep: 0.85, round: false, top: OAK }, along: [0.5, 0.45], rows: [6, 4], beside: 0.9, aisle: 1.6, strewn: 0.1 },
      ...{ seats: ['shellChair', DARK_CHAIR], sides: 2, many: 1, askew: 0.6 },
      left: { many: 0.7, of: [['teaGlass'], ['paperCup'], ['plate'], ['napkinBox']] },
    },
    { thing: 'framedPicture', against: ['left', 'right'], along: 0.5, off: 0, up: 1.5, every: 4, flat: true },
    { thing: 'sortingBins', against: 'front', along: 0.95 },
  ]; // prettier-ignore

const GROUND = {
  ...{ cut: 'x', at: [LONG] },
  parts: [
    {
      ...{ cut: 'z', at: [-31.3, -FRONT] },
      parts: [
        { name: 'nook', opens: ['canteen'] },
        { cut: 'x', at: [18.1], parts: [{ name: 'study', use: 'studyHall', doors: [{ to: 'hall', wide: 1.6, leaves: 2, look: PORCH }] }, HALL] },
        {
          ...{ cut: 'z', at: WALKS },
          parts: [
            {
              ...{ cut: 'x', at: [9.2, 18.1] },
              parts: [
                { row: 'x', lines: [0, 3.12, 6.1, 9.2], window: -FRONT, walk: WALKS[0], to: 'walk', first: 1 },
                { name: 'office', use: 'office', doors: ['walk'] },
                { name: 'lobby', opens: ['walk'] },
              ],
            },
            { name: 'walk' },
            CORE,
            { name: 'back' },
            {
              ...{ cut: 'x', at: [7, 11, 15, 19] },
              parts: [
                { name: 'laundry', use: 'laundry', doors: ['back'], floor: { surface: 'paint', colour: 0x7d2d28, wear: 0.2 } },
                { name: 'store', use: 'store', doors: ['back'], sign: 'Depo' },
                { name: 'shower3', use: 'showerRoom', doors: ['back'] },
                { name: 'wc3', use: 'washroom', doors: ['back'] },
                { name: 'games', use: 'televisionRoom', doors: ['back'] },
              ],
            },
          ],
        },
      ],
    },
    { name: 'canteen', use: BILKA, serves: 'cafe', doors: [{ to: 'hall', at: [LONG, -22.4], wide: 1.8, leaves: 2, look: PORCH }], sign: 'Bilka' },
  ],
}; // prettier-ignore

/** From the ground up. */
export const FLOORS = [GROUND, FLOOR, FLOOR, FLOOR, FLOOR];

/** The one stair, in the middle of the core. */
export const STAIRS = [
  { area: [13.4, -9.75, 18.45, -5.85], up: '+x', turns: 1, wide: 1.7, rise: 0.165, surface: 'granite', colour: 0xc9c4b8 },
];

/** The middles of the two ends, and where a window is in them: none where a bar stands against them. */
export const ENDS = [[0, -FRONT / 2], [LONG, -FRONT / 2]].map(near => ({ near, at: [10.8, 13.75] })); // prettier-ignore
