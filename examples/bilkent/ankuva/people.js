/**
 * The court, gallery and games in inside/120–122. Keep the family on the walks
 * and leave the lower entrance and the stairs free for those passing through.
 * @module
 */
import { BOWLING, FOUL, PAIRS } from '../data/ankuva.js';
import { COFFEE, OPEN } from '../data/center.js';
import { barista, table, trade, turns } from '../life/trading.js';

const upstairs = [
  ['bookshop'],
  ['eyewear', 'accessories'],
  ['jeweller', 'dresses'],
  ['engraver', 'leather'],
  ['boutique', 'knitwear'],
  ['tailor'],
  ['fashion', 'studio'],
  ['barber', 'textiles'],
  ['park', 'suits'],
  ['confectionery'],
  ['menswear'],
  ['furnishings'],
];

/** The Jolly desk and café keep longer hours than the surrounding shops. */
export const rows = [
  { storey: 1, room: 'hall', does: { chat: 5, phone: 1 }, many: 1, hours: OPEN, spots: [[68.64, 36.95, 0]], minutes: [1, 3] },
  { ...table('lokal', COFFEE, ['paddedChair']), does: { drink: 5, chat: 4 }, staff: false, minutes: [5, 25] },
  ...['stationery', 'salon', 'shoes', 'gifts', 'beauty', 'chemist'].map((room, i) => trade(room, turns(i, i + 6))),
  table('kitchen', turns(1, 2)),
  table('grill', turns(3, 8)),
  table('booths', turns(4, 9), undefined, 1),
  table('restaurant', turns(6, 7), ['paddedChair'], 1),
  table('coffee', turns(0, 5)),
  table('sweets', turns(10), ['tubChair']),
  table('pastry', turns(11), ['tubChair']),
  { storey: 1, room: 'travel', does: 'work', many: 1, seats: ['swivelChair'], hours: turns(1, 4), isApart: true },
  { storey: 1, does: 'pass', many: 1, hours: turns(0, 9, 10, 11) },
  ...upstairs.flatMap((rooms, i) => rooms.map(room => trade(room, turns(i), 2))),
  { storey: 2, does: 'pass', many: 1, hours: turns(0, 9, 10, 11) },
  trade(
    'rollhouse',
    [
      [10.8, 0],
      [10.9, 1],
      [20.8, 1],
      [21, 0],
    ],
    0,
  ),
  ...BOWLING.played.map((number, i) => ({
    game: {
      lane: { x: PAIRS[number / 2 - 1], z: FOUL, y: -BOWLING.height, approach: BOWLING.edge - FOUL },
      hours: OPEN,
      seed: i,
      speed: i ? 6.75 : 7.4,
      offset: i ? -1.37 : 1.24,
    },
  })),
  { storey: 0, room: 'bowling', does: 'wait', seats: ['shellChair'], many: 1, isApart: true, hours: OPEN },
];

/** Lokal and the two pâtisseries, on the same turns as their customers. */
export const staff = [barista(43.65, 59.75, OPEN), barista(105.6, 10.63, turns(10), 0), barista(51.55, 10.45, turns(11), 0)];
