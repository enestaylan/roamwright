/**
 * Who is in which room of the campus's houses, and when: rows for `peopleIndoors`, by the names of the files in `../buildings/`.
 * @module
 */
import { TEACHERS } from 'roamwright/geometry/people/looks-staff.js';
import { rows as coffeeHouseRows, staff as coffeeHouseStaff } from '../coffee-house/people.js';
import { SOUTH_INDOORS, USUALLY } from './indoors-south.js';

const WORKDAY = [[8, 0], [8.5, 1], [17.4, 1], [18, 0]], // prettier-ignore
  OFFICES = [[8.2, 0], [8.8, 1], [12.2, 1], [12.5, 0.3], [13.3, 1], [17.2, 1], [18, 0]], // prettier-ignore
  WAITING = [[8, 0], [8.5, 1], [19, 0.7], [22, 0]], // prettier-ignore
  COFFEE = [[8, 0], [8.4, 0.6], [9.4, 0.9], [10, 0.6], [12.2, 1], [13.4, 1], [15, 0.7], [17.5, 0.6], [19, 0.2], [20, 0]], // prettier-ignore
  STUDY = [[7.8, 0], [9, 0.5], [12, 0.6], [15, 1], [18, 0.9], [22, 0.6], [23.8, 0.25]], // prettier-ignore
  DOCTORS = [[8.4, 0], [8.7, 1], [12.1, 1], [12.4, 0], [13.2, 0], [13.5, 1], [17, 1], [17.4, 0]]; // prettier-ignore

const TAUGHT = [70, 160], // minutes one stays at a lesson
  FEW = { does: 'study', many: 2, hours: STUDY },
  /** A lesson with who gives it, the seats so far taken. */
  lesson = (share, who) => ({ does: 'lecture', share, teacher: TEACHERS[who % TEACHERS.length], minutes: TAUGHT, hours: WORKDAY }),
  // What goes on in a room to teach in: a lesson in every other one, all day; of the others one has a few who read there, and one stands empty.
  TAUGHT_IN = [lesson(0.42, 0), FEW, lesson(0.32, 2), null, lesson(0.5, 1), { ...FEW, many: 1 }, lesson(0.36, 3), null],
  MEETING = { does: 'meet', share: 0.55, hours: WORKDAY };

// Rooms to teach in whose furniture is their own, dealt out as those of one use are.
const taughtIn = (rooms, storey = 0) =>
  rooms.flatMap((room, i) => (TAUGHT_IN[i % TAUGHT_IN.length] ? [{ storey, room, ...TAUGHT_IN[i % TAUGHT_IN.length] }] : []));
// Two at the desks of an office, or whoever is at a counter, by the hours of the staff.
const offices = (rooms, storey = 0, many = 2) =>
  rooms.map(room => ({ storey, room, does: 'work', many, seats: ['swivelChair'], hours: OFFICES }));
const waits = (rooms, storey = 0, share = 0.6) => rooms.map(room => ({ storey, room, does: 'wait', share, hours: WAITING }));
// Some always go along the corridors, by day.
const passes = (many, storey = 0) => ({ storey, does: 'pass', many, hours: WAITING });
const STUDYING = { does: 'study', share: 0.5, hours: STUDY };

const LATE = [[8.4, 0], [9.5, 0.6], [12.4, 0.4], [14, 1], [17.5, 0.9], [20, 0.6], [23.5, 0.15], [24, 0]]; // prettier-ignore

// Who measures and builds: more is done with the hands at the bench than is written down.
const AT_BENCH = { write: 4, type: 4, read: 2, chat: 3, listen: 1 };
const STUDENT_LAB = { does: AT_BENCH, share: 0.45, minutes: [30, 90], hours: LATE },
  OFFICE = { does: 'work', many: 1, seats: ['swivelChair'], hours: OFFICES };

/**
 * Who is in the rooms no row tells of, by their use.
 * @type {Object<string, object | (object | null)[]>}
 */
