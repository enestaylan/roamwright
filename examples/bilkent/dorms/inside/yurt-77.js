/**
 * The inside of 77. Yurt: its floors out of `../../data/yurt-77.js`, behind the walls it has had.
 * @module
 */
import { residenceHouse } from 'roamwright/geometry/premises/residence-plan.js';
import { FLOOR, STAIRS } from '../../data/yurt-77.js';
import { yurt77 as shell } from '../large.js';
import { BEDROOMS, LOOKS, residenceStyle } from './finishes.js';

/** 77. Yurt with its rooms, for `readBuilding`. */
export const yurt77 = residenceHouse(shell, {
  floors: [FLOOR, FLOOR, FLOOR, FLOOR, FLOOR],
  stairs: STAIRS,
  seed: 77,
  bedrooms: { ...BEDROOMS, wood: 0xd4c9b6, more: { floor: { surface: 'veneer', colour: 0xb08a62, wear: 0.15 } } },
  looks: LOOKS,
  more: { style: residenceStyle({ floor: 0xcfc6b6, curtain: 0xd9cdb4, door: 0xe4d9c0, frame: 0x775a37, skirting: 0x5a4034 }) },
});
