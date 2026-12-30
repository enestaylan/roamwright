/**
 * Who is in Bilkent Center, and when: those of the market with their trolleys and baskets, those of the shops, the cafés and the food hall, and who works there. It is open from ten to ten.
 * @module
 */
import { market, marketStaff, marketWays } from '../center/market.js';
import { stationWays } from '../center/station.js';

const MAIN = 1, // the storey all of it lies on, over the hall of the travelators
  OPEN = [[9.8, 0], [10.2, 0.35], [12.4, 0.75], [14.5, 0.7], [17.5, 1], [20, 0.9], [21.6, 0.35], [22, 0]], // prettier-ignore
  MEALS = [[9.9, 0], [11.5, 0.3], [12.4, 1], [14, 0.6], [16, 0.35], [18.6, 0.95], [20.5, 0.6], [22, 0]], // prettier-ignore
  COFFEE = [[9.9, 0], [10.6, 0.5], [13, 0.8], [16, 1], [20, 0.9], [22, 0]], // prettier-ignore
  AT_TABLE = { dine: 6, chat: 4, phone: 1 },
  OVER_COFFEE = { drink: 4, chat: 6, phone: 2, read: 1, type: 1 };

const STAY_OUT = market.names.map(room => ({ room, does: 'pass', many: 0, along: [] }));
const shopping = (rooms, many = 3) => rooms.map(room => ({ room, does: 'shop', many, hours: OPEN }));

const [WEST_SHOPS, NEW_SHOPS] = [
  // by the names the walks give them, those one cannot buy in left out
  ['street2Front1', 'street2Front2', 'street3Front1', 'street3Front2', 'street4Front1', 'street4Front2', 'street4Front3', 'street5Front1', 'street5Front2', 'street6Front1', 'street6Front2', 'street5Back2', 'street5Back3', 'street6Back1', 'street6Back4'], // prettier-ignore
  ['newWalk1Back1', 'newWalk1Back2', 'newWalk2Back1', 'newWalk2Back2', 'newWalk2Back3', 'newWalk3Back1', 'newWalk3Back2', 'newWalk1Front2', 'newWalk1Front3', 'newWalk2Front3', 'newWalk3Front1', 'newWalk3Front2', 'newWalk3Front3'], // prettier-ignore
];

/** Rows for `peopleIndoors`: one list for the market, one for all the rest. */
export const CENTER = [
  [
    ...market.names.map((room, i) => ({ room, does: 'shop', share: 0.09, hours: OPEN, along: i ? [] : marketWays })),
    { does: 'pass', many: 14 },
  ],
  [
    ...STAY_OUT,
    ...shopping(WEST_SHOPS),
    ...shopping(NEW_SHOPS, 4),
    ...shopping(['fashionHouse'], 14),
    { room: 'foodHall', does: AT_TABLE, share: 0.55, hours: MEALS },
    ...['mickeys', 'bigChefs', 'quickChina', 'butcha', 'pizza', 'cozinha', 'midpoint', 'deliYengec', 'sencam'].map(room => ({ room, does: AT_TABLE, share: 0.42, hours: MEALS })), // prettier-ignore
    ...['arabica', 'newWalk2Front1', 'street6Back2', 'kafesFirin', 'keffce', 'cakeMe'].map(room => ({
      ...{ room, does: OVER_COFFEE, share: 0.5 },
      ...{ minutes: [8, 40], hours: COFFEE },
    })),
    { room: 'station', does: AT_TABLE, share: 0.45, hours: MEALS, along: stationWays },
    ...['street2', 'street3', 'street4', 'street5', 'street6', 'newWalk1', 'newWalk2', 'glassWalk', 'wayEast', 'wayWest'].map(room => ({ room, does: 'wait', share: 0.5, hours: OPEN })), // prettier-ignore
    { does: 'pass', many: 46 },
  ],
].map(rows => rows.map(row => ({ storey: MAIN, ...row })));

const DAY = [[9.4, 0], [9.6, 1], [22.2, 1], [22.4, 0]]; // prettier-ignore
/** Who works there beside those at the counters and tills: behind the counters of the food hall, guards, a cleaner, who fills the shelves. */
export const CENTER_STAFF = [
  ...marketStaff,
  ...[0, 1, 2, 3, 4, 5].map(i => ({ look: i % 2 ? 'server' : 'cook', spots: [[4.6, 80 + (i + 0.35) * 5, Math.PI / 2], [4.6, 80 + (i + 0.6) * 5, Math.PI / 2]], at: { serve: 5, '': 2 } })), // prettier-ignore
  { look: 'guard', spots: [[128.4, 113, 0.6], [128.8, 110.6, 1.2]], at: { '': 6, phone: 1 } }, // prettier-ignore
  { look: 'guard', spots: [[60.4, 97.6, -0.6], [60, 95, -1.2]], at: { '': 6, phone: 1 } }, // prettier-ignore
  { look: 'cleaner', spots: [[70, 71, 1], [73, 72, 2], [76, 71, 0.4], [72, 70, -1]], at: { sweep: 1 }, minutes: [0.3, 0.8] }, // prettier-ignore
].map(post => ({ storey: MAIN, hours: DAY, ...post }));
