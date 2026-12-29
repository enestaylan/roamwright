/**
 * Where the coffee house stands on the map of the campus, and what its place is called: the one row the map, the search and the ground read.
 * @module
 */
import { STANDS } from '../data/coffee-house.js';

const { at: AT, floor: FLOOR, level: LEVEL } = STANDS;

/** Where it stands: `at`, its floor and the land round it, and a place of its own frame on the map. */
export const groundOf = { at: AT, FLOOR, LEVEL, onMap: (x, z) => [AT[0] + x, AT[1] + z] };

/** The row of it on the map and in the search. */
export const place = {
  ...{ name: 'Starbucks', x: AT[0], z: AT[1], h: 6, reach: 14, kind: 'landmark' },
  desc: 'The coffee house by the traffic lights: a round hall under a tiled roof and a lantern, with a stove, a veranda and two gardens.',
};
