/**
 * Who is in which room of the campus's houses, and when: rows for `peopleIndoors`, by the names of the files in `../buildings/`.
 * @module
 */
import { heldAt } from './hours.js';
import { SOUTH_INDOORS } from './indoors-south.js';

const LECTURES = [0, 1, 2, 3, 5, 6, 7, 8],
  SEMINARS = [1, 2, 6, 7],
  OFFICES = [[8.2, 0], [8.8, 1], [17.2, 1], [18, 0]], // prettier-ignore
  LATE = [[8.4, 0], [9.5, 0.6], [12.4, 0.4], [14, 1], [17.5, 0.9], [20, 0.6], [23.5, 0.15], [24, 0]], // prettier-ignore
  COFFEE = [[8, 0], [9, 0.6], [10.4, 0.9], [12.5, 1], [15.5, 0.9], [18, 0.4], [20, 0]]; // prettier-ignore

// Who measures and builds: more is done with the hands at the bench than is written down.
const AT_BENCH = { write: 4, type: 4, read: 2, chat: 3, listen: 1 };
// A storey with two rooms to teach in on its north side and who goes along its corridors.
const teaching = (storey, many) => [
  { storey, room: 'northA', does: 'lecture', share: 0.75, hours: heldAt(LECTURES) },
  { storey, room: 'northB', does: 'lecture', share: 0.5, hours: heldAt(LECTURES.filter(n => n % 3)) },
  { storey, room: 'corridorNorth', does: 'wait', share: 0.6 },
  { storey, does: 'pass', many },
];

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
  // its storeys from the lowest: one comes in on the third
  eb: [
    { storey: 0, room: 'mithatCoruh', does: 'lecture', share: 0.55, hours: heldAt([1, 2, 6]) },
    { storey: 0, room: 'foyer', does: 'wait', share: 0.4 },
    { storey: 0, room: 'studio', does: AT_BENCH, share: 0.5, minutes: [20, 60], hours: LATE },
    { storey: 0, room: 'seminar', does: 'meet', share: 0.7, hours: heldAt(SEMINARS) },
    { storey: 1, room: 'research', does: 'study', share: 0.6, hours: LATE },
    { storey: 0, room: 'entrance', does: { read: 3, phone: 3, chat: 4, type: 2 }, share: 0.5 },
    ...[0, 1].flatMap(storey => [
      ...['room1', 'room2', 'room3', 'room4'].map((room, i) => ({ storey, room, does: 'lecture', share: 0.75 - 0.1 * i, hours: heldAt(LECTURES.filter(n => (n + storey) % 4 !== i)) })),
      { storey, room: storey ? 'room6' : 'room5', does: AT_BENCH, share: 0.6, minutes: [20, 60], hours: heldAt(LECTURES.filter(n => n % 3)) },
      { storey, room: storey ? 'room5' : 'room6', does: 'study', share: 0.6, hours: LATE },
      { storey, room: 'aisle', does: 'wait', share: 0.6 },
      { storey, does: 'pass', many: storey ? 12 : 16 },
    ]),
    { storey: 1, room: 'reading', does: 'study', share: 0.6, hours: LATE },
    { storey: 1, room: 'landing', does: 'wait', share: 0.5 },
    ...[1, 2, 3, 4, 5].map(n => ({ storey: 1, room: `office${n}`, does: 'study', many: 1, hours: OFFICES })),
  ], // prettier-ignore
  ee: [
    { storey: 0, room: 'conference', does: 'lecture', share: 0.6, hours: heldAt([1, 2, 6]) },
    ...['northA', 'northB', 'studentLab', 'robots', 'eastLab'].map((room, i) => ({ storey: 0, room, does: AT_BENCH, share: 0.7 - 0.1 * i, minutes: [20, 60], hours: i < 3 ? heldAt(LECTURES.filter(n => n % 3 !== i)) : LATE })),
    { storey: 0, room: 'eastHall', does: 'wait', share: 0.5 },
    { storey: 0, does: 'pass', many: 10 },
    { storey: 1, room: 'cafe', does: { drink: 5, chat: 5, type: 2, read: 2, phone: 2 }, share: 0.6, minutes: [8, 40], hours: COFFEE },
    { storey: 1, room: 'court', does: { drink: 4, chat: 5, read: 2, phone: 2 }, share: 0.5, minutes: [8, 40], hours: COFFEE },
    { storey: 1, room: 'studyHall', does: 'study', share: 0.65, hours: LATE },
    { storey: 1, room: 'computers', does: 'study', share: 0.6, hours: LATE },
    ...teaching(1, 14),
    ...teaching(2, 16),
    { storey: 2, room: 'entrance', does: 'work', many: 1, seats: ['swivelChair'], hours: OFFICES },
    { storey: 2, room: 'entrance', does: 'wait', share: 0.6, seats: ['tubChair', 'beamSeats'] },
    { storey: 2, room: 'southRoom', does: 'meet', share: 0.7, hours: heldAt(SEMINARS) },
    ...teaching(3, 10),
    { storey: 3, room: 'westMiddle', does: 'study', share: 0.5, hours: LATE },
    { storey: 3, room: 'lab', does: AT_BENCH, share: 0.5, minutes: [20, 60], hours: LATE },
    { storey: 3, room: 'loft', does: 'wait', share: 0.6 },
    ...teaching(4, 6),
    { storey: 4, room: 'southRoom', does: 'meet', share: 0.7, hours: heldAt(SEMINARS.slice(1)) },
  ], // prettier-ignore
};

const MEALS = [[8, 0.05], [9, 0.2], [11.4, 0.35], [12.2, 1], [13.4, 1], [14.2, 0.35], [16.5, 0.3], [17.8, 0.85], [19.3, 0.75], [20.6, 0.1], [21, 0]], // prettier-ignore
  COFFEE_TILL_LATE = [[8.4, 0], [9.5, 0.7], [12, 0.8], [15, 1], [18, 0.6], [21, 0.4], [22, 0]], // prettier-ignore
  OPEN = [[7.6, 0], [7.7, 1], [20.8, 1], [20.9, 0]]; // prettier-ignore

// Of a house on the south those on the storeys one comes in on: with all its storeys the campus would have as many people indoors as out of doors.
const comeInto = (name, { on = 0, ...house }) => ({
  ...{ name, ...house },
  rows: SOUTH_INDOORS[name].filter(({ storey = 0, game }) => !game && [on].flat().includes(storey)),
  games: SOUTH_INDOORS[name].flatMap(({ game }) => game ?? []),
});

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
    rows: [{ storey: 1, room: 'cafe', does: { drink: 5, chat: 4, type: 3, read: 2, phone: 2 }, share: 0.3, hours: COFFEE_TILL_LATE }],
    staff: [{ look: 'barista', storey: 1, spots: [[13.4, 14.8], [11.8, 15.1]], yaw: Math.PI, hours: OPEN }],
  }, // prettier-ignore
  comeInto('ff', { on: [0, 1], most: 230, middle: [13, 26], reach: 45 }),
  comeInto('fc', { most: 90, middle: [32, -35], reach: 30 }),
  comeInto('fb', { most: 100, middle: [54, -7], reach: 29 }),
  comeInto('fa', { most: 80, middle: [77, 20], reach: 33 }),
  comeInto('fd', { most: 55, middle: [25, 32], reach: 35 }),
  comeInto('v', { most: 170, middle: [20, 10], reach: 23 }),
  comeInto('sports-hall', { on: [0, 1], most: 75, dressed: { sport: 18 }, middle: [22, 21], reach: 30 }),
];
