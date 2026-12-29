/**
 * What of the campus's ground is worked out once and written down, for it takes seconds and never changes by itself: `node scripts/write-worked.mjs examples/bilkent` writes `data/worked.js`
 * anew, whenever a road, a car park or a door of the houses has changed. A test says when that was forgotten.
 * @module
 */
import { packLines } from 'roamwright/math/plane/packed-lines.js';
import { laidPlans } from './buildings.js';
import { askedOfWays } from './ground.js';
import { gradeCampus } from './levels.js';
import { workKerbs } from './outskirts.js';
import { workBays } from './roads.js';

/** Each by its name: what is written. In this order, for the later ones read the ones before. */
export const WORKED = {
  /** The one kerb round all roads and car parks, `[x, z]`. */
  KERBS: () => packLines(workKerbs()),
  /** Which bays of each car park have room, a figure for each. */
  BAYS_FIT: () => workBays(),
  /** The roads as they are levelled, `[x, y, z]`. */
  STREETS: () => packLines(gradeCampus({ ...askedOfWays(laidPlans).asked, isAnew: true }).levelled),
};
