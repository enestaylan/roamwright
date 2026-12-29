/**
 * Bilkent Center (OpenStreetMap way 267154230; map data © OpenStreetMap contributors, ODbL), in metres from the north-west corner of its outline.
 * Known: the outline, the two ways in from the south, a supermarket with its tills along one long hall, food counters in the west, a department store in the south-west corner, a new walk with some twenty
 * shops, a café under a glass roof, the station's end in the east. Guessed: which shop lies where, all inner sizes and heights.
 *
 * @module
 */
import { shopArcade } from 'roamwright/geometry/premises/shop-arcade.js';
import { LABELS } from '../center/goods.js';
import { market } from '../center/market.js';
import { FOOD, GLASS_WALK, NEW_WALK, STREET_NORTH, STREET_SOUTH } from '../center/shops.js';

const HEIGHT = 6,
  // where the walks and the rows of shops lie, equal x or z
  STREET = [68, 78],
  NEW = [36, 45],
  GLASS = [94, 102],
  [STORES, MARKET_END, STATION] = [26.4, 106, 176];

const CREAM = { surface: 'granite', colour: 0xd8cfc0, wear: 0.2 },
  banded = along => ({ ...CREAM, stripes: { surface: 'granite', colour: 0x54575a, wide: [1.1, 1.1], along } }),
  DARK_SLAB = { surface: 'paint', colour: 0x3a3c3e },
  GREY_PANELS = { surface: 'paint', colour: 0xd9d9d5, wear: 0.15 };

const walkWords = (name, along, more = {}) => ({
  ...{ name, floor: banded(along), wall: GREY_PANELS, ceiling: DARK_SLAB, lamps: { every: 4.8, power: 0.65 } },
  ...more,
});
const store = (name, more) => ({ name, dressing: null, lamps: null, ...more });

// A row of shops along a walk that is told elsewhere: its rooms, and the fronts that stand in the walk.
function shopsAlong({ from, to, line, deep, side, shops, walk }) {
  const area = side === 'back' ? [from, line - deep, to, line + 10] : [from, line - 10, to, line + deep],
    { rows, shops: laid } = shopArcade({
      ...{ area, along: 'x', height: HEIGHT, [side]: { deep, shops } },
      walk: { name: walk, dress: { grid: 0, lights: 0, seats: 0, bins: 0 } },
    });
  return { row: rows[side], fronts: rows.walk.things, laid };
}
// One stretch of a walk by itself, with what stands and hangs in it.
const stretch = (area, { name, along = 'x', dress, things = [], ...more }) =>
  shopArcade({ area, along, height: HEIGHT, walk: { ...walkWords(name, along === 'x' ? 'z' : 'x', more), dress, things } }).rows.walk;

// ── The long street, in stretches with nothing between them ──
const south = {
  west: shopsAlong({ from: 34, to: 53, line: STREET[1], deep: 16, side: 'front', shops: STREET_SOUTH.west, walk: 'street2' }),
  middle1: shopsAlong({ from: 62, to: 79.65, line: STREET[1], deep: 16, side: 'front', shops: STREET_SOUTH.middle1, walk: 'street3' }),
  middle2: shopsAlong({
    from: 79.65,
    to: MARKET_END,
    line: STREET[1],
    deep: 16,
    side: 'front',
    shops: STREET_SOUTH.middle2,
    walk: 'street4',
  }),
  middle3: shopsAlong({
    from: MARKET_END,
    to: 129,
    line: STREET[1],
    deep: 16,
    side: 'front',
    shops: STREET_SOUTH.middle3,
    walk: 'street5',
  }),
  east: shopsAlong({ from: 138, to: STATION, line: STREET[1], deep: 16, side: 'front', shops: STREET_SOUTH.east, walk: 'street6' }),
};
const link = (shops, sides) =>
  shops.map(shop =>
    shop.name in sides
      ? { ...shop, room: { sides: sides[shop.name], floor: CREAM, lamps: { every: 4, power: 0.7 }, ceiling: null } }
      : shop,
  );
const north5 = shopsAlong({
  ...{ from: MARKET_END, to: 138, line: STREET[0], deep: 11.5, side: 'back', walk: 'street5' },
  shops: link(STREET_NORTH.slice(0, 3), { linkWest: { street5: 'open', passWest: 'open' } }),
});
const north6 = shopsAlong({
  ...{ from: 138, to: STATION, line: STREET[0], deep: 11.5, side: 'back', walk: 'street6' },
  shops: link(STREET_NORTH.slice(3), { linkEast: { street6: 'open', passEast: 'open' } }),
});

