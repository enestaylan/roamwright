/**
 * Ankuva's three public levels. The stairs return beside the lift, clear of the arcade's
 * open well and the two moving flights. Positions in the north recess are inferred.
 * @module
 */
import { cellar } from '../ankuva/cellar.js';
import { escalators, groundRooms, upperRooms } from '../ankuva/hall.js';
import { EAST, LOWER, shape, UPPER } from '../ankuva/shape.js';

const stair = { area: [84.2, 12, 87.8, 18.4], up: '-z', turns: 1, surface: 'granite', colour: 0xbdb6a7 };

/** The lift opens onto all three landings. */
export default {
  ...shape,
  peopleAtDoors: 5,
  lifts: [{ area: [92, 13, 94.5, 15.5], door: '+z', wide: 1.16 }],
  storeys: [
    { ...cellar, stairs: [stair] },
    { height: LOWER, rooms: groundRooms(), stairs: [stair, ...escalators] },
    { height: UPPER, rooms: upperRooms() },
  ],
};

export { LABELS as labels } from '../center/goods.js';
export { around } from '../ankuva/outside.js';

/** The map label sits over the middle of the barrel vault. */
export const place = {
  x: 592.5,
  z: -1618.2,
  h: 14,
  reach: 67,
  aliases: ['Rollhouse', 'Ankuva Bowling'],
  desc: 'A vaulted shopping hall west of Bilkent Center. The green arch leads to the cafés and the upper gallery. Rollhouse has bowling and billiards downstairs.',
};

/** Centre of the building on its own page. */
export const middle = [65, 35];

/** Views in building metres, measured from the shopping floor. */
export const views = [
  { name: 'arch', eye: [EAST, 1.7, 75.9], look: [EAST, 5, 64] },
  { name: 'hall', eye: [82, 1.65, 35], look: [98, 4.4, 35] },
  { name: 'gallery', eye: [23.3, LOWER + 1.65, 27.6], look: [38, LOWER + 2, 27.1] },
  { name: 'cafes', eye: [61.8, LOWER + 1.65, 28.5], look: [55, 3.8, 42] },
  { name: 'bowling', eye: [38.24, 1.65 - cellar.height, 30.6], look: [38.24, 1.1 - cellar.height, 12] },
];
