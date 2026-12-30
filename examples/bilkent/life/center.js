/**
 * Who is in Bilkent Center, and when: those of the market with their trolleys and baskets, those of the shops, the cafés and the food hall, and who works there. It is open from ten to ten.
 * @module
 */
import { market, marketStaff, marketWays } from '../center/market.js';

const OPEN = [[9.8, 0], [10.2, 0.35], [12.4, 0.75], [14.5, 0.7], [17.5, 1], [20, 0.9], [21.6, 0.35], [22, 0]], // prettier-ignore
  MEALS = [[9.9, 0], [11.5, 0.3], [12.4, 1], [14, 0.6], [16, 0.35], [18.6, 0.95], [20.5, 0.6], [22, 0]], // prettier-ignore
  COFFEE = [[9.9, 0], [10.6, 0.5], [13, 0.8], [16, 1], [20, 0.9], [22, 0]], // prettier-ignore
  AT_TABLE = { dine: 6, chat: 4, phone: 1 },
  OVER_COFFEE = { drink: 4, chat: 6, phone: 2, read: 1, type: 1 };

const STAY_OUT = market.names.map(room => ({ room, does: 'pass', many: 0, along: [] }));
const shopping = (rooms, many = 3) => rooms.map(room => ({ room, does: 'shop', many, hours: OPEN }));

/** Rows for `peopleIndoors`: one list for the market, one for all the rest. */
export const CENTER = [
  [
    ...market.names.map((room, i) => ({ room, does: 'shop', share: 0.09, hours: OPEN, along: i ? [] : marketWays })),
    { does: 'pass', many: 14 },
  ],
  [
    ...STAY_OUT,
    ...shopping(['newWalk1Back1', 'newWalk1Back2', 'newWalk2Back1', 'newWalk2Back3', 'newWalk3Back1', 'newWalk3Back2', 'newWalk3Back3'], 4),
    ...shopping(['newWalk1Front2', 'newWalk1Front3', 'newWalk2Front3', 'newWalk3Front1', 'newWalk3Front2', 'newWalk3Front3']),
    ...shopping(['street5Back2', 'street5Back3', 'street6Back1', 'street6Back4', 'street2Front1', 'street3Front1', 'street3Front2']),
    ...shopping(['street4Front1', 'street4Front2', 'street4Front3', 'street5Front1', 'street5Front2', 'street5Front3', 'street6Front1', 'street6Front3']), // prettier-ignore
    ...shopping(['departmentStore'], 14),
    { room: 'street6Front4', does: 'work', share: 0.5, hours: OPEN },
    { room: 'foodHall', does: AT_TABLE, share: 0.55, hours: MEALS },
    { room: 'grill', does: AT_TABLE, share: 0.45, hours: MEALS },
    ...['gardenCafe', 'newWalk2Front1', 'street6Back2'].map(room => ({
      room,
      does: OVER_COFFEE,
      share: 0.55,
      minutes: [8, 40],
      hours: COFFEE,
    })),
    ...['street2', 'street3', 'street4', 'street5', 'newWalk1', 'newWalk2', 'glassWalk'].map(room => ({ room, does: 'wait', share: 0.6, hours: OPEN })), // prettier-ignore
    { does: 'pass', many: 46 },
  ],
];

const DAY = [[9.4, 0], [9.6, 1], [22.2, 1], [22.4, 0]]; // prettier-ignore
/** Who works there beside those at the counters and tills: behind the counters of the food hall, guards, a cleaner, who fills the shelves. */
export const CENTER_STAFF = [
  ...marketStaff,
  ...[0, 1, 2, 3, 4, 5].map(i => ({ look: i % 2 ? 'server' : 'cook', spots: [[4.6, 78 + (i + 0.35) * (32 / 6), Math.PI / 2], [4.6, 78 + (i + 0.6) * (32 / 6), Math.PI / 2]], at: { serve: 5, '': 2 } })), // prettier-ignore
  { look: 'guard', spots: [[54.6, 113, 0.6], [55.4, 110.6, 1.2]], at: { '': 6, phone: 1 } }, // prettier-ignore
  { look: 'guard', spots: [[136.4, 113, -0.6], [135.6, 110, -1.2]], at: { '': 6, phone: 1 } }, // prettier-ignore
  { look: 'cleaner', spots: [[70, 71, 1], [73, 72, 2], [76, 71, 0.4], [72, 70, -1]], at: { sweep: 1 }, minutes: [0.3, 0.8] }, // prettier-ignore
].map(post => ({ hours: DAY, ...post }));
