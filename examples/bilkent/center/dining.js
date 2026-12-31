/**
 * The restaurants and cafés by the glass walk of Bilkent Center and under the coloured gable, each as itself. Off photographs of their rooms: Mickey's of February 2024, Big Chefs of November 2023, Arabica of July 2023,
 * Quick China of September 2016. What stood outside the pictures, and how many tables there are, is a guess.
 *
 * @module
 */
import { buttonedChair } from 'roamwright/geometry/rooms/dining-rooms.js';
import { barLine, lampRow, tables, wallBench } from 'roamwright/geometry/rooms/dining-sets.js';
import { BACK, CUPS, LAID, LEFT, RIGHT, SET, UP, armchair, barChair, board, brick, bulb, footed, padded, paint, pipe, plain, restaurant, shade, spots, wood } from './dining-kit.js'; // prettier-ignore

const DARK = { colour: 0x26272a };

// ── Mickey's: buff brick, round booths in tan leather, grey armchairs under orange lamps by the windows ──
const TAN = 0x8f5d38,
  GREY = 0x6d6c6a,
  DEEP_WOOD = 0x3b2a20,
  roundTable = { thing: 'footTable', round: true, top: DEEP_WOOD };
const mickeys = restaurant(
  { sign: 'MICKEY’S', name: 'mickeys', wide: 26, door: 5, browColor: 0x2a2c2e, floor: wood(0x4c3c30), wall: brick(0xb09873), ceiling: DARK, lamps: spots(2.9, 1.15) }, // prettier-ignore
  [71.2, 102, 97.2, 128.3],
  '+z',
  [
    ...barLine({
      ...{ at: [2.3, 11.5], turn: RIGHT, long: 9.4, counter: { color: 0x5b4030, top: 0x7b5638, panel: 0.3 } },
      stools: { thing: 'highStool', high: 0.76, seat: { color: 0x5a3c28 }, every: 0.8 },
      rack: { y: UP, drop: 1.75, wide: 7.4 },
      bears: [
        { thing: 'espressoMachine', along: 3.4, across: -0.05, turn: BACK },
        { ...CUPS, along: 2.3, across: -0.1 },
        { thing: 'till', along: -3.9, turn: BACK },
        { thing: 'orangePress', along: -2.6, across: -0.05 },
      ],
    }),
    { thing: 'bottleRack', wide: 2.2, high: 2.3, wood: DEEP_WOOD, places: [[0.32, 8.6, RIGHT], [0.32, 14.4, RIGHT]] }, // prettier-ignore
    { thing: 'glassRefrigerator', places: [[0.55, 11.5, RIGHT]] },
    // the booths look to the way between them
    { thing: 'roundBooth', cloth: TAN, places: [[9, 6.4, RIGHT], [9, 11, RIGHT], [9, 15.6, RIGHT], [16.4, 6.4, LEFT], [16.4, 11, LEFT], [16.4, 15.6, LEFT]] }, // prettier-ignore
    { ...roundTable, wide: 1.05, places: [9, 16.4].flatMap(u => [6.4, 11, 15.6].map(v => [u, v])) },
    // small round tables down the middle, under the brass
    ...tables({ places: [[12.7, 5.4, 0.4], [12.7, 11.2, 1.2], [12.7, 16.8, 0.8]], ...{ wide: 0.75, chairs: 2, apart: 0.4 }, table: roundTable, chair: armchair(GREY), bears: LAID }), // prettier-ignore
    { thing: 'napkinBox', y: 0.74, places: [[9.1, 6.5], [16.3, 11.1], [9, 15.5]] }, // prettier-ignore
    ...wallBench({
      ...{ at: [25.5, 10.5], turn: LEFT, long: 14, every: 2, bench: { cloth: 0xb08a34, color: 0x2c211b }, chairs: 2 },
      ...{ table: { ...footed(0x7a5436), wide: 1.2, deep: 0.75 }, chair: padded(0x3f5a72, 0x2a2320), bears: [{ thing: 'napkinBox', y: 0.74 }, { thing: 'teaGlass', y: 0.74 }] }, // prettier-ignore
    }),
    ...tables({ places: [[5.2, 20.4], [9.6, 22.6, 0.6], [14, 20.6, 1.1], [18.4, 22.6, 0.3], [22.4, 20.4, 0.9]], ...{ wide: 0.8, chairs: 3, apart: 0.42, short: [1] }, table: roundTable, chair: armchair(GREY), bears: LAID }), // prettier-ignore
    ...[[5.2, 20.4], [9.6, 22.6], [14, 20.6], [18.4, 22.6], [22.4, 20.4]].map(place => ({ thing: 'shadeLamp', shape: 'drum', wide: 0.62, high: 0.36, drop: 1.35, diffuser: true, color: 0xc8642a, lining: 0xe08a48, y: UP, places: [place] })), // prettier-ignore
    { thing: 'ringChandelier', y: UP, wide: 1.7, rings: 2, apart: 0.35, drop: 1.25, color: 0xa07a34, places: [[12.7, 8.7], [12.7, 15]] }, // prettier-ignore
    { thing: 'parlourPalm', places: [[2, 24.6], [12, 25], [24.4, 24.6], [2, 5.2]] }, // prettier-ignore
    pipe(20, [6.4, 13, RIGHT], { color: 0x8a2f25 }),
    pipe(20, [20.4, 13, RIGHT], { color: 0x8a2f25 }),
  ],
  { staff: [1.35, 9.2, RIGHT], seats: ['tubChair', 'paddedChair'] },
);

