/**
 * Bilkent Center (OpenStreetMap way 267154230; map data © OpenStreetMap contributors, ODbL), in metres from the north-west corner of its outline.
 * Known, off the map and the photographs: the outline; the coloured gable over the way in from the court, the glazed street behind it with the market along its north side; the hall with the travelators, which comes up from
 * the lower court in the west; the striped walk; the food court beside the fashion house; the street of restaurants in the east. Guessed: how long each is, and which shop lies where.
 *
 * @module
 */
import { longArcade } from 'roamwright/geometry/premises/long-arcade.js';
import { shopArcade } from 'roamwright/geometry/premises/shop-arcade.js';
import { MALL_USES } from 'roamwright/geometry/rooms/mall-uses.js';
import { frontageBays } from 'roamwright/math/plane/frontage.js';
import { DECK, HALL, HEIGHT, LID, STREET } from '../data/center.js';
import { GLASS_ROOMS } from '../center/dining.js';
import { cinema, showroom, stockRoom } from '../center/ends.js';
import { LABELS } from '../center/goods.js';
import { market } from '../center/market.js';
import { groundOf, place } from '../center/place.js';
import { around, DEEP, GABLE, SLIDING, TINTS } from '../center/outside.js';
import { BRANDS, FOOD, GLASS_WALK, NEW_WALK, STREET_NORTH, STREET_SOUTH } from '../center/shops.js';
import { FASHION_HOUSE } from '../center/fashion-house.js';
import { stationRooms } from '../center/station.js';

const SIDEWAYS = Math.PI / 2,
  NEW = [36, 45],
  GLASS = [94, 102],
  [STORES, , MARKET_BAY, MARKET_END] = DECK.x,
  [STATION, STREET_END] = [176, 184],
  STEEL = 0x24282b,
  // two belts side by side and an ordinary stair beside them, up to the edge of the floor
  STAIRS = [
    { area: [56, HALL[2], 59, 112.4], up: '-z', moving: { belt: 1, filled: 0, color: 0x9aa0a3 } },
    { area: [52.8, HALL[2], 55.4, 106.6], up: '-z' },
  ],
  WALNUT = 0x6d4a30;

const TILES = { surface: 'flags', seed: 60, colour: 0x968d80, wear: 0.3 }, // grey-beige stoneware, 60 cm
  STRIPED = { surface: 'granite', colour: 0xd9cfbd, wear: 0.2, stripes: { surface: 'granite', colour: 0x43332b, wide: [1.5, 1.5], along: 'x' } }, // prettier-ignore
  paint = (colour, more) => ({ surface: 'paint', colour, ...more }),
  // the glazed street: white steel under the roof, boards over the shops
  STREET_ROOM = {
    ...{ floor: TILES, wall: paint(0x54575a, { wear: 0.15 }), ceiling: paint(0xd4d5d2), lamps: { every: 4.8, power: 0.9 }, dressing: null },
    dress: { grid: 0, lights: 0, seats: 14, panels: { thing: 'slatPanel', lying: true, broad: 0.1, gap: 0.13, board: 0x2b2826, wood: WALNUT } }, // prettier-ignore
  },
  WALK = {
    ...{ floor: STRIPED, wall: paint(0xc9c7c1, { wear: 0.15 }), dressing: null },
    ...{ ceiling: paint(0x3a3c3e, { high: LID }), lamps: { every: 4.2, power: 0.95 } },
    dress: { lights: 0, grid: 0.6, tiles: { colours: [0xff4f86, 0xff8a3c, 0xff6a5a], share: 0.13, power: 0.42 } },
  },
  between = (at, parts) => ({ cut: 'x', at, parts });

