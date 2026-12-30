/**
 * The shops of Bilkent Center by the walk they stand at, under the names they have there, off the photographs and the centre's own lists: what each sells and how it looks. Which stands where is read off the
 * photographs for the market, the fashion house by the food court, the coffee bar at the coloured gable and the names over the striped walk; for the others it is a guess.
 *
 * @module
 */
import { GATHERING_USES } from 'roamwright/geometry/rooms/gathering-uses.js';
import { MALL_USES, stockedWith } from 'roamwright/geometry/rooms/mall-uses.js';
import { WARES } from './goods.js';

const wood = colour => ({ surface: 'wood', colour }),
  tile = colour => ({ surface: 'tile', colour }),
  paint = colour => ({ surface: 'paint', colour }),
  tickets = { tickets: ['p3', 'p2', 'offer'] };

const CHEMIST = stockedWith(MALL_USES.chemistShop, WARES.chemist, tickets),
  TOYS = stockedWith(MALL_USES.toyShop, WARES.toys, tickets),
  PHONES = stockedWith(MALL_USES.phoneShop, WARES.phones, tickets),
  HOME = stockedWith(MALL_USES.homeShop, WARES.home, tickets);

const garments = (...colours) => ({
  clothesRail: { goods: { goods: colours.map(color => ({ form: 'garment', wide: 0.06, high: 1.02, deep: 0.46, color, hangs: true })) } },
});
const clothes = (sign, colours, more) => ({ sign, use: 'clothesShop', style: garments(...colours), ...more }),
  inkOf = color => ({ letters: { color } });

/** What hangs on the rails of the fashion house beside the food court. */
export const FASHION_CLOTHES = garments(0x26344d, 0x8b8f96, 0xd8d4c8, 0x7d2f34, 0xc9a08a, 0x3a3f44);

/** South of the glazed street, from the west: before the lower way in, between the two, after the gable. */
export const STREET_SOUTH = [
  [
    { sign: 'WATSONS', use: CHEMIST, browColor: 0x1f8f94, floor: tile(0xe4e6e2), wall: paint(0xe8efe8), wide: 7 },
    { sign: 'SİMİT CENTER', use: 'foodCounter', browColor: 0x7a4a1c, floor: tile(0xd8c8a8) },
  ],
  [
    clothes('İPEKYOL', [0xb05a6a, 0xe8d8d0, 0x5a3a4a, 0xd8a8a0], { floor: wood(0xb8a48a) }),
    { sign: 'DESA', use: 'shoeShop', wide: 7.6, browColor: 0x3a2a22, floor: wood(0x9a7a58) },
  ],
  [
    { sign: 'D&R', use: 'bookshop', browColor: 0x14274e, side: true, along: 0.3, lit: 0xdfe8ff, wide: 12, wall: paint(0xe0d6c4), ...inkOf(0xf4f2ea) }, // prettier-ignore
    { sign: 'ATASUN OPTİK', use: 'spectacleShop', wide: 6, floor: tile(0xe2e4e6), lit: 0xe8f4ff, browColor: 0xb8402c },
    { sign: 'TOYZZ SHOP', use: TOYS, browColor: 0xe0a01e, wall: paint(0xf2e4b8), floor: tile(0xe8dcc0) },
  ],
  [
    { sign: 'TURKCELL', use: PHONES, browColor: 0xe8b81c, floor: tile(0xdfe2e4), wall: paint(0xeceff2), wide: 8, ...inkOf(0x1c3f7a) },
    { sign: 'THE BODY SHOP', use: CHEMIST, browColor: 0x14351f, lit: 0xf4efdc, floor: tile(0xb9b2a4), wall: paint(0xdfe4d4) },
  ],
  [
    { sign: 'Tepe Home', use: HOME, browColor: 0x1b1d20, floor: wood(0xb79a74), wide: 22, door: 3.4, side: true, letters: { color: 0x9fd0e8, high: 0.5 } }, // prettier-ignore
    { sign: 'YATAŞ BEDDING', use: MALL_USES.furnitureShop, browColor: 0x2a3a5a, floor: wood(0x9a7a58) },
  ],
];

