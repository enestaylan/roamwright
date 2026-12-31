/**
 * The large supermarket of Bilkent Center, in the plan's own metres (`buildings/center.js`): its floor, lamps, stands, shelves, front and café are after photographs of 2022 to 2026; where each lies within is a guess.
 * From the west: fruit and bread, the café, the counters along the north wall, fourteen aisles of shelves, the freezers, and before them the tills.
 *
 * @module
 */
import { marketAisles, tillLine } from 'roamwright/geometry/premises/market-aisles.js';
import { hallBays, openHall } from 'roamwright/geometry/premises/open-hall.js';
import { lozenges } from 'roamwright/geometry/rooms/dining-rooms.js';
import { tables } from 'roamwright/geometry/rooms/dining-sets.js';
import { DECK } from '../data/center.js';
import { AISLES, COLD, FRESH, FRUIT, PILED, TICKETS, WARES } from './goods.js';

const EAST = Math.PI / 2, // the way a thing looks
  WEST = -Math.PI / 2,
  WALL = { north: 8.15, east: 105.92, west: 26.48 },
  [FIRST, PITCH, RUNS] = [50.2, 3.1, 15], // the shelves: the first, from one to the next, how many
  BLOCKS = [22.75, 38.75], // the middles of the two blocks they stand in
  LONG = 12,
  TILLS = 21,
  GREEN = 0x2b5d46;
const SHUT = Array.from({ length: TILLS }, (_, i) => i).filter(i => i !== 5 && i !== 14); // one lit on each bank

const shelves = marketAisles({
    ...{ first: FIRST, every: PITCH, count: RUNS, blocks: BLOCKS, long: LONG, stock: AISLES, tickets: TICKETS, reach: 2.4 },
    firstNumber: 14,
    numberStep: -1,
    shelves: { edge: 0xbf522c, metal: 0xb3b4ad },
    boards: { y: 6, drop: 2.94, wide: 2, high: 0.62, board: { color: 0xd7d6d2, band: 0x741f34 }, words: { color: 0x26262b, high: 0.145 } },
  }),
  tills = tillLine({ first: 49.5, every: 2.6, count: TILLS, at: 55, shut: SHUT, past: 7 });

// a white card in a black frame over what it is the price of, as they stand in rows over the greengrocer's heaps
const card = (x, z, title, price) => ({
  ...{ thing: 'pricePoster', y: 6, drop: 3.75, wide: 0.42, high: 0.5, head: 0.13, color: 0xf4f3ee, band: 0x1c1c1e, places: [[x, z, EAST]] },
  ...{ title: { text: title, high: 0.055, fit: 0.36 }, price: { text: price, high: 0.13, fit: 0.36, color: 0x1c1c1e } },
});
const poster = (x, z, title, price, yaw = 0) => ({
  ...{ thing: 'pricePoster', y: 6, drop: 2.9, places: [[x, z, yaw]] },
  ...{ title: { text: title }, price: { text: price } },
});
const band = (x, wide, text, colour = GREEN) => ({
  ...{ thing: 'departmentBand', y: 3.1, wide, places: [[x, WALL.north + 0.02, 0]] },
  ...{ band: { band: colour }, words: { text, fit: wide * 0.7 } },
});