const marketFront = (from, to, door, along) => ({
  ...{ thing: 'shopFront', wide: to - from, high: 5, brow: 1.4, door, along, places: [[(from + to) / 2, STREET[0], 0]] },
  ...{ color: 0xe6e6e2, browColor: 0x77797a, name: null },
});
const BOARD = (53 + MARKET_BAY) / 2; // the middle of the market's name over its way in
const sign = (text, x, color, more) => ({
  ...{
    thing: 'wallName',
    text,
    high: 0.9,
    stroke: 0.25,
    gap: 0.4,
    out: 0.09,
    of: 'glow',
    color,
    y: 3.84,
    places: [[x, STREET[0] + 0.255, 0]],
  },
  ...more,
});
const board = (x, z, yaw, text, more) => ({
  ...{ thing: 'aisleBoard', y: LID - 0.4, drop: 1.1, wide: 2.6, high: 0.62, places: [[x, z, yaw]] },
  ...{ board: { color: 0x26292c }, words: { text }, ...more },
});
// what hangs in the glazed street from `from` to `to`: domes on long cords, and white steel to either side of the glass
const overStreet = (from, to) => {
  const long = to - from,
    xs = frontageBays([from, to], 9).map(bay => bay.at);
  return [
    { thing: 'shadeLamp', y: HEIGHT - 0.42, wide: 0.9, high: 0.5, drop: 2.1, shape: 'bell', bulb: 0.18, color: 0x1a1c1e, places: xs.flatMap(x => [[x - 1.6, STREET[0] + 1.7], [x + 1.6, STREET[1] - 1.7]]) }, // prettier-ignore
    ...[STREET[0] + 1.2, STREET[1] - 1.2].map(z => ({ thing: 'gridCeiling', y: HEIGHT - 0.75, wide: long - 0.3, deep: 2.1, cell: 0.7, blade: 0.035, high: 0.28, main: 0, color: 0xe9e9e5, places: [[(from + to) / 2, z]] })), // prettier-ignore
  ];
};
const skylit = (from, to) => ({
  ...{ at: [[(from + to) / 2, (STREET[0] + STREET[1]) / 2, to - from - 1.2, 7]], high: 0.4, colour: STEEL, lining: 0xd8d9d6 },
  pitched: { rise: 2.3, truss: 5, every: 1.5 },
});

// ── The glazed street, from the food court in the west to the way down to the restaurants ──
const STREET_CUTS = [STORES, 53, MARKET_BAY, MARKET_END, 138, STATION],
  street = longArcade({
    ...{ name: 'street', area: [0, STREET[0], STREET_END, STREET[1]], at: STREET_CUTS, height: HEIGHT, walk: STREET_ROOM },
    back: { deep: 11.5, shops: [null, null, null, null, ...STREET_NORTH, null] },
    front: {
      deep: GLASS[0] - STREET[1],
      shops: [
        null,
        { from: 34, to: HALL[0], shops: STREET_SOUTH[0] },
        { from: HALL[1], shops: STREET_SOUTH[1] },
        STREET_SOUTH[2],
        { to: GABLE.from, shops: STREET_SOUTH[3] },
        { from: GABLE.to, shops: STREET_SOUTH[4] },
        null,
      ],
    },
    own: {
      street1: {
        sides: { foodHall: 'open' },
        things: [
          ...[['AKBANK', 0xc8202a], ['HALKBANK', 0x1c5aa8], ['ZİRAAT BANKASI', 0xc8302c]].map(([text, lit], i) => ({ thing: 'bankMachine', name: { text }, lit, places: [[2.4 + i, 68.08, 0]] })), // prettier-ignore
          board(22, 74, SIDEWAYS, 'YEMEK  MİGROS', { y: HEIGHT - 0.4, drop: 4.2 }),
        ],
      },
      street2: {
        sides: { foodHall: 'open', market7: 'open', wayWest: 'open' },
        rooflights: skylit(STORES, 53),
        things: [marketFront(STORES, 53, 14, 0.3), ...overStreet(STORES, 53)],
      },
      street3: {
        sides: { wayWest: 'open', market7: 'open', market8: 'open' },
        rooflights: skylit(53, MARKET_BAY),
        things: [
          marketFront(53, MARKET_BAY, 16, 0.5),
          // fat letters together on a white board between two white posts
          { thing: 'plinth', wide: 7.4, deep: 0.1, high: 1.25, foot: 0, color: 0xf2f1ec, y: 3.66, places: [[BOARD, STREET[0] + 0.2]] },
          { thing: 'plinth', wide: 0.34, deep: 0.3, high: 3.66, foot: 0, color: 0xf2f1ec, places: [[BOARD - 3.4, STREET[0] + 0.36], [BOARD + 3.4, STREET[0] + 0.36]] }, // prettier-ignore
          sign('5M', BOARD - 2.62, 0x0f6a1c),
          sign('MİGROS', BOARD + 0.88, 0xc83010),
          ...overStreet(53, MARKET_BAY),
          board(54.6, 79, 0, 'ÇIKIŞ', { y: HEIGHT - 0.4, drop: 4.2 }),
        ],
      },
      street4: {
        sides: { market9: 'open' },
        rooflights: skylit(MARKET_BAY, MARKET_END),
        things: [marketFront(MARKET_BAY, MARKET_END, 16, 0.5), ...overStreet(MARKET_BAY, MARKET_END)],
      },
      street5: { sides: { wayEast: 'open' }, rooflights: skylit(MARKET_END, 138), things: overStreet(MARKET_END, 138) },
      street6: { sides: { wayEast: 'open' }, rooflights: skylit(138, STATION), things: overStreet(138, STATION) },
      street7: { dress: { seats: 0, bins: 0 }, things: [board(180, 79, 0, 'BİLKENT STATION', { y: HEIGHT - 0.4, drop: 4.2 })] },
    },
  }),
  [, south2, south3, south4, south5, south6] = street.stretches.map(({ front }) => front),
  [north5, north6] = street.stretches.slice(4).map(({ back }) => back);