export const USUALLY_TAUGHT = {
  classroom: TAUGHT_IN,
  computerRoom: [{ does: 'study', share: 0.4, hours: STUDY }, lesson(0.5, 1), { does: 'study', many: 3, hours: STUDY }],
  seminarRoom: [MEETING, FEW, { ...MEETING, share: 0.35 }, null],
  meetingRoom: [{ ...MEETING, share: 0.4 }, null, null],
  laboratory: [STUDENT_LAB, { ...STUDENT_LAB, share: 0.25 }, null],
  electronicsLab: [STUDENT_LAB, { ...STUDENT_LAB, share: 0.3 }],
  office: [OFFICE, null, null],
  waitingRoom: { does: 'wait', share: 0.4, hours: WAITING },
};

// A storey of rooms to teach in: who waits in its corridor and goes along it.
const storeyOf = (storey, many) => [{ storey, room: 'corridorNorth', does: 'wait', share: 0.4 }, passes(many, storey)];
// All the storeys of a house, so many going along each.
const alongAll = many => many.map((each, storey) => passes(each, storey));

/**
 * By house: the halls and cafés, the offices' hours, whoever waits on the seats of the hall and the corridors, and how many go along them; the other rooms are as those of their use usually are
 * (`USUALLY_TAUGHT`). Storeys are counted from the lowest.
 * @type {Object<string, object[]>}
 */
