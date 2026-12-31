/**
 * The fashion house beside the food court of Bilkent Center. It is measured from its left end as one comes in, at x 47 of the plan; it is notched, so its walls stand at several depths. How its floor is divided is a guess.
 *
 * @module
 */
import { fromFront } from 'roamwright/geometry/rooms/dining-sets.js';
import { clothesField } from 'roamwright/geometry/rooms/shop-fitouts.js';
import { clothesWall, figures, fittingRooms, litBand, payDesk } from 'roamwright/geometry/rooms/shop-sets.js';
import { LEFT, RIGHT, paint } from './dining-kit.js';
import { gloss, inset } from './shop-kit.js';

const FASHION = { area: [0, 110, 47, 153.9], towards: '+z' },
  MEN = [0x26344d, 0x8b8f96, 0x5d6168, 0xd8d4c8, 0x3a4a3c],
  WOMEN = [0x7d2f34, 0xe8dcd0, 0x26242a, 0xc9a08a, 0x3a5a4a, 0xd8b04a],
  LIT = { metal: 0xf0ece2, edge: 0xe0dccf },
  RAILS = { color: 0xb8b6b0, ...LIT },
  WEARS = [{ coat: 0x26344d, legs: 0x8b8f96, skin: 0x1c1c1e }, { coat: 0xe8dcd0, legs: 0x26242a, skin: 0x1c1c1e }, { coat: 0x7d2f34, hem: 0.3 }, { coat: 0x3a5a4a, legs: 0xc8b89a }]; // prettier-ignore

const department = (across, inwards, colors) =>
  clothesField({
    ...{ across, inwards, colors, wears: WEARS, shift: 2, floor: ['rail', 'table', 'rail', 'rail', 'figures', 'rail', 'table'] },
    ...{ rail: { wide: 1.9, high: 1.45, color: RAILS.color }, table: { wide: 1.8, deep: 1, high: 0.68, table: { wood: 0x2a2624 } } },
  });
const steps = (from, to, many) => Array.from({ length: many }, (_, i) => from + ((to - from) * i) / (many - 1)),
  hung = (at, turn, long, colors) => clothesWall({ at, turn, long, colors, metal: RAILS, bays: ['rail', 'shelf', 'rails', 'shelf'], pictures: { thing: 'framedPicture', shows: ['figure'], high: 1.2, broad: 0.012 } }), // prettier-ignore
  glow = (at, turn, long) => litBand({ at, turn, long, y: 2.2, high: 0.12, lit: 0xf6e2a8, power: 0.9, color: 0xf0ece2 });

/** Marks & Spencer: cream slabs, round lamps let into a cream ceiling, lit white shelves with pictures over them, black figures on low blocks: the photographs of July 2023 and March 2026. */
export const FASHION_HOUSE = {
  towards: FASHION.towards,
  floor: gloss(0xd9cdb8, 0.9),
  wall: paint(0xe4dccb),
  ceiling: paint(0xe9e3d6, { high: 4.6 }),
  lamps: inset(2.9, 1.25, 0xfff0da),
  things: fromFront(FASHION, [
    // to the left as one comes in the men's, to the right the women's, across the back the children's
    ...department([10, 13.4, 16.8, 20.2, 23.4], steps(5, 25, 8), MEN),
    ...department([30.2, 33.6, 37, 40.4, 43.6], steps(5, 25, 8), WOMEN),
    ...department([6, 10, 14, 18, 22, 31, 35], steps(30.4, 37.6, 3), [...WOMEN, ...MEN]),
    ...[[[6.32, 17], RIGHT, 20, MEN], [[0.82, 34], RIGHT, 9.6, MEN], [[38.66, 35.8], LEFT, 14, WOMEN]].flatMap(([at, turn, long, colors]) => [...hung(at, turn, long, colors), ...glow(at, turn, long)]), // prettier-ignore
    ...hung([33.6, 43.3], 0, 8, WOMEN),
    ...payDesk({ at: [24.4, 43.3], wide: 6.4, tills: 3, wall: { color: 0x2f3a30, high: 3.2, wide: 9 }, name: 'MARKS & SPENCER', letters: { color: 0xf2f0e8, high: 0.42 }, counter: { color: 0xf0ece2 } }), // prettier-ignore
    ...fittingRooms({ at: [15.4, 43.1], many: 5, cloth: 0x8a8478, color: 0xe4dccb }),
    ...figures({ at: [23, 1.7], wears: WEARS, block: { high: 0.3 } }),
    ...figures({ at: [30.6, 1.7], wears: WEARS.toReversed(), block: { high: 0.3 } }),
    // two screens as high as a door in the middle of the floor
    {
      thing: 'litBox',
      wide: 1.5,
      high: 2.4,
      deep: 0.16,
      y: 0.02,
      lit: 0x5a8ac0,
      power: 0.55,
      color: 0xf0ece2,
      name: null,
      places: [[26.8, 27.4]],
    },
  ]),
};
