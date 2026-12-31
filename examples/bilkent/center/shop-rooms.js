/**
 * The shops at the glazed street and the second walk of Bilkent Center, each told as itself: its floor, walls, light, furniture and goods. Watsons, Atasun, Toyzz, Tepe Home and Marks & Spencer are after photographs
 * of their insides here; of the others only the front or the house elsewhere is known, and how each is laid out within is a guess.
 *
 * @module
 */
import { litBand, goodsTables, wallBays } from 'roamwright/geometry/rooms/shop-sets.js';
import { clothesHouse, counterHouse, madeBed, shelfHouse, sittingGroup } from 'roamwright/geometry/rooms/shop-fitouts.js';
import { LEFT, RIGHT, UP, paint, shade, wood } from './dining-kit.js';
import { BAGS, BOOKS, CARE, CHOCOLATE, FRAMES, LINEN, PHONE, WATCHES } from './shop-goods.js';
import { WARES } from './goods.js';
import { along, gloss, inset, shop, slabs } from './shop-kit.js';

/** Where each of them stands: its row, and its two side walls. */
const AT = {
  watsons: along('south', 34, 41),
  ipekyol: along('south', 62, 72.1),
  desa: along('south', 72.1, 79.7),
  bookshop: along('south', 79.7, 91.7),
  atasun: along('south', 91.7, 97.7),
  toyzz: along('south', 97.7, 106),
  turkcell: along('south', 106, 114),
  bodyShop: along('south', 114, 126),
  tepeHome: along('south', 142, 164),
  yatas: along('south', 164, 176),
  bind: along('corner', 62, 71.2),
  chakra: along('north', 113.2, 127.7),
  avva: along('north', 127.7, 138),
  saat: along('north', 138, 144),
  samsung: along('north', 165, 176),
};

const TICKETED = { tickets: ['p3', 'p2', 'offer'] },
  WHITE = { metal: 0xeeeeea, edge: 0xd6d6d2 },
  SHOES = 'shoes';

/** A red band with white words over the shelves; every shelf white, as the photograph of September 2024 has it. */
const watsons = shop(
  { sign: 'WATSONS', browColor: 0x16a0a8, letters: { color: 0xffffff, high: 0.42 }, wide: 7, door: 3, floor: gloss(0xa39c90), wall: paint(0xe9e6de), ceiling: paint(0xd8d2c6) }, // prettier-ignore
  AT.watsons,
  shelfHouse({
    ...AT.watsons.size,
    ...{
      stock: [CARE.pink, CARE.pale, CARE.blue, CARE.green, WARES.chemist.boxes, WARES.chemist.bottles],
      shelf: { ...WHITE, ...TICKETED },
    },
    ...{ head: { lit: 0xc8283c, power: 0.55, ink: 0xffffff, names: ['MAKYAJ', 'CİLT BAKIMI', 'SAÇ BAKIMI'] } },
    ...{ runs: { high: 1.45, beside: 2.3 }, pays: 'left', desk: { counter: { color: 0xe8e8e4, panel: 0x16a0a8 }, wall: { color: 0x16a0a8, wide: 3 }, name: 'watsons', letters: { color: 0xffffff } } }, // prettier-ignore
  }),
);

const ipekyol = shop(
  {
    sign: 'İPEKYOL',
    browColor: 0x17161a,
    letters: { color: 0xf2ece4 },
    floor: slabs(0xd6cdc0),
    wall: paint(0xe9e2d9),
    ceiling: paint(0xe4e0d8),
  },
  AT.ipekyol,
  clothesHouse({
    ...AT.ipekyol.size,
    ...{ colors: [0xb05a6a, 0xe8d8d0, 0x26242a, 0xd8a8a0, 0x8a7a5a], folded: [0xe8dcd0, 0x5a3a4a, 0xc89a90], metal: { color: 0xb8955a, metal: 0xe6ddd0, edge: 0xb8955a } }, // prettier-ignore
    wears: [
      { coat: 0xb05a6a, hem: 0.3 },
      { coat: 0xe8d8d0, skirt: 0x26242a, hem: 0.24 },
      { coat: 0x26242a, hem: 0.34 },
    ],
    ...{ table: { table: { wood: 0xd9cdbd } }, desk: { name: 'İPEKYOL', wall: { color: 0xc9b3a4 }, letters: { color: 0x8a6a3a } }, fitting: { cloth: 0xb89a94 } }, // prettier-ignore
  }),
);

