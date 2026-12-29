/**
 * Who is in which room of the campus's houses, and when: rows for `peopleIndoors`, by the names of the files in `../buildings/`.
 * @module
 */
import { heldAt } from './hours.js';

const LECTURES = [0, 1, 2, 3, 5, 6, 7, 8],
  SEMINARS = [1, 2, 6, 7],
  OFFICES = [[8.2, 0], [8.8, 1], [17.2, 1], [18, 0]]; // prettier-ignore

/**
 * By house: the lectures of a weekday in term, the offices' hours, whoever waits on the seats of the hall and the corridors, and how many go along them.
 * @type {Object<string, object[]>}
 */
export const INDOORS_HERE = {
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

const MEALS = [[8, 0.05], [9, 0.2], [11.4, 0.35], [12.2, 1], [13.4, 1], [14.2, 0.35], [16.5, 0.3], [17.8, 0.85], [19.3, 0.75], [20.6, 0.1], [21, 0]], // prettier-ignore
  COFFEE = [[8.4, 0], [9.5, 0.7], [12, 0.8], [15, 1], [18, 0.6], [21, 0.4], [22, 0]], // prettier-ignore
  OPEN = [[7.6, 0], [7.7, 1], [20.8, 1], [20.9, 0]]; // prettier-ignore

/**
 * The houses that have people in them on the campus itself, for `createLatePeople`: what `peopleIndoors` reads (`rows`), how many there are at most and how far from the house's own place they are,
 * and who works there, `[x, z, yaw]` in the house's own frame: behind the counters, at a desk.
 */
export const HOUSES_WITH_PEOPLE = [
  {
    name: 'food-court',
    ...{ most: 125, middle: [26, 30], reach: 24 },
    rows: [
      { room: 'hall', does: 'eat', share: 0.92, minutes: [14, 40], hours: MEALS },
      { room: 'corner', does: 'eat', share: 0.8, minutes: [14, 40], hours: MEALS },
      { does: 'pass', many: 9 },
    ],
    staff: [
      { look: 'cook', spots: [[15.75, 20.6], [15.75, 23]] },
      { look: 'server', spots: [[15.75, 25.4], [15.75, 27.8]] },
      { look: 'server', spots: [[15.75, 30.2]] },
      { look: 'cook', spots: [[15.75, 34.4], [15.75, 36.2]] },
    ].map(post => ({ ...post, yaw: Math.PI / 2, hours: OPEN })),
  }, // prettier-ignore
  {
    name: 'marmara',
    ...{ most: 130, middle: [12, -24], reach: 40 },
    rows: [{ storey: 1, room: 'lowerHall', does: 'eat', share: 0.32, hours: MEALS }],
    staff: [
      { look: 'cook', spots: [[1.55, -26], [1.55, -28.4]] },
      { look: 'server', spots: [[1.55, -23.2]] },
      { look: 'server', spots: [[1.55, -22.2]] },
    ].map(post => ({ ...post, storey: 1, yaw: Math.PI / 2, hours: OPEN })),
  }, // prettier-ignore
  {
    name: 'saygun',
    ...{ most: 40, middle: [14, 5], reach: 14 },
    rows: [{ storey: 1, room: 'cafe', does: { drink: 5, chat: 4, type: 3, read: 2, phone: 2 }, share: 0.3, hours: COFFEE }],
    staff: [{ look: 'barista', storey: 1, spots: [[13.4, 14.8], [11.8, 15.1]], yaw: Math.PI, hours: OPEN }],
  }, // prettier-ignore
];
