/**
 * The shops at the striped walk of Bilkent Center and the fashion house beside its food court, each told as itself. Mavi, mion, Penti, Roman and Marks & Spencer are after photographs of their insides here; the
 * others after what such a house has, and how each is laid out within is a guess.
 *
 * @module
 */
import { clothesWall, figures, fittingRooms, goodsTables, litBand, payDesk } from 'roamwright/geometry/rooms/shop-sets.js';
import { clothesField, clothesHouse, counterHouse, shelfHouse, windowFigures } from 'roamwright/geometry/rooms/shop-fitouts.js';
import { fromFront } from 'roamwright/geometry/rooms/dining-sets.js';
import { LEFT, RIGHT, paint, wood } from './dining-kit.js';
import { WARES } from './goods.js';
import { BUILDING, CARE, FRAMES, LINEN, PAINTS, QUILTS, STOCKINGS, TABLEWARE, TUBS } from './shop-goods.js';
import { along, gloss, inset, shop, slabs } from './shop-kit.js';

const TICKETED = { tickets: ['p3', 'p2', 'offer'] },
  WHITE = { metal: 0xeeeeea, edge: 0xd6d6d2 },
  BLACK = { metal: 0x232326, edge: 0x3a3a3e };

/** Denim on every rail, large pictures over it, white walls: the photographs of 2023 and 2024. */
const mavi = shop(
  { sign: 'MAVİ', wide: 18, side: true, door: 3, browColor: 0x14235a, letters: { color: 0xffffff, high: 0.5 }, floor: gloss(0xd8cfc0), wall: paint(0xe9e5dc), ceiling: paint(0xeae7e0) }, // prettier-ignore
  ...along('far', 106, 124),
  size =>
    clothesHouse({
      ...size,
      ...{ colors: [0x31405a, 0x5f7ea6, 0xe2dfd6, 0x1e2a40, 0x8aa4c0], folded: [0x31405a, 0x5f7ea6, 0x1e2a40, 0x24262c], bays: ['shelf', 'rails', 'shelf', 'rail'], floor: ['table', 'rail', 'rail', 'figures'] }, // prettier-ignore
      wears: [
        { coat: 0x6a7a4a, legs: 0x4a6a92 },
        { coat: 0x4a7a6a, legs: 0x31405a },
        { coat: 0x1c1d20, skirt: 0x1c1d20, hem: 0.24 },
        { coat: 0xe2dfd6, legs: 0x5f7ea6 },
      ],
      ...{
        every: [3, 2.6],
        metal: { color: 0xc8c8c4, metal: 0xeeece6, edge: 0xd8d4ca },
        table: { table: { wood: 0xc8a880 }, under: 0.14 },
      },
      ...{
        desk: { name: 'mavi', wide: 4.4, tills: 2, wall: { color: 0x14235a }, letters: { color: 0xffffff, high: 0.55 } },
        rooms: 4,
        fitting: { cloth: 0x31405a },
      },
    }),
);

/** Black shelves along the walls and white ones between, a grey floor under a dark ceiling, a pink band over the paints: the photographs of November 2024. */
const mion = shop(
  { sign: 'mion', door: 4, browColor: 0xeeece4, letters: { color: 0x1c1c1e, high: 0.55 }, floor: gloss(0x77736e), wall: paint(0xc4d8d2), ceiling: paint(0x4a4a4c), lamps: inset(2, 1.25) }, // prettier-ignore
  ...along('far', 124, 138),
  size =>
    shelfHouse({
      ...size,
      ...{ stock: [CARE.pale, CARE.blue, CARE.pink, CARE.green], shelf: { ...BLACK, ...TICKETED }, each: 1.3 },
      head: { lit: [0xd83a8a, 0xf2f0e8, 0x7ac0a8, 0xf2f0e8], power: 0.6, ink: 0x1c1c1e, names: ['MAKYAJ', 'CİLT', 'SAÇ', 'KİŞİSEL BAKIM'] },
      back: { lit: 0xd83a8a, power: 0.65, ink: 0xffffff, names: ['MAKYAJ'] },
      ...{ runs: { high: 1.4, beside: 2.7, shelf: { metal: 0xeeeeea, edge: 0x6ab08a, ...TICKETED } }, desk: { wide: 3.4, tills: 2, name: 'mion', wall: { color: 0xf2dc4a }, letters: { color: 0x1c1c1e, high: 0.5 } } }, // prettier-ignore
    }),
);

