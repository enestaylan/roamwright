/**
 * Who is in which room of the campus's houses, and when: rows for `peopleIndoors`, by the names of the files in `../buildings/`.
 * @module
 */
import { heldAt } from './hours.js';
import { SOUTH_INDOORS } from './indoors-south.js';

const LECTURES = [0, 1, 2, 3, 5, 6, 7, 8],
  SEMINARS = [1, 2, 6, 7],
  OFFICES = [[8.2, 0], [8.8, 1], [17.2, 1], [18, 0]]; // prettier-ignore

/**
 * By house: the lectures of a weekday in term, the offices' hours, whoever waits on the seats of the hall and the corridors, and how many go along them.
 * @type {Object<string, object[]>}
 */
export const INDOORS_HERE = {
  ...SOUTH_INDOORS,
  sa: [
    { room: 'Z18', does: 'lecture', share: 0.75, hours: heldAt(LECTURES) },
    { room: 'Z19', does: 'lecture', share: 0.5, hours: heldAt(LECTURES.filter(n => n % 3)) },
    { room: 'Z01', does: 'lecture', share: 0.6, hours: heldAt(LECTURES.filter(n => n % 2)) },
    { room: 'Z03', does: 'meet', share: 0.8, hours: heldAt(SEMINARS) },
    { room: 'porter', does: 'work', many: 1, seats: ['swivelChair'], hours: OFFICES },
    { room: 'studentAffairs', does: 'work', many: 2, hours: OFFICES },
    { room: 'hall', does: 'wait', share: 0.8, hours: [[8, 0], [8.5, 1], [19, 0.7], [22, 0]] }, // prettier-ignore
    { room: 'corridorSouth', does: 'wait', share: 0.8 },
    { room: 'corridorNorth', does: 'wait', share: 0.8 },
    { does: 'pass', many: 30 },
  ],
};
