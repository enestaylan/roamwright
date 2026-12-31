/**
 * Bilkent Center, from the two banks of tills to the cinema. Keep the aisles
 * separate from the street, which crosses the same floor outside the barriers.
 * @module
 */
import { market, marketStaff, marketWays } from '../center/market.js';
import { GLASS_ROOMS } from '../center/dining.js';
import { STATION_ROOMS } from '../center/dining-station.js';
import { DAY, MEALS, OPEN } from '../data/center.js';
import { stationWays } from '../center/station.js';
import { barista, table, trade, turns } from './trading.js';

const shops = [
  ['street2Front1', 'newWalk2Back2'],
  ['street3Front1', 'newWalk1Back2', 'street6Back1'],
  ['street4Front1', 'newWalk2Back1'],
  ['street5Front2', 'newWalk3Back2'],
  ['street6Front1', 'newWalk1Front2', 'street5Back2'],
  ['street3Front2', 'newWalk2Front3', 'street6Back4'],
  ['street4Front2', 'newWalk3Front1', 'street5Back3'],
  ['street6Front2', 'newWalk1Back1', 'fashionHouse'],
  ['street4Front3', 'newWalk2Back3', 'glassWalkFront1'],
  ['street5Front1', 'newWalk3Back1'],
  ['newWalk1Front3', 'newWalk3Front2'],
  ['newWalk3Front3', 'storesWest'],
];
const rooms = { ...GLASS_ROOMS, ...STATION_ROOMS };
const meals = [
  'mickeys',
  'midpoint',
  'bigChefs',
  'quickChina',
  'cozinha',
  'arabica',
  'deliYengec',
  'butcha',
  'pizza',
  'sencam',
  'cakeMe',
  'keffce',
];
/** Who works in which restaurant, where its counter leaves room: at the bar, at the stove behind it, at the grill. Butcha and Deli Yengeç have somebody at the case by the door. */
const looks = {
  mickeys: 'barista',
  arabica: 'barista',
  cakeMe: 'barista',
  keffce: 'server',
  kafesFirin: 'barista',
  midpoint: 'barista',
  bigChefs: 'cook',
  quickChina: 'cook',
  sencam: 'cook',
  pizza: 'cook',
  cozinha: 'server',
};
const post = room => (looks[room] ? { look: looks[room], spots: [rooms[room].staff] } : { look: 'barista', spots: [[151.55, 57.17, 0]] });
const cafes = [
  ['street6Back2', 9],
  ['kafesFirin', 11],
];
const diners = [...meals.map((room, i) => [room, turns(i)]), ...cafes.map(([room, i]) => [room, turns(i)])];
// The aisle between two banks of tables at the north walk coffee counter.
const lineHours = turns(2, 5, 6);
const main = row => ({ storey: 1, ...row });

/** Two visitors crossing together have their own clothes and the same hours. */
export const families = [
  ['ankuva', 1, 'parent', 'girl'],
  ['ankuva', 2, 'uncle', 'boy'],
  ['center', 1, 'aunt', 'girl'],
].map(([file, storey, adult, child]) => {
  const pair = [adult, child];
  return {
    name: file + '-family-' + storey,
    file,
    most: 2,
    looks: pair,
    rows: [
      {
        storey,
        looks: pair,
        does: 'pass',
        many: 2,
        together: [0, 1, 0],
        hours: [
          [10.8, 0],
          [10.9, 1],
          [18.8, 1],
          [18.9, 0],
        ],
      },
    ],
  };
});

/** People in the supermarket, then in the shopping streets. */
export const CENTER = [
  [
    ...market.names.map((room, i) => ({
      room,
      does: 'shop',
      many: [1, 1, 0, 0, 1, 0, 0, 0, 0][i],
      staff: i >= 7,
      hours: i >= 7 ? DAY : OPEN,
      along: i ? [] : marketWays,
    })),
    { does: 'pass', many: 1, hours: turns(0, 1, 9, 10, 11) },
  ].map(main),
  [
    ...market.names.map(room => ({ room, does: 'pass', many: 0, along: [] })),
    ...shops.flatMap((rooms, i) => rooms.map(room => trade(room, turns(i)))),
    ...diners.map(([room, hours]) => table(room, hours, rooms[room]?.seats ?? ['tubChair'], 1)),
    {
      room: 'newWalk2Front1',
      does: 'wait',
      many: 2,
      line: [
        [144.75, 54.1],
        [144.75, 52.65],
      ],
      serves: 28,
      hours: lineHours,
    },
    table('foodHall', MEALS, ['shellChair'], 1),
    { ...table('station', MEALS, ['chair'], 1), along: stationWays },
    { room: 'cinema', does: 'wait', many: 1, staff: 1, isApart: true, hours: turns(3, 4, 6, 8, 9, 10), seats: ['sofa', 'paddedBench'] },
    { does: 'pass', many: 1, hours: turns(0, 1, 2, 9, 10, 11) },
  ].map(main),
];

/** Each bank of food counters has its own turn with the lunch and supper crowds. */
export const CENTER_STAFF = [
  ...marketStaff.map(post => ({ ...post, hours: DAY })),
  barista(144.55, 55.83, lineHours),
  ...diners.filter(([room]) => looks[room] || !rooms[room]).map(([room, hours]) => ({ storey: 1, ...post(room), hours })),
  { look: 'server', spots: [[43.3, 81.7, Math.PI]], hours: turns(0) },
  ...[0, 1, 2, 3, 4, 5].map(i => ({
    look: i % 2 ? 'server' : 'cook',
    spots: [
      [4.72, 80 + (i + 0.35) * 5, Math.PI / 2],
      [4.72, 80 + (i + 0.6) * 5, Math.PI / 2],
    ],
    hours: i ? turns(i, i + 6) : turns(6),
  })),
].map(main);
