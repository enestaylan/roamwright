/**
 * Those who are shown the campus: a student with a small group, at the statue of the founder and at the fountain of the faculties of science, from the morning to the afternoon.
 * @module
 */
import { createGuidedGroup } from 'roamwright/motion/towns/guided-group.js';
import { openGround } from './outdoors.js';
import { TOUR } from './tour-stops.js';

const WITHIN = [-60, 4, 16, 150]; // the ground between its stops, `[x0, z0, x1, z1]`

/**
 * @param {object} o
 * @param {number} o.hour The hour the page begins at.
 * @param {(x: number, z: number) => number} o.landAt @param {object[]} o.flights @param {object[]} o.standing As for `campusOutdoors`.
 * @param {object | null} o.free The opening view kept clear by the world.
 * @param {object[]} [o.traffic] All who are about out of doors, for the group to go round.
 * @returns {object} One of the movers of a world's people, drawn up to 160 m past them.
 */
export const campusTour = ({ hour, landAt, flights, standing, free, traffic }) => ({
  ...createGuidedGroup({ ...TOUR, ...openGround(WITHIN, landAt, flights, standing), hour, free, traffic }),
  seen: 160,
});