// ── The striped walk; north of it the house ends where the last shop does ──
const newWalk = longArcade({
    ...{ name: 'newWalk', area: [MARKET_END, NEW[0], 215.2, NEW[1]], at: [138, STATION], height: LID },
    walk: { ...WALK, dress: { ...WALK.dress, seats: 12 } },
    back: { deep: 14, shops: NEW_WALK.back },
    front: { deep: 11.5, shops: NEW_WALK.front },
    own: {
      newWalk1: {
        // the row of names over the way
        things: BRANDS.map(([text, color], i) => ({ thing: 'litBox', y: 4.3, wide: 1.2, high: 0.8, name: { text, color, fit: 1.02, high: 0.3 }, places: [[108.6, NEW[0] + 0.8 + i * 1.23, -SIDEWAYS]] })), // prettier-ignore
      },
    },
  }),
  northEast = {
    cut: 'z',
    at: [NEW[0] - 14, NEW[0], NEW[1], NEW[1] + 11.5],
    parts: [
      stockRoom('storesNorth'),
      between(
        [138, STATION],
        newWalk.stretches.map(({ back }) => back),
      ),
      between([215.2], [newWalk.walk, stockRoom('walkEnd')]),
      between([138, STATION, 215.2], [...newWalk.stretches.map(({ front }) => front), stockRoom('frontEnd')]),
      between([138, STATION], [north5, north6, stockRoom('storesEast')]),
    ],
  };

// ── The food court, dark walls with boards and strips of light, and the fashion house at its end ──
const FOOD_END = 110,
  STRIPS = Array.from({ length: 9 }, (_, i) => STREET[1] + 2.6 + i * 3.1);
