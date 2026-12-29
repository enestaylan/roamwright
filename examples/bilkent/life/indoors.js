/**
 * Who is in which room of the campus's houses, and when: rows for `peopleIndoors`, by the names of the files in `../buildings/`.
 * @module
 */
import { heldAt, OUT } from './hours.js';

const LECTURES = [0, 1, 2, 3, 5, 6, 7, 8],
  SEMINARS = [1, 2, 6, 7],
  OFFICES = [[8.2, 0], [8.8, 1], [12.2, 1], [12.5, 0.3], [13.3, 1], [17.2, 1], [18, 0]], // prettier-ignore
  WAITING = [[8, 0], [8.5, 1], [19, 0.7], [22, 0]], // prettier-ignore
  COFFEE = [[8, 0], [8.4, 0.6], [9.4, 0.9], [10, 0.6], [12.2, 1], [13.4, 1], [15, 0.7], [17.5, 0.6], [19, 0.2], [20, 0]], // prettier-ignore
  STUDY = [[7.8, 0], [9, 0.5], [12, 0.6], [15, 1], [18, 0.9], [22, 0.6], [23.8, 0.25]], // prettier-ignore
  DOCTORS = [[8.4, 0], [8.7, 1], [12.1, 1], [12.4, 0], [13.2, 0], [13.5, 1], [17, 1], [17.4, 0]]; // prettier-ignore

// Rooms of lectures, no two with the same day nor as full as one another: every one of them is free for an hour or two, and first thing in the morning fewer have come.
const lectures = (rooms, storey = 0) =>
  rooms.map((room, i) => ({
    ...{ storey, room, does: 'lecture' },
    share: [0.72, 0.5, 0.85, 0.6, 0.4][i % 5],
    hours: heldAt(LECTURES.filter(n => (n * 2 + i) % 5)),
  }));
// Two at the desks of an office, or whoever is at a counter, by the hours of the staff.
const offices = (rooms, storey = 0, many = 2) =>
  rooms.map(room => ({ storey, room, does: 'work', many, seats: ['swivelChair'], hours: OFFICES }));
const waits = (rooms, storey = 0, share = 0.6) => rooms.map(room => ({ storey, room, does: 'wait', share, hours: WAITING }));
// Between two lectures the corridors are full, and while they are held a few go along them.
const passes = (many, storey = 0) => ({ storey, does: 'pass', many, hours: OUT });
const STUDYING = { does: 'study', share: 0.5, hours: STUDY };

/**
 * By house: the lectures of a weekday in term, the offices' hours, whoever waits on the seats of the hall and the corridors, and how many go along them. Storeys are counted from the lowest.
 * @type {Object<string, object[]>}
 */
export const INDOORS_HERE = {
  sa: [
    ...lectures(['Z18', 'Z19', 'Z20', 'Z01', 'Z02', 'Z04']),
    { room: 'Z03', does: 'meet', share: 0.8, hours: heldAt(SEMINARS) },
    ...offices(['porter'], 0, 1),
    ...offices(['studentAffairs']),
    ...waits(['hall', 'corridorSouth', 'corridorNorth'], 0, 0.8),
    passes(34),
    ...offices(['officeA', 'officeB', 'officeC'], 1),
    ...['labA', 'labB', 'labD'].map(room => ({
      storey: 1,
      room,
      does: { write: 4, chat: 3, read: 2 },
      share: 0.6,
      hours: heldAt([1, 2, 5, 6]),
    })),
    passes(16, 1),
  ],
  sb: [
    ...lectures(['Z01', 'Z02', 'Z03', 'Z04', 'Z10', 'Z11', 'Z12', 'Z05']),
    { room: 'seminar', does: 'meet', share: 0.7, hours: heldAt(SEMINARS) },
    { room: 'computers', ...STUDYING },
    ...offices(['porter'], 0, 1),
    ...offices(['officeA', 'officeC', 'officeD']),
    ...waits(['hall', 'waiting', 'corridorEast', 'corridorWest']),
    passes(36),
    ...lectures(['classAA', 'classAB', 'classAD', 'classAE'], 1),
    ...offices(['officeA1', 'officeA3', 'officeA6', 'officeA8'], 1, 1),
    { storey: 1, room: 'hall', ...STUDYING },
    passes(18, 1),
  ],
  // the cellar is its lowest storey
  b: [
    { storey: 0, room: 'lawBooks', ...STUDYING },
    passes(5),
    ...lectures(['Z01', 'Z02', 'Z03', 'Z04', 'Z06', 'Z07'], 1),
    { storey: 1, room: 'cafe', does: 'eat', share: 0.55, hours: COFFEE },
    { storey: 1, room: 'freeLab', ...STUDYING, share: 0.6 },
    ...offices(['studentAffairs'], 1),
    ...offices(['porter'], 1, 1),
    ...waits(['corridorWest', 'corridorSouth', 'hall'], 1),
    passes(36, 1),
    ...lectures(['101', '102', '104', '107', '108'], 2),
    { storey: 2, room: 'practiceCourt', does: { listen: 6, write: 3 }, share: 0.75, hours: heldAt([2, 3, 7]) },
    ...waits(['corridorWest', 'corridorSouth'], 2),
    passes(20, 2),
    { storey: 4, room: 'freeLab', ...STUDYING },
    { storey: 4, room: '310', ...STUDYING, share: 0.35 },
    ...offices(['officeB', 'officeC'], 4),
    passes(8, 4),
  ],
  // the health centre and the café by the lawn lie under the lecture hall
  t: [
    { storey: 0, room: 'reception', does: 'wait', share: 0.45, hours: DOCTORS },
    { storey: 0, room: 'officeHealth', does: 'work', many: 2, seats: ['swivelChair'], hours: DOCTORS },
    { storey: 0, room: 'cafe', does: 'eat', share: 0.55, hours: COFFEE },
    passes(12),
    { storey: 1, room: 'amfi', does: 'lecture', share: 0.62, hours: heldAt([1, 3, 6]) },
    ...lectures(['T162', 'T163', 'T165'], 1),
    { storey: 1, room: 'snack', does: 'eat', share: 0.6, hours: COFFEE },
    ...waits(['foyer', 'gallery', 'corridor'], 1),
    passes(30, 1),
    ...lectures(['T266', 'T268', 'T269', 'T271'], 2),
    passes(14, 2),
  ],
  g: [
    ...lectures(['Z09', 'Z10', 'Z11', 'Z20', 'Z21', 'Z22', 'Z24', 'Z25', 'Z29'], 1),
    { storey: 1, room: 'Z23', does: 'meet', share: 0.7, hours: heldAt(SEMINARS) },
    { storey: 1, room: 'Z15', ...STUDYING },
    ...offices(['Z07', 'Z13', 'Z18'], 1),
    ...['cafe', 'hallCourt'].map(room => ({ storey: 1, room, does: 'eat', share: 0.55, hours: COFFEE })),
    ...waits(['hallNorth', 'hallEast', 'lobbyEast'], 1),
    passes(40, 1),
    ...lectures(['109', '111', '121', '124', '129'], 2),
    ...offices(['107', '113', '118', '126'], 2, 1),
    passes(18, 2),
  ],
};