/** North of it, past the market. */
export const STREET_NORTH = [
  [
    { name: 'linkWest', wide: 7, passage: ['passWest'] },
    { sign: 'CHAKRA', use: HOME, wide: 14, browColor: 0x4a4038, floor: wood(0xc0a888) },
    clothes('AVVA', [0x26344d, 0x5d6168, 0x8b8f96, 0x3c4a3a], { wide: 10, floor: wood(0x6a4a34) }),
  ],
  [
    { sign: 'SAAT & SAAT', use: 'jewelShop', wide: 6, floor: wood(0x7a5a3c) },
    { sign: 'COFFEEMANIA', use: 'cafe', browColor: 0x4a3626 },
    { name: 'linkEast', wide: 9, passage: ['passEast'] },
    { sign: 'SAMSUNG', use: PHONES, wide: 11, browColor: 0x14274e, floor: tile(0xd9dde0) },
  ],
];

/** The striped walk in the north-east, some twenty shops. */
export const NEW_WALK = {
  back: [
    [clothes('MAVİ', [0x31405a, 0x5f7ea6, 0xe2dfd6, 0x1e2a40], { wide: 18, side: true, browColor: 0x16406e }), clothes('mion', [0xd8ccb0, 0xb8a888, 0xe8e2d2, 0x9a8a6a], { floor: wood(0xc8b49a), browColor: 0xe8e4da, ...inkOf(0x1c1c1e) })], // prettier-ignore
    [{ sign: 'HANE', use: HOME, wide: 16, browColor: 0x6a8a34 }, { sign: 'GÖZGRUP OPTİK', use: 'spectacleShop', wide: 8, lit: 0xe8f4ff }, clothes('Penti', [0x1f2023, 0xc23a5a, 0xe8c0b0], { browColor: 0xf0ece6, ...inkOf(0xc8203c) })], // prettier-ignore
    [{ sign: 'KOÇTAŞ', use: HOME, wide: 26, browColor: 0xe2711d, floor: tile(0xb9b9b4), door: 4, letters: { high: 0.55 } }, clothes('ROMAN', [0x8a4a2a, 0xb8862a, 0x6a5a34])], // prettier-ignore
  ],
  front: [
    [{ name: 'passWest', wide: 7, passage: ['linkWest'] }, { sign: 'FLORMAR', use: CHEMIST, wide: 8, browColor: 0xb0305c }, { sign: 'YVES ROCHER', use: CHEMIST, browColor: 0x2f6a3a, wall: paint(0xeef2e4) }], // prettier-ignore
    [{ sign: 'KAHVE DÜNYASI', use: 'cafe', wide: 18, browColor: 0x5a3a24 }, { name: 'passEast', wide: 9, passage: ['linkEast'] }, { sign: 'supplementler.com', use: CHEMIST, browColor: 0x1d2226 }], // prettier-ignore
    [clothes('woow baby', [0xe0a83a, 0x5aa0b8, 0xd86a5a, 0x8ab05a], { wide: 12, wall: paint(0xf4ead0), browColor: 0xe9b7b0, ...inkOf(0x4a3a3a) }), { sign: 'SIEMENS', use: PHONES, wide: 11, browColor: 0x0f8a8a }, { sign: 'B&G STORE', use: 'shoeShop', browColor: 0xc4561a }], // prettier-ignore
  ],
};

/** The white boxes with names that hang in a row where one comes into that walk: what each says and its colour. */
export const BRANDS = [
  ['PLUS', 0xc8302c],
  ['HANE', 0x5a7a2c],
  ['Penti', 0xc8203c],
  ['mion', 0x1c1c1e],
  ['supplementler', 0x24507a],
  ['TOYZZ SHOP', 0xd8901c],
  ['woow baby', 0xb86a6a],
];

