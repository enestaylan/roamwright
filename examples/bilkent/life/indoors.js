/**
 * Who is in which room of the campus's houses, and when: rows for `peopleIndoors`, by the names of the files in `../buildings/`.
 * @module
 */
import { TEACHERS } from 'roamwright/geometry/people/looks-staff.js';
import { rows as ankuvaRows, staff as ankuvaStaff } from '../ankuva/people.js';
import { CENTER, CENTER_STAFF, families } from './center.js';
import { DORMS_INDOORS, DORMS_MOST, DORMS_STAFF } from '../dorms/life-inside.js';
import { rows as coffeeHouseRows, staff as coffeeHouseStaff } from '../coffee-house/people.js';
import { WAITING } from './hours.js';
import { SOUTH_INDOORS, USUALLY } from './indoors-south.js';
import { IN_MOSQUE } from './mosque.js';

const WORKDAY = [[8, 0], [8.5, 1], [17.4, 1], [18, 0]], // prettier-ignore
  OFFICES = [[8.2, 0], [8.8, 1], [12.2, 1], [12.5, 0.3], [13.3, 1], [17.2, 1], [18, 0]], // prettier-ignore
  COFFEE = [[8, 0], [8.4, 0.6], [9.4, 0.9], [10, 0.6], [12.2, 1], [13.4, 1], [15, 0.7], [17.5, 0.6], [19, 0.2], [20, 0]], // prettier-ignore
  STUDY = [[7.8, 0], [9, 0.5], [12, 0.6], [15, 1], [18, 0.9], [22, 0.6], [23.8, 0.25], [24, 0]], // prettier-ignore
  DOCTORS = [[8.4, 0], [8.7, 1], [12.1, 1], [12.4, 0], [13.2, 0], [13.5, 1], [17, 1], [17.4, 0]]; // prettier-ignore

const MEALS = [[7.6, 0], [8, 0.05], [9, 0.2], [11.4, 0.35], [12.2, 1], [13.4, 1], [14.2, 0.35], [16.5, 0.3], [17.8, 0.85], [19.3, 0.75], [20.6, 0.1], [21, 0]], // prettier-ignore
  COFFEE_TILL_LATE = [[8, 0], [9.5, 0.7], [12, 0.8], [15, 1], [18, 0.6], [21, 0.4], [22, 0]], // prettier-ignore
  OPEN = [[7.6, 0], [7.7, 1], [20.8, 1], [20.9, 0]]; // prettier-ignore

// The same rail leads past the hot counters on both floors. Upstairs opens for lunch and supper.
const UPSTAIRS = [[11.5, 0], [12.25, 1], [13.5, 1], [14, 0.15], [16.5, 0.12], [17.75, 0.55], [19, 0.4], [19.5, 0]], // prettier-ignore
  LUNCH = [[12, 0], [12.25, 1], [13.5, 1], [14, 0]]; // prettier-ignore
const atRail = (storey, hours) => ({ storey, room: 'servery', line: [[3.86, -21.6], [3.86, -27.4]], many: 9, serves: 9, staff: false, hours }); // prettier-ignore

const TAUGHT = [70, 160], // minutes one stays at a lesson
  FEW = { does: 'study', many: 2, hours: STUDY },
  /** A lesson with who gives it, the seats so far taken. */
  lesson = (share, who) => ({ does: 'lecture', share, teacher: TEACHERS[who % TEACHERS.length], minutes: TAUGHT, hours: WORKDAY }),
  // What goes on in a room to teach in: a lesson in every other one, all day; of the others one has a few who read there, and one stands empty.
  TAUGHT_IN = [lesson(0.42, 0), FEW, lesson(0.32, 2), null, lesson(0.5, 1), { ...FEW, many: 1 }, lesson(0.36, 3), null],
  // before the computers of a room: nobody writes by hand where a keyboard lies
  AT_COMPUTERS = { type: 8, listen: 3, chat: 1, phone: 1 },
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
const WINTER_GARDEN = [
  { room: 'winterGarden', does: { drink: 5, chat: 4, phone: 1 }, minutes: [8, 28], share: 0.85, hours: COFFEE },
  { room: 'lowerCafe', does: { dine: 3, drink: 4, chat: 3, type: 1 }, share: 0.65, hours: COFFEE },
];
const OPEN_LATE = [[7, 0], [7.2, 1], [22.6, 1], [23, 0]], // prettier-ignore
  WEST = -Math.PI / 2;
