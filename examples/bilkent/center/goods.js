/**
 * What is sold in Bilkent Center and Ankuva: labels with made-up names, and the rows of goods that wear them, as `shelfGoods` takes them. No maker of these exists.
 *
 * @module
 */
const say = (title, words, ground, ink, band, picture, style) => ({ title, words, ground, ink, band, picture, style });

/** What the goods wear, by name (`createGoodsStock`). */
export const LABELS = {
  // tins and jars
  tomato: say('ALACA', 'domates', 0xf6ead2, 0x7a1512, 0xb8231c, 'round', 'band'),
  chickpea: say('ALACA', 'nohut', 0xf6ead2, 0x54391a, 0xc98a2b, 'round', 'band'),
  corn: say('SARIÇAY', 'mısır', 0xfbe26a, 0x2d5a2a, 0x2f7a3c, 'sun', 'halves'),
  peas: say('Bostan', 'bezelye', 0xf7f3e4, 0x2c5a24, 0x3f7f2f, 'leaf', 'oval'),
  paste: say('Bostan', 'salça', 0xc4261d, 0xfff3d6, 0x7a1512, 'round', 'halves'),
  tuna: say('KÖRFEZ', 'ton balığı', 0x1c5aa8, 0xffffff, 0xf2c14e, 'hill', 'band'),
  honey: say('Dere', 'çam balı', 0xf2c14e, 0x3b2412, 0x7a4a18, 'drop', 'oval'),
  jam: say('Dere', 'vişne', 0xfdf3ea, 0x7a1030, 0x9c1b3c, 'round', 'oval'),
  apricot: say('Dere', 'kayısı', 0xfdf0d8, 0x8a4a12, 0xe08a2a, 'round', 'oval'),
  olives: say('YAMAÇ', 'zeytin', 0xf1ecd2, 0x2a3018, 0x4a5a1e, 'round', 'band'),
  pickle: say('Çıtır', 'turşu', 0xe4eccb, 0x2f5a24, 0x6a8f2c, 'leaf', 'band'),
  // oil and what one drinks
  oil: say('YAMAÇ', 'zeytinyağı', 0xe6e2b8, 0x33401a, 0x5a6b22, 'leaf', 'halves'),
  sunflower: say('AYDÖNÜM', 'ayçiçek yağı', 0xfbe57a, 0x1f5a34, 0xf0a81e, 'sun', 'halves'),
  water: say('Gökpınarı', 'su', 0xd7ecf7, 0x14508a, 0x2a7fc0, 'hill', 'band'),
  kivil: say('KIVIL', 'gazoz', 0xf4f0e2, 0xb0301c, 0xe0762a, 'bubbles', 'stripes'),
  cola: say('KIVIL', 'kola', 0x1c1412, 0xffffff, 0xb0301c, 'bubbles', 'band'),
  mineral: say('Kaynarca', 'maden suyu', 0xe4f2ea, 0x1c6a4a, 0x2f8a64, 'bubbles', 'oval'),
  juice: say('BAHÇE', 'şeftali suyu', 0xfbe0b0, 0x8a3a12, 0xf08a3c, 'round', 'halves'),
  cherry: say('BAHÇE', 'vişne suyu', 0xf7d4d4, 0x7a1024, 0xb01c3c, 'round', 'halves'),
  akyamac: say('Akyamaç', 'ayran', 0xeaf4fb, 0x1c4e9c, 0x5ab0e0, 'hill', 'stripes'),
  // dry
  tea: say('KARADERE', 'çay', 0xa8201a, 0xf7ead0, 0xf2c14e, 'cup', 'halves'),
  linden: say('KARADERE', 'ıhlamur', 0xe8edc4, 0x4a5a1c, 0x9aa83c, 'leaf', 'oval'),
  coffee: say('Köşk', 'Türk kahvesi', 0x2c1a12, 0xf0d9a8, 0xb8231c, 'cup', 'oval'),
  flour: say('Harman', 'un', 0xfaf6ea, 0x6b4a22, 0xb98a3c, 'wheat', 'band'),
  sugar: say('Harman', 'toz şeker', 0xf4f8fb, 0x24508a, 0x5a94c8, 'star', 'band'),
  pasta: say('Harman', 'makarna', 0x2456a0, 0xfbf6e6, 0xf2c14e, 'wheat', 'halves'),
  noodle: say('Ninem', 'erişte', 0xf6e7c0, 0x7a3a12, 0xc8762a, 'wheat', 'oval'),
  rice: say('Harman', 'pirinç', 0xffffff, 0xa8201a, 0xc4261d, 'wheat', 'oval'),
  ovacik: say('Ovacık', 'bulgur', 0xf5e4b4, 0x6a4212, 0xb8842a, 'wheat', 'halves'),
  lentils: say('Ovacık', 'mercimek', 0xf3c08a, 0x7a2a12, 0xd0551c, 'round', 'halves'),
  soup: say('Ninem', 'tarhana', 0xe8542c, 0xfff4dc, 0x9c2414, 'cup', 'band'),
  biscuit: say('TINGIR', 'bisküvi', 0xe9a13a, 0x5a1f12, 0x7a2a18, 'star', 'stripes'),
  wafer: say('TINGIR', 'gofret', 0xb3242c, 0xffe9b8, 0xe8b23c, 'star', 'halves'),
  crisps: say('ÇITKI', 'cips', 0xf2c21e, 0xa81f1a, 0xb8231c, 'star', 'oval'),
  thyme: say('ÇITKI', 'kekikli', 0x3f7a3a, 0xfdf6d8, 0xf2c21e, 'leaf', 'oval'),
  nuts: say('KURUÇAM', 'fındık', 0xf1dcb4, 0x5a2f12, 0x8a5224, 'round', 'band'),
  chocolate: say('KESTANE', 'sütlü çikolata', 0x4a2414, 0xf6e2b8, 0xd8a03c, 'star', 'band'),
  cereal: say('Sabah', 'yulaf', 0xf7e6b0, 0x8a3a12, 0xe0762a, 'sun', 'halves'),
  // cold
  milk: say('Akyamaç', 'süt', 0xf7f8f8, 0x1c4e9c, 0x2a6ac0, 'hill', 'halves'),
  light: say('Akyamaç', 'yarım yağlı', 0xf2f8f2, 0x1f6a44, 0x4aa06a, 'hill', 'halves'),
  yoghurt: say('Akyamaç', 'yoğurt', 0xffffff, 0x1c4e9c, 0x3aa0d8, 'hill', 'band'),
  cheese: say('Akyamaç', 'beyaz peynir', 0xf5f3e6, 0x2f6a3a, 0x3f8a4c, 'hill', 'oval'),
  butter: say('Akyamaç', 'tereyağı', 0xfbe9a4, 0x8a5a12, 0xd8a03c, 'sun', 'oval'),
  sausage: say('ÇİFTLİK', 'sucuk', 0x8c1f1c, 0xffe9c8, 0xd8a03c, 'round', 'band'),
  frozen: say('KIŞLIK', 'bezelye', 0xe6f2ee, 0x1c6a3a, 0x2f8a4c, 'round', 'band'),
  fries: say('KIŞLIK', 'patates', 0xfbe7a8, 0x8a2a14, 0xd8452c, 'star', 'band'),
  pastry: say('Ninem', 'mantı', 0xf0e4d8, 0x6a2a3a, 0xa84a5a, 'round', 'oval'),
  ice: say('KARTANE', 'dondurma', 0xf8dfe8, 0x8a1c4c, 0xd0608c, 'star', 'oval'),
  // for the house
  soap: say('KÖPÜK', 'deterjan', 0x7fc6e8, 0xffffff, 0x1c5aa8, 'bubbles', 'oval'),
  softener: say('KÖPÜK', 'yumuşatıcı', 0xe6b8d8, 0x6a1c5a, 0xb0509c, 'bubbles', 'oval'),
  bleach: say('ARIDUR', 'çamaşır suyu', 0xf4f6f2, 0x1c5a8a, 0xf0c81e, 'bubbles', 'band'),
  dishes: say('PARLA', 'bulaşık', 0xc8e86a, 0x1f5a24, 0x3f9a3c, 'drop', 'oval'),
  powder: say('KÖPÜK', 'toz deterjan', 0x1c5aa8, 0xffffff, 0xf07a2a, 'bubbles', 'halves'),
  paper: say('Bulut', '16 rulo', 0xf4f6fa, 0x3a5aa0, 0x8ab0e0, 'hill', 'band'),
  towel: say('Bulut', 'havlu', 0xf6f4ee, 0x2f7a5a, 0x7ac0a0, 'leaf', 'band'),
  nappy: say('Minik', 'bebek bezi', 0xdff0f4, 0x2a6a8a, 0xf0a0b0, 'star', 'halves'),
  shampoo: say('NİLÜFER', 'şampuan', 0xf0ecf6, 0x5a3a8a, 0x9a7ac8, 'drop', 'oval'),
  cologne: say('Limonî', 'kolonya', 0xf2f0a8, 0x3a5a1c, 0x9ab02c, 'drop', 'halves'),
  paste2: say('İNCİ', 'diş macunu', 0xffffff, 0xb01c2c, 0x2a7ac0, 'star', 'stripes'),
  cat: say('PATİ', 'kedi maması', 0xf09a3c, 0x3a1c12, 0x5a2a18, 'star', 'halves'),
  dog: say('PATİ', 'köpek maması', 0x5a8a3c, 0xfdf6d8, 0x2f4a1c, 'star', 'halves'),
  pills: say('ŞİFAMED', '20 tablet', 0xffffff, 0x1c5a8a, 0x5ab0d8, 'star', 'band'),
  cream: say('NİLÜFER', 'el kremi', 0xf8f0ea, 0x8a4a5a, 0xd89aa8, 'drop', 'band'),
  toy: say('FIRFIR', '3+ yaş', 0xf2c21e, 0xb0201c, 0x2a7ac0, 'star', 'halves'),
  puzzle: say('FIRFIR', '500 parça', 0x3a9ac0, 0xffffff, 0xf0a81e, 'hill', 'halves'),
  blocks: say('TAKTAK', '120 parça', 0xc4261d, 0xffffff, 0xf2c21e, 'round', 'oval'),
  bear: say('Ponpon', 'yumuşacık', 0xf6d6dc, 0x7a2a4a, 0xc85a7a, 'round', 'band'),
  train: say('RAYLI', 'tren takımı', 0x2f6a4a, 0xfff3d6, 0xe0a83a, 'star', 'halves'),
  phone: say('TELLİ', 'S-7', 0xf4f4f4, 0x1c1c20, 0x8a8f98, 'round', 'band'),
  // fresh
  bream: { fish: [0x5f6d78, 0xdfe4e4, 0x3c4850] },
  mullet: { fish: [0xb84a3c, 0xf0c4b0, 0x8c2f28] },
  mackerel: { fish: [0x2c4a58, 0xd4dcdc, 0x20343f] },
  anchovy: { fish: [0x3c5a78, 0xd8dfe4, 0x24384c] },
  chicken: { skin: [0xe8c0a4, 0xf2d6be, 0xd8a488] },
  mince: { skin: [0xb84a40, 0xd88a7c, 0x9c342c, 0xe8b8ac] },
  meat: { skin: [0xa83a34, 0xc65a50, 0xe6c4b8, 0x8c2420] },
  apple: { skin: [0xb3261e, 0xd8492c, 0x8c1a18, 0xe0a83a] },
  green: { skin: [0x9ab83a, 0xb4cc58, 0x86a42c] },
  orange: { skin: [0xe8862a, 0xf09a3c, 0xd9741c] },
  lemon: { skin: [0xe9c832, 0xf2d850, 0xd6b020] },
  tomatoes: { skin: [0xc4301e, 0xd8452c, 0xa82416] },
  pepper: { skin: [0x3f7a2c, 0x558f38, 0x2c5f22] },
  aubergine: { skin: [0x2c1830, 0x3c2442, 0x201024] },
  potato: { skin: [0xb8925c, 0xc8a670, 0xa07c48] },
  onion: { skin: [0xc48a4a, 0xd8a468, 0xa86e34] },
  carrot: { skin: [0xdc6a1e, 0xe8802e, 0xc05814] },
  cucumber: { skin: [0x3c6a30, 0x4f8040, 0x2c5424] },
  pear: { skin: [0xc8b84a, 0xd8cc6a, 0xa89a34] },
  crust: { skin: [0xb5793b, 0xd29a55, 0x8f5524, 0xe6c08a] },
  sesame: { skin: [0xa8642a, 0xc4854a, 0x8c4e1c, 0xe0b878] },
  // what a thing costs
  p1: { price: '24,90' },
  p2: { price: '89,50' },
  p3: { price: '47,25' },
  p4: { price: '139,00' },
  p5: { price: '62,75' },
  offer: { price: '12,75', ink: 0xffffff, ground: 0xc4261d, words: 'İNDİRİM' },
};

