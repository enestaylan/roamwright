/**
 * The shops of Bilkent Center by the walk they stand at: made-up names, what each sells, how it looks. That there are about sixty places on the entry floor is known, and what kinds; which stands where is a guess.
 *
 * @module
 */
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
const clothes = (sign, colours, more) => ({ sign, use: 'clothesShop', style: garments(...colours), ...more });

/** What hangs on the rails of the department store. */
export const DEPARTMENT_CLOTHES = garments(0x26344d, 0x8b8f96, 0xd8d4c8, 0x7d2f34, 0xc9a08a, 0x3a3f44);

/** South of the long street, from the west: before the first way in, between the two, after the second. */
export const STREET_SOUTH = [
  // before the first way in
  [
    { sign: 'ŞİFAHANE ECZANESİ', use: CHEMIST, browColor: 0x2f6a4a, floor: tile(0xe4e6e2), wall: paint(0xe8efe8) },
    { sign: 'SARAY KURUYEMİŞ', use: 'foodCounter', browColor: 0x7a4a1c, floor: tile(0xd8c8a8), wide: 8 },
  ],
  // between the two
  [clothes('LAVİNYA', [0xb05a6a, 0xe8d8d0, 0x5a3a4a, 0xd8a8a0], { floor: wood(0xb8a48a) }), { sign: 'ADIM', use: 'shoeShop', wide: 8, browColor: 0x3a2a22, floor: wood(0x9a7a58) }], // prettier-ignore
  // and on
  [
    { sign: 'NAR KİTABEVİ', use: 'bookshop', browColor: 0xb8452f, side: true, along: 0.3, lit: 0xffe2b0, wide: 12, wall: paint(0xe0d6c4) },
    { sign: 'İNCE MÜCEVHER', use: 'jewelShop', wide: 6, floor: tile(0x3a3a40), wall: paint(0x4a4650), lit: 0xffe8c8 },
    { sign: 'ÇINGIRAK', use: TOYS, browColor: 0xe0a01e, wall: paint(0xf2e4b8), floor: tile(0xe8dcc0) },
  ],
  // to the second
  [
    clothes('KUZEY', [0x26344d, 0x5d6168, 0x8b8f96, 0x3c4a3a], { floor: wood(0x8a7460), wide: 9 }),
    { sign: 'GÖZ GÖZE', use: 'spectacleShop', wide: 6, floor: tile(0xe2e4e6), lit: 0xe8f4ff },
    { sign: 'TELLİ', use: PHONES, browColor: 0x1c5aa8, floor: tile(0xdfe2e4), wall: paint(0xeceff2) },
  ],
  // after it
  [
    clothes('PAPATYA ÇOCUK', [0xe0a83a, 0x5aa0b8, 0xd86a5a, 0x8ab05a], { wall: paint(0xf4ead0), wide: 10 }),
    { sign: 'MAKAS', use: 'hairdresser', browColor: 0x2a2a2e, floor: tile(0x5a5c60) },
    { sign: 'KÖŞE KIRTASİYE', use: 'bookshop', browColor: 0x2a5a8a },
    { sign: 'YOL TURİZM', use: 'office', shut: 1 },
  ],
];
/** North of it, past the market. */
export const STREET_NORTH = [
  [
    { name: 'linkWest', wide: 7, passage: ['passWest'] },
    { sign: 'LEYLAK', use: HOME, wide: 14, browColor: 0x6a4a7a, floor: wood(0xc0a888) },
    clothes('BOZKIR DERİ', [0x4a2a1a, 0x2a1c16, 0x7a4a2a], { wide: 10, floor: wood(0x6a4a34) }),
  ],
  [
    { sign: 'TIK TIK SAAT', use: 'jewelShop', wide: 6, floor: wood(0x7a5a3c) },
    { sign: 'DEMLİK', use: 'cafe', browColor: 0x4a3626 },
    { name: 'linkEast', wide: 9, passage: ['passEast'] },
    { sign: 'PATİKA SPOR', use: 'shoeShop', wide: 11, browColor: 0x1f6a4a },
  ],
];

/** The new walk in the north-east, some twenty shops on the ground of the old large ones. */
export const NEW_WALK = {
  back: [
    [clothes('MEYDAN', [0x31405a, 0xa7b7c9, 0xe2dfd6, 0x7d2f34], { wide: 18, side: true }), clothes('KETEN', [0xd8ccb0, 0xb8a888, 0xe8e2d2, 0x9a8a6a], { floor: wood(0xc8b49a) })], // prettier-ignore
    [{ sign: 'YUVA', use: HOME, wide: 16, browColor: 0x8a5a3c }, { sign: 'BÜYÜTEÇ', use: 'spectacleShop', wide: 8, lit: 0xe8f4ff }, clothes('DÖNEMEÇ', [0x1f2023, 0x5b4a63, 0x8b8f96])], // prettier-ignore
    [{ sign: 'ÇARK BİSİKLET', use: 'shoeShop', wide: 13, browColor: 0xc4561a }, { sign: 'KIRKYAMA', use: HOME, wide: 14 }, clothes('SONBAHAR', [0x8a4a2a, 0xb8862a, 0x6a5a34], { shut: 1 })], // prettier-ignore
  ],
  front: [
    [{ name: 'passWest', wide: 7, passage: ['linkWest'] }, { sign: 'GÜMÜŞ DERE', use: 'jewelShop', wide: 8 }, { sign: 'KREM', use: CHEMIST, browColor: 0xb0607a, wall: paint(0xf4e6ea) }], // prettier-ignore
    [{ sign: 'FİNCAN', use: 'cafe', wide: 18, browColor: 0x5a3a24 }, { name: 'passEast', wide: 9, passage: ['linkEast'] }, { sign: 'ZIPZIP', use: TOYS, browColor: 0x2a8ab0 }], // prettier-ignore
    [clothes('GELİNCİK', [0xc85a7a, 0xe8b84a, 0x6aa06a], { wide: 12 }), { sign: 'KULAKLIK', use: PHONES, wide: 11, browColor: 0x2c2c30 }, { sign: 'SÜREYYA', use: 'shoeShop' }], // prettier-ignore
  ],
};

/** By the second walk, under the glass roof. */
export const GLASS_WALK = [
  { sign: 'BİLET GİŞESİ', use: 'office', wide: 9.2, browColor: 0x6a1c24 },
  { sign: 'SARMAŞIK KAFE', use: 'cafe', wide: 25.8, browColor: 0x3a5a3a, door: 5, name: 'gardenCafe', floor: wood(0x9a7650) },
  { sign: 'OCAKBAŞI SOFRASI', use: 'eatingPlace', wide: 25.4, browColor: 0x7a2a1c, door: 4, name: 'grill', floor: tile(0xb89a7a) },
  { sign: 'PAKET', use: 'phoneShop', wide: 6.6, browColor: 0xe0a01e },
];

/** The counters of the food hall. */
export const FOOD = [
  ['KÖY SOFRASI', 0x8a3a1c],
  ['DÖNERCİ USTA', 0xb3262b],
  ['PİDE & LAHMACUN', 0xc87a1c],
  ['TAVADA BALIK', 0x1c5a8a],
  ['TATLI KÖŞE', 0xa8406a],
  ['ÇORBA EVİ', 0x3f6a34],
].map(([sign, browColor]) => ({ sign, browColor, use: 'foodCounter', floor: tile(0xc8c4b8), wall: tile(0xe8e4da), door: 4.6, brow: 0.8 }));
