/**
 * The dormitories behind the lower campus, 50 to 61, 69 to 78, 81 and 82, with their canteen and sports hall: the plan of each. 76 and 78 are walked into; the others are shut as yet but for
 * what stands before their doors.
 * @module
 */
import { withApproach } from '../approach.js';
import { yurt76 } from './inside/yurt-76.js';
import { yurt78 } from './inside/yurt-78.js';
import { yurt77 } from './large.js';
import { joint, yurt81, yurt82 } from './new.js';
import { avenuePair, splitPairs } from './pairs.js';
import { rowHouses } from './row.js';
import { poolHouse, sportsHall } from './sports-hall.js';
import { bars, yurt75 } from './single.js';
import { canteen, yurt69, yurt70 } from './superior.js';

/** All of them, as `readBuilding` takes them, with what is round each as `around`. */
export const DORMITORIES = [
  yurt69,
  yurt70,
  canteen,
  ...rowHouses,
  ...avenuePair,
  ...splitPairs,
  yurt75,
  yurt76,
  ...bars,
  yurt77,
  yurt78,
  yurt81,
  yurt82,
  joint,
  sportsHall,
  poolHouse,
].map(withApproach);

const WALKED_INTO = new Set([yurt76.name, yurt78.name]); // files of `../buildings/`

/** Those whose doors are shut. */
export const SHUT_DORMITORIES = DORMITORIES.filter(({ name }) => !WALKED_INTO.has(name));