const LEATHER = { metal: 0x3a2a22, edge: 0x8a6a48 };
const desa = shop(
  {
    sign: 'DESA',
    wide: 7.6,
    browColor: 0x2b1f1a,
    letters: { color: 0xe8d8b8 },
    floor: wood(0x8a6a4c, 0.15),
    wall: paint(0xcfc2b0),
    ceiling: paint(0xd6cfc2),
  },
  AT.desa,
  counterHouse({
    ...AT.desa.size,
    ...{
      stock: [BAGS, SHOES, BAGS, SHOES],
      shelf: { ...LEATHER, shelves: 5, colors: [0x2a1e1a, 0x7a4a2a, 0xb8966c, 0x1c1c1e, 0x8a2f2c] },
      each: 1.5,
    },
    head: { lit: 0xf4dcb0, power: 0.5, high: 0.16, color: 0x3a2a22 },
    tables: [
      { goods: BAGS, wide: 1.5, deep: 0.8, table: { wood: 0x5a3c28 } },
      { thing: 'paddedBench', wide: 1.5, cloth: 0x6b4a34 },
    ],
    ...{
      every: [3.4, 2.5],
      desk: { name: 'DESA', wall: { color: 0x5a3c28, of: 'wood' }, letters: { color: 0xe8d8b8 }, counter: { color: 0x5a3c28 } },
    },
  }),
);

const bookshop = shop(
  { sign: 'D&R', browColor: 0x14274e, side: true, along: 0.3, lit: 0xdfe8ff, wide: 12, letters: { color: 0xf4f2ea, high: 0.45 }, floor: wood(0xa98a66, 0.15), wall: paint(0xe4ddd0) }, // prettier-ignore
  AT.bookshop,
  [
    ...shelfHouse({
      ...AT.bookshop.size,
      ...{
        stock: ['books', 'books', WARES.toys.boxes, 'books'],
        shelf: { metal: 0x3a3634, edge: 0x5a5450, shelves: 7 },
        high: 2.4,
        each: 1.1,
      },
      head: { lit: 0x1f4a8a, power: 0.6, ink: 0xffffff, names: ['ROMAN', 'TARİH', 'ÇOCUK', 'SANAT', 'HOBİ'] },
      back: { lit: 0xb8242a, power: 0.6, ink: 0xffffff, names: ['MÜZİK  FİLM'] },
      ...{
        runs: { high: 1.35, long: 5.4, beside: 2.6 },
        desk: { name: 'D&R', wall: { color: 0x14274e }, letters: { color: 0xffffff, high: 0.5 }, wide: 3.2 },
      },
    }),
    ...goodsTables({
      places: [3.2, 6, 8.8].map(u => [u, 9.9]),
      goods: BOOKS.piled,
      wide: 1.7,
      deep: 0.95,
      high: 0.72,
      table: { wood: 0x6a4c34 },
    }),
  ],
);

/** White walls of frames, an orange band over them, desks to be served at: the photograph of April 2019. */
const atasun = shop(
  { sign: 'ATASUN OPTİK', wide: 6, door: 2.6, browColor: 0xb8321c, letters: { color: 0xffffff }, floor: gloss(0xd6d6d2), wall: paint(0xf0f0ec), ceiling: paint(0xe8e8e4) }, // prettier-ignore
  AT.atasun,
  counterHouse({
    ...AT.atasun.size,
    ...{
      stock: [FRAMES],
      shelf: { metal: 0xf6f6f3, edge: 0xf6f6f3, shelves: 12, deep: 0.16, high: 2.2 },
      high: 2.2,
      each: 1.2,
      every: [6, 2.7],
    },
    head: { lit: 0xe86a1c, power: 0.75, ink: 0xffffff, high: 0.5, names: ['', 'GÜNEŞ GÖZLÜĞÜ', ''] },
    tables: [
      {
        thing: 'table',
        wide: 1.3,
        deep: 0.6,
        wood: 0xe9e9e4,
        seats: { thing: 'swivelChair' },
        bears: [{ thing: 'monitor', y: 0.76, along: -0.3, off: 0.05 }],
      },
      { thing: 'glassCase', wide: 1.3, deep: 0.5 },
    ],
    desk: {
      tills: 2,
      counter: { color: 0x3a3c40, panel: 0xe86a1c },
      wall: { color: 0xe86a1c },
      name: 'ATASUN',
      letters: { color: 0xffffff },
    },
  }),
);