/** Linen and quilts on cream shelves, crockery on tables. */
const hane = shop(
  { sign: 'HANE', wide: 16, door: 3, browColor: 0x5a7a30, letters: { color: 0xffffff }, floor: gloss(0xdcd3c4), wall: paint(0xe6dfd0), ceiling: paint(0xeae7de), lamps: inset(2.1, 1, 0xfff0dc) }, // prettier-ignore
  ...along('far', 138, 154),
  size => [
    ...shelfHouse({
      ...size,
      ...{ stock: [LINEN, QUILTS, LINEN.toReversed(), TABLEWARE.cups], shelf: { metal: 0xe6ddca, edge: 0xc8b898, shelves: 5 }, each: 1.4 },
      head: { lit: 0xf6ead2, power: 0.55, color: 0xe6ddca, ink: 0x4a3a2a, names: ['NEVRESİM', 'HAVLU', 'YORGAN', 'MUTFAK'] },
      ...{ runs: { long: 3.6, high: 1.3, beside: 4.2, stock: [TABLEWARE.bowls, TABLEWARE.pots, TABLEWARE.cups] }, desk: { name: 'HANE', wall: { color: 0x5a7a30 }, letters: { color: 0xffffff, high: 0.42 } } }, // prettier-ignore
    }),
    ...goodsTables({
      places: [4.2, 8, 11.8].map(u => [u, 7.8]),
      goods: TABLEWARE.pots,
      wide: 1.9,
      deep: 1,
      high: 0.7,
      table: { wood: 0xefe9dc },
      under: 0.16,
    }),
    ...goodsTables({
      places: [4.2, 11.8].map(u => [u, 9.8]),
      goods: TABLEWARE.bowls,
      wide: 1.9,
      deep: 1,
      high: 0.7,
      table: { wood: 0xefe9dc },
    }),
  ],
);

const gozgrup = shop(
  {
    sign: 'GÖZGRUP OPTİK',
    wide: 8,
    browColor: 0x23262a,
    letters: { color: 0xf0f2f4 },
    floor: gloss(0xcfc8bc),
    wall: paint(0xe8e6e0),
    ceiling: paint(0xe6e4de),
  },
  ...along('far', 154, 162),
  size =>
    counterHouse({
      ...size,
      ...{
        stock: [FRAMES],
        shelf: { metal: 0xb89a74, edge: 0xd8c8ac, shelves: 11, deep: 0.17 },
        high: 2.2,
        head: { lit: 0xeaf4ff, power: 0.6, high: 0.2, color: 0xb89a74 },
        every: [6.4, 2.6],
      },
      tables: [
        {
          thing: 'table',
          wide: 1.3,
          deep: 0.6,
          wood: 0xb89a74,
          seats: { thing: 'swivelChair' },
          bears: [{ thing: 'monitor', y: 0.76, along: -0.3, off: 0.05 }],
        },
        { thing: 'glassCase', wide: 1.3, deep: 0.5 },
      ],
      desk: { counter: { color: 0xb89a74 }, wall: { color: 0x23262a }, name: 'GÖZGRUP', letters: { color: 0xf0f2f4 } },
    }),
);

/** White shelves of flat packs from the floor up, a white desk: the photographs of 2020. */
const penti = shop(
  {
    sign: 'Penti',
    door: 2.6,
    browColor: 0xb8c4cc,
    letters: { color: 0xc8203c, high: 0.55 },
    floor: gloss(0x9c968e),
    wall: paint(0xefece8),
    ceiling: paint(0xeae8e4),
  },
  ...along('far', 162, 176),
  size => [
    ...shelfHouse({
      ...size,
      ...{
        stock: [STOCKINGS, STOCKINGS.toReversed(), CARE.pink],
        shelf: { ...WHITE, shelves: 8 },
        high: 2.3,
        head: { lit: 0xf6eef0, power: 0.5, high: 0.24, ink: 0xc8203c, names: ['ÇORAP', '', 'PİJAMA', ''] },
      },
      ...{
        runs: { long: 4.4, high: 1.4, beside: 2.9 },
        desk: { name: 'Penti', wall: { color: 0xf2f0ec }, letters: { color: 0xc8203c, high: 0.5 }, counter: { color: 0xf2f0ec } },
      },
    }),
    { thing: 'clothesRail', wide: 1.5, high: 1.4, goods: { goods: 'hung', colors: [0xe8c0b0, 0xc23a5a, 0x1f2023, 0xf0ece4] }, places: [3.4, 7, 10.6].flatMap(u => [[u, 8.4], [u, 10]]) }, // prettier-ignore
    ...windowFigures({
      ...size,
      clear: 1.9,
      most: 4,
      wears: [
        { coat: 0x1f2023, hem: 0.44, legs: 0x2f6a8a },
        { coat: 0xe8c0b0, legs: 0x3a2a3a },
        { coat: 0xc23a5a, legs: 0x8a2a4a },
      ],
    }),
  ],
);