const foodHall = shopArcade({
    ...{ area: [0, STREET[1], 34, FOOD_END], along: 'z', height: LID },
    walk: {
      ...{ ...WALK, name: 'foodHall', towards: '+x', use: MALL_USES.foodCourt },
      ...{ floor: { surface: 'wood', colour: 0x5f4a3a, wear: 0.4 }, wall: paint(0x4b4f55, { wear: 0.2 }) },
      ...{ ceiling: paint(0xc9cbca, { high: LID }), style: { shellChair: { color: 0x5b9a2e }, footTable: { top: 0xe9e8e2 } } },
      dress: {
        seats: 0,
        bins: 14,
        lights: 0,
        grid: 0.9,
        panels: { thing: 'slatPanel', lying: true, broad: 0.09, gap: 0.12, wood: WALNUT },
      },
      things: [
        { thing: 'planter', places: [100, 103, 106].map(z => [33.2, z, SIDEWAYS]) },
        { thing: 'trayTrolley', places: [92, 93.4].map(z => [32.8, z, -SIDEWAYS]) },
        { thing: 'slatPanel', lying: true, broad: 0.09, gap: 0.12, wide: 28, high: 2.2, y: 3.3, wood: WALNUT, places: [[33.92, 95, -SIDEWAYS]] }, // prettier-ignore
        { thing: 'litBox', wide: 0.07, high: 2.1, rim: 0, deep: 0.1, y: 3.35, power: 0.5, name: null, places: STRIPS.map(z => [33.92, z, -SIDEWAYS]) }, // prettier-ignore
        { thing: 'shopFront', wide: 27.2, high: 4.6, brow: 1.2, door: 5, along: 0.5, color: 0x1f3a2a, browColor: 0x33373b, name: { text: 'MARKS & SPENCER', high: 0.52, fit: 9, color: 0x6fbf3a }, places: [[20.2, FOOD_END, Math.PI]] }, // prettier-ignore
        { thing: 'shadeLamp', y: LID, wide: 0.7, high: 0.4, drop: 1.4, shape: 'bell', bulb: 0.16, color: 0x2a2c2e, places: [11, 17, 23, 29].flatMap(x => [84, 91, 98, 105].map(z => [x, z])) }, // prettier-ignore
        board(20, 81.6, Math.PI, 'FASTFOOD LEZZETLERİ', { wide: 5, high: 0.9, board: { color: 0xe4e3de }, words: { text: 'FASTFOOD LEZZETLERİ', high: 0.34, color: 0x1c4f8a } }), // prettier-ignore
      ],
    },
    back: { deep: 6.5, shops: FOOD },
  }).rooms,
  fashionHouse = {
    ...{ name: 'fashionHouse', sides: { foodHall: 'open' }, dressing: null, ...FASHION_HOUSE },
  };