const STUDYING = { does: 'study', share: 0.5, hours: STUDY };

const LATE = [[8.4, 0], [9.5, 0.6], [12.4, 0.4], [14, 1], [17.5, 0.9], [20, 0.6], [23.5, 0.15], [24, 0]]; // prettier-ignore
const SHOPPING = [[8, 0], [8.4, 0.4], [12, 0.8], [13.2, 1], [15, 0.7], [17.6, 1], [19.5, 0.8], [22, 0.3], [22.5, 0]]; // prettier-ignore

// Who measures and builds: more is done with the hands at the bench than is written down.
const AT_BENCH = { write: 4, type: 4, read: 2, chat: 3, listen: 1 };
const STUDENT_LAB = { does: AT_BENCH, share: 0.45, minutes: [30, 90], hours: LATE },
  IN_COATS = { ...STUDENT_LAB, dressedFor: 'laboratory' },
  OFFICE = { does: 'work', many: 1, seats: ['swivelChair'], hours: OFFICES };

// Places `[x, z, yaw]` before a shelf from one end to the other, not quite in step.
const before = ([x0, z0], [x1, z1], many, yaw) =>
  Array.from({ length: many }, (_, i) => {
    const share = (i + 0.5 + 0.22 * Math.sin(i * 7.3 + x0)) / many;
    return [x0 + (x1 - x0) * share, z0 + (z1 - z0) * share, yaw + 0.16 * Math.sin(i * 5.1 + z0)];
  });

/**
 * Who is in the rooms no row tells of, by their use.
 * @type {Object<string, object | (object | null)[]>}
 */
export const USUALLY_TAUGHT = {
  classroom: TAUGHT_IN,
  computerRoom: [
    { does: AT_COMPUTERS, share: 0.4, minutes: [12, 60], hours: STUDY },
    { ...lesson(0.5, 1), does: { type: 5, listen: 6 } },
    { does: AT_COMPUTERS, many: 3, minutes: [12, 60], hours: STUDY },
    { ...lesson(0.4, 3), does: { type: 6, listen: 5 } },
  ],
  seminarRoom: [MEETING, FEW, { ...MEETING, share: 0.35 }, null],
  meetingRoom: [{ ...MEETING, share: 0.4 }, null, null],
  laboratory: [STUDENT_LAB, { ...STUDENT_LAB, share: 0.25 }, null],
  electronicsLab: [
    { ...STUDENT_LAB, teacher: TEACHERS[2] },
    { ...STUDENT_LAB, share: 0.3 },
  ],
  office: [OFFICE, null, null],
  waitingRoom: { does: 'wait', share: 0.4, hours: WAITING },
};

// A storey of rooms to teach in: who waits in its corridor and goes along it.
const storeyOf = (storey, many) => [{ storey, room: 'corridorNorth', does: 'wait', share: 0.4, hours: WAITING }, passes(many, storey)];
// All the storeys of a house, so many going along each.
const alongAll = many => many.map((each, storey) => passes(each, storey));

/**
 * By house: the halls and cafés, the offices' hours, whoever waits on the seats of the hall and the corridors, and how many go along them; the other rooms are as those of their use usually are
 * (`USUALLY_TAUGHT`). Storeys are counted from the lowest.
 * @type {Object<string, object[]>}
 */