const marketFront = (from, to, door, along, sign) => ({
  ...{ thing: 'shopFront', wide: to - from, high: 5, brow: 1.1, door, along, places: [[(from + to) / 2, STREET[0], 0]] },
  ...{ browColor: 0xb3262b, name: sign ? { text: sign } : null },
});
const board = (x, z, yaw, text) => ({
  ...{ thing: 'aisleBoard', y: HEIGHT - 0.4, drop: 1.1, wide: 2.6, high: 0.62, places: [[x, z, yaw]] },
  ...{ board: { color: 0x26292c }, words: { text } },
});
const SIDEWAYS = Math.PI / 2;
const street = {
  cut: 'x',
  at: [STORES, 53, 79.65, MARKET_END, 138],
  parts: [
    stretch([0, STREET[0], STORES, STREET[1]], {
      ...{ name: 'street1', sides: { foodHall: 'open' } },
      things: [
        { thing: 'bankMachine', name: { text: 'ANADOLU' }, places: [[2.4, 68.08, 0]] },
        { thing: 'bankMachine', name: { text: 'PINAR' }, places: [[3.4, 68.08, 0]], lit: 0x2f7a5a },
        { thing: 'bankMachine', name: { text: 'KUZEY' }, places: [[4.4, 68.08, 0]], lit: 0xc4561a },
        board(22, 73, SIDEWAYS, 'YEMEK  MARKET'),
      ],
    }),
    stretch([STORES, STREET[0], 53, STREET[1]], {
      ...{ name: 'street2', sides: { street1: 'open', foodHall: 'open', market7: 'open' } },
      things: [marketFront(STORES, 53, 14, 0.3, null), ...south.west.fronts],
    }),
    stretch([53, STREET[0], 79.65, STREET[1]], {
      ...{ name: 'street3', sides: { street2: 'open', wayWest: 'open', market7: 'open', market8: 'open' } },
      things: [marketFront(53, 79.65, 16, 0.5, 'TURNAGÖL MARKET'), ...south.middle1.fronts, board(57.5, 77, 0, 'ÇIKIŞ')],
    }),
    stretch([79.65, STREET[0], MARKET_END, STREET[1]], {
      ...{ name: 'street4', sides: { street3: 'open', market9: 'open' } },
      things: [marketFront(79.65, MARKET_END, 16, 0.5, null), ...south.middle2.fronts, board(94, 73, SIDEWAYS, 'KASALAR  MARKET')],
    }),
    stretch([MARKET_END, STREET[0], 138, STREET[1]], {
      ...{ name: 'street5', sides: { street4: 'open', wayEast: 'open' } },
      things: [...south.middle3.fronts, ...north5.fronts, board(133.5, 77, 0, 'ÇIKIŞ')],
    }),
    stretch([138, STREET[0], STATION, STREET[1]], {
      ...{ name: 'street6', sides: { street5: 'open' } },
      things: [...south.east.fronts, ...north6.fronts],
    }),
  ],
};

// ── The new walk ──
const newStretch = (n, from, to) => ({
  from,
  to,
  ...shopArcade({
    ...{ area: [from, NEW[0] - 14, to, NEW[1] + 11.5], along: 'x', height: HEIGHT },
    walk: { ...walkWords(`newWalk${n + 1}`, 'z', n ? { sides: { [`newWalk${n}`]: 'open' } } : {}), dress: { seats: 12 } },
    back: { deep: 14, shops: NEW_WALK.back[n] },
    front: {
      deep: 11.5,
      shops: link(NEW_WALK.front[n], { passWest: { newWalk1: 'open' }, passEast: { newWalk2: 'open' } }),
    },
  }).rows,
});
const newWalk = [newStretch(0, MARKET_END, 138), newStretch(1, 138, STATION), newStretch(2, STATION, 215.2)],
  // (north of the walk the house ends where the last shop does)
  acrossNew = row => {
    const isShort = row === 'back',
      parts = newWalk.map(part => part[row]);
    return { cut: 'x', at: [138, STATION, ...(isShort ? [] : [215.2])], parts: [...parts, ...(isShort ? [] : [store(`${row}End`)])] };
  };
const northEast = {
  cut: 'z',
  at: [NEW[0] - 14, NEW[0], NEW[1], NEW[1] + 11.5],
  parts: [
    store('storesNorth'),
    ...['back', 'walk', 'front'].map(acrossNew),
    { cut: 'x', at: [138, STATION], parts: [north5.row, north6.row, store('storesEast')] },
  ],
};