// ── The two ways in from the south ──
const PLAIN = { ...STREET_ROOM, dress: null },
  // from the head of the travelators to the street
  wayWest = {
    ...{ ...PLAIN, name: 'wayWest', sides: { overHall: 'open' }, ceiling: paint(0xd4d5d2, { high: LID }) },
    things: [
      { thing: 'slatPanel', lying: true, broad: 0.1, gap: 0.13, wide: 18.6, high: 5.6, y: 0.2, wood: WALNUT, places: [[HALL[0] + 0.08, 89.4, SIDEWAYS]] }, // prettier-ignore
      { thing: 'framedPicture', y: 1.5, wide: 1.5, high: 2.1, places: [85, 89, 93].map(z => [HALL[0] + 0.14, z, SIDEWAYS]) },
      { thing: 'framedPicture', y: 1.5, wide: 1.5, high: 2.1, places: [84, 88].map(z => [HALL[1] - 0.09, z, -SIDEWAYS]) },
      { thing: 'paddedBench', wide: 1.8, places: [[HALL[0] + 0.7, 95.6, SIDEWAYS], [HALL[0] + 0.7, 82.6, SIDEWAYS]] }, // prettier-ignore
      { thing: 'pottedPlant', places: [[HALL[0] + 0.8, 97.6], [HALL[1] - 0.8, 82]] }, // prettier-ignore
      board(54.5, 97, Math.PI, 'SİNEMA  OTOPARK', { wide: 3.4 }),
    ],
  },
  // under the ridge behind the coloured gable
  NAVE = (GABLE.from + GABLE.to) / 2,
  wayEast = {
    ...{ ...PLAIN, name: 'wayEast', sides: { glassWalk: 'open' } },
    rooflights: { at: [[NAVE, 98, GABLE.to - GABLE.from - 3, 33]], high: 0.4, colour: STEEL, lining: 0xd8d9d6, pitched: { rise: 3, along: 'z', truss: 5.5, every: 1.6, panes: 5 } }, // prettier-ignore
    doors: [
      {
        ...{ at: [NAVE, GABLE.z], ...SLIDING },
        glazed: {
          wide: 15,
          high: 8.6,
          across: 10,
          up: [2.4, 0.36, 1.2, 0.24, 1.1, 1.1, 1.1, 1.1],
          blind: [1, 3],
          doors: [0.4, 0.6],
          bar: 0.065,
          frame: STEEL,
          tints: TINTS,
        },
      },
    ],
    things: [
      ...[[GABLE.from, SIDEWAYS], [GABLE.to, -SIDEWAYS]].map(([x, yaw]) => ({ thing: 'slatPanel', lying: true, broad: 0.1, gap: 0.13, wide: 35.6, high: 4, y: 4.4, wood: WALNUT, places: [[x + Math.sign(yaw) * 0.08, 98, yaw]] })), // prettier-ignore
      { thing: 'shopFront', wide: 13.8, high: 4.2, door: 2.6, along: 0.7, color: 0x141414, name: { text: 'THE BODY SHOP', high: 0.4 }, browColor: 0x14351f, places: [[GABLE.from, 87, SIDEWAYS]] }, // prettier-ignore
      { thing: 'shopFront', wide: 13.6, high: 4.4, brow: 1, door: 2.8, along: 0.35, browColor: 0x141414, name: { text: 'ARABICA', high: 0.6, color: 0xf0c870 }, places: [[GABLE.from, 109, SIDEWAYS]] }, // prettier-ignore
      { thing: 'shopFront', wide: 21.6, high: 4.2, door: 2.4, along: 0.5, browColor: 0xa3281c, name: { text: 'QUICK CHINA', high: 0.5, color: 0xffe6a8 }, places: [[GABLE.to, 105, -SIDEWAYS]] }, // prettier-ignore
      { thing: 'shadeLamp', y: HEIGHT - 0.1, wide: 0.9, high: 0.5, drop: 2.4, shape: 'bell', bulb: 0.18, color: 0x1a1c1e, places: [84, 91, 98, 105, 112].flatMap(z => [[GABLE.from + 0.9, z], [GABLE.to - 0.9, z]]) }, // prettier-ignore
      { thing: 'doormat', wide: 9, deep: 1.7, places: [[NAVE - 1, 114.2, 0]] },
      { thing: 'pottedPlant', places: [[GABLE.from + 1, 114.6], [GABLE.to - 1, 114.6]] }, // prettier-ignore
      // posters where no shop is
      { thing: 'framedPicture', y: 1.55, wide: 1.5, high: 2.2, places: [[GABLE.from + 0.09, 95.6, SIDEWAYS], [GABLE.from + 0.09, 99.4, SIDEWAYS], [GABLE.to - 0.09, 83.4, -SIDEWAYS], [GABLE.to - 0.09, 86.6, -SIDEWAYS], [GABLE.to - 0.09, 89, -SIDEWAYS]] }, // prettier-ignore
      ...[86, 98, 108].flatMap(z => [
        { thing: 'paddedBench', wide: 1.8, places: [[NAVE, z, SIDEWAYS]] },
        { thing: 'plantTub', places: [-1.5, 1.5].map(off => [NAVE, z + off]) },
      ]),
      { thing: 'bankMachine', name: { text: 'GARANTİ BBVA' }, lit: 0x1f8a5a, places: [[GABLE.to - 0.08, 91.6, -SIDEWAYS]] },
    ],
  };