/** The frieze of yellow, blue and red over white shelves: the photographs of September 2024. */
const toyzz = shop(
  { sign: 'TOYZZ SHOP', door: 4.4, browColor: 0x141414, letters: { color: 0xf2dc1c, high: 0.52 }, lit: 0xe0201c, floor: gloss(0xe9e7df), wall: paint(0xf4f0e4), ceiling: paint(0xf0eee8), lamps: inset(1.7, 0.75) }, // prettier-ignore
  AT.toyzz,
  shelfHouse({
    ...AT.toyzz.size,
    ...{
      stock: [WARES.toys.boxes, 'boxes', WARES.toys.boxes.toReversed()],
      shelf: { ...WHITE, ...TICKETED, colors: [0xe8447a, 0xf2c21e, 0x2a7ac0, 0xd8302a, 0x58a83a, 0xf0a0c0] },
    },
    head: { high: 0.7, power: 0.55, lit: [0xf2c21e, 0x2a90d0, 0xd8302a], ink: 0xffffff, names: ['', 'OYUNCAK', '', 'LEGO', ''] },
    back: { high: 0.7, power: 0.55, lit: [0xe85a9a, 0xf2c21e], names: ['BEBEK', ''] },
    ...{
      runs: { high: 1.55, beside: 2.35 },
      desk: { counter: { color: 0xd8302a, panel: 0xf2c21e }, wall: { color: 0xd8302a }, name: 'TOYZZ', letters: { color: 0xf2dc1c } },
    },
  }),
);

const HANDSETS = { goods: PHONE.laid, wide: 1.9, deep: 0.8, high: 0.94, table: { wood: 0xf0f0ec } };
/** The telephones' house: a yellow band and lit shelves of boxes, white tables with what one may try. */
const turkcell = shop(
  {
    sign: 'TURKCELL',
    wide: 8,
    door: 2.6,
    browColor: 0xf2c200,
    letters: { color: 0x1c3f7a, high: 0.42 },
    floor: gloss(0xd4d6d6),
    wall: paint(0xf0f1f2),
    ceiling: paint(0xe8e9ea),
  },
  AT.turkcell,
  [
    ...counterHouse({
      ...AT.turkcell.size,
      ...{
        stock: [WARES.phones.boxes, PHONE.cases, PHONE.boxes],
        shelf: { metal: 0xf2f2f0, edge: 0xe8b81c, deep: 0.24 },
        tables: [HANDSETS],
        every: [3.2, 2.7],
      },
      head: { lit: 0xf2c200, power: 0.7, ink: 0x1c3f7a, names: ['TELEFON', '', 'AKSESUAR'] },
      desk: { counter: { color: 0xf0f0ec, panel: 0x1c3f7a }, wall: { color: 0x1c3f7a }, name: 'TURKCELL', letters: { color: 0xf2c200 } },
    }),
  ],
);

const bodyShop = shop(
  {
    sign: 'THE BODY SHOP',
    browColor: 0x14351f,
    lit: 0xf4efdc,
    floor: wood(0xb89a74, 0.15),
    wall: paint(0xdfe4d4),
    ceiling: paint(0xe6e4da),
  },
  AT.bodyShop,
  [
    ...shelfHouse({
      ...AT.bodyShop.size,
      ...{ stock: [CARE.green, CARE.gold, CARE.pale, CARE.pink], shelf: { metal: 0x2f4a34, edge: 0xb89a74 }, runs: { long: 4.8, high: 1.35, beside: 2.9, shelf: { metal: 0xb89a74, edge: 0x2f4a34 } } }, // prettier-ignore
      head: { lit: 0x2f6a3c, power: 0.6, ink: 0xf4f2e4, names: ['VÜCUT', 'YÜZ', 'BANYO', 'PARFÜM'] },
      desk: { counter: { color: 0x2f4a34 }, wall: { color: 0x2f4a34 }, name: 'THE BODY SHOP', letters: { color: 0xf4f2e4, high: 0.2 } },
    }),
    ...goodsTables({ places: [3.4, 6, 8.6].map(u => [u, 9]), goods: CARE.green, wide: 1.5, deep: 0.8, table: { wood: 0x8a6a48 } }),
  ],
);

