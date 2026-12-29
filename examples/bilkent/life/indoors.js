/**
 * Who is in which room of the campus's houses, and when: rows for `peopleIndoors`, by the names of the files in `../buildings/`.
 * @module
 */
import { heldAt } from './hours.js';

const LECTURES = [0, 1, 2, 3, 5, 6, 7, 8],
  SEMINARS = [1, 2, 6, 7],
  OFFICES = [[8.2, 0], [8.8, 1], [17.2, 1], [18, 0]], // prettier-ignore
  LATE = [[8.4, 0], [9.5, 0.6], [12.4, 0.4], [14, 1], [17.5, 0.9], [20, 0.6], [23.5, 0.15], [24, 0]], // prettier-ignore
  COFFEE = [[8, 0], [9, 0.6], [10.4, 0.9], [12.5, 1], [15.5, 0.9], [18, 0.4], [20, 0]], // prettier-ignore
  OPEN = [[7.9, 0], [8, 1], [22.4, 1], [22.6, 0]], // prettier-ignore
  SHOPPING = [[8, 0], [8.4, 0.4], [12, 0.8], [13.2, 1], [15, 0.7], [17.6, 1], [19.5, 0.8], [22, 0.3], [22.5, 0]]; // prettier-ignore

// Who measures and builds: more is done with the hands at the bench than is written down.
const AT_BENCH = { write: 4, type: 4, read: 2, chat: 3, listen: 1 };
// A storey with two rooms to teach in on its north side and who goes along its corridors.
const teaching = (storey, many) => [
  { storey, room: 'northA', does: 'lecture', share: 0.75, hours: heldAt(LECTURES) },
  { storey, room: 'northB', does: 'lecture', share: 0.5, hours: heldAt(LECTURES.filter(n => n % 3)) },
  { storey, room: 'corridorNorth', does: 'wait', share: 0.6 },
  { storey, does: 'pass', many },
];

// Places `[x, z, yaw]` before a shelf from one end to the other, not quite in step.
const before = ([x0, z0], [x1, z1], many, yaw) =>
  Array.from({ length: many }, (_, i) => {
    const share = (i + 0.5 + 0.22 * Math.sin(i * 7.3 + x0)) / many;
    return [x0 + (x1 - x0) * share, z0 + (z1 - z0) * share, yaw + 0.16 * Math.sin(i * 5.1 + z0)];
  });

/**
 * By house: the lectures of a weekday in term, the offices' hours, whoever waits on the seats of the hall and the corridors, and how many go along them.
 * @type {Object<string, object[]>}
 */
export const INDOORS_HERE = {
  meteksan: [
    {
      ...{ room: 'hall', does: 'wait', share: 0.42, hours: SHOPPING },
      stands: [
        ...before([-13.9, -7.4], [-13.9, 10], 7, -Math.PI / 2),
        ...[-5, -2.6, -0.2, 2.2, 4.6, 7].flatMap((z, i) => before([-12.4, z + 0.82], [-7, z + 0.82], 2 + (i % 2), Math.PI)),
        ...before([-11.6, -6.85], [-7.2, -6.85], 3, Math.PI),
        ...before([-4.8, -6.55], [-1.6, -6.55], 3, Math.PI),
        ...before([-12.4, 11.15], [-8.4, 11.15], 2, 0),
        ...before([-8.2, 14.9], [-5.2, 14.9], 2, 0),
        ...[[-2.2, 11.4, Math.PI / 2], [-3.9, 12.8, Math.PI / 2]],
      ],
      aisles: [
        [[-1.6, -0.9], [-5.7, -0.9], [-5.7, -6.7], [-13.6, -6.7], [-13.6, 11], [-5.7, 11], [-5.7, -0.9]],
        ...[-3.8, -1.4, 1, 3.4, 5.8, 8.2].map(z => [[-13.6, z], [-5.7, z]]),
        ...[5.15, 7.25].map(z => [[-5.7, z], [-1.25, z]]),
        [[-1.25, 5.15], [-1.25, 11.2], [-1.9, 14], [-4.4, 14.6], [-5.7, 14.4], [-5.7, 11]],
        [[-5.7, 14.4], [-13.4, 14.4], [-13.6, 11]],
        // out by the one door and along the front to the café's own
        [[-1.25, 7], [1.55, 7], [1.55, 21.6], [-0.8, 21.6]],
      ],
    },
    // who sells
    { room: 'hall', does: 'wait', share: 1, busy: 30, minutes: [20, 60], hours: OPEN, stands: [[-3.05, 5.55, 0], [-3.05, 7.65, 0], [-10.6, -8.6, 0], [-7.8, -8.6, 0]] },
    { room: 'hall', does: 'wait', rest: 'talk', share: 0.75, minutes: [1, 3], hours: SHOPPING, stands: [[-3.6, 6.95, Math.PI], [-4.3, 7, 1.9], [-3.4, 9.05, Math.PI], [-4.4, 9.1, 1.7]] },
    { room: 'cafe', does: { drink: 5, chat: 5, type: 2, read: 2, phone: 2 }, share: 0.55, minutes: [8, 40], hours: SHOPPING },
    { room: 'office', does: 'work', many: 1, hours: OFFICES },
    { does: 'pass', many: 7 },
  ], // prettier-ignore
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
    { storey: 1, room: 'balcony', does: 'wait', share: 0.5 }, // from which one goes into the offices
    ...[1, 2, 3, 4, 5].map(n => ({ storey: 1, room: `office${n}`, does: 'study', many: 1, hours: OFFICES })),
  ], // prettier-ignore
  ee: [
    { storey: 0, room: 'conference', does: 'lecture', share: 0.6, hours: heldAt([1, 2, 6]) },
    ...['northA', 'northB', 'studentLab', 'robots', 'eastLab'].map((room, i) => ({ storey: 0, room, does: AT_BENCH, share: 0.7 - 0.1 * i, minutes: [20, 60], hours: i < 3 ? heldAt(LECTURES.filter(n => n % 3 !== i)) : LATE })),
    { storey: 0, room: 'eastHall', does: 'wait', share: 0.5 },
    { storey: 0, room: 'eastStair', does: 'wait', share: 0.5 }, // from which one goes into its laboratory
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