/** Which prices hang along a shelf, one after another: a red offer among the plain ones. */
export const TICKETS = ['p1', 'p3', 'p2', 'p5', 'offer', 'p4', 'p1'];

const on = (form, wide, high, deep, labels, more) => ({ form, wide, high, deep, labels, ...more });
const tins = (...labels) => on('tin', 0.075, 0.11, 0.075, labels, { layers: 3, gloss: 0.8 }),
  jars = (...labels) => on('jar', 0.08, 0.125, 0.08, labels, { color: 0xa8601c, lid: 0xd8b23a, gloss: 0.85, layers: 2 }),
  boxes = (...labels) => on('carton', [0.1, 0.19], [0.16, 0.28], 0.07, labels, { gloss: 0.35 }),
  bags = (...labels) => on('bag', [0.13, 0.17], [0.2, 0.26], 0.09, labels, { gloss: 0.5 }),
  sacks = (...labels) => on('bag', [0.22, 0.3], [0.32, 0.4], 0.14, labels, { gloss: 0.45 }),
  bottles = (labels, color, lid, high = 0.32) => on('bottle', 0.09, high, 0.09, labels, { color, lid, gloss: 0.85 }),
  jugs = (labels, color, lid) => on('jug', 0.17, 0.27, 0.1, labels, { color, lid, gloss: 0.7 }),
  bricks = (...labels) => on('brick', 0.075, 0.2, 0.075, labels, { gloss: 0.4 }),
  packs = (...labels) => on('bag', [0.3, 0.4], [0.3, 0.38], 0.2, labels, { gloss: 0.4 });

