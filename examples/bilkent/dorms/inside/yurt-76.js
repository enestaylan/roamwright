/**
 * The inside of 76. Yurt: its floors out of `../../data/yurt-76.js`, behind the walls it has had. The bars to either side of it are plans of their own and shut as yet.
 * @module
 */
import { residenceHouse } from 'roamwright/geometry/premises/residence-plan.js';
import { ENDS, FLOORS, STAIRS } from '../../data/yurt-76.js';
import { yurt76 as shell } from '../single.js';
import { BEDROOMS, LOOKS, residenceStyle } from './finishes.js';

const windows = ({ near, at }) => ({ near, windows: { ...shell.front.windows, at } });

/** 76. Yurt with its rooms, for `readBuilding`. */
export const yurt76 = residenceHouse(
  { ...shell, fronts: [...shell.fronts, ...ENDS.map(windows)] },
  {
    floors: FLOORS,
    stairs: STAIRS,
    seed: 76,
    bedrooms: { ...BEDROOMS, most: 1, wood: 0xdac9ac, covers: [0xe9e8e4, 0xdcd8ce, 0x8c9bb0, 0xb9a48a, 0x6f8a78], more: { floor: { surface: 'veneer', colour: 0x7c443d, wear: 0.15 } } },
    looks: LOOKS,
    more: { style: residenceStyle({ floor: 0xdad4ca, curtain: 0xf1ebd9, door: 0xe6dcc6, frame: 0x775a37, skirting: 0x3d2a22 }) },
  },
); // prettier-ignore
