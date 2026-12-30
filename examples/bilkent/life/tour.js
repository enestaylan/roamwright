/**
 * Those who are shown the campus: a student with a small group, at the statue of the founder and at the fountain of the faculties of science, from the morning to the afternoon.
 * @module
 */
import { createGuidedGroup } from 'roamwright/motion/towns/guided-group.js';
import { openGround } from './outdoors.js';
import { TOUR } from './tour-stops.js';

const WITHIN = [-60, 4, 16, 150]; // the ground between its stops, `[x0, z0, x1, z1]`

/**
 * @param {number} hour The hour the page begins at.
 * @param {(x: number, z: number) => number} landAt @param {object[]} flights @param {object[]} standing As for `campusOutdoors`.
 * @param {?object} free The ground before the opening view, kept free for its first half minute (kept-free.js).
 * @returns {object} One of the movers of a world's people, drawn up to 160 m past them.
 */
export const campusTour = (hour, landAt, flights, standing, free) => ({
  ...createGuidedGroup({ ...TOUR, ...openGround(WITHIN, landAt, flights, standing), hour, free }),
  seen: 160,
});
