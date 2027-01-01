/** Single rooms in the vaulted dormitory above the lower door of the crescent. @module */
import { residenceHouse } from 'roamwright/geometry/premises/residence-plan.js';
import { FLOORS, STAIRS } from '../../data/yurt-69.js';
import { yurt69 as shell } from '../superior.js';
import { BEDROOMS, LOOKS, residenceStyle } from './finishes.js';

const STYLE = residenceStyle({ floor: 0xdad4ca, curtain: 0xede5d1, door: 0xe6dcc6, frame: 0x775a37, skirting: 0x3d2a22 });
/** The pale birch and warm carpet are inferred from dorms/85 of its sister across the court. */
export const yurt69 = residenceHouse(shell, {
  floors: FLOORS,
  stairs: STAIRS,
  seed: 69,
  looks: LOOKS,
  more: { style: STYLE },
  bedrooms: { ...BEDROOMS, most: 1, wood: 0xd5b98c, more: { floor: { surface: 'felt', colour: 0xb79478, wear: 0.2 } } },
});
