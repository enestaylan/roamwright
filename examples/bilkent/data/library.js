/**
 * Main library floors from the university cutaways, lowest first. Unmarked service and office rooms follow their neighbours.
 * @module
 */

import { HOUSES } from './houses.js';

/** Block A, the west drum, shares levels and finishes with its body on the map. */
export const libraryA = HOUSES.find(house => house.file === 'library-a');
/** Block B, the east wing, stands a metre higher on the slope. */
export const libraryB = HOUSES.find(house => house.file === 'library-b');

/** The main door and the crossing line up over one another. */
export const crossing = {
  from: [-1.8, 2.1],
  to: [3.65, 2.1],
  wide: 3.1,
  high: 1.62,
  dado: 0.72,
  y: libraryA.storeys[libraryA.cellars],
  surface: 'granite',
  colour: 0xccc2b5,
  frame: 0xe4e3df,
  vault: { rise: 1.45, every: 1.45, rib: 0.075, bars: 4 },
};

/** The drum wall and the reference aisle share this centre in Block A. */
export const DRUM_CENTRE = [-7, 1.9];

/** Block A. Each side lists the room by the stacks, its use and the use of its neighbour towards the stair. */
export const DRUM_FLOORS = [
  { hall: 'repositories', north: ['bindery', 'store', 'plant'], south: ['stores', 'store', 'store'] },
  { hall: 'gallery', north: ['archive', 'store', 'office'], south: ['collection', 'readingRoom', 'office'] },
  { hall: 'reference', north: ['orientation', 'seminarRoom', 'office'], south: ['coffee', 'cafe', 'office'] },
  { hall: 'studyHall', north: ['librarian', 'office', 'office'], south: ['periodicals', 'readingRoom', 'office'] },
  { hall: 'stacks', north: ['silent', 'readingRoom', 'office'], south: ['journals', 'readingRoom', 'office'] },
];

/** Block B. Two reading halls and a smaller room on the west of the foyer, beside the stair. */
export const EAST_FLOORS = [
  { north: 'early', south: 'reserve', west: 'office', use: 'store' },
  { north: 'general', south: 'studyHall', west: 'office', use: 'office' },
  { north: 'art', south: 'artStudy', west: 'copyShop', use: 'office' },
  { north: 'humanities', south: 'multimedia', west: 'mediaCafe', use: 'cafe' },
];

/** The two rows of multimedia study rooms. Only the last door in each row opens on the short aisle. */
export const STUDY_ROWS = {
  north: { first: 1, many: 6, aisle: 'northAisle' },
  south: { first: 7, many: 7, aisle: 'southAisle' },
};