export const INDOORS_HERE = {
  'coffee-house': coffeeHouseRows,
  ...SOUTH_INDOORS,
  ab: [
    { storey: 0, room: 'seminarNorth', ...lesson(0.46, 0) },
    { storey: 0, room: 'seminarSouth', ...FEW },
    { storey: 1, room: 'seminarSouth', ...lesson(0.38, 1) },
    ...offices(['northOffice', 'eastOffice'], 0, 1),
    ...offices(['southOffice'], 2, 1),
    ...waits(['hall'], 0, 0.45),
    ...[1, 2, 3, 4].map(storey => ({ storey, room: 'hall', ...FEW, seats: ['shellChair'] })),
    ...[0, 3].map(storey => ({ storey, room: 'tea', does: { drink: 4, chat: 3, phone: 2 }, many: 1, hours: COFFEE })),
    ...alongAll([4, 3, 2, 3, 2]),
  ],
  // SN, then SL
  'sn-sl': [
    [
      { storey: 0, room: 'wetLab', ...STUDENT_LAB, share: 0.4 },
      { storey: 0, room: 'openLab', ...STUDENT_LAB, share: 0.25 },
      { storey: 1, room: 'seminar', ...lesson(0.4, 2) },
      ...offices(['southOffice'], 1, 1),
      ...waits(['hall'], 0, 0.3),
      { storey: 1, room: 'hall', ...FEW, seats: ['shellChair'] },
      { storey: 1, room: 'tea', does: { drink: 4, chat: 3, phone: 2 }, many: 1, hours: COFFEE },
      ...alongAll([2, 2]),
    ],
    [
      { storey: 0, room: 'physics', ...lesson(0.5, 0) },
      { storey: 0, room: 'chemistry', ...STUDENT_LAB, share: 0.35 },
      { storey: 0, room: 'lessons', ...lesson(0.4, 1) },
      { storey: 1, room: 'research', ...STUDENT_LAB, share: 0.3 },
      { storey: 1, room: 'seminar', ...FEW },
      { storey: 1, room: 'computers', does: 'study', many: 4, hours: STUDY },
      ...offices(['westOffice', 'eastOffice'], 0, 1),
      ...offices(['westOffice', 'cornerOffice'], 1, 1),
      ...waits(['hall'], 0, 0.4),
      { storey: 1, room: 'hall', ...FEW, seats: ['shellChair'] },
      { storey: 1, room: 'tea', does: { drink: 4, chat: 3, phone: 2 }, many: 2, hours: COFFEE },
      ...alongAll([4, 3]),
    ],
  ],
  'a-h-ma': alongAll([22, 18, 14, 8]),
  l: alongAll([16, 10]),
  'rectorate-ea': alongAll([0, 12, 8, 6, 12, 8, 10, 4]).slice(1),
  sa: [
    ...offices(['porter'], 0, 1),
    ...offices(['studentAffairs']),
    ...waits(['hall', 'corridorSouth', 'corridorNorth'], 0, 0.6),
    ...alongAll([20, 10, 6, 6]),
  ],
  sb: [
    { room: 'computers', ...STUDYING },
    ...offices(['porter'], 0, 1),
    ...waits(['hall', 'waiting', 'corridorEast', 'corridorWest']),
    { storey: 1, room: 'hall', ...STUDYING },
    ...alongAll([20, 12, 6, 6]),
  ],
  // the cellar is its lowest storey
  b: [
    { storey: 0, room: 'lawBooks', ...STUDYING },
    passes(5),
    ...taughtIn(['Z01', 'Z02', 'Z03', 'Z04', 'Z06', 'Z07'], 1),
    { storey: 1, room: 'cafe', does: 'eat', share: 0.55, hours: COFFEE },
    { storey: 1, room: 'freeLab', ...STUDYING, share: 0.6 },
    ...offices(['studentAffairs'], 1),
    ...offices(['porter'], 1, 1),
    ...waits(['corridorWest', 'corridorSouth', 'hall'], 1),
    passes(20, 1),
    ...taughtIn(['101', '102', '104', '107', '108'], 2),
    { storey: 2, room: 'practiceCourt', does: { listen: 6, write: 3 }, share: 0.5, teacher: TEACHERS[0], hours: WORKDAY },
    ...waits(['corridorWest', 'corridorSouth'], 2),
    passes(12, 2),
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
    { storey: 1, room: 'amfi', ...lesson(0.5, 0) },
    { storey: 1, room: 'snack', does: 'eat', share: 0.6, hours: COFFEE },
    ...waits(['foyer', 'gallery', 'corridor'], 1),
    passes(18, 1),
    passes(14, 2),
  ],
  g: [
    ...['cafe', 'hallCourt'].map(room => ({ storey: 1, room, does: 'eat', share: 0.55, hours: COFFEE })),
    ...waits(['hallNorth', 'hallEast', 'lobbyEast'], 1),
    ...alongAll([10, 24, 14, 8]),
  ],
  // its storeys from the lowest: one comes in on the third
  eb: [
    { storey: 0, room: 'mithatCoruh', ...lesson(0.5, 1) },
    { storey: 0, room: 'foyer', does: 'wait', share: 0.4 },
    { storey: 0, room: 'entrance', does: { read: 3, phone: 3, chat: 4, type: 2 }, share: 0.5 },
    ...[0, 1].map(storey => ({ storey, room: 'aisle', does: 'wait', share: 0.5 })),
    ...alongAll([14, 10]),
    { storey: 1, room: 'reading', does: 'study', share: 0.6, hours: LATE },
    { storey: 1, room: 'landing', does: 'wait', share: 0.5 },
  ], // prettier-ignore
  ee: [
    { storey: 0, room: 'conference', ...lesson(0.5, 2) },
    { storey: 0, room: 'robots', ...STUDENT_LAB },
    { storey: 0, room: 'eastHall', does: 'wait', share: 0.5 },
    { storey: 0, does: 'pass', many: 10 },
    { storey: 1, room: 'cafe', does: { drink: 5, chat: 5, type: 2, read: 2, phone: 2 }, share: 0.6, minutes: [8, 40], hours: COFFEE },
    { storey: 1, room: 'court', does: { drink: 4, chat: 5, read: 2, phone: 2 }, share: 0.5, minutes: [8, 40], hours: COFFEE },
    { storey: 1, room: 'studyHall', does: 'study', share: 0.65, hours: LATE },
    ...storeyOf(1, 14),
    ...storeyOf(2, 16),
    { storey: 2, room: 'entrance', does: 'work', many: 1, seats: ['swivelChair'], hours: OFFICES },
    { storey: 2, room: 'entrance', does: 'wait', share: 0.6, seats: ['tubChair', 'beamSeats'] },
    ...storeyOf(3, 10),
    { storey: 3, room: 'loft', does: 'wait', share: 0.6 },
    ...storeyOf(4, 6),
  ], // prettier-ignore
};

