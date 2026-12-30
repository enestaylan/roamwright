/**
 * The large supermarket of Bilkent Center, in the plan's own metres (`buildings/center.js`): known to be of the largest kind and to have its tills along the hall; how it is laid out within is a guess, after what such a market is.
 * From the west: fruit and bread, the counters along the north wall, fourteen aisles of shelves, the freezers, and before them the tills.
 *
 * @module
 */
import { marketAisles, tillLine } from 'roamwright/geometry/premises/market-aisles.js';
import { openHall } from 'roamwright/geometry/premises/open-hall.js';
import { AISLES, COLD, FRESH, FRUIT, PILED, TICKETS, WARES } from './goods.js';

const EAST = Math.PI / 2, // the way a thing looks
  WEST = -Math.PI / 2,
  WALL = { north: 8.15, east: 105.92, west: 26.48 },
  [FIRST, PITCH, RUNS] = [50.2, 3.1, 15], // the shelves: the first, from one to the next, how many
  BLOCKS = [22.75, 38.75], // the middles of the two blocks they stand in
  LONG = 12,
  SHUT = [1, 4, 6, 9, 11, 13, 15, 16, 18, 19, 20], // tills nobody sits at just now
  GREEN = 0x2b5d46;

const shelves = marketAisles({
    ...{ first: FIRST, every: PITCH, count: RUNS, blocks: BLOCKS, long: LONG, stock: AISLES, tickets: TICKETS, reach: 2.4 },
    firstNumber: 14,
    numberStep: -1,
    shelves: { edge: 0xbf522c, metal: 0xb3b4ad },
    boards: { y: 6, drop: 2.94, wide: 2, high: 0.62, board: { color: 0xd7d6d2, band: 0x741f34 }, words: { color: 0x26262b, high: 0.145 } },
  }),
  tills = tillLine({ first: 49.5, every: 2.6, count: 21, at: 55, shut: SHUT, past: 7 });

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
  { thing: 'displayShelves', wide: 1.8, high: 2.2, shelves: 6, places: [34.4, 36.3, 38.2, 40.1, 42].map(z => [26.55, z, EAST]), goods: [WARES.home.boxes, WARES.toys.boxes, WARES.home.bottles].flat() }, // prettier-ignore
  ...[
    [31, 35.2, PILED.biscuits],
    [35.2, 35.2, PILED.tea],
    [39.4, 35.2, PILED.powder],
    [43.6, 35.2, PILED.water],
    [31, 43.4, PILED.crisps],
    [43.6, 43.4, PILED.paper],
  ].map(([x, z, goods]) => ({ thing: 'palletPile', places: [[x, z, 0]], goods: { goods } })),
  { thing: 'displayShelves', wide: 1.8, high: 1.5, sides: 2, places: [[31, 39.4, 0], [35.2, 39.4, 0], [39.4, 39.4, 0], [43.6, 39.4, 0]], goods: [WARES.toys.boxes, WARES.home.boxes].flat() }, // prettier-ignore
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
const front = [
  { thing: 'watchedWay', places: [[30, 57.4, 0], [33.4, 57.4, 0], [36.8, 57.4, 0]] }, // prettier-ignore
  { thing: 'lowWall', wide: 9.4, places: [[43.4, 57.4, 0]] },
  { thing: 'trolleyRow', places: [[28.2, 61, EAST], [28.2, 63.4, EAST], [28.2, 65.8, EAST]] }, // prettier-ignore
  { thing: 'handBaskets', places: [[39.8, 58.6, 0], [40.6, 58.6, 0]] }, // prettier-ignore
  { thing: 'receptionDesk', places: [[104.4, 65, WEST]] },
  { thing: 'steelTable', wide: 1.8, deep: 0.6, places: [55.7, 71.3, 86.9].map(x => [x, 60.2, 0]) },
  // before the glass towards the hall: benches between plants, bins, and what is left of an offer
  { thing: 'paddedBench', wide: 1.8, places: [55, 59, 72, 76, 81, 85, 98].map(x => [x, 66.6, 0]) },
  { thing: 'pottedPlant', places: [53.4, 57, 60.6, 70.4, 74, 77.6, 83, 86.8, 96.4, 99.6].map(x => [x, 66.8]) },
  { thing: 'sortingBins', places: [62.4, 88.8].map(x => [x, 66.8, Math.PI]) },
  { thing: 'coolingBox', places: [[79, 66.9, Math.PI]] },
  { thing: 'palletPile', places: [44, 73].map(x => [x, 63.9, 0]), goods: { goods: PILED.water } },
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
const DECK_X = [26.4, 48.65, 79.65, 106],
  DECK_Z = [7.8, 30.75, 49.2, 68],
  deck = DECK_X.slice(1).flatMap((right, i) => {
    const left = DECK_X[i],
      x = (left + right) / 2,
      wide = right - left - 0.28;
    return DECK_Z.slice(1).flatMap((end, j) => {
      const start = DECK_Z[j],
        z = (start + end) / 2,
        deep = end - start - 0.26;
      return [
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
      ];
    });
  }),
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
      wide: 0.56,
      high: 0.38,
      drop: 1.44,
      shape: 'bell',
      color: 0xeae6de,
      places: [21.6, 28.5, 34.2, 42.6].flatMap(z => [32.6, 38.2, 44.6].map(x => [x, z])),
    },
  ],
  THINGS = [...shelves.things, ...counters, ...cold, ...west, ...tills.things, ...front, ...deck, ...overhead];