/** The aisles of the market in their order from the west, each with the words on its board and what lies to either side. */
export const AISLES = [
  { board: 'KONSERVE', goods: [tins('tomato', 'chickpea', 'corn', 'peas'), tins('paste', 'peas', 'tomato'), jars('olives', 'pickle'), on('tin', 0.085, 0.05, 0.085, ['tuna'], { layers: 4, gloss: 0.85, lid: 0xd8d2b0 })] }, // prettier-ignore
  { board: 'BAKLİYAT', goods: [bags('rice', 'lentils', 'ovacik'), bags('flour', 'sugar', 'rice'), sacks('flour', 'ovacik')] },
  { board: 'MAKARNA', goods: [bags('pasta', 'noodle'), boxes('soup', 'pasta'), bags('pasta', 'soup', 'noodle')] },
  { board: 'YAĞ', goods: [bottles(['oil'], 0xb8a02c, 0x2a3a1c, 0.29), jugs(['sunflower'], 0xe8c84a, 0xc4261d), bottles(['sunflower', 'oil'], 0xe0c04a, 0xd8a01e)] }, // prettier-ignore
  {
    board: 'KAHVALTILIK',
    goods: [jars('honey', 'jam', 'apricot'), boxes('cereal'), jars('jam', 'honey', 'olives'), boxes('cereal', 'biscuit')],
  },
  { board: 'ÇAY  KAHVE', goods: [boxes('tea', 'linden'), bags('coffee', 'tea'), jars('coffee')] },
  { board: 'BİSKÜVİ', goods: [boxes('biscuit', 'wafer'), boxes('wafer', 'chocolate', 'biscuit'), bags('biscuit')] },
  { board: 'KURUYEMİŞ  CİPS', goods: [bags('nuts', 'crisps'), sacks('crisps', 'thyme'), sacks('thyme', 'crisps')] },
  { board: 'MEŞRUBAT', goods: [bottles(['cola', 'kivil'], 0x3a1c14, 0xb0301c), bottles(['kivil', 'mineral'], 0x9ac8b0, 0xe0762a), bricks('juice', 'cherry')] }, // prettier-ignore
  { board: 'SU', goods: [bottles(['water'], 0xb8d6e4, 0x2a6ac0), bottles(['water', 'mineral'], 0xb8d6e4, 0x1c6a4a, 0.24), jugs(['water'], 0xb8d6e4, 0x2a6ac0)] }, // prettier-ignore
  { board: 'TEMİZLİK', goods: [jugs(['soap', 'softener'], 0x2a6ac0, 0xd8452c), bottles(['dishes'], 0x9acc3c, 0xffffff, 0.26), boxes('powder'), jugs(['bleach'], 0xf0f2ee, 0x2a6ac0)] }, // prettier-ignore
  { board: 'KÂĞIT', goods: [packs('paper', 'towel'), packs('towel', 'paper'), packs('nappy')] },
  { board: 'KİŞİSEL BAKIM', goods: [bottles(['shampoo'], 0xc8b8e0, 0xffffff, 0.2), boxes('paste2', 'cream'), bottles(['cologne'], 0xe0dc7a, 0xd8b23a, 0.22)] }, // prettier-ignore
  { board: 'EVCİL HAYVAN', goods: [sacks('cat', 'dog'), tins('cat', 'dog'), bags('cat')] },
];

