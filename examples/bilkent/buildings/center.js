/**
 * Bilkent Center (OpenStreetMap way 267154230; map data © OpenStreetMap contributors, ODbL), in metres from the north-west corner of its outline.
 * Known: the outline, the two ways in from the south, a supermarket with its tills along one long hall, food counters in the west, a department store in the south-west corner, a new walk with some twenty
 * shops, a café under a glass roof, the station's end in the east. Guessed: which shop lies where, all inner sizes and heights.
 *
 * @module
 */
import { longArcade } from 'roamwright/geometry/premises/long-arcade.js';
import { shopArcade } from 'roamwright/geometry/premises/shop-arcade.js';
import { MALL_USES } from 'roamwright/geometry/rooms/mall-uses.js';
import { LABELS } from '../center/goods.js';
import { market } from '../center/market.js';
import { DEPARTMENT_CLOTHES, FOOD, GLASS_WALK, NEW_WALK, STREET_NORTH, STREET_SOUTH } from '../center/shops.js';

const HEIGHT = 6,
  SIDEWAYS = Math.PI / 2,
  // where the walks lie, equal z, and the lines all is cut by, equal x
  STREET = [68, 78],
  NEW = [36, 45],
  GLASS = [94, 102],
  [STORES, MARKET_END, STATION] = [26.4, 106, 176];

const CREAM = { surface: 'granite', colour: 0xd8cfc0, wear: 0.2 },
  BANDS = { ...CREAM, stripes: { surface: 'granite', colour: 0x8f8b84, wide: [2.1, 0.7], along: 'z' } },
  // cream and grey bands across the way one walks, light panels, and a dark slab behind the open ceiling
  WALK = {
    ...{ floor: BANDS, wall: { surface: 'paint', colour: 0xd9d9d5, wear: 0.15 } },
    ...{ ceiling: { surface: 'paint', colour: 0x3a3c3e }, lamps: { every: 4.2, power: 0.95 }, dressing: null },
  },
  store = (name, more) => ({ name, dressing: null, lamps: null, ...more }),
  between = (at, parts) => ({ cut: 'x', at, parts });

const marketFront = (from, to, door, along, sign) => ({
  ...{ thing: 'shopFront', wide: to - from, high: 5, brow: 1.1, door, along, places: [[(from + to) / 2, STREET[0], 0]] },
  ...{ browColor: 0xb3262b, name: sign ? { text: sign } : null },
});
const board = (x, z, yaw, text) => ({
  ...{ thing: 'aisleBoard', y: HEIGHT - 0.4, drop: 1.1, wide: 2.6, high: 0.62, places: [[x, z, yaw]] },
  ...{ board: { color: 0x26292c }, words: { text } },
});

// ── The long street, from the food hall in the west to the station: known, "a very long corridor" of shops with the market's tills along it ──
const STREET_CUTS = [STORES, 53, 79.65, MARKET_END, 138],
  street = longArcade({
    ...{ name: 'street', area: [0, STREET[0], STATION, STREET[1]], at: STREET_CUTS, height: HEIGHT, walk: WALK },
    back: { deep: 11.5, shops: [null, null, null, null, ...STREET_NORTH] },
    front: {
      deep: 16,
      shops: [
        null,
        { from: 34, shops: STREET_SOUTH[0] },
        { from: 62, shops: STREET_SOUTH[1] },
        STREET_SOUTH[2],
        { to: 129, shops: STREET_SOUTH[3] },
        STREET_SOUTH[4],
      ],
    },
    own: {
      street1: {
        sides: { foodHall: 'open' },
        things: [
          ...[['ÇINAR'], ['DERE', 0x2f7a5a], ['KUZEY', 0xc4561a]].map(([text, lit], i) => ({
            thing: 'bankMachine',
            name: { text },
            lit,
            places: [[2.4 + i, 68.08, 0]],
          })),
          board(22, 73, SIDEWAYS, 'YEMEK  MARKET'),
        ],
      },
      street2: { sides: { foodHall: 'open', market7: 'open' }, things: [marketFront(STORES, 53, 14, 0.3, null)] },
      street3: {
        sides: { wayWest: 'open', market7: 'open', market8: 'open' },
        things: [marketFront(53, 79.65, 16, 0.5, 'TURNAGÖL MARKET'), board(57.5, 77, 0, 'ÇIKIŞ')],
      },
      street4: {
        sides: { market9: 'open' },
        things: [marketFront(79.65, MARKET_END, 16, 0.5, null), board(94, 73, SIDEWAYS, 'KASALAR  MARKET')],
      },
      street5: { sides: { wayEast: 'open' }, things: [board(133.5, 77, 0, 'ÇIKIŞ')] },
    },
  }),
  [, south2, south3, south4, south5, south6] = street.stretches.map(({ front }) => front),
  [north5, north6] = street.stretches.slice(4).map(({ back }) => back);

