/** What is heard in the coffee house: talk that grows with its guests, cups, and the steam of the machine. @module */
import { shareAt } from 'roamwright/motion/towns/place-hours.js';
import { createHouseSounds } from 'roamwright/runtime/sound/house-sounds.js';
import { GUESTS } from '../data/coffee-house.js';
import { BEHIND } from './inside.js';
import { outsideTables } from './outside.js';
import { groundOf } from './place.js';
import { OUTLINE } from './shape.js';

const { onMap, FLOOR } = groundOf,
  spot = ([x, z], y = 0.8) => {
    const [mx, mz] = onMap(x, z);
    return [mx, FLOOR + y, mz];
  },
  tables = [[-3, 2.6], [2.8, 3], [4.4, -1], [7, 2.6], [0.4, -4.6]]; // prettier-ignore

/** Its sounds, for whoever has these ears (a camera's position): `play` a few times a second, `isWithin` for the floor under a foot. */
export const soundsOfHouse = ears =>
  createHouseSounds({
    ...{ outline: OUTLINE.map(([x, z]) => onMap(x, z)), floor: FLOOR, ears, talk: hour => shareAt(GUESTS, hour) },
    rows: [
      { voice: 'steam', at: spot(BEHIND[1].spots[0], 1.2), every: [14, 45], heard: 22, hours: [7.5, 23.5], with: random => ({ long: 3 + 4 * random() }) }, // prettier-ignore
      { voice: 'glass', at: tables.map(at => spot(at)), every: [2, 9], heard: 24, hours: [8, 23.5] },
      { voice: 'glass', at: outsideTables.map(({ x, z, y }) => spot([x, z], y + 0.75)), every: [5, 18], heard: 20, hours: [8.5, 23], isOutside: true }, // prettier-ignore
    ],
  });