const MEALS = [[8, 0.05], [9, 0.2], [11.4, 0.35], [12.2, 1], [13.4, 1], [14.2, 0.35], [16.5, 0.3], [17.8, 0.85], [19.3, 0.75], [20.6, 0.1], [21, 0]], // prettier-ignore
  COFFEE_TILL_LATE = [[8.4, 0], [9.5, 0.7], [12, 0.8], [15, 1], [18, 0.6], [21, 0.4], [22, 0]], // prettier-ignore
  OPEN = [[7.6, 0], [7.7, 1], [20.8, 1], [20.9, 0]]; // prettier-ignore

/** Who works in a house that has a page of its own (`building.html`), as {@link HOUSES_WITH_PEOPLE} tells it: by house. */
export const STAFF_HERE = { 'coffee-house': coffeeHouseStaff };

// All of a house, however many storeys it has; `teachers` are how many hold a lesson there at once.
const all = (name, { teachers = 0, ...house }) => {
  const told = INDOORS_HERE[house.file ?? name],
    rows = house.file ? told[house.part] : told;
  return {
    ...{ name, ...house, usual: name in SOUTH_INDOORS ? USUALLY : USUALLY_TAUGHT },
    teachers: Object.fromEntries(TEACHERS.map((look, i) => [look, Math.ceil((teachers - i) / TEACHERS.length)])),
    rows: rows.filter(({ game }) => !game),
    games: rows.flatMap(({ game }) => game ?? []),
  };
};

/**
 * The houses that have people in them on the campus itself, for `createLatePeople`: what `peopleIndoors` reads (`rows`), how many there are at most, how many of
 * them teach, how far from the house's own place they are where that is not all of it, and who works there, `[x, z, yaw]` in the house's own frame: behind the counters, at a desk.
 */
export const HOUSES_WITH_PEOPLE = [
  { name: 'coffee-house', most: 34, middle: [1.5, 0], reach: 12, rows: coffeeHouseRows, staff: coffeeHouseStaff },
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
  // the bookshop at its north end, a house of its own with its own floor
  {
    name: 'bookshop',
    ...{ file: 'food-court', part: 1, most: 16, middle: [31, 9], reach: 12 },
    rows: SOUTH_INDOORS['food-court'][1],
    staff: [{ look: 'shopkeeper', at: { '': 4, leaf: 1 }, spots: [[38.55, 13.6], [38.6, 13.2]], yaw: -Math.PI / 2, hours: [[8.2, 0], [8.4, 1], [20.9, 1], [21, 0]] }],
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
  all('ff', { most: 445, teachers: 1 }),
  all('fc', { most: 265 }),
  all('fb', { most: 210 }),
  all('fa', { most: 315 }),
  all('fd', { most: 215 }),
  all('v', { most: 160, teachers: 2 }),
  all('sports-hall', { most: 75, dressed: { sport: 18 } }),
  all('a-h-ma', { most: 700, teachers: 28 }),
  all('l', { most: 200, teachers: 17 }),
  all('rectorate-ea', { most: 550, teachers: 28 }),
  all('sa', { most: 240, teachers: 4 }),
  all('ab', { most: 80, teachers: 2 }),
  all('sn', { file: 'sn-sl', part: 0, most: 30, teachers: 1 }),
  all('sl', { file: 'sn-sl', part: 1, most: 90, teachers: 2 }),
  all('sb', { most: 420, teachers: 16 }),
  all('b', { most: 290, teachers: 6 }),
  all('t', { most: 250, teachers: 8 }),
  all('g', { most: 770, teachers: 32 }),
  all('eb', { most: 315, teachers: 8 }),
  all('ee', { most: 560, teachers: 8 }),
];