// ── The counters along the north wall, with room to work behind them ──
const counters = [
  { thing: 'meatCounter', wide: 3.6, places: [[31.2, 11.2, 0], [34.9, 11.2, 0]], cuts: { goods: FRESH.cuts } }, // prettier-ignore
  { thing: 'fishCounter', wide: 3.6, places: [[39.6, 11.2, 0], [43.3, 11.2, 0]], fish: { goods: FRESH.fish } }, // prettier-ignore
  { thing: 'freshCounter', wide: 3.6, places: [[48, 11.2, 0], [51.7, 11.2, 0], [55.4, 11.2, 0]] }, // prettier-ignore
  { thing: 'steelTable', places: [[31, 8.6, 0], [35, 8.6, 0], [40, 8.6, 0], [44, 8.6, 0], [49, 8.6, 0], [53, 8.6, 0]] }, // prettier-ignore
  { thing: 'steelSink', places: [[37, 8.6, 0], [46.4, 8.6, 0]] }, // prettier-ignore
  { thing: 'refrigerator', places: [[56.6, 8.6, 0], [28.4, 8.6, 0]] }, // prettier-ignore
  { thing: 'lowWall', wide: 2.2, places: [[57.7, 9.5, EAST]] },
  ...[
    [33, 7.4, 'KASAP', 0x9c2414],
    [41.4, 7.4, 'BALIK', 0x1c5a8a],
    [51.7, 11, 'ŞARKÜTERİ', 0x8a5a12],
    [71, 24, 'SÜT  YOĞURT  PEYNİR', 0x1c5aa8],
    [89.4, 12, 'SUCUK  TEREYAĞI', 0x9c2414],
    [100.4, 9.6, 'SOĞUK İÇECEK', 0x2f7a5a],
  ].map(row => band(...row)),
];
const cold = [
  { thing: 'coolShelves', wide: 12, places: [[65, 8.72, 0], [77.2, 8.72, 0]], goods: { goods: COLD.dairy, tickets: TICKETS } }, // prettier-ignore
  { thing: 'coolShelves', wide: 12, places: [[89.4, 8.72, 0]], goods: { goods: COLD.deli, tickets: TICKETS } },
  { thing: 'coolShelves', wide: 9.6, places: [[100.4, 8.72, 0]], goods: { goods: COLD.drinks, tickets: TICKETS } },
  { thing: 'coolDoors', wide: 9.6, doors: 12, places: [[105.3, 19, WEST], [105.3, 28.8, WEST], [105.3, 38.6, WEST]], goods: { goods: COLD.frozen, tickets: TICKETS } }, // prettier-ignore
  ...[18.6, 24.6, 35, 41].map((z, i) => ({ thing: 'coolChest', wide: 3.6, places: [[99.4, z, EAST]], goods: { goods: COLD.laid[i] } })),
];

// ── Fruit, bread, and what is on offer, where one comes in ──
const west = [
  ...[
    [31, FRUIT.sweet],
    [35.2, FRUIT.greens],
    [39.4, FRUIT.sweet.toReversed()],
    [43.6, FRUIT.roots.concat(FRUIT.greens)],
  ].map(([x, goods]) => ({
    ...{ thing: 'fruitStand', wide: 5.4, sides: 2, low: 0.62, places: [[x, 19.4, EAST], [x, 25.6, EAST]] }, // prettier-ignore
    ...{ wood: 0xf2ca05, crateColor: 0x2a876a, frame: 0x1b1c1d, goods: { goods } }, // yellow boards, green crates, black ends
  })),
  { thing: 'breadStand', places: [[27.2, 17, EAST], [27.2, 19.6, EAST], [27.2, 22.2, EAST]], goods: { goods: FRESH.loaves } }, // prettier-ignore
  {
    thing: 'departmentBand',
    y: 3.1,
    wide: 10,
    places: [[WALL.west + 0.02, 19.6, EAST]],
    band: { band: 0x8a5a24 },
    words: { text: 'FIRIN' },
  },
  ...[
    [39.4, 43.4, PILED.biscuits],
    [35.2, 35.2, PILED.tea],
    [39.4, 35.2, PILED.powder],
    [43.6, 35.2, PILED.water],
    [35.2, 43.4, PILED.crisps],
    [43.6, 43.4, PILED.paper],
  ].map(([x, z, goods]) => ({ thing: 'palletPile', places: [[x, z, 0]], goods: { goods } })),
  { thing: 'displayShelves', wide: 1.8, high: 1.5, sides: 2, places: [[35.2, 39.4, 0], [39.4, 39.4, 0], [43.6, 39.4, 0]], goods: [WARES.toys.boxes, WARES.home.boxes].flat() }, // prettier-ignore
  ...[
    [31, ['ELMA', '34,90'], ['ARMUT', '54,90'], ['LİMON', '29,90'], ['PORTAKAL', '24,90']],
    [35.2, ['DOMATES', '39,90'], ['BİBER', '64,90'], ['PATLICAN', '44,90'], ['SALATALIK', '34,90']],
    [39.4, ['PORTAKAL', '24,90'], ['LİMON', '29,90'], ['YEŞİL ELMA', '44,90'], ['ELMA', '34,90']],
    [43.6, ['PATATES', '17,90'], ['SOĞAN', '14,90'], ['DOMATES', '39,90'], ['HAVUÇ', '19,90']],
  ].flatMap(([x, ...rows]) => rows.map(([title, price], i) => card(x, [18, 20.8, 24.2, 27][i], title, price))),
  // pictures of what is sold, high on the bare walls
  { thing: 'framedPicture', wide: 3, high: 1.5, y: 3.9, broad: 0.012, shows: ['stillLife'], places: [[WALL.west + 0.02, 14, EAST], [WALL.west + 0.02, 25, EAST], [WALL.west + 0.02, 44, EAST], [42, WALL.north + 0.02], [61.6, WALL.north + 0.02], [74, WALL.north + 0.02], [WALL.east - 0.02, 24, WEST], [WALL.east - 0.02, 34, WEST]] }, // prettier-ignore
  poster(39.4, 35.2, 'DETERJAN', '189,00'),
  poster(43.6, 35.2, 'SU  6 LI', '39,90'),
  poster(99.4, 21.6, 'BEZELYE', '59,90', EAST),
  poster(99.4, 38, 'DONDURMA', '79,90', EAST),
];

