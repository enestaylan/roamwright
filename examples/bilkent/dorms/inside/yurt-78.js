/**
 * The inside of 78. Yurt: its floors out of `../../data/yurt-78.js`, behind the walls it has had.
 * @module
 */
import { residenceHouse } from 'roamwright/geometry/premises/residence-plan.js';
import { FLOOR, STAIRS } from '../../data/yurt-78.js';
import { yurt78 as shell } from '../large.js';
import { BEDROOMS, KITCHEN, LOOKS, residenceStyle } from './finishes.js';

const SALMON = 0xe5bfab; // the small tiles over its worktops

/** 78. Yurt with its rooms, for `readBuilding`. */
export const yurt78 = residenceHouse(shell, {
  floors: [FLOOR, FLOOR, FLOOR, FLOOR, FLOOR],
  stairs: STAIRS,
  seed: 78,
  bedrooms: { ...BEDROOMS, wood: 0xd4c9b6 },
  looks: { ...LOOKS, sharedKitchen: { ...KITCHEN, wall: { ...KITCHEN.wall, dado: { ...KITCHEN.wall.dado, colour: SALMON } } } },
  more: { style: residenceStyle({ floor: 0xcfc6b6, curtain: 0xbf747f, door: 0xe4d9c0, frame: 0x775a37, skirting: 0x5a4034 }) },
});
