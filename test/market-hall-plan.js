/** The three shops of `market-hall.html`: a supermarket, a greengrocer's by the street, a hall of shops. @module */

import { shopArcade } from '../geometry/premises/shop-arcade.js';

const say = (title, words, ground, ink, band, picture, style) => ({ title, words, ground, ink, band, picture, style });

/** What their goods wear. */
export const LABELS = {
  tomato: say('ALACA', 'domates', 0xf6ead2, 0x7a1512, 0xb8231c, 'round', 'band'),
  beans: say('ALACA', 'nohut', 0xf6ead2, 0x54391a, 0xc98a2b, 'round', 'band'),
  corn: say('SARIÇAY', 'mısır', 0xfbe26a, 0x2d5a2a, 0x2f7a3c, 'sun', 'halves'),
  honey: say('Dere', 'çam balı', 0xf2c14e, 0x3b2412, 0x7a4a18, 'drop', 'oval'),
  jam: say('Dere', 'vişne', 0xfdf3ea, 0x7a1030, 0x9c1b3c, 'round', 'oval'),
  oil: say('YAMAÇ', 'zeytinyağı', 0xe6e2b8, 0x33401a, 0x5a6b22, 'leaf', 'halves'),
  water: say('Pınarbaşı', 'su', 0xd7ecf7, 0x14508a, 0x2a7fc0, 'hill', 'band'),
  soda: say('KIVIL', 'gazoz', 0xf4f0e2, 0xb0301c, 0xe0762a, 'bubbles', 'stripes'),
  tea: say('KARADERE', 'çay', 0xa8201a, 0xf7ead0, 0xf2c14e, 'cup', 'halves'),
  flour: say('Harman', 'un', 0xfaf6ea, 0x6b4a22, 0xb98a3c, 'wheat', 'band'),
  pasta: say('Harman', 'makarna', 0x2456a0, 0xfbf6e6, 0xf2c14e, 'wheat', 'halves'),
  biscuit: say('TINGIR', 'bisküvi', 0xe9a13a, 0x5a1f12, 0x7a2a18, 'star', 'stripes'),
  crisps: say('ÇITKI', 'cips', 0xf2c21e, 0xa81f1a, 0xb8231c, 'star', 'oval'),
  milk: say('Yayla', 'süt', 0xf7f8f8, 0x1c4e9c, 0x2a6ac0, 'hill', 'halves'),
  yoghurt: say('Yayla', 'yoğurt', 0xffffff, 0x1c4e9c, 0x3aa0d8, 'hill', 'band'),
  cheese: say('Yayla', 'beyaz peynir', 0xf5f3e6, 0x2f6a3a, 0x3f8a4c, 'hill', 'oval'),
  soap: say('KÖPÜK', 'deterjan', 0x7fc6e8, 0xffffff, 0x1c5aa8, 'bubbles', 'oval'),
  frozen: say('KIŞLIK', 'bezelye', 0xe6f2ee, 0x1c6a3a, 0x2f8a4c, 'round', 'band'),
  peas: say('Bostan', 'bezelye', 0xf7f3e4, 0x2c5a24, 0x3f7f2f, 'leaf', 'oval'),
  paste: say('Bostan', 'salça', 0xc4261d, 0xfff3d6, 0x7a1512, 'round', 'halves'),
  fishTin: say('KÖRFEZ', 'ton balığı', 0x1c5aa8, 0xffffff, 0xf2c14e, 'hill', 'band'),
  olives: say('YAMAÇ', 'zeytin', 0xf1ecd2, 0x2a3018, 0x4a5a1e, 'round', 'band'),
  pickle: say('Çıtır', 'turşu', 0xe4eccb, 0x2f5a24, 0x6a8f2c, 'leaf', 'band'),
  rice: say('Harman', 'pirinç', 0xffffff, 0xa8201a, 0xc4261d, 'wheat', 'oval'),
  lentils: say('Ovacık', 'mercimek', 0xf3c08a, 0x7a2a12, 0xd0551c, 'round', 'halves'),
  chocolate: say('KESTANE', 'sütlü çikolata', 0x4a2414, 0xf6e2b8, 0xd8a03c, 'star', 'band'),
  cereal: say('Sabah', 'yulaf', 0xf7e6b0, 0x8a3a12, 0xe0762a, 'sun', 'halves'),
  coffee: say('Köşk', 'Türk kahvesi', 0x2c1a12, 0xf0d9a8, 0xb8231c, 'cup', 'oval'),
  juice: say('BAHÇE', 'şeftali suyu', 0xfbe0b0, 0x8a3a12, 0xf08a3c, 'round', 'halves'),
  cola: say('KIVIL', 'kola', 0x1c1412, 0xffffff, 0xb0301c, 'bubbles', 'band'),
  ayran: say('Yayla', 'ayran', 0xeaf4fb, 0x1c4e9c, 0x5ab0e0, 'hill', 'stripes'),
  bream: { fish: [0x5f6d78, 0xdfe4e4, 0x3c4850] },
  mullet: { fish: [0xb84a3c, 0xf0c4b0, 0x8c2f28] },
  mackerel: { fish: [0x2c4a58, 0xd4dcdc, 0x20343f] },
  chicken: { skin: [0xe8c0a4, 0xf2d6be, 0xd8a488] },
  mince: { skin: [0xb84a40, 0xd88a7c, 0x9c342c, 0xe8b8ac] },
  price: { price: '24,90' },
  dearer: { price: '89,50' },
  offer: { price: '12,75', ink: 0xffffff, ground: 0xc4261d, words: 'İNDİRİM' },
  apple: { skin: [0xb3261e, 0xd8492c, 0x8c1a18, 0xe0a83a] },
  orange: { skin: [0xe8862a, 0xf09a3c, 0xd9741c] },
  lemon: { skin: [0xe9c832, 0xf2d850, 0xd6b020] },
  tomatoes: { skin: [0xc4301e, 0xd8452c, 0xa82416] },
  pepper: { skin: [0x3f7a2c, 0x558f38, 0x2c5f22] },
  aubergine: { skin: [0x2c1830, 0x3c2442, 0x201024] },
  crust: { skin: [0xb5793b, 0xd29a55, 0x8f5524, 0xe6c08a] },
  meat: { skin: [0xa83a34, 0xc65a50, 0xe6c4b8, 0x8c2420] },
};