// ── The café of the market: orange chairs at wooden tables under orange glass, a floor of black and white before its counter ──
const oblong = (x0, z0, x1, z1) => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]; // prettier-ignore
const CAFE = { x: [26.5, 32.5], z: [32.6, 46.2] },
  WOOD = { surface: 'wood', colour: 0x6f5a48, wear: 0.2 },
  cafeFloor = [
    { ...WOOD, outline: oblong(29.6, CAFE.z[0], CAFE.x[1], CAFE.z[1]) },
    { surface: 'tile', tile: 0.2, colour: 0xe2dfd8, outline: oblong(CAFE.x[0], CAFE.z[0], 29.6, CAFE.z[1]) },
    ...lozenges({ from: [28.6, 33.1], every: 0.42, across: 3, along: 31, of: [{ half: 0.18, surface: 'tile', colour: 0x26262a }, { half: 0.09, surface: 'tile', colour: 0x6a6864 }] }), // prettier-ignore
  ];
const cafe = [
  ...[[35.6, 'cakeCounter'], [37.2, 'cakeCounter'], [38.8, 'coffeeCounter']].map(([z, thing]) => ({ thing, color: 0x5a4636, places: [[28, z, EAST]] })), // prettier-ignore
  { thing: 'shopCounter', wide: 1.6, color: 0x5a4636, places: [[28, 40.5, EAST]] },
  { thing: 'displayShelves', wide: 1.8, high: 1.2, shelves: 3, metal: 0x5a4636, goods: 'boxes', places: [[26.55, 34.8, EAST]] },
  { thing: 'refrigerator', places: [[26.95, 42.4, EAST]] },
  { thing: 'menuBoard', panels: 4, lit: true, y: 2.05, places: [[WALL.west + 0.02, 38.2, EAST]] },
  {
    thing: 'departmentBand',
    y: 3.1,
    wide: 8,
    places: [[WALL.west + 0.02, 38.2, EAST]],
    band: { band: 0xb3262b },
    words: { text: 'CAFE KASA' },
  },
  ...[30.3, 31.8].flatMap((x, column) =>
    [33.9, 36.6, 39.3, 42, 44.7].flatMap(
      (z, row) =>
      tables({ places: [[x, z + column * 0.12]], wide: 0.7, deep: 0.7, chairs: 2, table: { thing: 'footTable', round: false, top: 0xc49a66, metal: 0x1b1c1e }, chair: { thing: 'shellChair', shell: 0xe26510, color: 0x8a8c8e }, bears: (row + column) % 3 ? [] : [[{ thing: 'napkinBox', y: 0.76 }]] }), // prettier-ignore
    ),
  ),
  { thing: 'shadeLamp', y: 6, drop: 3.3, wide: 0.46, high: 0.2, shape: 'dome', color: 0xe0641c, lining: 0xffb060, places: [30.3, 31.8].flatMap(x => [34.8, 37.2, 40.6, 43.4].map(z => [x, z])) }, // prettier-ignore
];