export const INDOORS_HERE = {
  ...DORMS_INDOORS,
  ankuva: ankuvaRows,
  marmara: [
    { storey: 1, room: 'lowerHall', does: 'eat', many: 76, hours: MEALS },
    atRail(1, MEALS),
    { storey: 2, room: 'upperRoom', does: 'eat', many: 30, hours: UPSTAIRS },
    { storey: 2, room: 'quietRoom', does: 'eat', many: 6, hours: LUNCH },
    atRail(2, UPSTAIRS),
  ],
  saygun: [
    { storey: 1, room: 'cafe', does: { drink: 5, chat: 4, type: 3, read: 2, phone: 2 }, many: 24, hours: COFFEE_TILL_LATE },
    { storey: 1, room: 'galley', line: [[15.8, 13.2], [15.8, 12.48], [13.55, 12.48]], serves: 22, many: 5, hours: COFFEE_TILL_LATE, staff: false }, // prettier-ignore
    { storey: 0, room: 'hall', does: { listen: 6, chat: 1, phone: 1 }, many: 11, hours: COFFEE_TILL_LATE },
  ],
  mosque: IN_MOSQUE,
  meteksan: [
    {
      ...{ room: 'hall', does: 'wait', isAlone: true, share: 0.42, minutes: [0.5, 2.5], hours: SHOPPING },
      spots: [
        ...before([-13.9, -7.4], [-13.9, 10], 7, -Math.PI / 2),
        ...[-5, -2.6, -0.2, 2.2, 4.6, 7].flatMap((z, i) => before([-12.4, z + 0.82], [-7, z + 0.82], 2 + (i % 2), Math.PI)),
        ...before([-11.6, -6.85], [-7.2, -6.85], 3, Math.PI),
        ...before([-4.8, -6.55], [-1.6, -6.55], 3, Math.PI),
        ...before([-12.4, 11.15], [-8.4, 11.15], 2, 0),
        ...before([-8.2, 14.9], [-5.2, 14.9], 2, 0),
        ...[[-2.2, 11.4, Math.PI / 2], [-3.9, 12.8, Math.PI / 2]],
      ],
      along: [
        [[-1.6, -0.9], [-5.7, -0.9], [-5.7, -6.7], [-13.6, -6.7], [-13.6, 11], [-5.7, 11], [-5.7, -0.9]],
        ...[-3.8, -1.4, 1, 3.4, 5.8, 8.2].map(z => [[-13.6, z], [-5.7, z]]),
        ...[5.15, 7.25].map(z => [[-5.7, z], [-1.25, z]]),
        [[-1.25, 5.15], [-1.25, 11.2], [-1.9, 14], [-4.4, 14.6], [-5.7, 14.4], [-5.7, 11]],
        [[-5.7, 14.4], [-13.4, 14.4], [-13.6, 11]],
        // out by the one door and along the front to the café's own
        [[-1.25, 7], [1.55, 7], [1.55, 21.6], [-0.8, 21.6]],
      ],
    },
    { room: 'hall', does: 'wait', rest: 'talk', share: 0.75, minutes: [1, 3], hours: SHOPPING, spots: [[-3.6, 6.95, Math.PI], [-4.3, 7, 1.9], [-3.4, 9.05, Math.PI], [-4.4, 9.1, 1.7]] },
    { room: 'cafe', does: { drink: 5, chat: 5, type: 2, read: 2, phone: 2 }, share: 0.55, minutes: [8, 40], hours: SHOPPING },
    { room: 'office', does: 'work', many: 1, hours: OFFICES },
    { does: 'pass', many: 7, hours: SHOPPING },
  ], // prettier-ignore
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
      { storey: 0, room: 'chemistry', ...IN_COATS, share: 0.35 },
      { storey: 0, room: 'lessons', ...lesson(0.4, 1) },
      { storey: 1, room: 'research', ...IN_COATS, share: 0.3 },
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
  'library-a': [
    { storey: 1, room: 'special', does: 'study', many: 5, hours: STUDY },
    { storey: 1, room: 'inalcik', does: 'study', many: 3, hours: STUDY },
    { storey: 1, room: 'yucel', does: 'study', many: 1, hours: STUDY },
    ...['reference', 'northStacks', 'southStacks'].map(room => ({
      storey: 2,
      room,
      does: 'study',
      hours: STUDY,
      many: room === 'reference' ? 16 : 13,
    })),
    { storey: 2, room: 'coffee', does: 'eat', share: 0.55, hours: COFFEE },
    { storey: 2, room: 'accessible', does: { type: 4, listen: 1 }, many: 1, hours: STUDY },
    ...offices(['landing'], 2, 4),
    passes(7, 2),
    { storey: 3, room: 'studyHall', does: 'study', many: 40, hours: STUDY },
    ...offices(['librarian'], 3),
    passes(5, 3),
    { storey: 4, room: 'stacks', does: 'study', many: 34, hours: STUDY },
    { storey: 4, room: 'silent', does: { study: 3, read: 4 }, many: 6, hours: STUDY },
    passes(4, 4),
  ],
  'library-b': [
    ...offices(['reserve'], 0, 1),
    { storey: 2, room: 'art', does: 'study', many: 12, hours: STUDY },
    { storey: 3, room: 'multimedia', does: 'study', many: 38, hours: STUDY },
    ...[0, 1, 3].map(storey => passes(4, storey)),
    passes(7, 1),
    passes(6, 2),
    { storey: 2, room: 'artStudy', ...STUDYING },
    { storey: 3, room: 'mediaCafe', does: 'eat', share: 0.4, hours: COFFEE },
    ...['group2', 'group8', 'group13'].map(room => ({ storey: 3, room, does: 'meet', share: 0.68, hours: STUDY })),
  ],
  'a-h-ma': alongAll([22, 18, 14, 8]),
  l: alongAll([16, 10]),
  // storeys from the cellar up: the hall of the revolving doors is the second
  'rectorate-ea': [
    { storey: 1, room: 'lobby', does: 'work', many: 1, seats: ['swivelChair'], busy: 20, minutes: [30, 90], hours: OPEN_LATE },
    { storey: 1, room: 'lobby', does: 'wait', share: 0.7, seats: ['tubChair'], hours: WAITING },
    { storey: 1, room: 'lobby', does: 'wait', rest: 'talk', share: 0.8, minutes: [2, 8], hours: WAITING, spots: [[-8.4, 2.6, 0.6], [-7.9, 3.4, -2.6], [-9, 5.6, 1.4], [-8.2, 5.7, -1.7]] },
    // One leaves the queue and takes the centre car to the upper landing.
    { ride: { lift: 'lift2', from: [1, -8.6, -5.8], to: [2, -9.9, -1.25], hours: WAITING } },
    { storey: 1, room: 'lobby', does: 'wait', isAlone: true, share: 0.75, minutes: [0.4, 1.5], hours: WAITING, spots: [[-10.6, -6.3, WEST], [-10.3, -2.2, WEST], [-9.6, -6.6, WEST]] },
    ...[2, 3, 4, 5, 6, 7].map(storey => ({ storey, room: 'liftHall', does: 'wait', many: 2, hours: WAITING })),
    ...alongAll([4, 14, 8, 6, 12, 8, 10, 4]),
  ], // prettier-ignore
  sa: [
    // The optics and mechanics lessons downstairs use ordinary clothes.
    ...[
      ['A', 'B', 'D', 'F'],
      ['A', 'C'],
      ['B', 'C', 'E'],
    ].flatMap((rooms, i) => rooms.map(letter => ({ storey: i + 1, room: 'lab' + letter, ...IN_COATS }))),
    ...offices(['porter'], 0, 1),
    ...offices(['studentAffairs']),
    ...waits(['hall', 'corridorSouth', 'corridorNorth'], 0, 0.6),
    ...alongAll([20, 10, 6, 6]),
  ],
  sb: [
    // Between visits to the laboratories over the bridge to SA.
    { storey: 1, room: 'hall', does: 'wait', many: 2, isApart: true, dressedFor: 'laboratory', hours: WORKDAY },
    { room: 'computers', ...STUDYING },
    ...offices(['porter'], 0, 1),
    ...waits(['hall', 'waiting', 'corridorEast', 'corridorWest']),
    { storey: 1, room: 'hall', ...STUDYING },
    ...alongAll([20, 12, 6, 6]),
  ],
  // the cellar is its lowest storey
  b: [
    ...WINTER_GARDEN,
    { storey: 0, room: 'lawBooks', ...STUDYING },
    { storey: 0, room: 'amphitheatre', ...lesson(0.09, 0) }, // a small class in the great hall
    passes(5),
    { storey: 1, room: 'Z03', ...lesson(0.16, 2) },
    { storey: 1, room: 'Z06', ...lesson(0.5, 1) },
    { storey: 1, room: 'Z07', ...FEW, many: 1 },
    { storey: 1, room: 'cafe', does: { drink: 4, chat: 3, eat: 2, read: 1 }, many: 5, hours: COFFEE },
    { storey: 1, room: 'freeLab', ...STUDYING, share: 0.6 },
    ...offices(['studentAffairs'], 1),
    ...offices(['porter'], 1, 1),
    ...waits(['corridorWest', 'corridorSouth', 'hall'], 1),
    passes(20, 1),
    ...taughtIn(['101', '102', '104', '107', '108'], 2),
    { storey: 2, room: 'practiceCourt', does: { listen: 6, write: 3 }, share: 0.5, teacher: TEACHERS[0], hours: WORKDAY },
    ...waits(['corridorWest', 'corridorSouth'], 2),
    passes(12, 2),
    ...taughtIn(['201', '202', '203', '204', '205', '206', '207'], 3),
    ...offices(['officeA', 'dean'], 3, 1),
    ...waits(['corridorWest', 'corridorSouth'], 3, 0.4),
    passes(10, 3),
    ...taughtIn(['303', '304', '302', '306', '307'], 4),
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
    { storey: 0, room: 'foyer', does: 'wait', share: 0.4, hours: WAITING },
    { storey: 0, room: 'entrance', does: { read: 3, phone: 3, chat: 4, type: 2 }, share: 0.5, hours: WAITING },
    ...[0, 1].map(storey => ({ storey, room: 'aisle', does: 'wait', share: 0.5, hours: WAITING })),
    ...alongAll([14, 10]),
    { storey: 1, room: 'reading', does: 'study', share: 0.6, hours: LATE },
    { storey: 1, room: 'landing', does: 'wait', share: 0.5, hours: WAITING },
    { storey: 1, room: 'balcony', does: 'wait', share: 0.5, hours: WAITING }, // from which one goes into the offices
  ], // prettier-ignore
  ee: [
    { storey: 0, room: 'conference', ...lesson(0.5, 2) },
    { storey: 0, room: 'robots', ...STUDENT_LAB },
    { storey: 0, room: 'eastHall', does: 'wait', share: 0.5, hours: WAITING },
    { storey: 0, room: 'eastStair', does: 'wait', share: 0.5, hours: WAITING }, // from which one goes into its laboratory
    passes(10),
    { storey: 1, room: 'cafe', does: { drink: 5, chat: 5, type: 2, read: 2, phone: 2 }, share: 0.6, minutes: [8, 40], hours: COFFEE },
    { storey: 1, room: 'court', does: { drink: 4, chat: 5, read: 2, phone: 2 }, share: 0.5, minutes: [8, 40], hours: COFFEE },
    { storey: 1, room: 'studyHall', does: 'study', share: 0.65, hours: LATE },
    ...storeyOf(1, 14),
    ...storeyOf(2, 10),
    ...storeyOf(3, 13),
    { ride: { lift: 'lift2', from: [3, 14.7, -16], to: [1, 14.65, -9.2], hours: WAITING, pause: 24 } },
    { storey: 3, room: 'entrance', does: 'work', many: 1, seats: ['swivelChair'], hours: OFFICES },
    { storey: 3, room: 'entrance', does: 'wait', share: 0.6, seats: ['tubChair', 'beamSeats'], hours: WAITING },
    ...storeyOf(4, 6),
    { storey: 4, room: 'loft', does: 'wait', share: 0.6, hours: WAITING },
    ...storeyOf(5, 6),
  ], // prettier-ignore
};

