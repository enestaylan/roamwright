/**
 * Who is in the mosque, and when: the rows of the five prayers by the sun, the imam before them, the women's in the gallery above, a few who sit there between, and those of its other two rooms of prayer
 * and its offices. Rows for `peopleIndoors`, in the frame of `../buildings/mosque.js`: +z is towards Mecca.
 * @module
 */
import { dayOfYear, prayerHours, sunHours } from 'roamwright/math/light/sun-hours.js';
import { gatheringHours } from 'roamwright/motion/towns/place-hours.js';
import { inRows } from 'roamwright/motion/towns/place-spots.js';
import { PITCH } from '../mosque/carpet.js';
import { SEASON, menAtPrayer } from './season.js';

const MEN = menAtPrayer(SEASON),
  IMAM = ['imam'],
  SCARVED = ['headscarf', 'headscarf and trousers', 'lecturer in a scarf'];

// The world's sun rises at six and sets at eighteen: the prayers of the day of the year on which it does here.
const PRAYERS = Object.values(prayerHours(sunHours({ latitude: 39.89, longitude: 32.76, day: dayOfYear(3, 21) }))),
  LONG = 0.35,
  PRAYED = gatheringHours(PRAYERS, { long: LONG }),
  FEW_BETWEEN = gatheringHours(PRAYERS, { long: LONG, quiet: 0.05 }),
  BETWEEN = PRAYED.map(([hour, share]) => [hour, 1 - share]),
  // they wash in the half hour before
  WASHED = gatheringHours(PRAYERS.map(at => at - 0.3), { long: 0.2, before: 0.15, after: 0.1 }), // prettier-ignore
  PRAYING = { name: 'prostrations', hours: gatheringHours(PRAYERS, { long: LONG, before: 0.02, after: 0.02 }) };

const SERVICE = gatheringHours([10.5], { long: 1.1 }),
  OFFICE = [[8.2, 0], [8.8, 1], [12.2, 0.6], [13.4, 1], [17.2, 1], [18, 0]], // prettier-ignore
  EVENING = [[16, 0], [17, 1], [21, 0.6], [22, 0]], // prettier-ignore
  QUIET = { read: 5, listen: 2 };

/**
 * Attendance by room and hour, with the leader ahead of the rows and quieter reading between gatherings.
 * @type {object[]}
 */
export const IN_MOSQUE = [
  { room: 'hall', looks: IMAM, stays: [{ spots: [{ x: 0, z: 10 * PITCH, yaw: 0 }], rest: 'heels', rite: PRAYING }], minutes: [20, 30], hours: PRAYED },
  {
    ...{ room: 'hall', looks: MEN, many: 64, minutes: [15, 35], hours: FEW_BETWEEN },
    // The last two rows spread out beyond the minbar and the reading desk.
    stays: inRows({ x: 0, z: 9 * PITCH, wide: [10.6, 10.6, 10.6, 10.6, 19.8, 19.8], deep: PITCH, fills: 0.7, rest: 'heels', at: { read: 1, listen: 3 }, rite: PRAYING, seed: 4 }),
  },
  { room: 'hall', looks: MEN, does: QUIET, many: 2, seats: ['chair'], minutes: [10, 30], hours: BETWEEN },
  { room: 'ablutions', looks: MEN, does: { listen: 1 }, many: 3, minutes: [2, 4], hours: WASHED },
  { room: 'entry', looks: MEN, does: { chat: 2, listen: 1 }, many: 3, minutes: [1, 4], hours: WASHED },
  // the stair's opening takes the gallery's west corner
  {
    ...{ storey: 1, room: 'gallery', looks: SCARVED, many: 16, minutes: [15, 35], hours: FEW_BETWEEN },
    stays: inRows({ x: 1.4, z: -10 * PITCH, wide: 17.2, rows: 3, deep: PITCH, fills: 0.6, rest: 'heels', at: { read: 1, listen: 3 }, rite: PRAYING, seed: 5 }),
  },
  { storey: 1, room: "women's room", looks: SCARVED, does: { read: 2, chat: 2 }, many: 3, minutes: [5, 20], hours: BETWEEN },
  // the church in the east room, the synagogue in the west one
  { room: 'east room', does: { listen: 1 }, share: 0.75, seats: ['settle'], minutes: [50, 70], hours: SERVICE, rite: { name: 'congregation', hours: SERVICE } },
  { room: 'west room', does: QUIET, many: 5, minutes: [15, 50], hours: EVENING },
  { room: 'west office', does: 'work', many: 2, hours: OFFICE },
  { room: 'east office', does: 'work', many: 2, hours: OFFICE },
  // The straight aisle between the tree beds meets the deep reveal squarely, for every group crossing the court.
  ...[[IMAM, 0], [MEN, 0], [[], 7]].map(([looks, many]) => ({ room: 'court', does: 'pass', looks, many, along: [[[0, -46], [0, -31]]] })),
  { storey: 1, room: 'east seminar', does: 'lecture', share: 0.6, hours: [[13.4, 0], [13.6, 1], [15, 1], [15.1, 0], [18.8, 0], [19, 0.6], [20.4, 0.6], [20.5, 0]] },
  { storey: 1, room: 'landing', does: 'wait', share: 0.5 },
]; // prettier-ignore