// ── Big Chefs: honey boards, a long bar before the kitchen under bare bulbs, books, a brown bench ──
const OAK = 0x937f57,
  HONEY = 0x885922;
const bigChefs = restaurant(
  {
    ...{ sign: 'BIG CHEFS STUDIO', name: 'bigChefs', wide: 14.8, door: 4, browColor: 0x7a2a1c, wall: brick(0x8a5a44), ceiling: { colour: 0x55565a }, lamps: spots(2.7, 1.15) }, // prettier-ignore
    // black and white squares before the kitchen
    floor: {
      ...wood(HONEY),
      patches: [
        {
          surface: 'flags',
          colour: 0xb9b6ae,
          seed: 6,
          wear: 0,
          outline: [
            [98.8, 109],
            [98.8, 121],
            [101.6, 121],
            [101.6, 109],
          ],
        },
      ],
    },
  },
  [97.2, 102, 112, 128.3],
  '+z',
  [
    ...barLine({
      ...{ at: [12.6, 13], turn: LEFT, long: 11, counter: { color: 0x6b4a30, top: OAK, panel: 0.22 } },
      stools: { thing: 'highStool', high: 0.76, seat: { color: 0x6a4a30 }, every: 0.95 },
      bears: [
        { thing: 'platePile', along: -3, across: -0.15 },
        { thing: 'breadBasket', along: -1.4 },
        { thing: 'platePile', along: 1.6, across: -0.15 },
        { thing: 'till', along: 4.8, turn: BACK },
      ],
    }),
    ...lampRow({ from: [12.6, 7.6], to: [12.6, 18.4], every: 0.72, y: UP, lamp: { ...bulb(), drop: 1.75 } }),
    { thing: 'busyStove', places: [[14.1, 10.6, LEFT], [14.1, 14.2, LEFT]] }, // prettier-ignore
    { thing: 'steelTable', wide: 1.7, places: [[14.2, 12.4, LEFT]] },
    { thing: 'extractHood', y: 0, wide: 5.6, deep: 1, duct: 1.4, places: [[14.1, 12.4, LEFT]] },
    { thing: 'steamOven', places: [[14.1, 16.2, LEFT]] },
    { thing: 'refrigerator', places: [[14.1, 8.6, LEFT]] },
    { thing: 'bookcase', wide: 1.5, high: 2.5, wood: 0x1f1c1b, places: [[0.32, 2.4, RIGHT], [0.32, 4, RIGHT], [0.32, 20.8, RIGHT]] }, // prettier-ignore
    ...wallBench({ at: [0.45, 12], turn: RIGHT, long: 13, every: 1.85, bench: { cloth: 0x5c3823, back: 1.05 }, chairs: 2, table: { ...board(OAK), wide: 1.25, deep: 0.8 }, chair: buttonedChair(0xa88f72), bears: SET.flat() }), // prettier-ignore
    ...tables({ places: [[5.4, 4.4], [5.4, 8.6], [5.4, 12.8], [5.4, 17]], ...{ wide: 1.6, deep: 0.85, chairs: 4 }, table: board(OAK), chair: padded(0x584c3a, 0x3a2a20), short: [2], bears: LAID }), // prettier-ignore
    ...tables({ places: [[3, 22.6], [7.2, 21.6, 0.7], [11.4, 22.8, 0.2]], ...{ wide: 1.15, chairs: 4, apart: 0.34 }, table: { thing: 'roundTable', wood: OAK }, chair: armchair(0xa07a50), bears: LAID }), // prettier-ignore
    { thing: 'shadeLamp', shape: 'dome', wide: 1.05, high: 0.62, drop: 1.05, bulb: 0.2, color: 0x7c7d7d, lining: 0xe6e2d8, y: UP, places: [[5.4, 6.5], [5.4, 14.9]] }, // prettier-ignore
    { thing: 'slatPanel', lying: true, broad: 0.13, gap: 0.02, wide: 17, high: 0.75, y: 3.3, wood: 0x8b6239, places: [[0.08, 12.4, RIGHT]] }, // prettier-ignore
    pipe(21, [8.8, 13, RIGHT], { wide: 0.5, color: 0x9a9c9e }),
    { thing: 'parlourPalm', places: [[1.4, 25.2], [13.6, 25.2], [13.6, 1.6]] }, // prettier-ignore
  ],
  { staff: [13.35, 13.4, LEFT], seats: ['tubChair', 'paddedChair'] },
);

