/**
 * Who is inside the dormitories that are walked into, and when: a few at their desks, in the kitchens and the study halls, and one behind the desk in each hall. As many fewer walk
 * about outside (`DORM_PART` of `life.js`).
 * @module
 */
const STUDY = [[8, 0.1], [10, 0.4], [13, 0.4], [17, 0.6], [20, 1], [23.5, 0.8], [24, 0.4]], // prettier-ignore
  COOKS = [[7, 0], [7.6, 0.6], [9.5, 0.3], [12, 0.6], [14, 0.3], [18, 1], [21, 0.8], [23.5, 0.2], [24, 0]], // prettier-ignore
  MEALS = [[7.4, 0], [8, 0.5], [9.5, 0.4], [12, 1], [13.6, 0.9], [15, 0.4], [18, 1], [20.5, 0.5], [22, 0]], // prettier-ignore
  DOOR = [[0, 1], [24, 1]], // prettier-ignore
  AT_DESK = { type: 4, read: 3, write: 3, phone: 1 },
  AT_TABLE = { eat: 4, drink: 3, chat: 4, phone: 1 },
  AT_BOOKS = { read: 4, write: 4, type: 4, listen: 1 };

// One at a desk in each of these rooms.
const atDesks = (storey, rooms) =>
  rooms.map(room => ({ storey, room: String(room), does: AT_DESK, many: 1, seats: ['swivelChair'], hours: STUDY }));

// Each yellow house has a different study bedroom in use above the shared mezzanine.
const STEPPED = ['yurt-71', 'yurt-72', 'yurt-73', 'yurt-74'];
const YELLOW_ROOMS = STEPPED.map((name, i) => [name, [
  { storey: 2, room: 'study', does: AT_BOOKS, many: 2, hours: STUDY },
  { storey: 2, room: 'cafeteria', does: AT_TABLE, many: 1, hours: MEALS },
  ...atDesks(3 + i, [(3 + i) * 100 + i + 1]),
]]); // prettier-ignore

/** By the names of the files in `../buildings/`; a storey's number counts from the footing. */
export const DORMS_INDOORS = {
  ...Object.fromEntries(YELLOW_ROOMS),
  'yurt-69': [
    { storey: 2, room: 'study', does: AT_BOOKS, many: 2, hours: STUDY },
    { storey: 3, room: 'common', does: AT_BOOKS, many: 2, hours: STUDY },
    ...atDesks(4, [302, 308, 313]),
  ],
  'yurt-kantini': [
    { storey: 1, room: 'quiet', does: AT_BOOKS, many: 2, hours: STUDY },
    { storey: 2, room: 'dining', does: AT_TABLE, many: 5, hours: MEALS },
  ],
  'yurt-75': [
    { storey: 1, room: 'study', does: AT_BOOKS, many: 2, hours: STUDY },
    { storey: 1, room: 'common', does: AT_TABLE, many: 3, hours: COOKS },
    ...[2, 3, 4].flatMap(storey => [{ storey, room: 'eating', does: AT_TABLE, many: 1, hours: COOKS }, ...atDesks(storey, [storey * 100 + (storey === 3 ? 12 : 33)])]),
  ],
  'yurt-76': [
    { storey: 1, room: 'study', does: AT_BOOKS, many: 1, hours: STUDY },
    { storey: 1, room: 'canteen', does: AT_TABLE, many: 3, hours: MEALS },
    { storey: 1, room: 'games', does: { chat: 3, phone: 2 }, many: 1, hours: COOKS },
    ...[2, 3, 4].flatMap(storey => [{ storey, room: 'eating', does: AT_TABLE, many: 1, hours: COOKS }, ...atDesks(storey, [storey * 100 + (storey === 3 ? 13 : 2)])]),
  ],
  'yurt-77': [
    { storey: 2, room: 'study', does: AT_BOOKS, many: 2, hours: STUDY },
    { storey: 2, room: 'lounge', does: { phone: 3, chat: 3, read: 1 }, many: 1, seats: ['sofa'], hours: COOKS },
    { storey: 3, room: 'kitchen', does: AT_TABLE, many: 2, hours: COOKS },
    { storey: 4, room: 'kitchen', does: AT_BOOKS, many: 1, hours: STUDY },
    ...atDesks(2, [113, 154]),
    ...atDesks(3, [214, 233]),
    ...atDesks(4, [337]),
  ],
  'yurt-78': [
    { storey: 2, room: 'study', does: AT_BOOKS, many: 2, hours: STUDY },
    { storey: 2, room: 'hall', does: { phone: 3, chat: 3, read: 1 }, many: 1, seats: ['sofa'], hours: COOKS },
    { storey: 3, room: 'kitchen', does: AT_TABLE, many: 2, hours: COOKS },
    { storey: 4, room: 'kitchen', does: AT_BOOKS, many: 1, hours: STUDY },
    ...atDesks(2, [131, 146]),
    ...atDesks(3, [233, 247]),
    ...atDesks(4, [315, 374]),
  ],
}; // prettier-ignore

/** Whoever looks after the door sits behind the desk of the hall. */
export const DORMS_STAFF = {
  ...Object.fromEntries(STEPPED.map(file => [file, [{ look: 'guard', at: { '': 4, phone: 1 }, storey: 1, spots: [[7.65, -8.65]], yaw: Math.PI / 2, hours: DOOR }]])),
  'yurt-69': [{ look: 'guard', at: { '': 4, phone: 1 }, storey: 2, spots: [[27.1, -0.6]], yaw: Math.PI / 2, hours: DOOR }],
  'yurt-kantini': [{ look: 'server', storey: 2, spots: [[19.1, -13.3]], yaw: 0, hours: MEALS }],
  'yurt-75': [{ look: 'guard', at: { '': 4, phone: 1 }, storey: 1, spots: [[18.72, -20.7]], yaw: Math.PI / 2, hours: DOOR }],
  'yurt-76': [{ look: 'guard', at: { '': 4, phone: 1 }, storey: 1, spots: [[18.72, -20.7]], yaw: Math.PI / 2, hours: DOOR }],
  'yurt-77': [{ look: 'guard', at: { '': 4, phone: 1 }, storey: 2, spots: [[51.2, -4.45]], yaw: Math.PI, hours: DOOR }],
  'yurt-78': [{ look: 'guard', at: { '': 4, phone: 1 }, storey: 2, spots: [[-7.8, 13.75]], yaw: Math.PI, hours: DOOR }],
}; // prettier-ignore

/** How many of them there are at most, for the lists of the campus. */
export const DORMS_MOST = Object.fromEntries(
  Object.entries(DORMS_INDOORS).map(([file, groups]) => [file, groups.reduce((sum, group) => sum + group.many, DORMS_STAFF[file].length)]),
);