const on = (form, wide, high, deep, labels, more) => ({ form, wide, high, deep, labels, ...more }),
  TINS = on('tin', 0.075, 0.11, 0.075, ['tomato', 'beans', 'corn', 'peas', 'paste'], { layers: 3, gloss: 0.8 }),
  FLATS = on('tin', 0.085, 0.05, 0.085, ['fishTin'], { layers: 4, gloss: 0.85, lid: 0xd8d2b0 }),
  JARS = on('jar', 0.08, 0.125, 0.08, ['honey', 'jam', 'olives', 'pickle'], { color: 0xa8601c, lid: 0xd8b23a, gloss: 0.85, layers: 2 }),
  OILS = on('bottle', 0.085, 0.29, 0.085, ['oil'], { color: 0xb8a02c, lid: 0x2a3a1c, gloss: 0.85 }),
  WATERS = on('bottle', 0.09, 0.32, 0.09, ['water', 'soda', 'cola'], { color: 0xb8d6e4, lid: 0x2a6ac0, gloss: 0.85 }),
  BAGS = on('bag', [0.13, 0.17], [0.2, 0.26], 0.09, ['flour', 'pasta', 'crisps', 'rice', 'lentils', 'coffee'], { gloss: 0.5 }),
  BOXES = on('carton', [0.1, 0.19], [0.16, 0.28], 0.07, ['tea', 'biscuit', 'pasta', 'cereal', 'chocolate'], { gloss: 0.35 }),
  JUGS = on('jug', 0.17, 0.27, 0.1, ['soap'], { color: 0x2a6ac0, lid: 0xd8452c, gloss: 0.7 }),
  MILKS = on('brick', 0.075, 0.2, 0.075, ['milk', 'juice', 'ayran'], { gloss: 0.4 }),
  TUBS = on('tub', 0.12, 0.1, 0.12, ['yoghurt', 'cheese'], { lid: 0xe9eef2, layers: 2 }),
  FRUIT = ['apple', 'orange', 'lemon', 'tomatoes', 'pepper', 'aubergine'].map((label, i) => on('ball', 0.074, i === 5 ? 0.15 : 0.074, 0.066, [label], { gloss: 0.6 })); // prettier-ignore