// ── Tills, trolleys, and where one packs ──
const front = [
  { thing: 'watchedWay', places: [[30, 57.4, 0], [33.4, 57.4, 0], [36.8, 57.4, 0]] }, // prettier-ignore
  { thing: 'lowWall', wide: 9.4, places: [[43.4, 57.4, 0]] },
  { thing: 'trolleyRow', places: [[28.2, 61, EAST], [28.2, 63.4, EAST], [28.2, 65.8, EAST]] }, // prettier-ignore
  { thing: 'handBaskets', places: [[39.8, 58.6, 0], [40.6, 58.6, 0]] }, // prettier-ignore
  { thing: 'receptionDesk', places: [[104.4, 65, WEST]] },
  // where one pays oneself, behind a low rail with its blue sign, and what stands before the front: a lemon tree, a stand of leaflets
  { thing: 'ticketMachine', wide: 0.5, deep: 0.42, high: 1.5, head: 0.16, color: 0xe4e4e0, lit: 0x1f86c8, name: { text: 'JET', high: 0.09, fit: 0.4, color: 0xffffff }, places: [70.6, 72, 73.4, 74.8, 76.2].map(x => [x, 63.1, 0]) }, // prettier-ignore
  { thing: 'lowWall', wide: 7.4, places: [[73.4, 64.5, 0]] },
  { thing: 'litBox', wide: 0.62, high: 0.62, y: 0.22, lit: 0x1f86c8, power: 0.6, color: 0xf2f2ee, name: { text: 'jet', capitals: false, high: 0.24, fit: 0.5, color: 0xffffff }, places: [71.4, 75.4].map(x => [x, 64.6, 0]) }, // prettier-ignore
  { thing: 'weepingFig', places: [[69.2, 66.7]] },
  { thing: 'plinth', wide: 0.66, deep: 0.36, high: 0.72, foot: 0, color: 0xd2520f, places: [[71.4, 67, 0]] },
  { thing: 'litBox', wide: 0.62, high: 1.05, deep: 0.1, y: 0.74, lit: 0xf0b48a, power: 0.5, color: 0x1c1c1e, name: { text: 'MONEY', high: 0.12, fit: 0.5, color: 0xc83010 }, places: [[71.4, 67, 0]] }, // prettier-ignore
  // what is on offer this week, on pallets before the glass
  ...[[46, 'crisps'], [57.4, 'biscuits'], [83.6, 'crisps'], [96.6, 'biscuits']].map(([x, goods]) => ({ thing: 'palletPile', goods: { goods: PILED[goods] }, places: [[x, 60.6, 0], [x + 1.9, 60.6, 0]] })), // prettier-ignore
  {
    thing: 'trolleyRow',
    count: 7,
    places: [[89, 63.4, EAST]],
  },
  // before the glass towards the hall: benches between plants, bins, and what is left of an offer
  { thing: 'paddedBench', wide: 1.8, places: [55, 59, 76, 81, 85, 98].map(x => [x, 66.6, 0]) },
  { thing: 'pottedPlant', places: [53.4, 57, 60.6, 77.6, 83, 86.8, 96.4, 99.6].map(x => [x, 66.8]) },
  { thing: 'sortingBins', places: [62.4, 88.8].map(x => [x, 66.8, Math.PI]) },
  { thing: 'coolingBox', places: [[79, 66.9, Math.PI]] },
  { thing: 'palletPile', places: [44, 79.6].map(x => [x, 63.9, 0]), goods: { goods: PILED.water } },
  { thing: 'palletPile', places: [46.4, 84].map(x => [x, 63.9, 0]), goods: { goods: PILED.tea } },
  // on the way in: plants for sale, and the week's offers
  {
    thing: 'departmentBand',
    y: 3.1,
    wide: 8,
    places: [[WALL.west + 0.02, 52.4, EAST]],
    band: { band: 0x3f7a3a },
    words: { text: 'ÇİÇEK' },
  },
  {
    thing: 'pottedPlant',
    places: [27.2, 28.2, 29.2].flatMap((x, i) => [49.8, 51, 52.2, 53.4, 54.6].map(z => [x + (z % 1) * 0.2, z + i * 0.14])),
  },
  { thing: 'plantTub', places: [50.4, 52.4, 54.4].map(z => [30.4, z]) },
  ...[
    [37.4, 50.6, PILED.powder],
    [40.4, 50.6, PILED.biscuits],
    [43.4, 50.6, PILED.paper],
    [46.4, 50.6, PILED.crisps],
    [37.4, 53.8, PILED.water],
    [43.4, 53.8, PILED.tea],
  ].map(([x, z, goods]) => ({ thing: 'palletPile', places: [[x, z, 0]], goods: { goods } })),
  { thing: 'displayShelves', wide: 1.8, high: 1.5, sides: 2, places: [[40.4, 53.8, 0], [46.4, 53.8, 0]], goods: [WARES.home.boxes, WARES.toys.boxes].flat() }, // prettier-ignore
  poster(37.4, 50.6, 'DETERJAN', '149,00'),
  poster(43.4, 50.6, 'HAVLU KAĞIT', '99,90'),
  { thing: 'aisleBoard', y: 6, drop: 2.4, wide: 3, places: [[75.5, 51.4, 0]], words: { text: 'KASALAR' }, board: { color: 0xb3262b } },
  { thing: 'aisleBoard', y: 6, drop: 2.4, wide: 3, places: [[33.4, 58, 0]], words: { text: 'GİRİŞ' }, board: { color: GREEN } },
];

