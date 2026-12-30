/**
 * The dormitories behind the lower campus, 69 to 78, 81 and 82, with their canteen and sports hall: the plan of each, shut as yet but for what stands before its doors.
 * @module
 */
import { approach } from '../approach.js';
import { yurt77, yurt78 } from './large.js';
import { joint, yurt81, yurt82 } from './new.js';
import { rowHouses } from './row.js';
import { poolHouse, sportsHall } from './sports-hall.js';
import { bars, yurt75, yurt76 } from './single.js';
import { canteen, yurt69, yurt70 } from './superior.js';

/** All of them, as `readBuilding` takes them, with what is round each as `around`. */
export const DORMITORIES = [
  yurt69,
  yurt70,
  canteen,
  ...rowHouses,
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
].map(plan => ({ ...plan, around: approach(plan.around) }));