/** The rooms of the market for the plan's storey, and their names. */
export const market = openHall({
  ...{ name: 'market', x: DECK_X.slice(1, -1), z: DECK_Z.slice(1, -1), things: THINGS },
  floor: { surface: 'flags', seed: 30, colour: 0xc0b59e, wear: 0.4 }, // speckled squares of thirty centimetres
  wall: { surface: 'paint', colour: 0xe4e4de, wear: 0.15, dado: { high: 1.1, surface: 'tile', colour: 0xb9c4bb, wear: 0.05 } },
  ceiling: { surface: 'paint', colour: 0x675e56, high: 6 },
  lamps: { every: 5.6, power: 0.8 },
  columns: [
    // in the lines of the shelves, at their ends, and behind the tills between two of them
    ...[15.9, 45.6].flatMap(z => [0, 5, 10, 14].map(i => [FIRST + PITCH * i, z])),
    ...[63.8, 79.4, 95].map(x => [x, 58.4]),
  ],
  column: { wide: 0.5, colour: 0xd9dad6 },
});

/** Who fills its shelves; those at the counters and tills come with these. */
export const marketStaff = [
  ...[
    [7, 25],
    [2, 36],
    [11, 40],
  ].map(([i, z]) => ({ look: 'stocker', spots: [z, z + 1.6].map(down => [FIRST + PITCH * i + 0.98, down, WEST]), at: { fill: 6, '': 1 } })), // prettier-ignore
];

const ACROSS = [14.35, 30.75, 47.15], // where one crosses from department to department, before and between the shelves
  [WEST_END, SHELVES, SHELVES_END, EAST_END] = [29, 48.65, 95.15, 102.6],
  [PAST, STREET] = [62, 73];
/** The ways through it: across, down each aisle, in by the gates and out past the tills to the hall. */
export const marketWays = [
  ...shelves.ways,
  ...ACROSS.flatMap(z => [[[WEST_END, z], [SHELVES, z]], [[SHELVES_END, z], [EAST_END, z]]]), // prettier-ignore
  ...[WEST_END, 33.1, 37.3, 41.5, 45.8, SHELVES, SHELVES_END, 97.2, EAST_END].map(x => [[x, ACROSS[0]], [x, ACROSS[2]]]), // prettier-ignore
  [[33.4, STREET], [33.4, ACROSS[2]]], // prettier-ignore
  ...tills.ways,
  [[30.5, PAST], [48.2, PAST]], // prettier-ignore
  ...[66, 92].map(x => [[x, PAST], [x, STREET]]), // prettier-ignore
];
