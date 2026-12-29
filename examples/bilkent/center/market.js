/**
 * The large supermarket of Bilkent Center, in the plan's own metres (`buildings/center.js`): known to be of the largest kind and to have its tills along the hall; how it is laid out within is a guess, after what such a market is.
 * From the west: fruit and bread, the counters along the north wall, fourteen aisles of shelves, the freezers, and before them the tills.
 *
 * @module
 */
import { openHall } from 'roamwright/geometry/premises/open-hall.js';
import { staffOf } from 'roamwright/geometry/rooms/stands.js';
import { AISLES, COLD, FRESH, FRUIT, PILED, TICKETS, WARES } from './goods.js';

const EAST = Math.PI / 2, // the way a thing looks
  WEST = -Math.PI / 2,
  WALL = { north: 8.15, east: 105.92, west: 26.48 },
  [FIRST, PITCH, RUNS] = [50.2, 3.1, 15], // the shelves: the first, from one to the next, how many
  BLOCKS = [22.75, 38.75], // the middles of the two blocks they stand in
  LONG = 12,
  [TILLS, FIRST_TILL, BETWEEN_TILLS] = [21, 49.5, 2.6],
  SHUT = new Set([1, 4, 6, 9, 11, 13, 15, 16, 18, 19, 20]); // tills nobody sits at just now

const range = (count, make) => Array.from({ length: count }, (_, i) => make(i)),
  shelfAt = i => FIRST + PITCH * i,
  tickets = TICKETS;

const shelves = range(RUNS, i =>
  BLOCKS.map((z, block) => ({
    ...{ thing: 'longShelves', wide: LONG, places: [[shelfAt(i), z, EAST]], tickets },
    shelves: { goods: AISLES[(i + block * 14) % AISLES.length].goods },
  })),
).flat();
const boards = range(RUNS - 1, i =>
  BLOCKS.map(z => ({
    ...{ thing: 'aisleBoard', y: 6, drop: 2.7, places: [[shelfAt(i) + PITCH / 2, z + (z < 30 ? 6.4 : -6.4), 0]] },
    ...{ words: { text: AISLES[i].board }, board: { color: 0x2b5d46 } },
  })),
).flat();