// A quiet counter still needs a server from the first order to the last.
const counterShift = (from, to) => [[from - 0.2, 0], [from, 1], [to, 1], [to + 0.2, 0]], // prettier-ignore
  BREAKFAST_TO_CLOSE = counterShift(7.6, 22);

/** Who works in a house that has a page of its own (`building.html`), as {@link HOUSES_WITH_PEOPLE} tells it: by house. */
export const STAFF_HERE = {
  ...DORMS_STAFF,
  b: [
    { look: 'barista', spots: [[-0.78, -24.94], [-0.78, -26.66]], yaw: Math.PI / 2, hours: COFFEE },
    { look: 'barista', storey: 1, spots: [[3.26, -13.41], [1.72, -13.41]], yaw: Math.PI, hours: COFFEE },
  ],
 ankuva: ankuvaStaff,
  'coffee-house': coffeeHouseStaff,
  marmara: [counterShift(7.6, 21), counterShift(11.5, 19.5)].flatMap((hours, i) => [
    { look: 'cook', spots: [[1.25, -26], [1.25, -28.4]] },
    { look: 'server', spots: [[0.9, -23.2], [0.9, -22.2]] },
  ].map(post => ({ ...post, storey: i + 1, yaw: Math.PI / 2, hours }))),
  saygun: [{ look: 'barista', storey: 1, spots: [[14.55, 15.3], [12.6, 16]], yaw: Math.PI, hours: BREAKFAST_TO_CLOSE }],
}; // prettier-ignore