/** Milk, yoghurt, cheese; what is frozen. */
export const COLD = {
  dairy: [
    bricks('milk', 'light', 'akyamac'),
    on('tub', 0.12, 0.1, 0.12, ['yoghurt', 'cheese'], { lid: 0xe9eef2, layers: 2 }),
    bricks('milk', 'light'),
  ],
  deli: [
    on('bag', [0.12, 0.16], [0.16, 0.2], 0.04, ['sausage', 'cheese'], { gloss: 0.6 }),
    on('tub', 0.12, 0.08, 0.1, ['butter', 'cheese'], { layers: 3 }),
  ],
  drinks: [bricks('akyamac', 'juice', 'cherry'), bottles(['cola', 'kivil', 'mineral'], 0x4a2c1c, 0xb0301c, 0.24)],
  frozen: [on('bag', [0.17, 0.22], [0.22, 0.28], 0.08, ['frozen', 'fries', 'pastry'], { gloss: 0.5 }), on('carton', 0.18, 0.12, 0.12, ['ice'], { gloss: 0.4 })], // prettier-ignore
  laid: ['frozen', 'fries', 'pastry', 'ice'].map(label => on('bag', 0.17, 0.22, 0.05, [label])),
};

const ball = (label, wide = 0.074, high = wide, more) => on('ball', wide, high, wide * 0.9, [label], { gloss: 0.6, ...more });
/** What lies on the stands of the greengrocer's corner. */
export const FRUIT = {
  sweet: [ball('apple'), ball('orange', 0.08), ball('pear', 0.07, 0.09), ball('green'), ball('lemon', 0.06, 0.07), ball('orange', 0.07)],
  greens: [ball('tomatoes'), ball('pepper', 0.06, 0.13), ball('cucumber', 0.045, 0.17), ball('aubergine', 0.07, 0.16), ball('carrot', 0.04, 0.17), ball('tomatoes', 0.05)], // prettier-ignore
  roots: [ball('potato', 0.075, 0.09), ball('onion', 0.075), ball('potato', 0.06, 0.08), ball('onion', 0.065)],
};