// Each length of the exposed deck ends at a cut of the hall so it leaves with the shelves under it.
const { bays, cuts } = hallBays(DECK),
  deck = bays.flatMap(({ x, z, wide, deep }) => [
    { thing: 'gridCeiling', y: 5.72, wide, deep, cell: 0.81, main: 3.24, high: 0.28, blade: 0.032, color: 0x82796e, places: [[x, z]] },
    {
      thing: 'airDuct',
      y: 6,
      long: wide,
      wide: 0.47,
      high: 0.33,
      drop: 0.5,
      every: 2.5,
      mouths: 4,
      color: 0x868484,
      places: [[x, z - 1.65]],
    },
  ]),
  tubes = [51.75, 57.95, 64.15, 70.35, 76.55, 82.75, 88.95, 95.15],
  overhead = [
    {
      thing: 'tubeLight',
      y: 6,
      drop: 1.12,
      wide: 3.6,
      deep: 0.16,
      places: [18, 23.5, 28, 33.5, 39, 44].flatMap(z => tubes.map(x => [x, z])),
    },
    {
      thing: 'shadeLamp',
      y: 6,
      wide: 0.62,
      high: 0.46,
      drop: 1.44,
      shape: 'bell',
      color: 0xf3efe6,
      lining: 0xfff4dc,
      diffuser: true,
      places: [12.6, 16.2, 21.6, 25.4, 28.5]
        .flatMap(z => [29, 33.1, 37.3, 41.5, 45.8].map(x => [x, z]))
        .concat([34.2, 36.9, 42.6, 47, 51.6].flatMap(z => [35.2, 39.4, 43.6].map(x => [x, z]))),
    },
  ],
  THINGS = [...shelves.things, ...counters, ...cold, ...west, ...cafe, ...tills.things, ...front, ...deck, ...overhead];

// speckled squares of thirty centimetres under a polish
const FLOOR = { surface: 'tile', tile: 0.3, colour: 0xc4b498, wear: 0.3 };

/** The rooms of the market for the plan's storey, and their names. */
export const market = openHall({
  ...{ name: 'market', ...cuts, things: THINGS },
  floor: FLOOR,
  own: { market4: { floor: { ...FLOOR, patches: cafeFloor } } },
  wall: { surface: 'paint', colour: 0xd8cfba, wear: 0.15, dado: { high: 1.1, surface: 'tile', colour: 0xb9c4bb, wear: 0.05 } },
  ceiling: { surface: 'paint', colour: 0x675e56, high: 6 },
  lamps: { every: 5.6, power: 0.8 },
  columns: [
    // in the lines of the shelves, at their ends, and behind the tills between two of them
    ...[15.9, 45.6].flatMap(z => [0, 5, 10, 14].map(i => [FIRST + PITCH * i, z])),
    ...[63.8, 79.4, 95].map(x => [x, 58.4]),
  ],
  column: { wide: 0.5, colour: 0xd9dad6 },
});

/** One worker covers the adjacent cases of each trade. The lit tills supply their own cashiers. */
export const marketStaff = [
  {
    look: 'butcher',
    spots: [
      [31.2, 10.2],
      [34.9, 10.2],
    ],
  },
  {
    look: 'butcher',
    spots: [
      [39.6, 10.15],
      [43.3, 10.15],
    ],
  },
  {
    look: 'server',
    spots: [
      [48, 10.2],
      [51.7, 10.2],
      [55.4, 10.2],
    ],
  },
];

const ACROSS = [14.35, DECK.z[1], 47.15], // where one crosses from department to department, before and between the shelves
  [WEST_END, SHELVES, SHELVES_END, EAST_END] = [29, DECK.x[1], 95.15, 102.6],
  [PAST, STREET] = [62, 73];
/** The ways through it: across, down each aisle, in by the gates and out past the tills to the hall. */
export const marketWays = [
  ...shelves.ways,
  ...ACROSS.flatMap(z => [[[WEST_END, z], [SHELVES, z]], [[SHELVES_END, z], [EAST_END, z]]]), // prettier-ignore
  [
    [WEST_END, ACROSS[0]],
    [WEST_END, ACROSS[1]],
  ], // the café lies south of it // prettier-ignore
  ...[33.1, 37.3, 41.5, 45.8, SHELVES, SHELVES_END, 97.2, EAST_END].map(x => [[x, ACROSS[0]], [x, ACROSS[2]]]), // prettier-ignore
  [[33.4, STREET], [33.4, ACROSS[2]]], // prettier-ignore
  ...tills.ways,
  [[30.5, PAST], [48.2, PAST]], // prettier-ignore
  ...[66, 92].map(x => [[x, PAST], [x, STREET]]), // prettier-ignore
];