/** Grey steel up to three metres under orange bands, wide aisles between high runs. */
const koctas = shop(
  { sign: 'KOÇTAŞ', wide: 26, door: 5, browColor: 0xe2711d, letters: { color: 0xffffff, high: 0.55 }, floor: gloss(0xb4b1a8), wall: paint(0xdcdad2), ceiling: paint(0xb8b8b4), lamps: { every: 3, power: 1.05, size: [1.5, 0.18] } }, // prettier-ignore
  ...along('far', 176, 202),
  size => [
    ...shelfHouse({
      ...size,
      ...{
        stock: [BUILDING.paint, BUILDING.tools, BUILDING.house, BUILDING.sacks],
        shelf: { metal: 0x8d9294, edge: 0xe2711d, shelves: 5 },
        high: 2.7,
        each: 1.8,
      },
      head: { lit: 0xe2711d, power: 0.75, ink: 0xffffff, high: 0.5, names: ['BOYA', 'HIRDAVAT', 'BANYO', 'BAHÇE'] },
      ...{
        runs: { long: 6.6, high: 2, beside: 3.1 },
        desk: {
          wide: 5,
          tills: 2,
          name: 'KOÇTAŞ',
          wall: { color: 0xe2711d },
          letters: { color: 0xffffff, high: 0.5 },
          counter: { color: 0x8d9294 },
        },
      },
    }),
    { thing: 'palletPile', places: [[3.4, 2], [8, 2], [18, 2], [21.8, 2]], goods: { goods: BUILDING.sacks } }, // prettier-ignore
    { thing: 'trolleyRow', count: 6, places: [[24.6, 1.4, LEFT]] },
  ],
);

/** Dark slats behind the desk, black spots, pale stone, two armchairs: the photographs of 2019. */
const roman = shop(
  { sign: 'ROMAN', door: 2.4, browColor: 0x17171a, letters: { color: 0xffffff, high: 0.42 }, floor: slabs(0xcfc6b8), wall: paint(0xeae6de), ceiling: paint(0xece9e2), lamps: inset(2.1, 1.05) }, // prettier-ignore
  ...along('far', 202, 215.2),
  size => [
    ...clothesHouse({
      ...size,
      ...{
        colors: [0x8a4a2a, 0xb8862a, 0x26242a, 0xa83a34, 0xd8c8ac, 0x5a5a3a],
        folded: [0xd8c8ac, 0x8a4a2a, 0x26242a],
        floor: ['rail', 'rail', 'table'],
        every: [3.1, 2.7],
      },
      wears: [
        { coat: 0xa83a34, hem: 0.3 },
        { coat: 0x26242a, skirt: 0xb8862a, hem: 0.22 },
        { coat: 0xe8e2d4, legs: 0x26242a },
      ],
      ...{ metal: { color: 0x1c1c1e, metal: 0x4a342a, edge: 0x2a1e18 }, table: { goods: [0x5a3420, 0x1f1c1c, 0xb8966c].map(color => ({ form: 'bag', wide: 0.3, high: 0.24, deep: 0.13, color, gap: 0.16, run: 1 })), table: { wood: 0x4a342a } } }, // prettier-ignore
      ...{ desk: { name: 'ROMAN', wall: { color: 0x3f2a22, high: 3.2 }, letters: { color: 0xf0e8dc, high: 0.4 }, counter: { color: 0xc8ae8a } }, fitting: { color: 0x4a342a, cloth: 0xc8b8a4 } }, // prettier-ignore
    }),
    { thing: 'tubChair', cloth: 0xe0d6c4, places: [[8.4, 11.4, 0.4], [6.9, 11.2, -0.4]] }, // prettier-ignore
  ],
);

