/**
 * The two rows seen in inside/120 and 121. Names on the windows are read from the
 * pictures. Other trades from the directory are indicative, as are the bay widths and
 * order. The chemist, travel office and Italian restaurant follow the map.
 * @module
 */
import { shopRow } from 'roamwright/geometry/premises/shop-arcade.js';
import { MALL_USES, stockedWith } from 'roamwright/geometry/rooms/mall-uses.js';
import { JEWELLER, LOBBY } from '../data/ankuva.js';
import { WARES } from '../center/goods.js';
import { bistros, kiosk, terraceRooms } from './dining.js';
import { EAST, LOWER, SOUTH, UPPER, WEST } from './shape.js';

const { dark: DARK, pale: PALE, frontDepth } = JEWELLER,
  tile = colour => ({ surface: 'tile', colour }),
  wood = colour => ({ surface: 'wood', colour }),
  // The shop front stands clear of the wall line by half its depth and a 2 cm gap.
  boardBack = 24 + frontDepth + 0.02,
  jeweller = {
    name: 'jeweller',
    wide: 10,
    sign: JEWELLER.sign,
    door: 1.8,
    brow: 0.73,
    browColor: DARK,
    letters: { high: 0.155, fit: 2.26, color: PALE },
    lit: 0xffefc9,
    floor: tile(0xe3dbcb),
    front: { color: DARK, each: 2, deep: frontDepth },
    use: [
      { thing: 'shopCounter', against: 'back', along: 0.5, off: 1.25, told: { wide: 2.5, color: DARK, of: 'wood' } },
      ...['left', 'right'].map(against => ({
        thing: 'jewelCounter',
        against,
        every: 3.6,
        off: 0.9,
        told: { wide: 2.8, velvet: 0x373138 },
      })),
      { thing: 'framedPicture', against: 'back', along: 0.5, up: 1.9, told: { wide: 2, high: 1.25 } },
      { thing: 'tubChair', along: [0.36, 0.36] },
      { thing: 'tubChair', along: [0.64, 0.36] },
    ],
    room: {
      things: [
        {
          thing: 'jewelCounter',
          wide: 3.73,
          panel: 0x250f07,
          places: [
            [24.12, 23.48],
            [29.88, 23.48],
          ],
        },
      ],
    },
  };

// Both lobbies occupy the deeper part of the north wall. Keep the centre free for the flights.
const lobby = (name, things, walk) => ({
  name,
  wide: LOBBY.wide,
  passage: [],
  room: {
    cut: 'z',
    at: [LOBBY.line],
    parts: [
      {
        cut: 'x',
        at: [LOBBY.partition],
        parts: LOBBY.doors.map(({ sign, suffix, x }) => ({
          name: name + suffix,
          use: 'washroom',
          floor: tile(0xb9b6ae),
          wall: { surface: 'tile', colour: 0xebe5dc, dado: { surface: 'tile', colour: 0xc3b4a4, high: 1.45 } },
          doors: [{ to: name, wide: 1.06, sign, at: [x, LOBBY.line] }],
        })),
      },
      { name, things, floor: tile(0xd1ccc2), sides: { [walk]: 'open' }, lamps: { every: 3.6, size: 0.32, power: 0.74 } },
    ],
  },
});
const machines = [
  { thing: 'bankMachine', color: 0x85312e, lit: 0xc5282a, name: null, places: [[80.5, 25.6, Math.PI / 2]] },
  { thing: 'bankMachine', color: 0x194678, lit: 0x2369a2, name: null, places: [[80.5, 23.95, Math.PI / 2]] },
  { thing: 'bankMachine', color: 0x5f676f, lit: 0xaa2326, name: null, places: [[80.5, 22.3, Math.PI / 2]] },
];

const groundNorth = shopRow({
  walk: { name: 'hall' },
  side: 'back',
  from: 4.8,
  to: 123.1,
  line: 28,
  deep: 18.5,
  height: LOWER,
  dress: { front: 3.65, panels: null },
  shops: [
    { name: 'kitchen', wide: 17.2, use: 'eatingPlace', floor: wood(0x997757), front: null },
    { name: 'stationery', wide: 10, use: 'bookshop', floor: wood(0xc49d79), browColor: 0x6c3c35 },
    { name: 'salon', wide: 12, use: 'hairdresser', floor: tile(0xc4bdb7), browColor: 0x433b38 },
    { name: 'pastry', wide: 12, use: 'cafe', front: null, floor: tile(0xc2a787) },
    { name: 'grill', wide: 12, use: 'eatingPlace', front: null, floor: wood(0x755641) },
    { name: 'shoes', wide: 12.4, use: 'shoeShop', floor: wood(0xb07d52), browColor: 0x412d24 },
    lobby('lowerLobby', machines, 'hall'),
    { name: 'sweets', wide: 11.5, use: 'cafe', front: null, floor: tile(0xd7c5ac) },
    { name: 'gifts', use: 'shop', floor: wood(0xb89262), lit: 0xffead3 },
  ],
});
const groundSouth = shopRow({
  walk: { name: 'hall' },
  side: 'front',
  from: WEST + 5,
  to: EAST - 5,
  line: 42,
  deep: SOUTH - 42,
  height: LOWER,
  dress: { front: 3.65, panels: null },
  shops: [
    bistros[0],
    { name: 'travel', wide: 9.6, use: 'office', door: 2.6, floor: tile(0xe2ddd0), browColor: 0x902523 },
    bistros[1],
    { name: 'beauty', wide: 9.6, use: 'hairdresser', browColor: 0x322f30, floor: tile(0xc6b4ac) },
    {
      name: 'chemist',
      use: stockedWith(MALL_USES.chemistShop, WARES.chemist),
      floor: tile(0xe3e6e0),
      browColor: 0xc33434,
      along: 0.33,
      door: 2.1,
      room: { things: [{ thing: 'crossSign', wide: 0.55, y: 2.35, places: [[94, 41.93, Math.PI]] }] },
    },
  ],
});

