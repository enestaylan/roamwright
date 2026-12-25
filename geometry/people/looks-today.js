/**
 * How everyday people of a big city of today are dressed, as rows for the crowd (crowd-today.js), and how often each is met: by the city,
 * the season and the quarter. A world adds rows of its own, changes the numbers, or takes a few by name.
 * @module
 */

import { CROWD_DYE as DYE } from './crowd-weld.js';

const DENIM = 0x2f3d55,
  FADED = 0x5d7390,
  INK = 0x1d1f24,
  SAND = 0x8f8067,
  STONE = 0xa49a86,
  NAVY = 0x222b3c,
  GREY = 0x4a4c50,
  WHITE = 0xd9d8d2,
  CREAM = 0xc9c0ae,
  TAN = 0x7a4a2c;

// Clothes by their patterns (wardrobe-today.js), new or little worn.
const wear = (cut, colour, own) => ({ cut, colour, worn: 0, ...own }),
  shoes = (kind, colour) => wear('shoes', colour, { kind }),
  tucked = { hem: 0.97 },
  UNDER_JACKET = { hem: 0.97, sleeve: 0, wide: 1.02, hips: 1.01, deep: 0, stands: 0.006 }; // a tee of which a jacket leaves the neck to be seen

/**
 * One look of the people of today.
 * @typedef {object} TodayLook
 * @property {string} name What it goes by.
 * @property {string[]} does What those who have it may be found doing: `walk`, `wait`, `phone`, `talk`, `shop`, `sit`, `cycle`, `dog` (goes out with one).
 *   Who is on the `phone` needs one among what they have; who is to `sit` can have no bag in the hand, which would stand out before them.
 * @property {object[]} wears Their clothes, the innermost first (wardrobe-today.js); the marker colour `CROWD_DYE` is each one's own.
 * @property {Array<[string, number]>} [has] What they have about them (`carried-today.js`), each with its colour.
 * @property {Record<string, number>} [met] How often such a one is met beside others, 1 if it does not say: by the city (`american`, `turkish`), the season
 *   (`warm`, `cool`, `cold`) and the quarter (`office`, `shops`, `homes`), multiplied.
 * @property {boolean} [fem] A woman; `child`, `hairStyle`, `beard`, `age`, `w`, `h`, `belly` and `waist` as any figure's look has them.
 */

const STROLL = ['walk', 'wait', 'talk'],
  MAN = { waist: 0.016 },
  // a woman is the shorter by as much as people are measured to be, and her arms and shoulders with her: a crowd's bodies are all one height
  WOMAN = { fem: true, waist: 0.013, h: 0.93 };