// ── The new walk; north of it the house ends where the last shop does ──
const newWalk = longArcade({
    ...{
      name: 'newWalk',
      area: [MARKET_END, NEW[0], 215.2, NEW[1]],
      at: [138, STATION],
      height: HEIGHT,
      walk: { ...WALK, dress: { seats: 12 } },
    },
    back: { deep: 14, shops: NEW_WALK.back },
    front: { deep: 11.5, shops: NEW_WALK.front },
  }),
  northEast = {
    cut: 'z',
    at: [NEW[0] - 14, NEW[0], NEW[1], NEW[1] + 11.5],
    parts: [
      store('storesNorth'),
      between(
        [138, STATION],
        newWalk.stretches.map(({ back }) => back),
      ),
      between([215.2], [newWalk.walk, store('walkEnd')]),
      between([138, STATION, 215.2], [...newWalk.stretches.map(({ front }) => front), store('frontEnd')]),
      between([138, STATION], [north5, north6, store('storesEast')]),
    ],
  };

// ── South of the street ──
const FOOD_ROOM = { ...WALK, floor: { surface: 'tile', colour: 0xcfc6b4, wear: 0.3 } },
  foodHall = shopArcade({
    ...{ area: [0, STREET[1], 34, 110], along: 'z', height: HEIGHT },
    walk: {
      ...{ ...FOOD_ROOM, name: 'foodHall', towards: '+x', use: MALL_USES.foodCourt, dress: { seats: 0, bins: 14, lights: 4.6 } },
      things: [
        { thing: 'planter', places: [100, 103, 106].map(z => [33.2, z, SIDEWAYS]) },
        { thing: 'trayTrolley', places: [92, 93.4].map(z => [32.8, z, -SIDEWAYS]) },
      ],
    },
    back: { deep: 6.5, shops: FOOD },
  }).rooms,
  high = { surface: 'paint', colour: 0xdedfdc, high: 4.6 },
  departmentStore = {
    ...{ name: 'departmentStore', use: MALL_USES.departmentStore, sides: { wayWest: 'open' }, towards: '-x', dressing: null },
    ...{ floor: { surface: 'wood', colour: 0xb39a7c }, ceiling: high, lamps: { every: 3.4, power: 1 }, style: DEPARTMENT_CLOTHES },
  },
  furnitureStore = {
    ...{ name: 'furnitureStore', use: MALL_USES.furnitureShop, sides: { wayEast: 'open' }, towards: '-x', dressing: null },
    ...{ floor: { surface: 'wood', colour: 0x9a7a58 }, ceiling: high, lamps: { every: 3.6, power: 0.9 } },
  };

// the two ways in, each as broad as its glass front
const glazed = { wide: 7, high: 4.6, across: 4, up: [2.5, 2.1], frame: 0x2c3032 },
  WAY_IN = { ...WALK, dress: { seats: 0, bins: 0 } },
  DOORS = { wide: 2.8, kind: 'sliding', leaves: 2, glazed };
const wayWest = shopArcade({
    ...{ area: [53, STREET[1], 62, 116], height: HEIGHT },
    walk: { ...WAY_IN, name: 'wayWest', doors: [{ at: [57.7, 116.1], ...DOORS }] },
  }).rooms,
  wayEast = shopArcade({
    ...{ area: [129, STREET[1], 138, 116], height: HEIGHT },
    walk: { ...WAY_IN, name: 'wayEast', doors: [{ at: [133.7, 116.2], ...DOORS }] },
  }).rooms;

// By the second walk: a café and a restaurant under three glass roofs.
const glass = shopArcade({
  ...{ area: [62, GLASS[0], 129, 116], along: 'x', height: HEIGHT },
  walk: {
    ...{ ...WALK, name: 'glassWalk', sides: { wayWest: 'open', wayEast: 'open' }, dress: { grid: 0, lights: 0, seats: 11 } },
    rooflights: { at: [74, 95.5, 117].map(x => [x, 98, 14, 4.4]), glass: 0x9fc4c0 },
  },
  front: { deep: 14, shops: GLASS_WALK },
}).rows;

