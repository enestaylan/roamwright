/**
 * How everyday people of a big city of today are dressed, as rows for the crowd (crowd-today.js), and how often each is met: by the city,
 * the season and the quarter. A world adds rows of its own, changes the numbers, or takes a few by name.
 *
 * ```js
 * import { shoes, wear } from 'roamwright/geometry/people/looks-today.js';
 * import { todaysGarments } from 'roamwright/geometry/people/wardrobe-today.js';
 * import { createPerson } from 'roamwright/rendering/people/person.js';
 *
 * const wears = [shoes('sneaker', 0xd9d8d2), wear('jeans', 0x2f3d55), wear('crew tee', 0x7d2f34, { hem: 0.94 })]; // the innermost first
 * scene.add(createPerson({ wears }, { kinds: todaysGarments() }).group);
 * ```
 *
 * @level part
 * @need everyday clothes of today for a person or a crowd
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

/**
 * A garment, new or little worn.
 *
 * @param {string} cut Its pattern (wardrobe-today.js).
 * @param {number} colour sRGB. @param {object} [own] What else its pattern takes: `hem`, `sleeve`, `knee` ..., as shares of the body.
 * @returns {object} For a look's `wears`.
 */
export const wear = (cut, colour, own) => ({ cut, colour, worn: 0, ...own });
/**
 * Shoes.
 *
 * @param {string} kind One of shoes-today.js. @param {number} colour sRGB.
 * @returns {object} For a look's `wears`.
 */
export const shoes = (kind, colour) => wear('shoes', colour, { kind });
const tucked = { hem: 0.97 },
  UNDER_JACKET = { hem: 0.97, sleeve: 0, wide: 1.02, hips: 1.01, deep: 0, stands: 0.006 }; // a tee of which a jacket leaves the neck to be seen

/**
 * One look of the people of today.
 * @typedef {object} TodayLook
 * @property {string} name What it goes by.
 * @property {string[]} does What those who have it may be found doing: `walk`, `wait`, `phone`, `talk`, `shop`, `sit`, `cycle`, `dog` (goes out with one),
 *   `play` an instrument, `sport` (whoever is `dressedFor` it, as in `createCourtGame`), `serve` or `sell` (street-trades.js).
 *   Who is on the `phone` needs one among what they have; who is to `sit` can have no bag in the hand, which would stand out before them.
 * @property {object[]} wears Their clothes, the innermost first (wardrobe-today.js); the marker colour `CROWD_DYE` is each one's own.
 * @property {Array<[string, number]>} [has] What they have about them (`carried-today.js`), each with its colour.
 * @property {Record<string, number>} [met] How often such a one is met beside others, 1 if it does not say: by the city (`american`, `turkish`), the season
 *   (`warm`, `cool`, `cold`) and the quarter (`office`, `shops`, `homes`), multiplied.
 * @property {boolean} [onlyOutside] Nobody who is in a room (`inRooms` of a world's movers) is dressed so.
 * @property {number} [skin] The colour of all of their skin, 0xrrggbb, in place of their people's: somebody painted from head to foot.
 * @property {[number, number]} [ageRange] Youngest and oldest of the other wearers of this look, on the same scale as `age` (0 at 18, 1 at 80).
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
    has: [['strap', 0x2b3a35]],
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
  {
    name: 'visitor',
    ...MAN,
    does: [...STROLL, 'phone'],
    met: { cold: 0.2, office: 0.3, homes: 0.2, shops: 1.6 },
    hairStyle: 'short',
    stubble: 1,
    age: 0.3,
    w: 1.05,
    wears: [
      shoes('sneaker', 0xb9b6ae),
      wear('trousers', SAND, { cloth: 'linen', wide: 1.05 }),
      wear('crew tee', DYE),
      wear('backpack', 0x3a4a52),
    ],
    has: [
      ['cap', 0x6a6f62],
      ['phone', INK],
    ],
  },
  {
    name: 'visitor in a jacket',
    ...WOMAN,
    does: [...STROLL, 'phone'],
    met: { warm: 0.7, cold: 0.4, office: 0.3, homes: 0.2, shops: 1.6 },
    hairStyle: 'ponytail',
    age: 0.5,
    w: 1.06,
    wears: [
      shoes('sneaker', WHITE),
      wear('jeans', FADED),
      wear('crew tee', CREAM, UNDER_JACKET),
      wear('jacket', DYE),
      wear('cross bag', TAN),
    ],
    has: [
      ['glasses', 0x3a2a22],
      ['phone', INK],
    ],
  },
]);