// ── South of the walk ──
const flormar = shop(
  {
    sign: 'FLORMAR',
    wide: 8,
    door: 2.6,
    browColor: 0x1a181a,
    letters: { color: 0xf0a8c0 },
    lit: 0xf05a90,
    floor: gloss(0xdcd6d2),
    wall: paint(0xf0e4e4),
    ceiling: paint(0xeae6e4),
  },
  ...along('near', 113, 121),
  size =>
    counterHouse({
      ...size,
      ...{
        stock: PAINTS,
        shelf: { ...BLACK, shelves: 9, deep: 0.13 },
        head: { lit: 0xe04a80, power: 0.7, ink: 0xffffff, names: ['DUDAK', 'GÖZ', 'YÜZ'] },
        every: [2.9, 2.6],
      },
      tables: [
        { goods: PAINTS[0], wide: 1.5, deep: 0.6, high: 0.95, table: { wood: 0x1f1c1e } },
        { goods: CARE.pink, wide: 1.5, deep: 0.6, high: 0.95, table: { wood: 0x1f1c1e } },
      ],
      desk: { counter: { color: 0x1f1c1e }, wall: { color: 0xe04a80 }, name: 'FLORMAR', letters: { color: 0xffffff } },
    }),
);

const yvesRocher = shop(
  {
    sign: 'YVES ROCHER',
    wide: 17,
    browColor: 0x24583a,
    letters: { color: 0xf2f4ec },
    floor: wood(0xc0a680, 0.12),
    wall: paint(0xe9ece0),
    ceiling: paint(0xe9e9e2),
  },
  ...along('near', 121, 138),
  size => [
    ...shelfHouse({
      ...size,
      ...{
        stock: [CARE.green, CARE.pale, CARE.gold],
        shelf: { metal: 0xe8e4d6, edge: 0x5a8a4a },
        each: 1.3,
        head: { lit: 0x3a7a4a, power: 0.65, ink: 0xffffff, names: ['CİLT', 'SAÇ', 'PARFÜM'] },
      },
      ...{ runs: { long: 3.6, high: 1.3, beside: 3.4, shelf: { metal: 0xc0a680, edge: 0x5a8a4a } }, desk: { name: 'YVES ROCHER', wide: 3, wall: { color: 0x24583a }, letters: { color: 0xf2f4ec, high: 0.24 } } }, // prettier-ignore
    }),
  ],
);

const supplementler = shop(
  {
    sign: 'supplementler.com',
    browColor: 0x17191c,
    letters: { color: 0xf0f0ee },
    lit: 0xd8342a,
    floor: gloss(0x6e6c6a),
    wall: paint(0x4a4c50),
    ceiling: paint(0x6a6a6c),
    lamps: inset(2, 1.25),
  },
  ...along('near', 165, 176),
  size =>
    shelfHouse({
      ...size,
      ...{
        stock: [TUBS, TUBS.toReversed(), [TUBS[4], TUBS[2]]],
        shelf: { ...BLACK, shelves: 5 },
        head: { lit: 0xd8342a, power: 0.7, ink: 0xffffff, names: ['PROTEİN', 'VİTAMİN', 'ENERJİ'] },
      },
      ...{
        runs: { long: 4.2, high: 1.35, beside: 2.8 },
        desk: {
          name: 'supplementler.com',
          wall: { color: 0x24507a },
          letters: { color: 0xffffff, high: 0.22 },
          counter: { color: 0x232326 },
        },
      },
    }),
);

const SMALL = 1.12; // metres, a child in the window
const woowBaby = shop(
  {
    sign: 'woow baby',
    wide: 12,
    browColor: 0xe9b7b0,
    letters: { color: 0x4a3a3a },
    floor: wood(0xd6bd98, 0.1),
    wall: paint(0xf2e6d4),
    ceiling: paint(0xefece4),
  },
  ...along('near', 176, 188),
  size => [
    ...clothesHouse({
      ...size,
      ...{
        colors: [0xe8c06a, 0x8ab8c8, 0xe0948a, 0xa8c08a, 0xf2ece0],
        folded: [0xf0d8c8, 0xc8dce0, 0xe8e0b8, 0xf2ece0],
        bays: ['rails', 'shelf'],
        every: [3, 2.6],
        rooms: 2,
      },
      wears: [
        { coat: 0xe8c06a, legs: 0x5a7a9a, high: SMALL },
        { coat: 0xe0948a, hem: 0.3, high: SMALL * 0.9 },
        { coat: 0x8ab8c8, legs: 0x8a7a6a, high: SMALL },
      ],
      ...{ metal: { color: 0xd8b888, metal: 0xe8d4b4, edge: 0xd8b888 }, table: { table: { wood: 0xe8d4b4 }, high: 0.6 }, desk: { name: 'woow baby', wall: { color: 0xe9b7b0 }, letters: { color: 0x4a3a3a } }, fitting: { cloth: 0xe9b7b0 } }, // prettier-ignore
    }),
  ],
);

