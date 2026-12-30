/**
 * Those who are shown the campus: a student with a small group, at the statue of the founder and at the fountain of the faculties of science, from the morning to the afternoon.
 * @module
 */
import { createGuidedGroup } from 'roamwright/motion/towns/guided-group.js';
import { openGround } from './outdoors.js';

const WITHIN = [-60, 4, 16, 150]; // the ground between its stops, `[x0, z0, x1, z1]`

const TOUR = {
  stops: [
    { x: -39.25, z: 25.5, yaw: 4.45 }, // west of the bench, the crossing clear to the north
    { x: -34, z: 128.1, yaw: 2.62 }, // the fountain
  ],
  ...{ guide: 'steward', count: 7, hours: [[9.4, 0], [9.5, 1], [16.4, 1], [16.5, 0]], seed: 4 },
}; // prettier-ignore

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