const TAUPE = 0x988b79;
// a wall of panels, as large pictures and mirrors hang on it by turns
const PANELLED = [
  { thing: 'framedPicture', wide: 1.3, high: 1.7, y: 1.5, broad: 0.04, frame: 0xb08a48, places: [[0.1, 4, RIGHT], [0.1, 9.4, RIGHT], [AT.tepeHome.size.wide - 0.1, 6.4, LEFT], [6.2, AT.tepeHome.size.deep - 0.1]] }, // prettier-ignore
  {
    thing: 'wallMirror',
    wide: 0.95,
    high: 1.7,
    y: 0.5,
    places: [
      [0.09, 6.7, RIGHT],
      [AT.tepeHome.size.wide - 0.09, 3.4, LEFT],
      [AT.tepeHome.size.wide - 0.09, 9.6, LEFT],
    ],
  },
];
const LAMPS = { y: UP, wide: 0.34, high: 0.3, drop: 1.7, shape: 'dome', color: 0xb08a48 };
/** Rooms as at home on pale glossy slabs, before panels of taupe: the photographs of November 2020 and of its front in March 2026. */
const tepeHome = shop(
  { sign: 'Tepe Home', browColor: 0x1b1d20, floor: gloss(0xd9d2c6, 0.9), wall: paint(TAUPE), ceiling: paint(0xe2dfd8), wide: 22, door: 3.4, side: true, letters: { color: 0x9fd0e8, high: 0.5 }, lamps: inset(2, 0.9, 0xffe9cc) }, // prettier-ignore
  AT.tepeHome,
  [
    ...PANELLED,
    ...sittingGroup({ at: [4, 4.2], turn: RIGHT, cloth: 0xc2a68a, pad: 0x9a5a3a }),
    ...sittingGroup({ at: [4, 10], turn: RIGHT, cloth: 0xd8cfc0, chair: { cloth: 0x5a6a5c } }),
    ...sittingGroup({ at: [15.4, 4], cloth: 0x8a8f90, chair: { cloth: 0xc89a5a } }),
    ...[16.4, 20.2].flatMap(u => madeBed({ at: [u, AT.tepeHome.size.deep - 0.1], bed: { cloth: 0xd9d4ca, linen: 0xf4f1ea, pillows: 2, wide: 1.5 }, head: { color: u < 17 ? 0x8d8073 : 0x5a5048 } })).filter(({ thing }) => thing !== 'shadeLamp'), // prettier-ignore
    // a table laid for dinner, with its lamps
    ...[
      [9.6, 4.4],
      [9.6, 9.6],
    ].flatMap(([u, v]) => [
      // prettier-ignore
      { thing: 'table', wide: 2.1, deep: 1, wood: 0x7a5a40, places: [[u, v]] },
      { thing: 'paddedChair', cloth: 0xb8a890, wood: 0x3a2c22, places: [-0.6, 0.1, 0.8].flatMap(x => [[u + x - 0.1, v + 0.72, 0], [u + x - 0.1, v - 0.72, Math.PI]]) }, // prettier-ignore
      { thing: 'bowl', y: 0.76, places: [[u, v]] },
      { ...shade(0xb08a48, LAMPS), thing: 'shadeLamp', places: [-0.6, 0, 0.6].map(x => [u + x, v]) },
    ]),
    { thing: 'chestOfDrawers', wide: 1.8, deep: 0.45, high: 0.6, places: [[AT.tepeHome.size.wide - 0.32, 6.4, LEFT]] },
    { thing: 'bookcase', wide: 1.2, places: [[12.6, AT.tepeHome.size.deep - 0.3]] },
    ...wallBays({ at: [12.6, 7.6], long: 2.4, stock: [LINEN], high: 1.3, shelf: { metal: 0x3a3430 }, head: null }),
    { thing: 'shopCounter', wide: 2, color: 0x3a3632, places: [[9.6, 12.3]] },
    {
      thing: 'wallName',
      text: 'Tepe Home',
      y: 2.3,
      high: 0.34,
      stroke: 0.18,
      out: 0.03,
      color: 0xe8e2d4,
      places: [[9.6, AT.tepeHome.size.deep - 0.08]],
    },
    {
      thing: 'parlourPalm',
      places: [
        [1, 12.9],
        [13.4, 1.4],
        [AT.tepeHome.size.wide - 0.9, 1.2],
      ],
    },
  ],
);