/** The engine's own people of today ({@link TodayLook}). */
export const TODAY_LOOKS = Object.freeze([
  {
    name: 'tee',
    ...MAN,
    does: [...STROLL, 'sit'],
    met: { warm: 2, cool: 0.6, cold: 0, office: 0.4 },
    hairStyle: 'fade',
    age: 0.2,
    wears: [shoes('sneaker', WHITE), wear('jeans', DENIM), wear('crew tee', DYE)],
  },
  {
    name: 'student',
    ...MAN,
    does: STROLL,
    met: { warm: 0.4 },
    hairStyle: 'curls',
    age: 0.08,
    w: 0.95,
    wears: [shoes('sneaker', 0x6b2f2a), wear('jeans', FADED), wear('jersey', DYE), wear('backpack', 0x2b3a35)],
  },
  {
    name: 'office',
    ...WOMAN,
    does: [...STROLL, 'phone'],
    met: { office: 2.5, homes: 0.4 },
    hairStyle: 'lob',
    wears: [
      shoes('loafer', INK),
      wear('buttoned shirt', WHITE, tucked),
      wear('trousers', INK),
      wear('blazer', NAVY),
      wear('shoulder bag', 0x3a2a20),
    ],
    has: [['phone', INK]],
  },
  {
    name: 'dress',
    ...WOMAN,
    does: [...STROLL, 'sit'],
    met: { warm: 1.6, cool: 0.4, cold: 0, wet: 0.2 },
    garb: 'gown',
    hairStyle: 'wavy',
    wears: [shoes('flat', 0xb7a489), wear('dress', DYE), wear('cross bag', TAN)],
  },
  {
    name: 'shopper',
    ...WOMAN,
    does: ['shop', 'walk'],
    met: { shops: 2, warm: 0.5 },
    hairStyle: 'ponytail',
    w: 1.08,
    age: 0.4,
    wears: [shoes('sneaker', WHITE), wear('jeans', INK, { knee: 0.86, ankle: 0.8 }), wear('jersey', DYE, { hem: 0.82 })],
    has: [['shopping', 0xb08a5a]],
  },
  {
    name: 'caller',
    ...MAN,
    does: ['phone', 'walk'],
    met: { cold: 0.2 },
    hairStyle: 'crew',
    stubble: 1,
    wears: [shoes('oxford', 0x4a3222), wear('jeans', DENIM), wear('buttoned shirt', DYE)],
    has: [['phone at the ear', INK]],
  },
  {
    name: 'texting',
    ...WOMAN,
    does: ['phone', 'walk', 'sit'],
    met: { warm: 0 },
    hairStyle: 'long straight',
    age: 0.12,
    wears: [shoes('sneaker', WHITE), wear('jeans', FADED), wear('jersey', DYE, { neckline: 'roll' })],
    has: [['phone', INK]],
  },
  {
    name: 'suit',
    ...MAN,
    does: STROLL,
    met: { office: 3, homes: 0.3 },
    hairStyle: 'combed',
    age: 0.5,
    w: 1.04,
    wears: [
      shoes('oxford', INK),
      wear('buttoned shirt', WHITE, { ...tucked, open: false }),
      wear('tie', 0x5a2430),
      wear('trousers', 0x23262e),
      wear('blazer', 0x23262e),
    ],
    has: [['briefcase', 0x2a1d15]],
  },
  {
    name: 'rucksack',
    ...WOMAN,
    does: STROLL,
    met: { warm: 0.2 },
    hairStyle: 'bun',
    wears: [
      shoes('boot', 0x4d3726),
      wear('trousers', SAND, { cloth: 'linen' }),
      wear('crew tee', WHITE, UNDER_JACKET),
      wear('jacket', DYE),
      wear('backpack', 0x6d5a36),
    ],
    has: [
      ['glasses', 0x2a211b],
      ['cup', WHITE],
    ],
  },
  {
    name: 'uncle',
    does: ['shop', 'walk', 'wait', 'sit'],
    met: { american: 0.15, turkish: 2, homes: 1.5, office: 0.5 },
    hairStyle: 'receding',
    beard: 'moustache',
    grey: true,
    age: 0.85,
    belly: 0.05,
    w: 1.08,
    h: 0.96,
    wears: [
      shoes('loafer', 0x3d2c20),
      wear('buttoned shirt', 0xa9b3b8, tucked),
      wear('trousers', 0x57534b, { wide: 1.06 }),
      wear('blazer', 0x5a5348, { cloth: 'wool' }),
    ],
    has: [['flat cap', 0x55503f]],
  },
  {
    name: 'skirt',
    ...WOMAN,
    does: [...STROLL, 'phone'],
    met: { cold: 0.2, office: 1.6 },
    hairStyle: 'pixie',
    age: 0.45,
    wears: [shoes('flat', INK), wear('buttoned shirt', WHITE, tucked), wear('skirt', DYE)],
    has: [['phone', INK]],
  },
  {
    name: 'hooded',
    ...MAN,
    does: ['walk', 'wait', 'sit'],
    met: { warm: 0.3, office: 0.4, american: 1.4 },
    hairStyle: 'close curls',
    age: 0.1,
    wears: [shoes('sneaker', WHITE), wear('trousers', GREY, { cloth: 'linen' }), wear('hoodie', DYE)],
    has: [['headphones', INK]],
  },
  {
    name: 'long coat',
    ...WOMAN,
    does: STROLL,
    met: { warm: 0, cool: 0.7, cold: 2 },
    hairStyle: 'long straight',
    age: 0.4,
    wears: [
      shoes('boot', INK),
      wear('jeans', INK),
      wear('jersey', CREAM, { neckline: 'roll' }),
      wear('long coat', 0x8a7354),
      wear('shoulder bag', INK),
    ],
  },
  {
    name: 'overcoat',
    ...MAN,
    does: STROLL,
    met: { warm: 0, cool: 0.6, cold: 2 },
    hairStyle: 'combed back',
    beard: 'short',
    age: 0.45,
    w: 1.06,
    wears: [
      shoes('oxford', 0x4d3726),
      wear('trousers', GREY),
      wear('jersey', 0x2d2f33),
      wear('scarf', 0x6d6a64),
      wear('long coat', 0x2c3038, { hem: 0.56 }),
    ],
    has: [
      ['glasses', 0x1d1a18],
      ['furled umbrella', INK],
    ],
  },
  {
    name: 'worker',
    ...MAN,
    does: ['walk', 'talk'],
    met: { office: 0.6 },
    hairStyle: 'crew',
    stubble: 1,
    w: 1.12,
    age: 0.5,
    wears: [
      shoes('boot', 0x6b4b2c),
      wear('trousers', 0x39424a, { cloth: 'denim', wide: 1.08 }),
      wear('crew tee', WHITE, UNDER_JACKET),
      wear('jacket', 0x9a5a22),
    ],
    has: [['cap', 0x39424a]],
  },
  {
    name: 'veiled',
    ...WOMAN,
    does: [...STROLL, 'sit'],
    met: { american: 0.06, turkish: 1.6, warm: 0.5 },
    hairStyle: 'bald',
    age: 0.35,
    wears: [
      shoes('flat', INK),
      wear('trousers', INK, { wide: 1.08 }),
      wear('long coat', 0x9a8c74, { cloth: 'linen', hem: 0.42, open: false }),
      wear('headscarf', 0x7f8b93),
      wear('shoulder bag', 0x4a3324),
    ],
  },
  {
    name: 'young and veiled',
    ...WOMAN,
    does: [...STROLL, 'phone'],
    met: { american: 0.1, turkish: 1.2 },
    hairStyle: 'bald',
    age: 0.1,
    wears: [
      shoes('sneaker', WHITE),
      wear('jeans', DENIM),
      wear('crew tee', DYE, { sleeve: 0.625, arms: 1.24, mouth: 1.16, hem: 0.7, hips: 1.07, cloth: 'knit', stiff: 0.4, thick: 0.006 }),
      wear('headscarf', 0xc4b5a4),
      wear('cross bag', INK),
    ],
    has: [['phone', INK]],
  },
  {
    name: 'aunt',
    ...WOMAN,
    does: ['shop', 'walk', 'talk'],
    met: { turkish: 1.6, homes: 1.6, office: 0.3 },
    hairStyle: 'bun',
    grey: true,
    age: 0.95,
    w: 1.12,
    h: 0.89,
    belly: 0.03,
    wears: [
      shoes('flat', 0x3a2d26),
      wear('skirt', 0x3f4248, { hem: 0.4 }),
      wear('jersey', DYE, { hem: 0.84 }),
      wear('shoulder bag', 0x3a2a20),
    ],
    has: [
      ['glasses', 0x6a5a48],
      ['shopping', 0xd6d2c6],
    ],
  },
  {
    name: 'old hand',
    does: ['walk', 'wait'],
    met: { american: 1.5, turkish: 0.3, office: 0.4 },
    hairStyle: 'balding',
    grey: true,
    age: 0.9,
    belly: 0.04,
    h: 0.97,
    wears: [
      shoes('sneaker', 0xb9b6ae),
      wear('trousers', STONE, { cloth: 'linen', wide: 1.05 }),
      wear('crew tee', WHITE, UNDER_JACKET),
      wear('jacket', 0x3d4a5e),
    ],
    has: [
      ['cap', NAVY],
      ['glasses', 0x8a8880],
      ['stick', 0x5a3a22],
    ],
  },
  {
    name: 'stout',
    does: [...STROLL, 'sit'],
    met: { american: 1.3, cold: 0.2 },
    hairStyle: 'short',
    beard: 'full',
    age: 0.4,
    belly: 0.09,
    w: 1.22,
    wears: [shoes('sneaker', INK), wear('jeans', DENIM, { wide: 1.03, knee: 1 }), wear('crew tee', DYE, { hem: 0.86 })],
    has: [['cap', 0x5a2a28]],
  },
  {
    name: 'out running',
    ...WOMAN,
    does: ['walk', 'wait'],
    met: { american: 1.4, turkish: 0.5, homes: 1.4, office: 0.4 },
    hairStyle: 'ponytail',
    age: 0.2,
    w: 0.96,
    wears: [
      shoes('sneaker', 0xc7cbd0),
      wear('trousers', INK, { cloth: 'linen', wide: 0.99, knee: 0.76, ankle: 0.66, folds: 0.25 }),
      wear('hoodie', DYE),
    ],
    has: [['headphones', INK]],
  },
  {
    name: 'in the cold',
    ...MAN,
    does: [...STROLL, 'sit'],
    met: { warm: 0, cool: 0.5, cold: 2 },
    hairStyle: 'short',
    beard: 'short',
    age: 0.25,
    wears: [
      shoes('boot', 0x33302c),
      wear('jeans', INK),
      wear('jacket', DYE, { quilted: true, open: false }),
      wear('scarf', GREY, { ends: 0 }),
    ],
    has: [['knitted cap', 0x3b3f45]],
  },
  {
    name: 'parent',
    ...WOMAN,
    does: ['walk', 'shop'],
    met: { homes: 2, office: 0.2 },
    hairStyle: 'ponytail',
    age: 0.3,
    wears: [shoes('sneaker', WHITE), wear('jeans', DENIM), wear('crew tee', WHITE, UNDER_JACKET), wear('jacket', DYE)],
    has: [['pram', 0x2f3b45]],
  },
  {
    name: 'dog walker',
    ...MAN,
    does: ['dog'],
    met: { homes: 1.6, office: 0.3 },
    hairStyle: 'curls',
    beard: 'short',
    age: 0.35,
    wears: [shoes('boot', 0x4d3726), wear('jeans', INK), wear('jersey', DYE)],
    has: [['lead', 0x7a2f2a]],
  },
  {
    name: 'in the rain',
    ...WOMAN,
    does: ['walk', 'wait'],
    met: { warm: 0, cool: 0, cold: 0, wet: 3 },
    hairStyle: 'lob',
    age: 0.4,
    wears: [shoes('boot', INK), wear('jeans', INK), wear('long coat', 0x5c2b2d, { open: false })],
    has: [['umbrella', 0x23252a]],
  },
  {
    name: 'boy',
    child: true,
    does: ['walk', 'wait'],
    met: { homes: 1.6, office: 0.2 },
    hairStyle: 'short',
    h: 0.76,
    w: 0.94,
    wears: [shoes('sneaker', 0x8d3a30), wear('jeans', DENIM), wear('jersey', DYE), wear('backpack', 0x33506b)],
  },
  {
    name: 'girl',
    child: true,
    does: ['walk', 'wait'],
    met: { homes: 1.6, office: 0.2 },
    hairStyle: 'ponytail',
    h: 0.7,
    w: 0.92,
    wears: [
      shoes('sneaker', WHITE),
      wear('jeans', FADED, { knee: 0.9, ankle: 0.86 }),
      wear('crew tee', WHITE, UNDER_JACKET),
      wear('jacket', DYE),
    ],
  },
  {
    name: 'rider',
    ...MAN,
    does: ['cycle'],
    hairStyle: 'short',
    wears: [
      shoes('sneaker', WHITE),
      wear('jeans', INK, { knee: 0.88, ankle: 0.8 }),
      wear('crew tee', WHITE, UNDER_JACKET),
      wear('jacket', DYE),
      wear('backpack', 0x2b2f33),
    ],
    has: [['helmet', WHITE]],
  },
  {
    name: 'rider in a jersey',
    ...WOMAN,
    h: 1, // as the bicycle is, whose bar her hands are on
    does: ['cycle'],
    hairStyle: 'tail',
    wears: [shoes('boot', INK), wear('jeans', DENIM), wear('jersey', DYE), wear('cross bag', 0x6a4a34)],
    has: [['helmet', 0x2f4a52]],
  },
]);

