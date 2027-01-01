/**
 * What 75. and 76. Yurt, sisters, have alike behind their walls, as `residenceHouse` reads it: the core with the stair, a floor of rooms for one with two kitchens, a place to eat and
 * baths, and the hall behind the door. Metres from a corner of the bar. A room is after photographs 55 and 123, the corridor after 124, the kitchen after 126 and 127; the ground
 * floor, the stairs and the baths are inferred.
 * @module
 */
import { linesBetween } from 'roamwright/geometry/premises/residence-floor.js';

/** How long the middle is and how deep, metres, and the middles of the windows along it. */
export const LONG = 28.8,
  FRONT = 15.7,
  BAYS = [2.6, 5.55, 8.5, 11.45, 14.4, 17.35, 20.3, 23.25, 26.2];

const WALKS = [-11.7, -9.9, -5.7, -3.9], // the two corridors, `walk` along the front and `back` behind the core
  LINES = linesBetween(BAYS, 0, LONG),
  EAST = Math.PI / 2,
  PORCH = { panes: [1, 1] },
  RED_CARPET = 0x4a2b2a,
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

/** Each floor over the ground: rooms 1 to 5 before, 11 to 19 behind. */
export const FLOOR = {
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

/**
 * The hall behind the way in, with the desk of whoever looks after the door.
 * @param {object} o @param {number[]} o.door Where the way in is. @param {number} o.frame The colour of its frames.
 * @returns {object} The room `hall`.
 */
const hallBehind = ({ door: [x, z], frame }) => ({
  name: 'hall',
  doors: [{ at: [x, z], wide: 1.9, high: 2.15, leaves: 2, name: 'main', glazed: { wide: 3.2, high: 2.7, across: [0.6, 2, 0.6], up: [2.2, 0.5], frame }, look: { ...PORCH, handle: 'pull', color: frame } }],
  opens: ['lobby'],
  columns: { at: [[21.2, -19.6], [21.2, -24.6], [26.2, -19.6], [26.2, -24.6]], wide: 0.42, surface: 'paint', colour: 0xefede7 },
  things: [
    { thing: 'receptionDesk', wide: 2.6, places: [[19.5, -18.8, EAST]] },
    { thing: 'swivelChair', places: [[18.75, -18.8, EAST]] },
    { thing: 'sofa', places: [[27.9, -17.6, -EAST], [25.4, -16.6, Math.PI]] },
    { thing: 'pottedPlant', places: [[19, -28.4, 0], [28, z - 0.4, 0]] },
    { thing: 'doormat', wide: 2, deep: 1.4, cloth: RED_CARPET, places: [[x, z + 1.4, 0]] },
    { thing: 'noticeBoard', wide: 1.6, high: 1, y: 1.1, places: [[18.18, -25.8, EAST]] },
  ],
}); // prettier-ignore

/**
 * The middle's ground floor and the wing before it: study hall, hall, office, a few rooms, and what one needs besides behind the core.
 * @param {object} o `door` and `frame` as `hallBehind` has them. @param {{ at: number, room: object }} [o.before] A room of its own that reaches further forward.
 * @returns {object} A cut.
 */
export const groundOf = ({ before, ...entrance }) => ({
  ...{ cut: 'z', at: [...(before ? [before.at] : []), -FRONT] },
  parts: [
    ...(before ? [before.room] : []),
    { cut: 'x', at: [18.1], parts: [{ name: 'study', use: 'studyHall', doors: [{ to: 'hall', wide: 1.6, leaves: 2, look: PORCH }] }, hallBehind(entrance)] },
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
}); // prettier-ignore

/** The one stair, in the middle of the core. */
export const STAIRS = [
  { area: [13.4, -9.75, 18.45, -5.85], up: '+x', turns: 1, wide: 1.7, rise: 0.165, surface: 'granite', colour: 0xc9c4b8 },
];

/** The middles of the two ends, and where a window is in them: none where a bar stands against them. */
export const ENDS = [[0, -FRONT / 2], [LONG, -FRONT / 2]].map(near => ({ near, at: [10.8, 13.75] })); // prettier-ignore