const FISH = [
    on('fish', 0.09, 0.33, 0.05, ['bream'], { gloss: 0.9 }),
    on('fish', 0.06, 0.19, 0.036, ['mullet'], { gloss: 0.9 }),
    on('fish', 0.065, 0.28, 0.042, ['mackerel'], { gloss: 0.9 }),
  ],
  CUTS = [
    on('loaf', 0.13, 0.19, 0.03, ['meat'], { gloss: 0.7 }),
    on('head', 0.09, 0.15, 0.06, ['chicken'], { gloss: 0.6 }),
    on('tray', 0.17, 0.21, 0.05, ['mince'], { gloss: 0.6, color: 0xf2f2ee }),
  ];
const tickets = ['price', 'price', 'dearer', 'offer'],
  shelves = (x, z, goods, more) => ({ thing: 'longShelves', wide: 8, places: [[x, z, 0]], shelves: { goods }, tickets, ...more });

const poster = (place, title, price) => ({
  thing: 'pricePoster',
  y: 5,
  drop: 2,
  places: [place],
  title: { text: title },
  price: { text: price },
});
const market = {
  name: 'Market',
  at: [0, 0],
  outline: [[0, 0], [0, 20], [26, 20], [26, 0]], // prettier-ignore
  style: { wall: { surface: 'paint', colour: 0xe6e6e1 }, ceiling: { surface: 'paint', colour: 0xdedfdc } },
  front: { windows: null },
  storeys: [
    {
      height: 5,
      rooms: {
        ...{ name: 'hall', floor: { surface: 'tile', colour: 0xd9d8d2 }, lamps: { every: 3.4, power: 1 } },
        doors: [{ at: [4, 20], wide: 2.4, kind: 'sliding', leaves: 2, glazed: { wide: 6, high: 3.2, across: 4, up: [2.4, 0.8] } }],
        things: [
          shelves(12, 4, [TINS, TINS, JARS, FLATS]),
          shelves(12, 7.2, [BOXES, BAGS]),
          shelves(12, 10.4, [OILS, WATERS, JUGS]),
          { thing: 'coolShelves', wide: 12, places: [[11, 0.9, 0]], goods: { goods: [MILKS, TUBS], tickets } },
          { thing: 'coolDoors', wide: 4.8, doors: 6, places: [[20, 0.9, 0]], goods: { goods: { ...BAGS, labels: ['frozen'] }, tickets } },
          { thing: 'coolChest', places: [[19, 5.6, 0], [21.6, 5.6, 0]], goods: { goods: on('bag', 0.17, 0.22, 0.05, ['frozen']) } }, // prettier-ignore
          { thing: 'fruitStand', wide: 3.6, sides: 2, places: [[3.2, 9, Math.PI / 2]], goods: { goods: FRUIT } },
          { thing: 'breadStand', places: [[1, 14, Math.PI / 2]], goods: { goods: on('loaf', 0.13, 0.26, 0.09, ['crust']) } },
          { thing: 'fishCounter', wide: 3, places: [[24.3, 3, -Math.PI / 2]], fish: { goods: FISH } }, // prettier-ignore
          { thing: 'freshCounter', wide: 3, places: [[24.3, 6.4, -Math.PI / 2]] },
          { thing: 'meatCounter', wide: 3, places: [[24.3, 9.8, -Math.PI / 2]], cuts: { goods: CUTS } },
          ...[0, 1, 2].map(i => ({ thing: 'checkout', places: [[10.6 + i * 2.2, 15.4, -Math.PI / 2]], number: { text: String(i + 1) }, sign: { isOpen: i !== 1 } })), // prettier-ignore
          { thing: 'trolleyRow', places: [[7.2, 17, 0]] },
          { thing: 'shoppingTrolley', places: [[8.4, 12.8, 0.6]] },
          { thing: 'handBaskets', places: [[6.2, 18.6, 0]] },
          { thing: 'watchedWay', places: [[4, 18.6, 0]] },
          {
            thing: 'palletPile',
            places: [[19.2, 12.6, 0.1]],
            goods: { goods: on('carton', 0.3, 0.22, 0.26, ['biscuit'], { layers: 4, run: 9 }) },
          },
          { thing: 'aisleBoard', y: 5, drop: 1.6, places: [[16.6, 5.6, Math.PI / 2]], words: { text: 'KONSERVE' } },
          { thing: 'aisleBoard', y: 5, drop: 1.6, places: [[16.6, 8.8, Math.PI / 2]], words: { text: 'YAĞ  SU' } },
          { thing: 'departmentBand', y: 3, wide: 12, places: [[11, 0.02, 0]], words: { text: 'SÜT VE PEYNİR' } },
          { thing: 'departmentBand', y: 3, wide: 4.8, places: [[20, 0.02, 0]], words: { text: 'DONDURULMUŞ' } },
          {
            thing: 'departmentBand',
            y: 3,
            wide: 9.8,
            places: [[25.98, 6.4, -Math.PI / 2]],
            words: { text: 'BALIK   PEYNİR   ET', fit: 8 },
          },
          poster([3.2, 9, Math.PI / 2], 'DOMATES', '34,90'),
          poster([1.6, 14, Math.PI / 2], 'EKMEK', '12,50'),
          poster([19.2, 12.6, 0], 'BİSKÜVİ', '19,90'),
          poster([22.6, 5.6, 0.4], 'BEZELYE', '59,90'),
        ],
      },
    },
  ],
};
const greengrocer = {
  name: 'Greengrocer',
  at: [0, 0],
  outline: [[0, 0], [0, 8], [9, 8], [9, 0]], // prettier-ignore
  storeys: [
    {
      height: 3.2,
      rooms: {
        ...{ name: 'shop', floor: { surface: 'wood', colour: 0x8a6a48 }, lamps: { every: 2.4, power: 0.8 } },
        doors: [{ at: [4.5, 8], wide: 1.6, glazed: { wide: 6, high: 2.7, across: 5, up: [2.1, 0.6] } }],
        things: [
          {
            thing: 'fruitStand',
            wide: 4.2,
            rows: 3,
            places: [[2.4, 1, 0]],
            goods: { goods: FRUIT.toReversed() },
            wood: 0x6b4a2c,
            crateColor: 0x8a6238,
          },
          { thing: 'fruitStand', wide: 3, rows: 2, places: [[0.9, 5, Math.PI / 2]], goods: { goods: FRUIT } },
          {
            thing: 'displayShelves',
            wide: 3,
            high: 1.9,
            shelves: 5,
            places: [[8.6, 3, -Math.PI / 2]],
            shelves: { goods: [JARS, OILS, TINS] },
          },
          { thing: 'shopCounter', places: [[6.4, 5.4, 0]] },
        ],
      },
    },
  ],
};
const HALL = shopArcade({
  area: [0, 0, 36, 24],
  walk: {
    ...{ lamps: { every: 4.5, power: 0.6 }, ceiling: { surface: 'paint', colour: 0x3a3c3e } },
    floor: { surface: 'granite', colour: 0xd8cfc0, stripes: { surface: 'granite', colour: 0x54575a, wide: [1.1, 1.1], along: 'z' } },
    doors: [{ at: [36, 12], wide: 2.6, kind: 'sliding', leaves: 2, glazed: { wide: 7, high: 4.4, across: 4, up: [2.4, 2] } }],
    things: [
      {
        thing: 'aisleBoard',
        y: 5.6,
        drop: 1.2,
        wide: 2.4,
        high: 0.6,
        places: [[18, 12, Math.PI / 2]],
        board: { color: 0x26292c },
        words: { text: 'KASALAR' },
      },
    ],
  },
  back: {
    deep: 8,
    shops: [
      { sign: 'PAPATYA', use: 'clothesShop', wide: 13 },
      { sign: 'NAR KİTABEVİ', use: 'bookshop', browColor: 0xb8452f, side: true, along: 0.2, lit: 0xffe2b0 },
      { sign: 'ADIM', use: 'shoeShop', wide: 9 },
    ],
  },
  front: {
    deep: 8,
    shops: [
      { sign: 'ŞİFA ECZANESİ', use: 'chemistShop', browColor: 0x2f6a4a },
      { sign: 'ÇINGIRAK', use: 'toyShop', shut: 1 },
      { sign: 'KAHVE DURAĞI', use: 'cafe', browColor: 0x4a3626, door: 3 },
    ],
  },
});
const arcade = {
  name: 'Hall of shops',
  at: [0, 0],
  outline: [[0, 0], [0, 24], [36, 24], [36, 0]], // prettier-ignore
  storeys: [{ height: 6, rooms: HALL.rooms }],
};
/** By the word `form` of the page. */
export const FORMS = { market, greengrocer, arcade };