const poster = (x, z, title, price, yaw = 0) => ({
  ...{ thing: 'pricePoster', y: 6, drop: 2.9, places: [[x, z, yaw]] },
  ...{ title: { text: title }, price: { text: price } },
});
const band = (x, wide, text, colour = 0x2b5d46) => ({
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
  { thing: 'coolShelves', wide: 12, places: [[65, 8.72, 0], [77.2, 8.72, 0]], goods: { goods: COLD.dairy, tickets } }, // prettier-ignore
  { thing: 'coolShelves', wide: 12, places: [[89.4, 8.72, 0]], goods: { goods: COLD.deli, tickets } },
  { thing: 'coolShelves', wide: 9.6, places: [[100.4, 8.72, 0]], goods: { goods: COLD.drinks, tickets } },
  { thing: 'coolDoors', wide: 9.6, doors: 12, places: [[105.3, 19, WEST], [105.3, 28.8, WEST], [105.3, 38.6, WEST]], goods: { goods: COLD.frozen, tickets } }, // prettier-ignore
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
    ...{ thing: 'fruitStand', wide: 5.4, sides: 2, places: [[x, 19.4, EAST], [x, 25.6, EAST]] }, // prettier-ignore
    goods: { goods },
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
  {
    thing: 'departmentBand',
    y: 3.1,
    wide: 12,
    places: [[WALL.west + 0.02, 38, EAST]],
    band: { band: 0x5a3a8a },
    words: { text: 'EV  OYUNCAK' },
  },
  { thing: 'displayShelves', wide: 1.8, high: 2.2, shelves: 6, places: [34.4, 36.3, 38.2, 40.1, 42].map(z => [26.55, z, EAST]), goods: [WARES.home.boxes, WARES.toys.boxes, WARES.home.bottles] }, // prettier-ignore
  ...[
    [31, 35.2, PILED.biscuits],
    [35.2, 35.2, PILED.tea],
    [39.4, 35.2, PILED.powder],
    [43.6, 35.2, PILED.water],
    [31, 43.4, PILED.crisps],
    [43.6, 43.4, PILED.paper],
  ].map(([x, z, goods]) => ({ thing: 'palletPile', places: [[x, z, 0]], goods: { goods } })),
  { thing: 'displayShelves', wide: 1.8, high: 1.5, sides: 2, places: [[31, 39.4, 0], [35.2, 39.4, 0], [39.4, 39.4, 0], [43.6, 39.4, 0]], goods: [WARES.toys.boxes, WARES.home.boxes] }, // prettier-ignore
  { thing: 'clothesRail', places: [[35.2, 43.4, 0], [39.4, 43.4, 0]] }, // prettier-ignore
  poster(31, 22.5, 'ELMA', '34,90'),
  poster(35.2, 22.5, 'DOMATES', '29,90'),
  poster(39.4, 22.5, 'PORTAKAL', '24,90'),
  poster(43.6, 22.5, 'PATATES', '14,90'),
  poster(31, 35.2, 'BİSKÜVİ', '19,90'),
  poster(39.4, 35.2, 'DETERJAN', '189,00'),
  poster(43.6, 35.2, 'SU  6 LI', '39,90'),
  poster(99.4, 21.6, 'BEZELYE', '59,90', EAST),
  poster(99.4, 38, 'DONDURMA', '79,90', EAST),
];

// ── Tills, trolleys, and where one packs ──
const till = i => [FIRST_TILL + BETWEEN_TILLS * i, 55, WEST],
  tills = range(TILLS, i => ({
    ...{ thing: 'checkout', places: [till(i)], number: { text: String(i + 1) }, sign: { isOpen: !SHUT.has(i) }, unmanned: SHUT.has(i) },
  })),
  front = [
    { thing: 'watchedWay', places: [[30, 57.4, 0], [33.4, 57.4, 0], [36.8, 57.4, 0]] }, // prettier-ignore
    { thing: 'lowWall', wide: 9.4, places: [[43.4, 57.4, 0]] },
    { thing: 'trolleyRow', places: [[28.2, 61, EAST], [28.2, 63.4, EAST], [28.2, 65.8, EAST]] }, // prettier-ignore
    { thing: 'handBaskets', places: [[39.8, 58.6, 0], [40.6, 58.6, 0]] }, // prettier-ignore
    { thing: 'receptionDesk', places: [[102.6, 61.4, WEST]] },
    { thing: 'palletPile', places: [[44, 60, 0]], goods: { goods: PILED.water } },
    { thing: 'palletPile', places: [[46.4, 60, 0]], goods: { goods: PILED.tea } },
    { thing: 'table', wide: 1.8, deep: 0.7, places: [58, 74, 82].map(x => [x, 60.6, 0]) },
    { thing: 'aisleBoard', y: 6, drop: 2.4, wide: 3, places: [[75.5, 51.4, 0]], words: { text: 'KASALAR' }, board: { color: 0xb3262b } },
    { thing: 'aisleBoard', y: 6, drop: 2.4, wide: 3, places: [[33.4, 58, 0]], words: { text: 'GİRİŞ' }, board: { color: 0x2b5d46 } },
  ];

const THINGS = [...shelves, ...boards, ...counters, ...cold, ...west, ...tills, ...front];

/** The rooms of the market for the plan's storey, and their names. */
export const market = openHall({
  ...{ name: 'market', x: [48.65, 79.65], z: [30.75, 49.2], things: THINGS },
  floor: { surface: 'tile', colour: 0xd6d5cf, wear: 0.25 },
  wall: { surface: 'paint', colour: 0xe4e4de, wear: 0.15, dado: { high: 1.1, surface: 'paint', colour: 0xb9c4bb, wear: 0.3 } },
  ceiling: { surface: 'paint', colour: 0xd2d3d0 },
  lamps: { every: 4.6, power: 1 },
  columns: [
    ...[14.4, 47.3].flatMap(z => [48.65, 64.15, 79.65, 95.15].map(x => [x, z])),
    ...[58.4].flatMap(z => [64.6, 80.2, 95.8].map(x => [x, z])),
  ],
  column: { wide: 0.5, colour: 0xd9dad6 },
});

/** Who keeps its counters and tills, `[x, z]` in the plan. */
export const marketStaff = [
  ...staffOf(THINGS, { looks: { meatCounter: 'butcher', fishCounter: 'butcher' } }),
  // who fills the shelves
  ...[
    [7, 25],
    [2, 36],
    [11, 40],
  ].map(([i, z]) => ({ look: 'stocker', spots: [[shelfAt(i) + 0.98, z, WEST], [shelfAt(i) + 0.98, z + 1.6, WEST]], at: { fill: 6, '': 1 } })), // prettier-ignore
];

const [NORTH, CROSS, FRONT, PAST] = [14, 30.75, 47.2, 62],
  STREET = 73,
  down = (x, from = NORTH, to = FRONT) => [[x, from], [x, to]]; // prettier-ignore
/** The ways through it: across, down each aisle, in by the gates and out past the tills to the hall. */
export const marketWays = [
  ...[NORTH, CROSS, FRONT].map(z => [[29, z], [103, z]]), // prettier-ignore
  ...[29, 33.1, 37.3, 41.5, 45.8, 48.65, 97.2, 102.6].map(x => down(x)),
  ...range(RUNS - 1, i => down(shelfAt(i) + PITCH / 2)),
  [[33.4, STREET], [33.4, FRONT]], // prettier-ignore
  [[30.5, PAST], [101, PAST]], // prettier-ignore
  ...[50, 66, 92].map(x => [[x, PAST], [x, STREET]]), // prettier-ignore
];
