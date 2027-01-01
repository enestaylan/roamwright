/**
 * The single rooms of 75 and 76 behind their existing fronts. Each wing's windows follow the rooms along it.
 * @module
 */
import { residenceHouse } from 'roamwright/geometry/premises/residence-plan.js';
import * as south from '../../data/yurt-75.js';
import * as north from '../../data/yurt-76.js';
import { yurt75 as shell75, yurt76 as shell76 } from '../single.js';
import { BEDROOMS, LOOKS, residenceStyle } from './finishes.js';

const bedrooms = {
  ...BEDROOMS,
  most: 1,
  wood: 0xdac9ac,
  covers: [0xe9e8e4, 0xdcd8ce, 0x8c9bb0, 0xb9a48a, 0x6f8a78],
  more: { floor: { surface: 'veneer', colour: 0x7c443d, wear: 0.15 } },
};
const style = residenceStyle({ floor: 0xdad4ca, curtain: 0xf1ebd9, door: 0xe6dcc6, frame: 0x775a37, skirting: 0x3d2a22 });

function singles(shell, { FLOORS, STAIRS, WINDOWS }, seed) {
  const fronts = WINDOWS.map(({ near, at }) => ({ near, windows: { ...shell.front.windows, at } }));
  return residenceHouse(
    { ...shell, fronts: [...shell.fronts, ...fronts] },
    { floors: FLOORS, stairs: STAIRS, seed, bedrooms, looks: LOOKS, more: { style } },
  );
}

/** 75. Yurt with its common room and east wing. */
export const yurt75 = singles(shell75, south, 75);

/** 76. Yurt with its canteen and games room. */
export const yurt76 = singles(shell76, north, 76);
