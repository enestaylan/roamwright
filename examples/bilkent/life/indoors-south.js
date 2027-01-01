/**
 * Who is in which room of the houses on the south of the campus, and when: rows for `peopleIndoors`, by the names of the files in `../buildings/`.
 * @module
 */

import { TEACHERS } from 'roamwright/geometry/people/looks-staff.js';
import { lessonHours } from 'roamwright/motion/towns/place-hours.js';
import { WAITING } from './hours.js';

// Fifty-minute classes start at half past the hour. The fifth period is lunch.
const heldAt = periods => lessonHours({ first: 8.5, long: 5 / 6, gap: 1 / 6, count: 9, periods });

const taughtBy = who => ({ does: 'lecture', teacher: TEACHERS[who], minutes: [70, 160] });

const NORTH = Math.PI, // which way somebody looks
  WEST = -Math.PI / 2;

/** Open from one hour to another, people coming and going by little and little. */
const open = (from, to, share = 1) => [[from, 0], [from + 0.3, share], [to - 0.4, share], [to, 0]]; // prettier-ignore

/** A studio class before noon and one after it, with a few who stay between. */
const CLASS = [[9.4, 0], [9.7, 1], [12.4, 1], [12.6, 0.25], [13.5, 0.3], [13.75, 1], [17.4, 1], [17.6, 0.3], [21, 0.2], [22, 0]], // prettier-ignore
  /** A night before a jury: some all day, more the later it is. */
  JURY = [[9.4, 0], [9.8, 0.5], [13, 0.4], [15, 0.8], [18, 1], [23.5, 0.8], [24, 0.6]], // prettier-ignore
  /** A coffee house: most in the afternoon. */
  COFFEE = [[8, 0], [8.4, 0.5], [10.4, 0.7], [11.8, 1], [13.8, 0.8], [15.5, 1], [18, 0.7], [20.6, 0.4], [21, 0]], // prettier-ignore
  /** A canteen. */
  MEALS = [[7.6, 0], [8.3, 0.16], [9, 0.12], [11.3, 0.2], [12, 1], [13.4, 1], [14.2, 0.25], [17.2, 0.2], [18, 0.7], [19.4, 0.7], [20.2, 0.2], [22, 0]], // prettier-ignore
  QUEUES = [[8.4, 0], [8.6, 1], [20, 1], [20.6, 0]]; // prettier-ignore

const betweenClasses = (storey, room, many) => ({
    storey,
    room,
    does: { chat: 4, read: 2, phone: 3 },
    seats: ['paddedBench'],
    many,
    minutes: [5, 24],
    hours: open(8.3, 20.5),
  }),
  SHOP = open(8.2, 21),
  studio = (storey, room, share, hours = CLASS) => ({ storey, room, does: 'draw', seats: ['highStool'], share, hours });

/**
 * Who is in the other rooms of these houses, by their use: a class, a few who work on after it, or nobody.
 * @type {Object<string, object[]>}
 */
export const USUALLY = {
  office: [{ does: 'work', many: 1, seats: ['swivelChair'], hours: open(8.5, 17.6) }, { does: 'meet', many: 2, hours: open(9.5, 16.5) }, null], // prettier-ignore
  seminarRoom: [{ does: 'meet', share: 0.6, hours: CLASS }, { does: 'study', many: 3, hours: open(10, 21) }, null],
  computerRoom: [
    { does: 'work', share: 0.6, hours: CLASS },
    { does: 'work', share: 0.3, hours: JURY },
  ],
  drawingStudio: [{ does: 'draw', seats: ['highStool'], share: 0.6, hours: CLASS }, { does: 'draw', seats: ['highStool'], share: 0.25, hours: JURY }, { does: 'draw', seats: ['highStool'], many: 3, hours: JURY }], // prettier-ignore
  paintingStudio: [
    { does: 'paint', share: 0.6, hours: CLASS },
    { does: 'paint', share: 0.25, hours: JURY },
  ],
  sculptureStudio: [{ does: 'make', share: 0.6, hours: CLASS }],
  modelShop: [{ does: 'make', share: 0.6, hours: JURY }],
  workshop: [{ does: 'make', share: 0.5, hours: CLASS }],
  printShop: [{ does: 'make', share: 0.7, hours: CLASS }],
  textileStudio: [{ does: 'make', share: 0.8, hours: CLASS }],
  pottery: [{ does: 'make', seats: ['workBench'], share: 0.5, hours: CLASS }],
  photoStudio: [{ does: 'make', many: 3, hours: CLASS }],
  darkroom: [{ does: 'make', many: 3, hours: CLASS }],
  gallery: [{ does: 'look', share: 0.3, hours: open(10, 18) }],
};