// Teachers cover all lesson hours. Sellers staff the tills and counters by trade.
const all = (name, { teachers = 0, sellers = {}, ...house }) => {
  const told = INDOORS_HERE[house.file ?? name],
    rows = house.file ? told[house.part] : told;
  return {
    ...{ name, ...house, usual: name in SOUTH_INDOORS ? USUALLY : USUALLY_TAUGHT },
    teachers: { ...Object.fromEntries(TEACHERS.map((look, i) => [look, Math.ceil((teachers - i) / TEACHERS.length)])), ...sellers },
    rows: rows.filter(({ game }) => !game),
    games: rows.flatMap(({ game }) => game ?? []),
  };
};

/**
 * The houses that have people in them on the campus itself, for `createLatePeople`: what `peopleIndoors` reads (`rows`), how many there are at most, how many of
 * them teach, how far from the house's own place they are where that is not all of it, and who works there, `[x, z, yaw]` in the house's own frame: behind the counters, at a desk.
 */
export const HOUSES_WITH_PEOPLE = [
  {
    name: 'ankuva',
    most: 45,
    teachers: { seller: 31 },
    staff: STAFF_HERE.ankuva,
    rows: ankuvaRows.filter(row => !row.game),
    games: ankuvaRows.flatMap(row => row.game ?? []),
  },
  ...families,
  { name: 'library-a', most: 80, middle: [-20, 1], reach: 41, rows: INDOORS_HERE['library-a'] },
  { name: 'library-b', most: 68, middle: [21, -5], reach: 36, rows: INDOORS_HERE['library-b'] },
  // the shopping centre in two: the walks with their shops and restaurants, and the market, which has gates and ways of its own
  { name: 'center', most: 50, teachers: { seller: 31, butcher: 2 }, middle: [114, 72], reach: 135, rows: CENTER[1], staff: CENTER_STAFF },
  { name: 'market', file: 'center', most: 4, teachers: { cashier: 2 }, middle: [66, 36], reach: 52, rows: CENTER[0] },
  { name: 'coffee-house', most: 34, middle: [1.5, 0], reach: 12, rows: coffeeHouseRows, staff: coffeeHouseStaff },
  {
    name: 'food-court',
    ...{ most: 200, middle: [26, 30], reach: 24 },
    rows: SOUTH_INDOORS['food-court'][0],
    teachers: { seller: 2 }, // the tills in the servery and the red hall
    staff: [
      { look: 'cook', spots: [[15.75, 20.6], [15.75, 23]] },
      { look: 'server', spots: [[15.75, 25.4], [15.75, 27.8]] },
      { look: 'server', spots: [[15.75, 30.2]] },
      { look: 'cook', spots: [[15.75, 34.4], [15.75, 36.2]] },
    ].map(post => ({ ...post, yaw: Math.PI / 2, hours: BREAKFAST_TO_CLOSE })),
  }, // prettier-ignore
  // the bookshop at its north end, a house of its own with its own floor
  {
    name: 'bookshop',
    ...{ file: 'food-court', part: 1, most: 16, middle: [31, 9], reach: 12 },
    // On campus the shopkeeper below already works this till.
    rows: SOUTH_INDOORS['food-court'][1].map(row => ({ ...row, staff: false })),
    staff: [{ look: 'shopkeeper', at: { '': 4, leaf: 1 }, spots: [[38.55, 13.6], [38.6, 13.2]], yaw: -Math.PI / 2, hours: [[8.2, 0], [8.4, 1], [20.9, 1], [21, 0]] }],
  }, // prettier-ignore
  {
    name: 'marmara',
    ...{ most: 130, middle: [12, -24], reach: 40 },
    rows: INDOORS_HERE.marmara,
    staff: STAFF_HERE.marmara,
  },
  {
    name: 'saygun',
    ...{ most: 40, middle: [14, 5], reach: 14 },
    rows: INDOORS_HERE.saygun,
    staff: STAFF_HERE.saygun,
  },
  // the hall of the Odeon: whoever waits there for a friend, and one who looks after the door
  {
    name: 'odeon',
    ...{ most: 6, middle: [9, 0], reach: 13 },
    rows: [{ room: 'foyer', does: { phone: 3, read: 2, chat: 3 }, share: 0.6, seats: ['beamSeats'], hours: WAITING }],
    staff: [{ look: 'guard', at: { '': 4, phone: 1 }, spots: [[6, 0.55], [6, 0.85]], yaw: Math.PI / 2, hours: OPEN }],
  }, // prettier-ignore
  all('ff', { most: 830, teachers: 10 }),
  all('fc', { most: 365, teachers: 6 }),
  all('fb', { most: 380, teachers: 4 }),
  all('fa', { most: 315, teachers: 1 }),
  all('fd', { most: 215 }),
  all('v', { most: 480, teachers: 4 }),
  all('meteksan', { most: 50, sellers: { cashier: 3, server: 1, butcher: 1 } }),
  all('sports-hall', { most: 75, dressed: { sport: 18 } }),
  all('a-h-ma', { most: 715, teachers: 28 }),
  all('l', { most: 215, teachers: 17 }),
  all('rectorate-ea', { most: 570, teachers: 28 }),
  all('sa', { dressed: { laboratory: 87 }, most: 240, teachers: 4 }),
  all('ab', { most: 80, teachers: 2 }),
  all('sn', { file: 'sn-sl', part: 0, most: 30, teachers: 1 }),
  all('sl', { dressed: { laboratory: 24 }, file: 'sn-sl', part: 1, most: 90, teachers: 2 }),
  all('sb', { dressed: { laboratory: 2 }, most: 420, teachers: 16 }),
  all('b', { most: 440, teachers: 16, staff: STAFF_HERE.b }),
  all('t', { most: 370, teachers: 8 }),
  all('g', { most: 770, teachers: 32 }),
  all('eb', { most: 430, teachers: 8 }),
  all('ee', { most: 660, teachers: 16 }),
  { name: 'mosque', most: 140, rows: IN_MOSQUE },
  ...Object.entries(DORMS_MOST).map(([name, most]) => all(name, { most, staff: STAFF_HERE[name] })),
];