const southSide = between(
  [53, 62, 129, 138],
  [
    {
      ...{ cut: 'z', at: [110] },
      parts: [between([34], [foodHall, { cut: 'z', at: [STREET[1] + 16], parts: [south2, store('storesSouth')] }]), departmentStore],
    },
    wayWest,
    { cut: 'z', at: GLASS, parts: [between([79.65, MARKET_END], [south3, south4, south5]), glass.walk, glass.front] },
    wayEast,
    { cut: 'z', at: [STREET[1] + 16], parts: [south6, furnitureStore] },
  ],
);

const OUTLINE = [
  ...[[0, 0.4], [0, 138.1], [8, 138.1], [8.2, 153.6], [36.6, 153.9], [43.9, 150.2], [46.4, 150.3], [46.3, 138.2], [40.8, 138.2], [40.8, 116.1]], // prettier-ignore
  ...[[71.2, 116], [71.2, 128.3], [122.4, 128.4], [122.4, 116.2], [152.8, 116.1], [152.7, 138.1], [218.5, 138.2], [218.5, 130.8], [226.9, 130.7]], // prettier-ignore
  ...[[226.8, 122.9], [230.9, 122.9], [230.9, 41.8], [215.2, 41.7], [215.2, 7.8], [26.4, 7.8], [26.4, 0.4]], // prettier-ignore
];

/** The storey one comes in on; the two below it, with the cinema, come with the next piece. */
export default {
  name: 'Bilkent Center',
  at: [689.5, -1723.1],
  turn: 0.0159,
  outline: OUTLINE,
  style: { rail: { glass: true, colour: 0x6c7174, hand: 0x2c3032 }, dressing: null },
  front: {
    ...{ wall: { surface: 'render', colour: 0xd9d2c2, wear: 0.3 }, windows: null },
    crown: { high: 1.1, out: 0.12, surface: 'metal', colour: 0x5a6064 },
    base: { high: 0.7, out: 0.04, surface: 'stone', colour: 0x8f8a80 },
  },
  fronts: [
    { near: [97, 128.4], glazed: { across: 24, up: [2.6, 1.9, 1.1], frame: 0x2c3032 } },
    { near: [0, 94], windows: { every: 4, width: 3, sill: 0.5, head: 3.6, panes: [3, 1], frame: 0x2c3032 } },
  ],
  storeys: [
    {
      height: HEIGHT,
      rooms: {
        cut: 'z',
        at: [STREET[0], STREET[1]],
        parts: [
          between([STORES, MARKET_END], [store('storesWest'), market.rooms, northEast]),
          between([STATION], [street.walk, store('stationNorth')]),
          between([STATION], [southSide, store('station')]),
        ],
      },
    },
  ],
};

/** What its goods wear. */
export const labels = LABELS;

const eye = 1.65;
/** What lies in the middle of its page's land. */
export const middle = [115, 77];

/** Where to stand for a look at each part of the house, for its page (`building.html?name=center`). */
export const views = [
  { name: 'tills', eye: [70.5, eye, 62.6], look: [58, 1.1, 53] },
  { name: 'market', eye: [34, eye, 62], look: [38, 1.4, 30] },
  { name: 'fruit', eye: [29.4, eye, 31.6], look: [36, 0.8, 21] },
  { name: 'aisle', eye: [57.95, eye, 46.6], look: [57.95, 1.3, 30] },
  { name: 'counters', eye: [47, eye, 14.6], look: [34, 1.2, 10] },
  { name: 'cold', eye: [66, eye, 13], look: [84, 1.1, 8.6] },
  { name: 'freezers', eye: [102.4, eye, 45], look: [103, 1, 24] },
  { name: 'street', eye: [110, eye, 74.4], look: [80, 2, 72.4] },
  { name: 'west street', eye: [54, eye, 75], look: [20, 1.8, 72] },
  { name: 'food', eye: [30, eye, 81], look: [8, 1.4, 98] },
  { name: 'new walk', eye: [112, eye, 41.6], look: [150, 2, 40] },
  { name: 'glass walk', eye: [66, eye, 99.6], look: [96, 2.2, 99] },
  { name: 'coat shop', eye: [110, eye, 35.2], look: [124, 1.5, 24] },
  { name: 'toy shop', eye: [101, eye, 80], look: [96, 1.3, 91] },
  { name: 'bookshop', eye: [88, eye, 80], look: [82, 1.3, 91] },
  { name: 'cafe', eye: [76, eye, 104], look: [90, 1.2, 118] },
  { name: 'department store', eye: [51, eye, 113.4], look: [24, 1.2, 128] },
  { name: 'way in', eye: [57.6, eye, 113], look: [57.6, 2, 84] },
  { name: 'south door', eye: [48, 1.7, 131], look: [60, 2.6, 116] },
  { name: 'south front', eye: [60, 6, 160], look: [96, 3, 122] },
];
