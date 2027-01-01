/**
 * The dormitories behind the lower campus, 50 to 61, 69 to 78, 81 and 82, with their canteen and sports hall: the plan of each. 69, the canteen and 71 to 78 are open. The other houses are shut.
 * @module
 */
import { withApproach } from '../approach.js';
import { canteen } from './inside/sofa.js';
import { yurt69 } from './inside/yurt-69.js';
import { yurt75, yurt76 } from './inside/singles.js';
import { yurt77 } from './inside/yurt-77.js';
import { yurt78 } from './inside/yurt-78.js';
import { joint, yurt81, yurt82 } from './new.js';
import { avenuePair, splitPairs } from './pairs.js';
import { stepped } from './inside/stepped.js';
import { poolHouse, sportsHall } from './sports-hall.js';
import { bars } from './single.js';
import { yurt70 } from './superior.js';

/** All of them, as `readBuilding` takes them, with what is round each as `around`. */
export const DORMITORIES = [
  yurt69,
  yurt70,
  canteen,
  ...stepped,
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

/** The open dormitories. Each has its own walk to its front steps in `life.js`. */
export const WALKED_INTO = new Set([
  canteen.name,
  yurt69.name,
  ...stepped.map(house => house.name),
  yurt75.name,
  yurt76.name,
  yurt77.name,
  yurt78.name,
]);

/** Those whose doors are shut. */
export const SHUT_DORMITORIES = DORMITORIES.filter(({ name }) => !WALKED_INTO.has(name));