// The three dining rooms run twice as deep as the shops beside them. Two groups
// of tables leave a cross aisle and give the court windows their own seats.
const windowTables = (use, ranks) =>
  use.flatMap(row =>
    row.seats
      ? [
          { ...row, along: [0.5, 0.72], rows: [row.rows[0], ranks] },
          { ...row, along: [0.5, 0.25], rows: [row.rows[0], row.rows[1] - ranks], askew: 0.28 },
        ]
      : [row],
  );
const coffee = windowTables(GATHERING_USES.cafe, 2),
  kitchen = windowTables(MALL_USES.eatingPlace, 3);

/** By the second walk, whose southern rooms look out on the court: the first beside the travelators, the last at the coloured gable. */
export const GLASS_WALK = [
  { sign: 'BİND ÇİKOLATA', use: 'jewelShop', wide: 9.2, browColor: 0x4a2418 },
  { sign: 'MICKEY’S', use: coffee, wide: 26, browColor: 0x2a2c2e, door: 5, name: 'mickeys', floor: wood(0x9a7650) },
  { sign: 'BIG CHEFS STUDIO', use: kitchen, wide: 14.8, browColor: 0x7a2a1c, door: 4, name: 'bigChefs', floor: tile(0xb89a7a) },
  { ...{ sign: 'ARABICA', use: coffee, name: 'arabica', browColor: 0x141414, floor: wood(0x7a5638), wall: paint(0x3b3632) }, letters: { color: 0xf0c870, high: 0.5 } }, // prettier-ignore
];

/** The counters of the food court, "FASTFOOD LEZZETLERİ". */
export const FOOD = [
  ['BURGER KING', 0x7a3a1c],
  ['KFC', 0xb3262b],
  ['ARBY’S', 0x9a2a24],
  ['SUBWAY', 0x2f7a3a],
  ['PİTTE', 0xc87a1c],
  ['ZEYNEL ÇİLLİ', 0x8a5a1c],
].map(([sign, browColor]) => ({ sign, browColor, use: 'foodCounter', floor: tile(0x9c988e), wall: tile(0xd8d4ca), door: 4.6, brow: 0.8 }));

const RAW = { wall: paint(0x4d4a46), floor: wood(0x7d5f42), ceiling: { colour: 0x2f3032 } };
/** The restaurants of Bilkent Station along the water, north and south of it from the court to the cinema. */
export const STATION = {
  north: [
    { sign: 'BUTCHA', use: 'eatingPlace', name: 'butcha', browColor: 0x1c1a19, ...RAW, wide: 12 },
    { sign: 'KAFES FIRIN', use: 'cafe', name: 'kafesFirin', browColor: 0x33291f, ...RAW, wide: 11.4 },
    { name: 'toStation2', wide: 8, passage: ['toStation1'] },
    { sign: 'PIZZA IL FORNO', use: 'eatingPlace', name: 'pizza', browColor: 0x6a1c1a, ...RAW, wide: 10 },
    { sign: 'COZINHA', use: 'eatingPlace', name: 'cozinha', browColor: 0x23302a, ...RAW, wide: 10 },
    { sign: 'KEFFÇE', use: 'cafe', name: 'keffce', browColor: 0x3a2a1c, ...RAW },
  ],
  south: [
    { sign: 'midpoint', use: 'eatingPlace', name: 'midpoint', browColor: 0x1b1d1f, ...RAW, wide: 23, door: 4, letters: { high: 0.5 } },
    { sign: 'DELİ YENGEÇ', use: 'eatingPlace', name: 'deliYengec', browColor: 0x1c4a5a, ...RAW, wide: 12 },
    { sign: 'ŞENÇAM KÖFTECİSİ', use: 'eatingPlace', name: 'sencam', browColor: 0x4a1f18, ...RAW, wide: 13 },
    { sign: 'CAKE ME', use: 'cafe', name: 'cakeMe', browColor: 0x7a4a56, ...RAW },
  ],
};