/**
 * By house, and in a list of lists where a file holds two: classes at their tables and easels, coffee houses and canteens with their queues, exhibitions, games, whoever waits.
 * @type {Object<string, object[] | object[][]>}
 */
export const SOUTH_INDOORS = {
  ff: [
    betweenClasses(0, 'corridorEast', 2),
    betweenClasses(1, 'corridorEast', 3),
    betweenClasses(1, 'crossing', 2),
    betweenClasses(2, 'corridorSouth', 2),
    betweenClasses(3, 'corridorEast', 1),
    { storey: 1, room: 'hall', does: 'work', many: 1, seats: ['swivelChair'], hours: open(8, 23) },
    { storey: 1, room: 'hall', does: 'wait', seats: ['paddedBench'], share: 0.7, hours: open(8, 22) },
    betweenClasses(1, 'corridorSouth', 2),
    {
      storey: 1,
      room: 'cafe',
      does: { chat: 4, phone: 2, read: 1, type: 2, eat: 2 },
      minutes: [12, 50],
      seats: ['tubChair'],
      share: 0.7,
      hours: COFFEE,
    },
    { storey: 1, room: 'cafe', does: 'doze', seats: ['tubChair'], hours: open(13, 19) },
    { storey: 1, room: 'cafe', line: [[13.9, 12.35], [14.1, 16.4]], serves: 25, many: 5, hours: QUEUES }, // prettier-ignore
    { storey: 1, room: 'cafe', does: 'make', spots: [[13.9, 10.45, 0, 0.5]], many: 1, hours: open(8, 20.6), busy: 20, minutes: [90, 240] },
    { storey: 1, room: 'north1', does: 'look', share: 0.45, hours: open(10, 18) },
    // The project jury faces the screens. The second drawing group comes after lunch.
    {
      storey: 1,
      room: 'film',
      ...taughtBy(3),
      seats: ['shellChair'],
      share: 0.8,
      hours: open(9, 12.5),
    },
    studio(1, 'studio1', 0.8, open(13.5, 18)),
    studio(1, 'north3', 0.6, open(8.5, 12.5)),
    { storey: 1, does: 'pass', many: 14, hours: WAITING },
    { room: 'north2', does: 'work', hours: open(10, 17), seats: ['swivelChair'], many: 2 },
    // Two cameras, one performer and a crew at the sound and editing desks.
    {
      room: 'north1',
      does: 'look',
      minutes: [20, 50],
      spots: [
        [3.04, -0.92, 2.56],
        [8.38, 0.6, -2.98],
      ],
      many: 2,
      hours: open(8.5, 12.5),
    },
    { room: 'north1', does: 'make', spots: [[7.21, -7.13, 0]], many: 1, hours: open(8.5, 12.5) },
    { room: 'north1', does: 'work', seats: ['swivelChair'], many: 3, hours: open(8.5, 12.5) },
    { room: 'studio1', does: { listen: 1 }, seats: ['tabletChair'], share: 0.46, hours: open(13.5, 18) },
    { room: 'studio1', does: 'work', seats: ['swivelChair'], many: 2, hours: open(13.5, 18) },
    { room: 'studio3', does: 'make', seats: ['workBench'], many: 2, hours: open(8.5, 12.5) },
    { room: 'east1', does: 'make', share: 0.7, hours: CLASS },
    // Three of six classrooms and one or two of the three auditoria have a lecture in each period.
    { room: 'north3', ...taughtBy(0), share: 0.57, hours: heldAt([0, 1, 5, 7]) },
    { room: 'film', ...taughtBy(1), share: 0.64, hours: heldAt([2, 3, 6, 8]) },
    { room: 'south2', ...taughtBy(2), share: 0.7, hours: heldAt([0, 2, 5, 6]) },
    { does: 'pass', many: 10, hours: WAITING },
    studio(2, 'north1', 0.6, open(8.5, 12.5)),
    studio(2, 'north3', 0.75, open(13.5, 18)),
    studio(2, 'studio1', 0.7, open(8.5, 12.5)),
    studio(2, 'studio2', 0.75, [[13.4, 0], [13.7, 1], [17.5, 1], [19, 0.55], [23.5, 0.35], [24, 0]]), // prettier-ignore
    { storey: 2, room: 'studio2', does: 'doze', seats: ['highStool'], many: 2, hours: open(19, 23.5) },
    { storey: 2, room: 'studio3', ...taughtBy(0), share: 0.67, hours: heldAt([0, 1, 6, 7]) },
    { storey: 2, room: 'east1', ...taughtBy(1), share: 0.8, hours: heldAt([2, 3, 5, 8]) },
    { storey: 2, room: 'film', ...taughtBy(2), share: 0.7, hours: heldAt([1, 3, 5, 6]) },
    { storey: 2, room: 'east2', ...taughtBy(3), share: 0.72, hours: heldAt([0, 2, 7, 8]) },
    { storey: 2, does: 'pass', many: 8, hours: WAITING },
    { storey: 3, room: 'cafe', does: 'meet', share: 0.5, hours: open(9, 12) },
    { storey: 3, room: 'south1', does: 'meet', share: 0.6, hours: open(14, 17) },
    { storey: 3, room: 'north1', does: 'paint', share: 0.6, hours: open(13.5, 19) },
    { storey: 3, room: 'studio1', does: 'work', share: 0.68, hours: heldAt([0, 2, 5, 7]) },
    { storey: 3, room: 'studio2', does: 'work', share: 0.75, hours: heldAt([1, 3, 6, 8]) },
    { storey: 3, room: 'studio3', does: 'work', share: 0.58, hours: heldAt([2, 3, 5, 6]) },
    { storey: 3, room: 'east1', does: 'work', share: 0.65, hours: heldAt([0, 1, 7, 8]) },
    { storey: 3, room: 'film', does: 'work', share: 0.74, hours: heldAt([1, 3, 7, 8]) },
    { storey: 3, room: 'east2', ...taughtBy(0), share: 0.76, hours: heldAt([1, 2, 6, 7]) },
    { storey: 3, room: 'east3', ...taughtBy(1), share: 0.64, hours: heldAt([0, 3, 5, 8]) },
    { storey: 3, does: 'pass', many: 6, hours: WAITING },
  ],
  fc: [
    {
      room: 'large',
      does: { chat: 4, phone: 2, read: 1, type: 2, eat: 2 },
      minutes: [12, 50],
      seats: ['tubChair'],
      share: 0.65,
      hours: COFFEE,
    },
    { room: 'large', does: 'doze', seats: ['tubChair'], hours: open(12, 20) },
    { room: 'large', line: [[35.95, -25.3], [32, -25.3]], serves: 22, many: 6, hours: QUEUES }, // prettier-ignore
    { room: 'large', does: 'make', spots: [[37.8, -25.3, WEST], [37.8, -28, WEST]], many: 2, hours: open(8, 20.8), busy: 20, minutes: [90, 240] }, // prettier-ignore
    { room: 'hall', does: 'wait', share: 0.6, hours: open(8.3, 21.5) },
    { room: 'court', does: 'look', share: 0.4, hours: open(9.5, 19) },
    // Three classrooms in use each period. The two studio groups trade places after lunch.
    { room: 'west1', ...taughtBy(0), share: 0.7, hours: heldAt([0, 1, 5, 7]) },
    { room: 'north1', ...taughtBy(1), share: 0.75, hours: heldAt([2, 3, 6, 8]) },
    { room: 'north2', does: 'work', share: 0.8, hours: CLASS },
    { room: 'north3', ...taughtBy(2), share: 0.6, hours: heldAt([0, 1, 2, 7]) },
    { room: 'south2', ...taughtBy(3), share: 0.65, hours: heldAt([3, 5, 6, 8]) },
    { room: 'south1', ...taughtBy(0), share: 0.8, hours: heldAt([0, 2, 5, 6]) },
    { does: 'pass', many: 14, hours: WAITING },
    { storey: 1, room: 'south1', does: 'meet', share: 0.7, hours: CLASS },
    studio(1, 'north1', 0.7, [[8.5, 0], [8.8, 1], [12.3, 1], [12.5, 0.1], [23.5, 0.1], [24, 0]]), // prettier-ignore
    studio(1, 'north2', 0.65, open(13.5, 18)),
    studio(1, 'large', 0.8, open(9, 12.5)),
    { storey: 1, room: 'north3', does: 'make', share: 0.65, hours: JURY },
    studio(1, 'court', 0.55, open(13.5, 17.5)),
    { storey: 1, does: 'pass', many: 10, hours: WAITING },
    { storey: 2, room: 'south1', ...taughtBy(1), share: 0.7, hours: heldAt([1, 3, 7, 8]) },
    studio(2, 'large', 0.65, open(13.5, 18.5)),
    { storey: 2, room: 'north3', does: 'make', many: 2, hours: open(14, 17) },
    studio(2, 'court', 0.6, open(8.5, 12.5)),
    { storey: 2, does: 'pass', many: 6, hours: WAITING },
    { storey: 3, room: 'north1', does: 'paint', share: 0.8, hours: CLASS },
    { storey: 3, room: 'large', does: 'look', share: 0.25, hours: open(10, 18) },
    { storey: 3, does: 'pass', many: 5, hours: WAITING },
  ],
  fb: [
    betweenClasses(1, 'hall', 2),
    betweenClasses(2, 'hall', 3),
    betweenClasses(3, 'hall', 2),
    { room: 'hall', does: 'wait', share: 0.6, hours: open(8.3, 21.5) },
    { room: 'film', ...taughtBy(0), share: 0.55, hours: [[13.4, 0], [13.7, 0.7], [16.5, 0.7], [16.7, 0], [18.7, 0], [19, 1], [21.4, 1], [21.6, 0]] }, // prettier-ignore
    { room: 'north3', does: { listen: 5, chat: 2, type: 2 }, minutes: [15, 60], share: 0.7, hours: JURY },
    { room: 'north1', does: 'make', share: 0.8, hours: CLASS },
    { room: 'east1', does: 'work', share: 0.75, hours: CLASS },
    { does: 'pass', many: 12, hours: WAITING },
    { storey: 1, room: 'north1', does: 'paint', many: 1, hours: JURY },
    { storey: 1, room: 'north2', does: 'draw', seats: ['highStool'], many: 2, hours: JURY },
    studio(1, 'north3', 0.8),
    studio(1, 'east1', 0.6),
    { storey: 1, room: 'east2', does: 'paint', share: 0.7, hours: CLASS },
    { storey: 1, room: 'east3', does: 'draw', seats: ['highStool'], many: 2, hours: JURY },
    { storey: 1, does: 'pass', many: 6, hours: WAITING },
    { storey: 2, room: 'theatre', ...taughtBy(1), share: 0.65, hours: CLASS },
    { storey: 2, room: 'north1', does: 'work', many: 1, hours: open(13.67, 17.5) },
    { storey: 2, room: 'north3', does: 'make', many: 2, hours: JURY },
    { storey: 2, room: 'east1', does: 'draw', seats: ['highStool'], many: 2, hours: JURY },
    { storey: 2, room: 'east2', does: 'paint', share: 0.6, hours: CLASS },
    { storey: 2, room: 'east3', does: 'draw', seats: ['highStool'], many: 1, hours: JURY },
    { storey: 2, does: 'pass', many: 5, hours: WAITING },
    { storey: 3, room: 'theatre', ...taughtBy(2), share: 0.7, hours: open(13.5, 17.5) },
    // Bilkent Cinematics holds evening screenings in FB-309 after the last class.
    { storey: 3, room: 'theatre', does: { listen: 1 }, share: 0.48, minutes: [100, 140], hours: open(18.6, 21.5) },
    { storey: 3, room: 'north1', ...taughtBy(3), share: 0.6, hours: CLASS },
    { storey: 3, room: 'north2', does: 'work', share: 0.7, hours: CLASS },
    studio(3, 'east1', 0.65),
    { storey: 3, room: 'east2', does: 'paint', many: 2, hours: JURY },
    { storey: 3, room: 'east3', does: 'draw', seats: ['highStool'], many: 2, hours: JURY },
    { storey: 3, does: 'pass', many: 4, hours: WAITING },
  ],
  fa: [
    { room: 'hall', does: { chat: 4, phone: 2, eat: 1 }, minutes: [5, 25], share: 1, hours: open(8.3, 22) },
    { room: 'southWest', does: 'look', share: 0.6, hours: [[9.9, 0], [10.2, 0.6], [17.6, 0.6], [18.4, 1], [20.4, 1], [20.8, 0]] }, // prettier-ignore
    { room: 'north2', does: { listen: 1 }, works: 'make', seats: ['stool'], share: 0.6, hours: CLASS },
    { room: 'north2', does: 'make', seats: ['workBench'], share: 0.8, hours: CLASS },
    { room: 'northWest', does: 'make', share: 0.8, hours: CLASS },
    { room: 'middle1', does: 'paint', share: 0.8, hours: CLASS },
    { room: 'south2', does: 'work', share: 0.8, hours: CLASS },
    { room: 'corridorNorth', does: 'wait', share: 0.5, hours: open(8.5, 20) },
    { does: 'pass', many: 14, hours: WAITING },
    studio(1, 'northWest', 0.85),
    { storey: 1, room: 'middle1', does: 'paint', share: 0.5, hours: JURY },
    { storey: 1, room: 'northWest', does: 'doze', seats: ['highStool'], many: 1, hours: JURY },
    { storey: 1, does: 'pass', many: 8, hours: WAITING },
    { storey: 1, room: 'middle2', does: 'paint', many: 1, hours: JURY },
    { storey: 2, room: 'middle2', does: 'work', share: 0.65, hours: CLASS },
    studio(2, 'northWest', 0.65),
    { storey: 2, room: 'southWest', does: 'paint', many: 2, hours: JURY },
    { storey: 2, room: 'middle1', does: 'draw', seats: ['highStool'], many: 2, hours: JURY },
    { storey: 2, room: 'south1', does: 'meet', share: 0.7, hours: CLASS },
    { storey: 2, does: 'pass', many: 5, hours: WAITING },
    { storey: 3, room: 'south2', ...taughtBy(0), share: 0.7, hours: CLASS },
    { storey: 3, room: 'northWest', does: 'paint', many: 1, hours: JURY },
    { storey: 3, room: 'southWest', does: 'paint', share: 0.8, hours: CLASS },
    { storey: 3, does: 'pass', many: 4, hours: WAITING },
  ],
  fd: [
    betweenClasses(0, 'hall', 2),
    betweenClasses(0, 'cross', 2),
    betweenClasses(0, 'corridor', 1),
    betweenClasses(1, 'way', 2),
    betweenClasses(2, 'link', 1),
    betweenClasses(3, 'spine', 2),
    { room: 'north1', does: 'look', share: 0.5, hours: open(9.8, 18.5) },
    { room: 'south1', does: 'make', share: 0.8, hours: CLASS },
    { room: 'south2', does: 'make', share: 0.4, hours: CLASS },
    {
      room: 'far1',
      does: { chat: 4, phone: 2, read: 1, type: 1, eat: 2 },
      minutes: [8, 40],
      seats: ['tubChair'],
      share: 0.6,
      hours: COFFEE,
    },
    { room: 'far1', line: [[44.7, 36.65], [47.3, 36.65]], serves: 22, many: 4, hours: QUEUES }, // prettier-ignore
    { room: 'far1', does: 'make', spots: [[44.7, 34.85, 0]], many: 1, hours: open(8, 20.6), busy: 20, minutes: [90, 240] },
    { room: 'east2', does: 'work', share: 0.8, hours: CLASS },
    { does: 'pass', many: 14, hours: WAITING },
    { storey: 1, room: 'south1', does: 'make', share: 0.9, hours: CLASS },
    studio(1, 'south3', 0.7),
    { storey: 1, room: 'west', does: 'meet', share: 0.7, hours: CLASS },
    { storey: 1, does: 'pass', many: 8, hours: WAITING },
    studio(2, 'south2', 0.6, JURY),
    { storey: 2, room: 'south2', does: 'doze', seats: ['highStool'], many: 1, hours: JURY },
    { storey: 2, does: 'pass', many: 5, hours: WAITING },
    { storey: 3, room: 'south1', does: 'paint', share: 0.8, hours: CLASS },
    { storey: 3, does: 'pass', many: 4, hours: WAITING },
  ],
  // lectures all day in the four halls, never in all of them at once
  v: [
    {
      room: 'west',
      ...taughtBy(2),
      seats: ['lectureRows'],
      share: 0.65,
      hours: heldAt([0, 2, 6, 8]),
    },
    {
      room: 'east',
      ...taughtBy(0),
      seats: ['lectureRows'],
      share: 0.58,
      hours: heldAt([1, 3, 5, 7]),
    },
    { room: 'hall', does: 'work', many: 1, seats: ['swivelChair'], hours: open(8, 19) },
    { room: 'hall', does: 'wait', seats: ['highStool', 'paddedBench'], share: 0.65, hours: open(8.3, 21) },
    { room: 'cafe', does: { chat: 4, phone: 2, read: 1, eat: 2 }, minutes: [10, 40], seats: ['tubChair'], share: 0.6, hours: COFFEE },
    { room: 'seminar', does: 'meet', many: 9, hours: heldAt([1, 2, 5, 6]) },
    { does: 'pass', many: 9, hours: WAITING },
    {
      storey: 1,
      room: 'hall',
      does: 'look',
      spots: [
        [14.75, 1.2, Math.PI / 2],
        [14.75, 2.9, Math.PI / 2],
        [14.75, 4.4, Math.PI / 2],
      ],
      many: 2,
      hours: open(8.5, 19),
    },
    { storey: 1, room: 'reading', does: 'study', many: 6, hours: open(10, 20) },
    { storey: 1, does: 'pass', many: 5, hours: WAITING },
    {
      storey: 2,
      room: 'west',
      ...taughtBy(3),
      seats: ['lectureRows'],
      share: 0.55,
      hours: heldAt([1, 2, 5, 8]),
    },
    {
      storey: 2,
      room: 'east',
      ...taughtBy(1),
      seats: ['lectureRows'],
      share: 0.7,
      hours: heldAt([0, 3, 6, 7]),
    },
    { storey: 2, room: 'seminar', does: 'meet', many: 8, hours: heldAt([0, 3, 7, 8]) },
    { storey: 2, room: 'hall', does: 'wait', share: 0.6, hours: open(8.3, 21) },
    { storey: 2, does: 'pass', many: 12, hours: WAITING },
    { storey: 3, room: 'reading', does: 'work', share: 0.85, hours: open(9, 21) },
    { storey: 3, room: 'hall', does: 'wait', share: 0.5, hours: open(8.5, 19) },
    { storey: 3, does: 'pass', many: 5, hours: WAITING },
  ],
  'food-court': [
    [
      { room: 'hall', does: 'eat', share: 0.92, minutes: [14, 40], hours: MEALS },
      { room: 'corner', does: { eat: 6, chat: 5, phone: 2, read: 1, type: 2 }, minutes: [14, 40], share: 0.8, hours: open(9.5, 22, 0.9) },
      { room: 'plants', does: { chat: 3, phone: 3, eat: 2 }, minutes: [5, 25], share: 0.5, hours: open(9.5, 21) },
      { room: 'redHall', does: 'eat', share: 0.45, hours: [[11.7, 0], [12.2, 1], [14.3, 1], [14.7, 0.1], [18, 0.1], [18.7, 0.9], [21.6, 0.7], [22, 0]] }, // prettier-ignore
      { room: 'students', does: 'meet', share: 0.55, seats: ['tubChair', 'shellChair'], hours: open(10, 19.4) },
      { room: 'servery', line: [[17.55, 23], [17.55, 29.4]], serves: 9, many: 9, hours: MEALS }, // prettier-ignore
      { room: 'servery', line: [[17.55, 36.2], [17.55, 40.4]], serves: 18, many: 5, hours: COFFEE }, // prettier-ignore
      { does: 'pass', many: 26, hours: MEALS },
    ],
    [
      // along the shelves, each a hand's reach from the backs of the books or the paper
      {
        room: 'books',
        does: 'browse',
        many: 3,
        hours: SHOP,
        spots: [
          [25.4, 1.27, NORTH],
          [28.2, 1.27, NORTH],
          [33.4, 1.27, NORTH],
          [23.27, 12, WEST],
          [25, 4.5, 0],
          [33, 4.5, 0],
          [35.2, 6.32, NORTH],
          [27.1, 12.52, NORTH],
        ],
      },
      // over the new books that lie open on the tables
      {
        room: 'books',
        does: 'leaf',
        many: 1,
        hours: SHOP,
        spots: [
          [29.7, 3.63, NORTH],
          [29.9, 6.03, NORTH],
          [30.1, 12.43, NORTH],
          [30.3, 14.83, NORTH],
        ],
      },
      {
        room: 'books',
        does: 'show',
        many: 2,
        hours: SHOP,
        spots: [
          [32.5, 9, NORTH],
          [31.95, 8.62, 1.9],
        ],
      },
      {
        room: 'books',
        line: [
          [36.75, 13.6],
          [35.6, 12.2],
        ],
        serves: 30,
        many: 1,
        hours: SHOP,
      },
      { does: 'pass', many: 2, hours: SHOP },
    ],
  ],
  'sports-hall': [
    { game: { court: { x: 9.2, z: 16.15, yaw: WEST }, many: 5, seed: 4, hours: [[9.6, 0], [9.7, 1], [12.4, 1], [12.5, 0], [13.6, 0], [13.7, 1], [21.4, 1], [21.5, 0]] } }, // prettier-ignore
    { room: 'court', does: { chat: 4, phone: 2, listen: 6 }, minutes: [10, 60], share: 0.05, hours: open(11, 21.4) },
    { room: 'entrance', does: 'work', many: 1, seats: ['swivelChair'], hours: open(8, 22) },
    { room: 'entrance', does: 'wait', share: 0.4, seats: ['paddedBench', 'tubChair'], hours: open(8.3, 21.6) },
    { does: 'pass', many: 8, hours: WAITING },
    { storey: 1, room: 'fitness', does: 'run', share: 0.75, hours: open(7.5, 22) },
    { storey: 1, room: 'studio', does: 'stretch', share: 0.65, hours: [[11.6, 0], [11.7, 1], [13.4, 1], [13.6, 0], [17.4, 0], [17.5, 1], [20, 1], [20.2, 0]] }, // prettier-ignore
    { storey: 1, room: 'gallery', does: { phone: 2, listen: 4, chat: 3 }, minutes: [4, 25], share: 0.5, hours: open(12, 21.4) },
    { storey: 1, room: 'lobby', does: 'wait', share: 1, hours: open(9, 21.4) },
    { storey: 1, room: 'landing', does: 'wait', share: 0.4, hours: open(8.5, 22) },
    { storey: 1, does: 'pass', many: 8, hours: WAITING },
  ],
};