const quickChina = {
  ...{ sides: { wayEast: 'open' }, towards: '+x', dressing: null, sign: null },
  ...(({ room, ...told }) => ({ ...told, ...room }))(GLASS_ROOMS.quickChina.shop),
};

// ── By the second walk: the cafés that look out on the court, three glass roofs over it ──
const glass = shopArcade({
  ...{ area: [HALL[1], GLASS[0], GABLE.from, 116], along: 'x', height: LID },
  walk: {
    ...{ ...WALK, name: 'glassWalk', sides: { wayWest: 'open' }, floor: TILES, dress: { grid: 0, lights: 0, seats: 11 } },
    rooflights: { at: [74, 94, 114].map(x => [x, 98, 14, 4.4]), glass: 0x9fc4c0 },
  },
  front: {
    deep: 14,
    shops: GLASS_WALK,
  },
}).rows;

// The hall of the travelators: up from the lower court, under a ridge of glass
const FRONT = 116.4, // its wall to the court
  FOOT = HALL[2] - 3, // of the storey below: where it ends under the floor
  // The two warnings stop short of the comb plates. At the door the same stone continues out to the court.
  warning = (x, z, wide) => ({
    surface: 'tactile',
    colour: 0xd8a537,
    wear: 0.36,
    outline: [
      [x, z],
      [x, z + 0.6],
      [x + wide, z + 0.6],
      [x + wide, z],
    ],
  }),
  hallBelow = {
    ...{ name: 'travelators', dressing: null, ceiling: paint(0xb9bbb9), lamps: { every: 4, power: 0.7 } },
    floor: { ...TILES, colour: 0x91806d, patches: [warning(56, 113.5, 3), warning(52.8, 106.9, 2.6)] },
    wall: paint(0xb5ac9d, { wear: 0.28, dado: { surface: 'paint', colour: 0x709bb2, high: 2.6 } }),
    doors: [{ at: [54.5, FRONT], ...SLIDING, glazed: { wide: 14, high: 3.1, across: 8, up: [2.4, 0.7], bar: 0.08, frame: STEEL } }],
    things: [
      { thing: 'framedPicture', y: 1.55, wide: 1.3, high: 1.9, places: [101.5, 105, 108.5, 112].map(z => [HALL[0] + 0.09, z, SIDEWAYS]) },
      { thing: 'wetFloorSign', places: [[59.55, 113.8, 0.5]] },
      { thing: 'noticeStand', wide: 1.3, places: [[50.8, 111.4, 0.28]] },
      {
        thing: 'paddedBench',
        wide: 2.1,
        places: [
          [61.3, 110, -SIDEWAYS],
          [61.3, 106, -SIDEWAYS],
        ],
      },
      { thing: 'roundBin', color: 0x969395, places: [[60.8, 112.8]] },
      {
        thing: 'framedPicture',
        y: 1.55,
        high: 2.3,
        wide: 1.6,
        places: [
          [50, FOOT + 0.1, 0],
          [52, FOOT + 0.1, 0],
        ],
      },
    ],
  },
  // The gallery looks into the shed. Steel runs at right angles to the glass bars and all the way across the landing.
  girder = { surface: 'metal', colour: 0x777778, lift: -0.025, deep: 0.75, lattice: { chords: 2, chord: 0.052, lace: 0.029, bay: 0.86 } },
  spans = [100.4, 103.8, 107.2, 110.6, 114],
  hallAbove = {
    ...{ ...PLAIN, name: 'overHall', over: 'travelators', sides: { wayWest: 'open' }, wall: paint(0xa2998d, { wear: 0.25 }) },
    lamps: { ...PLAIN.lamps, power: 0.86 }, // one hangs a hand from a girder
    ceiling: paint(0xaaa7a0, {
      beams: [
        ...spans.map(z => ({
          ...girder,
          line: [
            [HALL[0], z],
            [HALL[1], z],
          ],
        })),
        ...[47.5, 51, 54.5, 58, 61.5].map(x => ({
          ...girder,
          deep: 0.47,
          lift: -0.13,
          line: [
            [x, HALL[2]],
            [x, FRONT],
          ],
        })),
      ],
    }),
    rooflights: { at: [[54.5, 107.7, 13.4, 16]], high: 0.4, colour: 0x7d8488, lining: 0xc9cbca, glass: 0xdfe6e4, pitched: { colour: 0x76797b, rise: 0.9, along: 'z', every: 1.35, panes: 5 } }, // prettier-ignore
    things: [
      {
        thing: 'shadeLamp',
        y: 7.92,
        wide: 0.62,
        high: 0.38,
        drop: 0.52,
        shape: 'bell',
        color: 0x676966,
        places: [103.8, 110.6].flatMap(z => [
          [50, z],
          [59, z],
        ]),
      },
      {
        thing: 'patchPanels',
        y: 0.12,
        wide: 16.9,
        high: 6.85,
        least: 1.2,
        most: 3,
        colors: [0x48464a, 0x27272b, 0x373237, 0x6c7929, 0xbd8339],
        frame: 0.13,
        places: [[47.08, 107.7, SIDEWAYS]],
      },
      ...[
        [111, 1.7, 'SANAT', 0xbe911b],
        [104.6, 3.6, 'LEZZET', 0xbc5d1d],
      ].map(([z, y, text, lit]) => ({
        thing: 'litBox',
        y,
        wide: 3.8,
        high: 1.75,
        rim: 0.085,
        lit,
        power: 0.9,
        places: [[47.12, z, SIDEWAYS]],
        name: { text, color: 0xfff6de, high: 0.63, fit: 3.1, of: 'glow' },
      })),
      {
        thing: 'framedPicture',
        y: 3,
        high: 3.4,
        wide: 2.4,
        places: [
          [47.12, 101, SIDEWAYS],
          [47.12, 107.8, SIDEWAYS],
          [47.12, 114.4, SIDEWAYS],
        ],
      },
      { thing: 'framedPicture', y: 3, high: 3.5, wide: 2.3, places: [[61.9, 112, -SIDEWAYS]] },
    ],
  };