// ── Arabica: a wooden counter with its name on it, brick, dark boards ──
const arabica = restaurant(
  { sign: 'ARABICA', name: 'arabica', browColor: 0x141414, letters: { color: 0xf0c870, high: 0.5 }, floor: wood(0x6a4835), wall: brick(0x7d5444), ceiling: DARK, lamps: spots(2.7, 1.15), room: { sides: { glassWalk: 'open', wayEast: 'open' } } }, // prettier-ignore
  [112, 102, 126, 128.3],
  '+z',
  [
    ...barLine({
      ...{ at: [11.9, 7.4], turn: LEFT, long: 6, high: 1.04, counter: { color: 0x9a6f45, top: 0x6d4a30, panel: 0.42 } },
      bears: [
        { thing: 'espressoMachine', along: -1.6, across: -0.05, turn: BACK },
        { ...CUPS, along: -0.5, across: -0.12 },
        { thing: 'filterBrewer', along: -2.6, across: -0.05 },
        { thing: 'till', along: 2.2, turn: BACK },
        { thing: 'standingCard', along: 1.4, across: 0.15 },
      ],
    }),
    { thing: 'chilledCase', wide: 1.9, color: 0x9a6f45, places: [[11.86, 11.42, LEFT]] },
    { thing: 'goodsShelves', wide: 2.4, y: 1.5, wood: 0x6d4a30, goods: 'boxes', colors: [0x2b2321, 0xe6dcc8, 0x8a5a34, 0xb98a4a], places: [[13.72, 5.6, LEFT], [13.72, 9.4, LEFT]] }, // prettier-ignore
    { thing: 'coffeeCounter', places: [[13.5, 7.5, LEFT]] },
    { thing: 'menuBoard', lit: true, panels: 5, each: 0.9, high: 0.62, y: 2.35, places: [[13.9, 7.4, LEFT]] },
    ...lampRow({ from: [11.9, 4.6], to: [11.9, 10.2], every: 1.1, y: UP, lamp: shade(0x18191b, { drop: 1.5 }) }),
    ...tables({ places: [[2.6, 3.4], [2.6, 6.2], [5.6, 4.4], [8.7, 3.2], [8.7, 6.4], [5.6, 11.2], [8.7, 11.4]], ...{ wide: 0.75, deep: 0.75, chairs: 3 }, table: footed(0x9a6f45), chair: plain(0x2b211c), bears: LAID }), // prettier-ignore
    ...wallBench({ at: [13.45, 19.4], turn: LEFT, long: 9.6, every: 1.6, bench: { cloth: 0x3a2a22, color: 0x241c18 }, table: { ...footed(0x9a6f45), wide: 0.8, deep: 0.7 }, chair: plain(0x2b211c), bears: [{ thing: 'teaGlass', y: 0.74 }, { thing: 'paperCup', y: 0.74 }] }), // prettier-ignore
    ...tables({ places: [[5.8, 17.4], [8.8, 18.6, 0.8], [5.8, 21.2, 0.3], [8.9, 22.6, 0.6]], ...{ wide: 0.8, chairs: 3, apart: 0.4 }, table: { ...roundTable, top: 0x9a6f45 }, chair: armchair(0x5a3a28), bears: LAID }), // prettier-ignore
    { thing: 'framedPicture', y: 1.5, wide: 1.2, high: 1.5, places: [[13.9, 16.4, LEFT], [13.9, 19.4, LEFT], [13.9, 22.4, LEFT]] }, // prettier-ignore
    { thing: 'parlourPalm', places: [[12.8, 25.2], [4.8, 25.2]] }, // prettier-ignore
    pipe(20, [7.2, 12.6, RIGHT], { color: 0x35363a }),
  ],
  { staff: [12.75, 8.6, LEFT], seats: ['tubChair', 'chair'] },
);