// ── South of the street ──
const seats = (across, down, chair) => ({
  ...{
    thing: 'table',
    along: [across, down],
    rows: [4, 6],
    beside: 2.1,
    aisle: 1.5,
    askew: 0.35,
    told: { wide: 1.3, deep: 0.75, wood: 0xcdb28a },
  },
  ...{ seats: ['chair', { wood: chair }], sides: 2, bears: [['mealTray', -0.45, 0.3], ['mealTray', 0.45, -0.3, { yaw: Math.PI }], ['napkinBox', 0, 0]], laid: 0.3 }, // prettier-ignore
});
const food = shopArcade({
  ...{ area: [0, STREET[1], 34, 110], along: 'z', height: HEIGHT },
  walk: {
    ...walkWords('foodHall', 'z', { towards: '+x', floor: { surface: 'tile', colour: 0xcfc6b4, wear: 0.3 } }),
    dress: { seats: 0, bins: 14, lights: 4.6 },
    use: [seats(0.5, 0.5, 0x3a3634)],
    things: [
      { thing: 'planter', places: [[33.2, 100, SIDEWAYS], [33.2, 103, SIDEWAYS], [33.2, 106, SIDEWAYS]] }, // prettier-ignore
      { thing: 'trayTrolley', places: [[32.8, 92, -SIDEWAYS], [32.8, 93.4, -SIDEWAYS]] }, // prettier-ignore
    ],
  },
  back: { deep: 6.5, shops: FOOD },
});
const rails = (across, down, colours) => ({
  ...{ thing: 'clothesRail', along: [across, down], rows: [4, 5], beside: 1.1, aisle: 1.5 },
  told: { goods: { goods: colours.map(color => ({ form: 'garment', wide: 0.06, high: 1.02, deep: 0.46, color, hangs: true })) } },
});
const departmentStore = {
  ...{ name: 'departmentStore', sides: { wayWest: 'open' }, towards: '-x', dressing: null },
  ...{
    floor: { surface: 'wood', colour: 0xb39a7c },
    ceiling: { surface: 'paint', colour: 0xdedfdc, high: 4.6 },
    lamps: { every: 3.4, power: 1 },
  },
  use: [
    { thing: 'shopCounter', along: [0.5, 0.9] },
    { thing: 'wallMirror', against: 'back', along: 0.2, up: 0.2, told: { wide: 0.9, high: 1.9 } },
    { thing: 'dressForm', against: 'front', along: 0.3, off: 1 },
    { thing: 'dressForm', against: 'front', next: 0.4, told: { coat: 0x8a3a34 } },
    rails(0.24, 0.4, [0x26344d, 0x8b8f96, 0xd8d4c8]),
    rails(0.76, 0.4, [0x7d2f34, 0xc9a08a, 0x3a3f44]),
    { thing: 'displayShelves', against: 'left', along: 0.5, every: 1.95, told: { wide: 1.8, high: 2.2, shelves: 6, goods: 'folded' } },
    {
      thing: 'displayShelves',
      against: 'right',
      along: 0.5,
      every: 1.95,
      told: { wide: 1.8, high: 2.2, shelves: 6, goods: ['folded', 'shoes'] },
    },
    { thing: 'displayShelves', against: 'back', along: 0.5, every: 1.95, told: { wide: 1.8, high: 2.2, shelves: 6, goods: 'folded' } },
  ],
};
const furnitureStore = {
  ...{ name: 'furnitureStore', sides: { wayEast: 'open' }, towards: '-x', dressing: null },
  ...{
    floor: { surface: 'wood', colour: 0x9a7a58 },
    ceiling: { surface: 'paint', colour: 0xe0dfda, high: 4.6 },
    lamps: { every: 3.6, power: 0.9 },
  },
  use: [
    { thing: 'shopCounter', along: [0.5, 0.94] },
    ...[0.2, 0.8].map(across => ({
      ...{ thing: 'table', along: [across, 0.45], rows: [2, 4], beside: 2.8, aisle: 3, told: { wide: 1.9, deep: 0.95, wood: 0x7a5638 } },
      ...{ seats: 'paddedChair', sides: 2, bears: [['bowl', 0, 0]], laid: 0.7 },
    })),
    { thing: 'bed', along: [0.5, 0.35], rows: [3, 3], beside: 1.4, aisle: 1.6 },
    { thing: 'bookcase', against: 'left', along: 0.5, every: 2.2 },
    { thing: 'chestOfDrawers', against: 'right', along: 0.5, every: 1.9 },
    { thing: 'tubChair', against: 'back', along: 0.5, every: 1.4 },
  ],
};