/** The lower street, with a clear way through the terraced rooms and between the columns. */
export const lowerShops = {
  north: groundNorth.row,
  south: groundSouth.row,
  coffee: terraceRooms[0],
  restaurant: terraceRooms[1],
  things: [...groundNorth.fronts, ...groundSouth.fronts, ...kiosk],
};

const across = { from: 22, to: 108, deep: 14.5, height: UPPER, dress: { front: 3.55, panels: null } },
  north = shopRow({
    ...across,
    walk: { name: 'northLights' },
    side: 'back',
    line: 24,
    shops: [
      jeweller,
      { name: 'boutique', wide: 9.6, use: 'clothesShop', floor: wood(0xd1ad7b), lit: 0xffebbf },
      { name: 'park', wide: 12, sign: 'PARK BİLKENT', use: 'clothesShop', browColor: 0x211e21, floor: tile(0xcfc8bb), lit: 0xffeccc },
      { name: 'engraver', wide: 8.4, sign: 'LAZER KESİM', use: 'shop', letters: { color: 0x8fe5fe }, floor: tile(0xd8d3c4) },
      { name: 'accessories', wide: 9, use: 'phoneShop', floor: tile(0xd9d5ce), browColor: 0x215184 },
      { name: 'textiles', wide: 9.4, use: 'homeShop', floor: wood(0xcdab84) },
      lobby('upperLobby', [{ thing: 'paddedBench', places: [[81, 20, Math.PI / 2]] }], 'northLights'),
      { name: 'tailor', use: 'clothesShop', floor: wood(0xbca17c), browColor: 0x644330 },
    ],
  }),
  south = shopRow({
    ...across,
    walk: { name: 'southLights' },
    side: 'front',
    line: 46,
    deep: SOUTH - 46,
    shops: [
      { name: 'barber', wide: 10, use: 'hairdresser', floor: tile(0xbfc2c2) },
      { name: 'leather', wide: 11, use: 'shoeShop', floor: wood(0x876b57), browColor: DARK },
      { name: 'dresses', wide: 12, use: 'clothesShop', floor: wood(0xd3b897), lit: 0xffeccf },
      { name: 'suits', wide: 14, use: 'clothesShop', floor: wood(0x88634c), browColor: 0x313846 },
      { name: 'eyewear', wide: 9, use: 'spectacleShop', floor: tile(0xe8ebdf), lit: 0xe6f4ff },
      { name: 'confectionery', wide: 8, use: 'shop', floor: tile(0xd7bdac), browColor: 0x76432a },
      { name: 'knitwear', wide: 12, use: 'clothesShop', floor: tile(0xe6deda) },
      { name: 'studio', use: 'phoneShop', browColor: 0x39232b },
    ],
  }),
  ends = { along: 'z', from: 25.5, to: 44.5, walk: { name: 'gallery' }, height: UPPER, dress: { front: 4.9, panels: null } },
  west = shopRow({
    ...ends,
    line: 22,
    side: 'back',
    deep: 17.2,
    shops: [
      { name: 'bookshop', use: 'bookshop', floor: wood(0xca9d74), browColor: 0x583931 },
      { name: 'fashion', use: 'departmentStore', floor: tile(0xc8bfb8) },
    ],
  }),
  east = shopRow({
    ...ends,
    line: 108,
    side: 'front',
    deep: 15.1,
    shops: [
      { name: 'menswear', use: 'departmentStore', floor: wood(0x90745d), browColor: 0x262b2d },
      { name: 'furnishings', use: 'homeShop', floor: wood(0xc8a776) },
    ],
  });

/** Fronts on the walk side of each shop. The nearest pair of bins stands against the rail. */
export const upperShops = {
  north: {
    ...north,
    fronts: [
      ...north.fronts,
      {
        thing: 'shopSign',
        wide: 3.62,
        high: 0.66,
        frame: 0.052,
        frameColor: DARK,
        of: 'wood',
        color: 0xd4ba9c,
        ink: 0x79583c,
        lines: [{ text: 'KUYUMCU', high: 0.38 }],
        y: 2.85,
        places: [
          [23.94, boardBack],
          [30.06, boardBack],
        ],
      },
    ],
  },
  south,
  west,
  east,
  things: [{ thing: 'sortingBins', mouth: 'round', colors: [0x1a407b, 0x191a1f], places: [[34.25, 28.63, Math.PI]] }],
};