/** The colours their clothes are of, 0xrrggbb: the crowd's `tones`. Most of a street is dark or plain, and a few are not. */
export const TODAY_TONES = Object.freeze([
  0x2a3140, 0x23252a, 0x4b4f55, 0xb8b2a4, 0x39475a, 0x6b7076, 0x8b8576, 0x3d4a3c, 0x5c2b2d, 0xc9c4b8, 0x4f5f72, 0x6e5a47, 0x2f3330,
  0x8a8f94, 0x7f4a3a, 0x9a8055, 0x475a58, 0x6d5563, 0xa8792f, 0x9c3f33, 0xd8cdb4, 0x7d8a6a, 0x7fa0bd, 0xb98584, 0x2f6b6b, 0xdedad0,
]);

/**
 * Skins and the hair that goes with each, and how many of a city's people have them. Black hair is a very dark brown: darker than here it
 * is a hole in the picture, on which no light shows.
 * @type {readonly { skins: number[], hair: number[], met: Record<string, number> }[]}
 */
export const TODAY_PEOPLES = Object.freeze([
  {
    skins: [0xd9ab8e, 0xd3a285, 0xcf9d80],
    hair: [0x3f2a1b, 0x5a3c22, 0x8a6238, 0xa07c48, 0x6e3a22, 0x2b1d15],
    met: { american: 4, turkish: 2 },
  },
  { skins: [0xc99a7b, 0xc08d6b, 0xb8835f], hair: [0x2d2420, 0x34261d, 0x3a291f, 0x452f20], met: { american: 2, turkish: 7 } },
  { skins: [0xc79c72, 0xbd9068], hair: [0x2a2422, 0x302825], met: { american: 1.3, turkish: 0.2 } },
  { skins: [0xad7855, 0x935f40], hair: [0x2a2321, 0x312722], met: { american: 1.6, turkish: 0.8 } },
  { skins: [0x7a5038, 0x5f3d2a, 0x4a2f20], hair: [0x272120, 0x2c2523], met: { american: 2, turkish: 0.15 } },
]);