// a kitchen along a wall: cupboards, an oven, a refrigerator, washers side by side
const KITCHEN = [
  [2, 'refrigerator', {}],
  [3, 'ovenColumn', {}],
  [4.6, 'kitchenCounter', { wide: 2.4 }],
];
const siemens = shop(
  {
    sign: 'SIEMENS',
    wide: 11,
    browColor: 0x0f8a8a,
    letters: { color: 0xffffff },
    floor: gloss(0xc6c4be),
    wall: paint(0xe4e6e4),
    ceiling: paint(0xe8e8e4),
  },
  ...along('near', 188, 199),
  size => [
    ...KITCHEN.map(([v, thing, more]) => ({ thing, ...more, places: [[0.42, v, RIGHT], [size.wide - 0.42, v, LEFT]] })), // prettier-ignore
    { thing: 'hungCupboards', wide: 2.4, y: 1.5, places: [[0.27, 4.6, RIGHT], [size.wide - 0.27, 4.6, LEFT]] }, // prettier-ignore
    { thing: 'washingMachine', places: [6.4, 7.1, 7.8, 8.5].flatMap(v => [[0.42, v, RIGHT], [size.wide - 0.42, v, LEFT]]) }, // prettier-ignore
    { thing: 'washingMachine', places: [3.4, 4.1, 4.8, 6.2, 6.9, 7.6].map(u => [u, 6.6]) },
    ...goodsTables({ places: [[4.1, 3.8], [6.9, 3.8]], goods: [...TABLEWARE.pots, ...BUILDING.tools.slice(0, 2)], wide: 1.8, deep: 0.8, high: 0.9, table: { wood: 0xe4e4e0 } }), // prettier-ignore
    ...litBand({
      at: [0.09, 6.2],
      turn: RIGHT,
      long: 9,
      y: 2.75,
      high: 0.4,
      lit: 0x0f8a8a,
      power: 0.7,
      ink: 0xffffff,
      names: ['MUTFAK', 'ÇAMAŞIR'],
    }),
    ...litBand({
      at: [size.wide - 0.09, 6.2],
      turn: LEFT,
      long: 9,
      y: 2.75,
      high: 0.4,
      lit: 0x0f8a8a,
      power: 0.7,
      ink: 0xffffff,
      names: ['ÇAMAŞIR', 'MUTFAK'],
    }),
    ...payDesk({
      at: [size.wide / 2, size.deep - 0.09],
      wide: 2.6,
      name: 'SIEMENS',
      wall: { color: 0x0f8a8a },
      letters: { color: 0xffffff, high: 0.36 },
    }),
    {
      thing: 'wallScreen',
      wide: 1.5,
      high: 0.86,
      y: 2.2,
      places: [
        [1.9, size.deep - 0.09],
        [size.wide - 1.9, size.deep - 0.09],
      ],
    },
  ],
);

const bgStore = shop(
  {
    sign: 'B&G STORE',
    browColor: 0xc4561a,
    letters: { color: 0xffffff },
    floor: wood(0xb0946e, 0.12),
    wall: paint(0xeae4d8),
    ceiling: paint(0xe9e6de),
  },
  ...along('near', 199, 215.2),
  size =>
    counterHouse({
      ...size,
      ...{
        stock: ['shoes', 'shoes', WARES.toys.boxes],
        shelf: { metal: 0xd8c4a0, edge: 0xc4561a, colors: [0xe8e4dc, 0xc4561a, 0x2a4a6a, 0x6a8a5a, 0x26262a] },
        each: 1.4,
        every: [3.2, 2.5],
      },
      head: { lit: 0xf0a860, power: 0.6, ink: 0x3a2418, names: ['KIZ', 'ERKEK', 'BEBEK'] },
      tables: [
        { thing: 'paddedBench', wide: 1.5, cloth: 0xc4561a },
        { thing: 'displayShelves', sides: 2, wide: 1.6, high: 1.15, shelves: 3, goods: 'shoes', metal: 0xd8c4a0 },
      ],
      desk: { name: 'B&G', wall: { color: 0xc4561a }, letters: { color: 0xffffff, high: 0.42 }, counter: { color: 0xd8c4a0 } },
    }),
);

