/**
 * Ankuva's three public levels. The stairs return beside the lift, clear of the arcade's
 * open well and the two moving flights. Positions in the north recess are inferred.
 * @module
 */
import { cellar } from '../ankuva/cellar.js';
import { escalators, groundRooms, upperRooms } from '../ankuva/hall.js';
import { LOWER, shape, UPPER } from '../ankuva/shape.js';

const stair = { area: [84.2, 12, 87.8, 18.4], up: '-z', turns: 1, surface: 'granite', colour: 0xbdb6a7 };

/** The lift opens onto all three landings. */
export default {
  ...shape,
  lifts: [{ area: [92, 13, 94.5, 15.5], door: '+z', wide: 1.16 }],
  storeys: [
    { ...cellar, stairs: [stair] },
    { height: LOWER, rooms: groundRooms(), stairs: [stair, ...escalators] },
    { height: UPPER, rooms: upperRooms() },
  ],
};