const across = (at, parts) => ({ cut: 'z', at, parts });
const west = between(
    [HALL[0]],
    [
      across([FOOD_END], [between([34], [foodHall, across([GLASS[0]], [south2, stockRoom('storesSouth')])]), fashionHouse]),
      across([HALL[2]], [wayWest, hallAbove]),
    ],
  ),
  middlePart = across(GLASS, [between([MARKET_BAY, MARKET_END], [south3, south4, south5]), glass.walk, glass.front]),
  down = { ...PLAIN, name: 'toStation1', sides: { street7: 'open' }, ceiling: paint(0x2a2c2e, { high: 4.6 }) },
  east = across(
    [GLASS[0]],
    [
      between([STATION, STREET_END], [south6, down, stockRoom('storesEast2')]),
      between([152.6, 214], [quickChina, stationRooms(HEIGHT), cinema]),
    ],
  );

const OUTLINE = [
  ...[[0, 0.4], [0, 138.1], [8, 138.1], [8.2, 153.6], [36.6, 153.9], [43.9, 150.2], [46.4, 150.3], [46.3, 138.2], [40.8, 138.2], [40.8, 116.1]], // prettier-ignore
  ...[
    [HALL[0], 116.1],
    [HALL[0], FRONT],
    [HALL[1], FRONT],
    [HALL[1], 116],
  ], // the hall of the travelators stands out a little // prettier-ignore
  ...[[71.2, 116], [71.2, 128.3], [122.4, 128.4], [122.4, 116.2], [152.8, 116.1], [152.7, 138.1], [218.5, 138.2], [218.5, 130.8], [226.9, 130.7]], // prettier-ignore
  ...[[226.8, 122.9], [230.9, 122.9], [230.9, 41.8], [215.2, 41.7], [215.2, DECK.z[0]], [STORES, DECK.z[0]], [STORES, 0.4]], // prettier-ignore
];
const seen = (near, wide, more) => ({ near, glazed: { across: Math.round(wide / 2.1), up: [2.7, 1.1], frame: STEEL }, storeys: [1], ...more }); // prettier-ignore