// ── The fashion house ──
// It is measured from its left end as one comes in, at x 47 of the plan; the house is notched, so its walls stand at several depths.
const FASHION = { area: [0, 110, 47, 153.9], towards: '+z' },
  MEN = [0x26344d, 0x8b8f96, 0x5d6168, 0xd8d4c8, 0x3a4a3c],
  WOMEN = [0x7d2f34, 0xe8dcd0, 0x26242a, 0xc9a08a, 0x3a5a4a, 0xd8b04a],
  LIT = { metal: 0xf0ece2, edge: 0xe0dccf },
  RAILS = { color: 0xb8b6b0, ...LIT },
  WEARS = [{ coat: 0x26344d, legs: 0x8b8f96, skin: 0x1c1c1e }, { coat: 0xe8dcd0, legs: 0x26242a, skin: 0x1c1c1e }, { coat: 0x7d2f34, hem: 0.3 }, { coat: 0x3a5a4a, legs: 0xc8b89a }]; // prettier-ignore

const department = (across, inwards, colors) =>
  clothesField({
    ...{ across, inwards, colors, wears: WEARS, shift: 2, floor: ['rail', 'table', 'rail', 'rail', 'figures', 'rail', 'table'] },
    ...{ rail: { wide: 1.9, high: 1.45, color: RAILS.color }, table: { wide: 1.8, deep: 1, high: 0.68, table: { wood: 0x2a2624 } } },
  });
const steps = (from, to, many) => Array.from({ length: many }, (_, i) => from + ((to - from) * i) / (many - 1)),
  hung = (at, turn, long, colors) => clothesWall({ at, turn, long, colors, metal: RAILS, bays: ['rail', 'shelf', 'rails', 'shelf'], pictures: { thing: 'framedPicture', shows: ['figure'], high: 1.2, broad: 0.012 } }), // prettier-ignore
  glow = (at, turn, long) => litBand({ at, turn, long, y: 2.2, high: 0.12, lit: 0xf6e2a8, power: 0.9, color: 0xf0ece2 });

/** Marks & Spencer: cream slabs, round lamps let into a cream ceiling, lit white shelves with pictures over them, black figures on low blocks: the photographs of July 2023 and March 2026. */
export const FASHION_HOUSE = {
  towards: FASHION.towards,
  floor: gloss(0xd9cdb8, 0.9),
  wall: paint(0xe4dccb),
  ceiling: paint(0xe9e3d6, { high: 4.6 }),
  lamps: inset(2.9, 1.25, 0xfff0da),
  things: fromFront(FASHION, [
    // to the left as one comes in the men's, to the right the women's, across the back the children's
    ...department([10, 13.4, 16.8, 20.2, 23.4], steps(5, 25, 8), MEN),
    ...department([30.2, 33.6, 37, 40.4, 43.6], steps(5, 25, 8), WOMEN),
    ...department([6, 10, 14, 18, 22, 31, 35], steps(30.4, 37.6, 3), [...WOMEN, ...MEN]),
    ...[[[6.32, 17], RIGHT, 20, MEN], [[0.82, 34], RIGHT, 9.6, MEN], [[38.66, 35.8], LEFT, 14, WOMEN]].flatMap(([at, turn, long, colors]) => [...hung(at, turn, long, colors), ...glow(at, turn, long)]), // prettier-ignore
    ...hung([33.6, 43.3], 0, 8, WOMEN),
    ...payDesk({ at: [24.4, 43.3], wide: 6.4, tills: 3, wall: { color: 0x2f3a30, high: 3.2, wide: 9 }, name: 'MARKS & SPENCER', letters: { color: 0xf2f0e8, high: 0.42 }, counter: { color: 0xf0ece2 } }), // prettier-ignore
    ...fittingRooms({ at: [15.4, 43.1], many: 5, cloth: 0x8a8478, color: 0xe4dccb }),
    ...figures({ at: [23, 1.7], wears: WEARS, block: { high: 0.3 } }),
    ...figures({ at: [30.6, 1.7], wears: WEARS.toReversed(), block: { high: 0.3 } }),
    // two screens as high as a door in the middle of the floor
    {
      thing: 'litBox',
      wide: 1.5,
      high: 2.4,
      deep: 0.16,
      y: 0.02,
      lit: 0x5a8ac0,
      power: 0.55,
      color: 0xf0ece2,
      name: null,
      places: [[26.8, 27.4]],
    },
  ]),
};

/** The shops by name, for the rows of `shops.js`. */
export const WALK_ROOMS = {
  mavi,
  mion,
  hane,
  gozgrup,
  penti,
  koctas,
  roman,
  flormar,
  yvesRocher,
  supplementler,
  woowBaby,
  siemens,
  bgStore,
};