/** What a look that is `grey` takes in place of its people's own colours: silver to iron, linear 0xrrggbb. */
export const GREY_HAIR = Object.freeze([0x8d8a86, 0xa5a29d, 0x6f6c69, 0xb4b1ac]);

const often = ({ met = {} }, ways) => ways.reduce((share, way) => share * (met[way] ?? 1), 1);

/**
 * The looks of a city's streets, each with how often it is met there (`weight`).
 *
 * @param {object} [o]
 * @param {'american'|'turkish'} [o.city] Which of the two big cities; both alike when left out.
 * @param {'warm'|'cool'|'cold'|'wet'} [o.season='cool'] `wet`: it rains, and umbrellas are up.
 * @param {'office'|'shops'|'homes'} [o.quarter]
 * @param {Partial<Record<'children'|'young'|'grown'|'old', number>>} [o.ages] How often people of an age are met beside others, 1 if it does not
 *   say: many young ones about a university, many children and old ones in a quiet street of flats.
 * @param {number} [o.most=22] How many looks at most, those met the most: each is a body of its own to make and to hold.
 * @param {readonly TodayLook[]} [o.looks] What is chosen from.
 * @returns {(TodayLook & { weight: number })[]} For `todaysCrowd` (crowd-today.js); of those who alone do something, the riders and those with
 *   a dog, there are always some among them.
 */