// ── Quick China: the kitchen in glossy red frames, a long counter with its chairs, small white tables ──
const RED = 0x6c0010,
  LACQUER = 0x5a2016;
const quickChina = restaurant(
  { name: 'quickChina', floor: { surface: 'tile', tile: 0.5, colour: 0xecdcbf, wear: 0.2 }, wall: paint(0x8d6a4c), ceiling: { ...paint(0x2b2523), high: UP }, lamps: spots(2.5, 1.2) }, // prettier-ignore
  [142, 94, 152.6, 116],
  '+x',
  [
    ...barLine({
      ...{ at: [11, 7.1], long: 12.6, counter: { color: LACQUER, top: 0x6d2a1c, panel: 0.9 } },
      stools: { ...barChair(0x2a1d1a, 0x4a2018), every: 0.88, off: 0.28 },
      bears: [
        { thing: 'platePile', along: -4.6, across: -0.1 },
        { thing: 'bowlPile', along: -2.4, across: -0.1 },
        { thing: 'platePile', along: 2.6, across: -0.1 },
        { thing: 'till', along: 5.6, turn: BACK },
      ],
    }),
    // the red frames, a band over them up to the ceiling
    { thing: 'piercedWall', wide: 13, high: 3.1, y: 1.1, thick: 0.12, across: 5, head: 'flat', tiers: [{ foot: 0.06, high: 1.35, wide: 2.42 }], of: 'polished', color: RED, places: [[11, 7.66]] }, // prettier-ignore
    { thing: 'busyStove', places: [[8.4, 10, 0], [13.6, 10, 0]] }, // prettier-ignore
    { thing: 'steelTable', wide: 2.6, places: [[11, 10.05]] },
    { thing: 'extractHood', y: 0, wide: 7.6, deep: 1, duct: 1.4, places: [[10.8, 10]] },
    { thing: 'potShelves', places: [[6.2, 10.1]] },
    { thing: 'refrigerator', places: [[15.6, 10]] },
    { thing: 'steelTable', wide: 1.8, places: [[17.4, 10.05]] },
    { thing: 'piercedWall', wide: 2.9, high: UP, thick: 0.12, tiers: [], color: LACQUER, places: [[3.05, 7.66]] },
    { thing: 'piercedWall', wide: 2.6, high: UP, thick: 0.12, tiers: [], color: LACQUER, places: [[18.8, 7.66]] },
    { thing: 'slatPanel', wide: 6.6, high: 3.2, broad: 0.06, gap: 0.05, wood: 0x22201d, places: [[0.08, 3.7, RIGHT]] },
    ...tables({ places: [2, 4.4, 6.8, 15, 17.4, 19.8].flatMap((u, i) => [[u, 1.9 + 0.1 * (i % 2)], [u, 4.1]]), ...{ wide: 0.72, deep: 0.72, chairs: 2 }, table: { ...footed(0xe4e1d8, 0x9da0a2) }, chair: padded(0x1f1f21, 0x1d1b1a), short: [4], bears: LAID }), // prettier-ignore
    { thing: 'shadeLamp', shape: 'drum', wide: 0.5, high: 0.26, drop: 1.5, diffuser: true, color: RED, y: UP, places: [4.4, 11, 17.4].flatMap(u => [[u, 3]]) }, // prettier-ignore
    { thing: 'parlourPalm', places: [[21, 1.2], [21, 5.9]] }, // prettier-ignore
  ],
  { staff: [9, 8.6, 0], seats: ['paddedChair'] },
);

/** By name: the shop as the plan has it, where whoever serves stands, and the seats of its guests. */
export const GLASS_ROOMS = { mickeys, bigChefs, arabica, quickChina };