/** Beds in two rows with their quilts on shelves. */
const yatas = shop(
  {
    sign: 'YATAŞ BEDDING',
    browColor: 0x24375a,
    letters: { color: 0xffffff },
    floor: wood(0xa98f72, 0.12),
    wall: paint(0xdcd8d0),
    ceiling: paint(0xe6e4de),
  },
  AT.yatas,
  [
    ...[2.4, 6, 9.6].flatMap((u, i) => madeBed({ at: [u, AT.yatas.size.deep - 0.1], bed: { cloth: [0xb8c0c8, 0xe0d4c4, 0x7a8a9a][i], linen: 0xf6f4ee, pillows: 2 }, head: { color: [0x6a7486, 0xb09a80, 0x4a4a50][i], wide: 2 } })), // prettier-ignore
    ...[3.4, 7.2].flatMap((v, i) => madeBed({ at: [0.1, v], turn: RIGHT, bed: { cloth: [0xd8c8b8, 0xa8b0a4][i], linen: 0xf6f4ee, pillows: 2 }, head: { color: [0x8a7a6a, 0x5a6458][i], wide: 2 } })), // prettier-ignore
    ...[6.2].flatMap(u => [
      { thing: 'bed', wide: 1.6, long: 2, cloth: 0xe4ded2, linen: 0xf6f4ee, pillows: 2, places: [[u, 5, Math.PI / 2]] },
    ]),
    ...wallBays({ at: [AT.yatas.size.wide - 0.09, 5.4], turn: LEFT, long: 7.2, each: 1.4, stock: [LINEN, LINEN.toReversed()], shelf: { metal: 0xe8e4da, shelves: 5 }, head: { lit: 0x24375a, power: 0.7, ink: 0xffffff, names: ['NEVRESİM', 'YASTIK  YORGAN'] } }), // prettier-ignore
    { thing: 'shopCounter', wide: 1.8, color: 0x24375a, places: [[9.6, 9.4]] },
    ...litBand({ at: [6, AT.yatas.size.deep - 0.09], long: 11, y: 2.9, high: 0.3, lit: 0xf2ead8, names: ['', 'İYİ UYKULAR', ''] }),
  ],
);

const CASE = {
  thing: 'cakeCounter',
  wide: 1.7,
  below: { goods: CHOCOLATE.pralines },
  above: { goods: CHOCOLATE.pralines },
  color: 0x4a2a1c,
};
const bind = shop(
  { sign: 'BİND ÇİKOLATA', wide: 9.2, browColor: 0x3a1c14, letters: { color: 0xe8c078 }, floor: wood(0x8a6244, 0.12), wall: paint(0xd9c6a8), ceiling: paint(0xdcd2c0), lamps: inset(2.2, 1, 0xffe2bc) }, // prettier-ignore
  AT.bind,
  counterHouse({
    ...AT.bind.size,
    ...{ stock: [CHOCOLATE.boxes], shelf: { metal: 0x5a3422, edge: 0xc89a4a, shelves: 5 }, tables: [CASE, { goods: CHOCOLATE.boxes, wide: 1.4, deep: 0.8, table: { wood: 0x5a3422 } }], every: [2.7, 2.7] }, // prettier-ignore
    head: { lit: 0xf0c890, power: 0.5, high: 0.2, color: 0x5a3422 },
    desk: { counter: { color: 0x5a3422 }, wall: { color: 0x3a1c14 }, name: 'BİND', letters: { color: 0xe8c078, high: 0.42 } },
  }),
);

// ── North of the street ──
const chakra = shop(
  { sign: 'CHAKRA', wide: 14.5, browColor: 0x3f3832, letters: { color: 0xf0e8d8 }, floor: wood(0xb79e80, 0.12), wall: paint(0xe4dccd), ceiling: paint(0xe6e2d8), lamps: inset(2.2, 1, 0xffecd2) }, // prettier-ignore
  AT.chakra,
  shelfHouse({
    ...AT.chakra.size,
    ...{
      stock: [LINEN, LINEN.toReversed(), CARE.pale],
      shelf: { metal: 0xc8ae8a, edge: 0xb89a74 },
      each: 1.4,
      head: { lit: 0xf6e6c8, power: 0.5, high: 0.18, color: 0xc8ae8a },
    },
    ...{ runs: { long: 2.6, high: 1.2, beside: 4.4 }, desk: { name: 'CHAKRA', wall: { color: 0x8a7a68 }, letters: { color: 0xf0e8d8 } } },
  }),
);