/** The storey one comes in on, and of the one below only the hall of the travelators. */
export default {
  name: 'Bilkent Center',
  peopleAtDoors: 5,
  at: groundOf.at,
  y: groundOf.FLOOR,
  turn: groundOf.turn,
  outline: OUTLINE,
  cellars: 1,
  grounded: true,
  style: { rail: { glass: true, colour: 0x6c7174, hand: 0x2c3032 }, dressing: null },
  front: {
    ...{ wall: { surface: 'render', colour: 0xc9c4b8, wear: 0.35 }, windows: null },
    crown: { high: 1.1, out: 0.12, surface: 'metal', colour: 0x3d4246 },
    base: { high: 0.7, out: 0.04, surface: 'stone', colour: 0x8f8a80 },
  },
  fronts: [
    seen([97, 128.4], 51),
    seen([147.6, 116.15], 10.8),
    seen([185, 138.15], 66),
    { near: [54.5, FRONT], storeys: [1], glazed: { across: 14, up: [2.4, 2.2, 2.2, 1.6], frame: 0x7d8488 } },
    { near: [0, 94], storeys: [1], windows: { every: 4, width: 3, sill: 0.5, head: 3.6, panes: [3, 1], frame: 0x2c3032 } },
  ],
  storeys: [
    { height: DEEP, outline: [[HALL[0], FOOT], [HALL[0], FRONT], [HALL[1], FRONT], [HALL[1], FOOT]], rooms: hallBelow, stairs: STAIRS }, // prettier-ignore
    {
      height: HEIGHT,
      rooms: across(STREET, [
        between([STORES, MARKET_END], [showroom, market.rooms, northEast]),
        between([STREET_END], [street.walk, stockRoom('stationNorth')]),
        between([HALL[1], GABLE.from, GABLE.to], [west, middlePart, wayEast, east]),
      ]),
    },
  ],
};

export { around, place };

/** What its goods wear. */
export const labels = LABELS;

const eye = 1.65;
/** What lies in the middle of its page's land. */
export const middle = [115, 77];

/** Where to stand for a look at each part of the house, for its page (`building.html?name=center`). */
export const views = [
  { name: 'gable', eye: [122, 1.7, 146], look: [135, 5, 116] },
  { name: 'nave', eye: [131, eye, 114], look: [135, 4, 82] },
  { name: 'street', eye: [122, eye, 74.4], look: [80, 3, 73] },
  { name: 'west street', eye: [54, eye, 75], look: [20, 1.8, 72] },
  { name: 'tills', eye: [70.5, eye, 62.6], look: [58, 1.1, 53] },
  { name: 'market', eye: [34, eye, 62], look: [38, 1.4, 30] },
  { name: 'fruit', eye: [29.4, eye, 31.6], look: [36, 0.8, 21] },
  { name: 'aisle', eye: [57.95, eye, 46.6], look: [57.95, 1.3, 30] },
  { name: 'counters', eye: [47, eye, 14.6], look: [34, 1.2, 10] },
  { name: 'food', eye: [30, eye, 81], look: [8, 1.4, 98] },
  { name: 'new walk', eye: [112, eye, 41.6], look: [150, 2, 40] },
  { name: 'glass walk', eye: [66, eye, 99.6], look: [96, 2.2, 99] },
  { name: 'bookshop', eye: [88, eye, 80], look: [82, 1.3, 91] },
  { name: 'station', eye: [208, eye, 124.6], look: [170, 3, 121] },
  { name: 'travelators', eye: [54.5, -1.75, 115.65], look: [55.4, 1.4, 100] },
  { name: 'station front', eye: [124, 1.7, 132], look: [153, 4, 126] },
  { name: 'south front', eye: [92, 6, 172], look: [112, 5, 122] },
];