const glazed = { wide: 7, high: 4.6, across: 4, up: [2.5, 2.1], frame: 0x2c3032 },
  wayIn = (name, at, middle) => ({
    ...walkWords(name, 'z'),
    ...{ doors: [{ at, wide: 2.8, kind: 'sliding', leaves: 2, glazed }], dressing: null },
    things: [
      { thing: 'gridCeiling', y: HEIGHT - 0.4, wide: 8.8, deep: 37, cell: 0.3, places: [[middle, 97.4]] },
      ...[82, 88.4, 106.2, 112].map((z, i) => ({
        thing: 'glowBox',
        y: HEIGHT - 1.1,
        wide: 1.4,
        deep: 1.4,
        lit: i % 2 ? 0xffb07a : 0xffd08a,
        places: [[middle, z]],
      })),
      { thing: 'pottedPlant', places: [[middle - 3.8, 114.6], [middle + 3.8, 114.6], [middle - 3.8, 80], [middle + 3.8, 92]] }, // prettier-ignore
      { thing: 'doormat', wide: 3, deep: 1.8, places: [[middle, 114.4]] },
    ],
  });
const glassWalk = shopArcade({
  ...{ area: [62, GLASS[0], 129, 116], along: 'x', height: HEIGHT },
  walk: {
    ...walkWords('glassWalk', 'z', { sides: { wayWest: 'open', wayEast: 'open' } }),
    dress: { grid: 0, lights: 0, seats: 11 },
    rooflights: { at: [[74, 98, 14, 4.4], [95.5, 98, 14, 4.4], [117, 98, 14, 4.4]], glass: 0x9fc4c0 }, // prettier-ignore
  },
  front: { deep: 14, shops: GLASS_WALK },
}).rows;
const between = (at, parts) => ({ cut: 'x', at, parts });

const southSide = between(
  [53, 62, 129, 138],
  [
    {
      cut: 'z',
      at: [110],
      parts: [
        between([34], [food.rooms, { cut: 'z', at: [STREET[1] + 16], parts: [south.west.row, store('storesSouth')] }]),
        departmentStore,
      ],
    },
    wayIn('wayWest', [57.7, 116.1], 57.5),
    {
      cut: 'z',
      at: [GLASS[0], GLASS[1]],
      parts: [between([79.65, MARKET_END], [south.middle1.row, south.middle2.row, south.middle3.row]), glassWalk.walk, glassWalk.front],
    },
    wayIn('wayEast', [133.7, 116.2], 133.5),
    { cut: 'z', at: [STREET[1] + 16], parts: [south.east.row, furnitureStore] },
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
          between([STATION], [street, store('stationNorth')]),
          between([STATION], [southSide, store('station')]),
        ],
      },
    },
  ],
};

/** What its goods wear. */
export const labels = LABELS;

const eye = 1.65;
/** Where to stand for a look at each part of the house, for its page (`building.html?name=center`). */
export const views = [
  { name: 'tills', eye: [73, eye, 66], look: [66, 1.2, 50] },
  { name: 'market', eye: [34, eye, 62], look: [38, 1.4, 30] },
  { name: 'fruit', eye: [29.4, eye, 31.6], look: [36, 0.8, 21] },
  { name: 'aisle', eye: [57.95, eye, 46.6], look: [57.95, 1.3, 30] },
  { name: 'counters', eye: [50, eye, 15.4], look: [36, 1.2, 10.4] },
  { name: 'cold', eye: [66, eye, 13], look: [84, 1.1, 8.6] },
  { name: 'freezers', eye: [102.4, eye, 45], look: [103, 1, 24] },
  { name: 'street', eye: [110, eye, 74.4], look: [80, 2, 72.4] },
  { name: 'west street', eye: [54, eye, 75], look: [20, 1.8, 72] },
  { name: 'food', eye: [30, eye, 81], look: [8, 1.4, 98] },
  { name: 'new walk', eye: [112, eye, 41.6], look: [150, 2, 40] },
  { name: 'glass walk', eye: [66, eye, 99.6], look: [96, 2.2, 99] },
  { name: 'cafe', eye: [76, eye, 104], look: [90, 1.2, 118] },
  { name: 'department store', eye: [51, eye, 113.4], look: [24, 1.2, 128] },
  { name: 'way in', eye: [57.6, eye, 113], look: [57.6, 2, 84] },
  { name: 'south door', eye: [48, 1.7, 131], look: [60, 2.6, 116] },
  { name: 'south front', eye: [60, 6, 160], look: [96, 3, 122] },
];
