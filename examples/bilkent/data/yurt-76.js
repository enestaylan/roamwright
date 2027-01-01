/**
 * The floors of 76. Yurt, as `residenceHouse` reads them: past the porch a hall between the study hall and the canteen with Bilka in its nose, and over them four floors of rooms
 * for one. Metres from a corner of the bar. What it has as 75 has it is in `single-rooms.js`; Bilka is after photographs 71 to 73.
 * @module
 */
import { FLOOR, groundOf, LONG } from './single-rooms.js';

export { ENDS as WINDOWS, STAIRS } from './single-rooms.js';

// Bilka, as it is within: a wall of cabinets and shelves beside the way in, dark woven chairs at square tables, pictures between the windows
const OAK = 0x9a7350,
  DARK_CHAIR = { shell: 0x2b2625 },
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
    groundOf({ door: [23.6, -29.2], frame: 0x44291f, before: { at: -31.3, room: { name: 'nook', opens: ['canteen'] } } }),
    { name: 'canteen', use: BILKA, serves: 'cafe', doors: [{ to: 'hall', at: [LONG, -22.4], wide: 1.8, leaves: 2, look: { panes: [1, 1] } }], sign: 'Bilka' },
  ],
}; // prettier-ignore

/** From the ground up. */
export const FLOORS = [GROUND, FLOOR, FLOOR, FLOOR, FLOOR];