/** On ice, and under the butcher's glass. */
export const FRESH = {
  fish: [
    on('fish', 0.09, 0.33, 0.05, ['bream'], { gloss: 0.9 }),
    on('fish', 0.06, 0.19, 0.036, ['mullet'], { gloss: 0.9 }),
    on('fish', 0.065, 0.28, 0.042, ['mackerel'], { gloss: 0.9 }),
    on('fish', 0.03, 0.13, 0.02, ['anchovy'], { gloss: 0.9 }),
  ],
  cuts: [
    on('loaf', 0.13, 0.19, 0.03, ['meat'], { gloss: 0.7 }),
    on('head', 0.09, 0.15, 0.06, ['chicken'], { gloss: 0.6 }),
    on('tray', 0.17, 0.21, 0.05, ['mince'], { gloss: 0.6, color: 0xf2f2ee }),
  ],
  loaves: [on('loaf', 0.13, 0.26, 0.09, ['crust']), on('loaf', 0.12, 0.12, 0.05, ['sesame'])],
};

/** What stands in the shops in place of the engine's plain boxes, bottles and clothes (`stockedWith`). */
export const WARES = {
  chemist: { boxes: on('carton', [0.06, 0.11], [0.09, 0.14], 0.05, ['pills', 'cream', 'paste2'], { gloss: 0.4 }), bottles: bottles(['shampoo', 'cologne'], 0xe4dcec, 0xffffff, 0.19) }, // prettier-ignore
  toys: {
    boxes: [
      boxes('toy', 'blocks', 'train'),
      on('carton', [0.24, 0.34], [0.2, 0.27], 0.12, ['bear', 'puzzle', 'blocks'], { gloss: 0.4 }),
      boxes('puzzle', 'bear'),
    ],
  },
  phones: { boxes: on('carton', 0.09, 0.17, 0.05, ['phone'], { gloss: 0.4 }) },
  home: { boxes: boxes('powder', 'towel'), bottles: bottles(['cologne', 'dishes'], 0xd8dc9a, 0xffffff, 0.22) },
};

/** Goods stacked on pallets where many pass. */
export const PILED = {
  biscuits: on('carton', 0.3, 0.22, 0.26, ['biscuit'], { layers: 4, run: 9 }),
  water: on('bag', 0.28, 0.32, 0.2, ['water'], { layers: 3, run: 9, gloss: 0.7 }),
  tea: on('carton', 0.26, 0.2, 0.24, ['tea'], { layers: 4, run: 9 }),
  paper: packs('paper'),
  powder: on('carton', 0.24, 0.3, 0.2, ['powder'], { layers: 3, run: 9 }),
  crisps: on('carton', 0.34, 0.26, 0.28, ['crisps'], { layers: 3, run: 9 }),
};
