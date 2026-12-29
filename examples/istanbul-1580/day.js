/** The day of the quarter about the tower: its stalls, its fountains, and the mosque when it calls. */
import { quarterDay } from 'roamwright/motion/towns/quarter-day.js';
import { LANES, MEETINGS, QUEUES, seed, SQUARES } from './place.js';
import { fromTower, PLOTS } from './plots.js';

/** Who lives within a hundred metres of the tower, for `movers` of the world's people. @param {{ groundAt: Function, free?: object }} world Its ground, and what it keeps free as it opens. @returns {object[]} */
export const peopleOfTheDay = ({ groundAt, free }) =>
  quarterDay({ lanes: [...LANES, ...SQUARES], plots: PLOTS, within: (x, z) => fromTower(x, z) < 105, meetings: MEETINGS, queues: QUEUES, groundAt, count: 96, seed, free }); // prettier-ignore