const avva = shop(
  {
    sign: 'AVVA',
    wide: 10.3,
    browColor: 0x1a1c1f,
    letters: { color: 0xf2f0ea },
    floor: wood(0x6a4c38, 0.12),
    wall: paint(0xbfb6a8),
    ceiling: paint(0xd2cec6),
  },
  AT.avva,
  clothesHouse({
    ...AT.avva.size,
    ...{
      colors: [0x26344d, 0x5d6168, 0x8b8f96, 0x3c4a3a, 0xe4e2dc],
      folded: [0xe8e6e0, 0x7a9ab8, 0x26344d, 0x8a4a3a],
      bays: ['shelf', 'rail'],
      every: [2.8, 2.6],
    },
    wears: [
      { coat: 0x26344d, legs: 0x3a3d44 },
      { coat: 0x8b8f96, legs: 0x26282c },
      { coat: 0x3c4a3a, legs: 0xb8a68a },
    ],
    ...{ metal: { color: 0x1c1c1e, metal: 0x5a4030, edge: 0x3a2a20 }, table: { table: { wood: 0x5a4030 } } },
    ...{ desk: { name: 'AVVA', wall: { color: 0x3a2a22 }, letters: { color: 0xf2f0ea }, counter: { color: 0x3a2a22 } }, rooms: 2, fitting: { color: 0x5a4030, cloth: 0x3a3d44 } }, // prettier-ignore
  }),
);

const saat = shop(
  { sign: 'SAAT & SAAT', wide: 6, browColor: 0x1b1917, letters: { color: 0xe0c078 }, floor: wood(0x5a4232, 0.1), wall: paint(0x4a4038), ceiling: paint(0xd0c8ba), lamps: inset(1.8, 1, 0xffeccf) }, // prettier-ignore
  AT.saat,
  counterHouse({
    ...AT.saat.size,
    ...{
      stock: [WATCHES],
      shelf: { metal: 0x2a2522, edge: 0xc8a050, shelves: 7, deep: 0.2 },
      head: { lit: 0xf6dca8, power: 0.55, high: 0.16, color: 0x2a2522 },
      every: [6, 2.2],
    },
    tables: [{ thing: 'cakeCounter', wide: 1.7, deep: 0.6, color: 0x3a2c22, below: { goods: WATCHES }, above: { goods: WATCHES } }],
    desk: { counter: { color: 0x3a2c22 }, wall: { color: 0x2a2522 }, name: 'SAAT & SAAT', letters: { color: 0xe0c078, high: 0.24 } },
  }),
);

const samsung = shop(
  {
    sign: 'SAMSUNG',
    wide: 11,
    door: 2.8,
    browColor: 0x141a3a,
    letters: { color: 0xffffff },
    floor: gloss(0xc9cccd),
    wall: paint(0xeceef0),
    ceiling: paint(0xe4e6e8),
  },
  AT.samsung,
  [
    ...counterHouse({
      ...AT.samsung.size,
      ...{
        stock: [PHONE.boxes, PHONE.cases],
        shelf: { metal: 0xf4f4f2, edge: 0xd8dadc, deep: 0.24, shelves: 5 },
        high: 1.5,
        head: { lit: 0x24408a, power: 0.8, high: 0.2 },
      },
      tables: [
        { ...HANDSETS, goods: PHONE.laid },
        { ...HANDSETS, goods: PHONE.pads },
      ],
      ...{
        every: [3, 2.4],
        desk: { counter: { color: 0xf0f0ee }, wall: { color: 0x141a3a, wide: 5.4 }, name: 'SAMSUNG', letters: { color: 0xffffff } },
      },
    }),
    {
      thing: 'wallScreen',
      wide: 1.5,
      high: 0.86,
      y: 2.5,
      places: [3.2, 5.2, 7.2].flatMap(v => [
        [0.09, v, RIGHT],
        [AT.samsung.size.wide - 0.09, v, LEFT],
      ]),
    },
  ],
);

/** The shops by name, for the rows of `shops.js`. */
export const SHOP_ROOMS = {
  watsons,
  ipekyol,
  desa,
  bookshop,
  atasun,
  toyzz,
  turkcell,
  bodyShop,
  tepeHome,
  yatas,
  bind,
  chakra,
  avva,
  saat,
  samsung,
};