export function wardrobeOf({ city, season = 'cool', quarter, ages = {}, most = 22, looks = TODAY_LOOKS } = {}) {
  const ways = [city, season, quarter].filter(Boolean),
    met = looks
      .map(look => ({ ...look, weight: often(look, ways) * (ages[ageOf(look)] ?? 1) }))
      .filter(({ weight }) => weight > 0)
      .sort((a, b) => b.weight - a.weight),
    kept = new Set(ALONE.map(act => met.find(({ does }) => does.includes(act))).filter(Boolean));
  for (const look of met) if (kept.size < most) kept.add(look);
  return looks.map(({ name }) => [...kept].find(look => look.name === name)).filter(Boolean);
}

const ALONE = ['cycle', 'dog']; // what only some have the clothes or the things for
const ageOf = ({ child, age = 0.3 }) => (child ? 'children' : age < 0.25 ? 'young' : age < 0.7 ? 'grown' : 'old');

/**
 * The skins and hairs of a city's people, each as often as it is met.
 *
 * @param {'american'|'turkish'} [city]
 * @returns {{ share: number, skins: number[], hair: number[] }[]} `share`: up to which chance, 0 to 1, one of these is drawn.
 */
export function peoplesOf(city) {
  const all = TODAY_PEOPLES.reduce((sum, people) => sum + often(people, [city]), 0);
  let share = 0;
  return TODAY_PEOPLES.map(({ skins, hair, ...people }) => ({ share: (share += often(people, [city]) / all), skins, hair }));
}
