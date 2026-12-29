/**
 * How the people of a university of today are dressed: students in jeans and jerseys, some with a backpack on who are on their way, some who have put theirs down and
 * sit, a few who teach or work there, and those in shorts and tights, worn only by a figure `dressedFor` sport. For `wardrobeOf` or `dressedPeople` in place of the looks of a city (looks-today.js).
 *
 * ```js
 * const looks = wardrobeOf({ city: 'turkish', season: 'warm', looks: STUDENT_LOOKS });
 * ```
 *
 * @level part
 * @need students and teachers of a university, dressed as they are today
 * @module
 */
import { CROWD_DYE as DYE, CROWD_SECOND as LEGS } from './crowd-weld.js';
import { shoes, wear } from './looks-today.js';

const BLACK = 0x1c1d21,
  WHITE = 0xd9d8d2,
  SAND = 0x968669,
  MAROON = 0x6b2530,
  NAVY = 0x222b3c,
  GREY = 0x7d8084,
  CHUNKY = { knee: 1.12, ankle: 1.2 },
  SHORTS = { hem: 0.52, wide: 1.1, knee: 1.22, folds: 1.2 },
  UNDER = { hem: 0.97, sleeve: 0, wide: 1.02, hips: 1.01, deep: 0, stands: 0.006 }; // a tee under what is worn open

/** The jeans, trousers and scarves among them, each one's own (`seconds` of `dressedPeople`): new denim and faded, black, grey, sand, olive. */
export const STUDENT_SECONDS = Object.freeze([0x2f3d55, 0x4a5f80, 0x7088a8, 0x25272c, 0x6f7277, 0x9a8b6e, 0x565b43]);

const DRAPED = { knees: 0.85, between: 0.6 }; // past the knees it falls with the shins, and does not stand out over them

const STUDENT = { ageRange: [0, 6 / (80 - 18)], weather: 0.06 },
  HE = { waist: 0.016 },
  SHE = { fem: true, waist: 0.013, h: 0.93 },
  // A young cheek still fills out below the bone, with little crease from nose to mouth even at rest.
  YOUNG_MAN = { ...HE, ...STUDENT, head: { hollow: 0.08, cheek: 0.8, fold: 0.42, full: 0.34, flank: 0.4, corners: 0.18 } },
  YOUNG_WOMAN = { ...SHE, ...STUDENT, head: { hollow: 0, cheek: 0.92, fold: 0.22, full: 0.13, flank: 0.32, corners: 0.16 } },
  ABOUT = ['walk', 'wait', 'talk'],
  STAYS = [...ABOUT, 'sit'];

/** Rows as of looks-today.js (`TodayLook`); who `sit`s has nothing on the back. */
export const STUDENT_LOOKS = Object.freeze([
  {
    ...{ name: 'plain tee', ...YOUNG_MAN, does: STAYS, met: { warm: 1.2, cool: 0.4, cold: 0 }, hairStyle: 'fade', age: 0.08 },
    wears: [shoes('sneaker', WHITE), wear('jeans', LEGS), wear('crew tee', DYE)],
  },
  {
    ...{ name: 'wide jeans', ...YOUNG_WOMAN, does: STAYS, met: { warm: 1.2, cool: 0.5, cold: 0 }, hairStyle: 'long straight', age: 0.06 },
    wears: [shoes('sneaker', WHITE), wear('jeans', LEGS, CHUNKY), wear('crew tee', DYE, { hem: 0.94 })],
  },
  {
    ...{ name: 'jersey and curls', ...YOUNG_MAN, does: STAYS, met: { warm: 0.5 }, hairStyle: 'curls', age: 0.04, w: 0.96 },
    wears: [shoes('sneaker', MAROON), wear('jeans', LEGS), wear('jersey', DYE)],
  },
  {
    ...{ name: 'hooded', ...YOUNG_MAN, does: STAYS, met: { warm: 0.5, cold: 0.8 }, hairStyle: 'short', age: 0.09 },
    wears: [shoes('sneaker', WHITE), wear('jeans', LEGS), wear('hoodie', DYE)],
  },
  {
    ...{ name: 'hooded girl', ...YOUNG_WOMAN, does: STAYS, met: { warm: 0.5, cold: 0.8 }, hairStyle: 'ponytail', age: 0.05 },
    wears: [shoes('sneaker', WHITE), wear('jeans', LEGS, { knee: 0.88, ankle: 0.82 }), wear('hoodie', DYE)],
  },
  {
    ...{ name: 'roll neck', ...YOUNG_WOMAN, does: STAYS, met: { warm: 0, cold: 1.4 }, hairStyle: 'long curls', age: 0.06 },
    wears: [shoes('boot', BLACK), wear('jeans', LEGS), wear('jersey', DYE, { neckline: 'roll' })],
    has: [['glasses', BLACK]],
  },
  {
    ...{ name: 'open shirt', ...YOUNG_MAN, does: STAYS, met: { cold: 0.2 }, hairStyle: 'pushed back', stubble: 1, age: 0.08 },
    wears: [shoes('sneaker', BLACK), wear('jeans', LEGS), wear('buttoned shirt', DYE)],
    has: [['glasses', 0x3a2c22]],
  },
  {
    ...{ name: 'boxy tee', ...YOUNG_WOMAN, does: STAYS, met: { warm: 1.4, cool: 0.4, cold: 0 }, hairStyle: 'half up', age: 0.02 },
    wears: [shoes('sneaker', WHITE), wear('jeans', LEGS, CHUNKY), wear('crew tee', DYE, { hem: 0.88, wide: 1.14, hips: 1.1, sleeve: 0.27, arms: 1.3 })],
  },
  {
    ...{ name: 'shirt and pixie', ...YOUNG_WOMAN, does: STAYS, met: { warm: 1, cool: 0.6, cold: 0 }, hairStyle: 'pixie', age: 0.05 },
    wears: [shoes('sneaker', BLACK), wear('jeans', LEGS, { knee: 0.9, ankle: 0.84 }), wear('buttoned shirt', DYE, { hem: 0.86 })],
    has: [['glasses', 0x3a2c22]],
  },
  {
    ...{ name: 'beard and tee', ...YOUNG_MAN, does: STAYS, met: { warm: 1.2, cool: 0.4, cold: 0 }, hairStyle: 'combed', beard: 'short', age: 0.09, w: 1.04 },
    wears: [shoes('sneaker', GREY), wear('trousers', LEGS), wear('crew tee', DYE, { hem: 0.87 })],
  },
  {
    ...{ name: 'cardigan', ...YOUNG_WOMAN, does: STAYS, met: { warm: 1, cool: 1, cold: 0.4 }, hairStyle: 'high bun', age: 0.08 },
    wears: [shoes('sneaker', BLACK), wear('trousers', LEGS), wear('crew tee', WHITE, UNDER), wear('jacket', DYE, { hem: 0.78 })],
  },
  {
    ...{ name: 'curls and tee', ...YOUNG_WOMAN, does: STAYS, met: { warm: 1, cool: 0.4, cold: 0 }, hairStyle: 'long curls', age: 0.07, w: 1.03 },
    wears: [shoes('sneaker', MAROON), wear('jeans', LEGS), wear('crew tee', DYE)],
    has: [['glasses', BLACK]],
  },
  {
    ...{ name: 'headscarf', ...YOUNG_WOMAN, does: STAYS, met: { warm: 0.8, turkish: 0.09, american: 0 }, garb: 'gown', hairStyle: 'bald', age: 0.04 },
    wears: [shoes('sneaker', WHITE), wear('skirt', NAVY, { hem: 0.17, flare: 1.3, folds: 1, strides: DRAPED }), wear('jersey', DYE), wear('headscarf', LEGS)],
  },
  {
    ...{ name: 'headscarf and trousers', ...YOUNG_WOMAN, does: STAYS, met: { warm: 0.8, turkish: 0.09, american: 0 }, hairStyle: 'bald', age: 0.09 },
    wears: [shoes('sneaker', WHITE), wear('trousers', BLACK), wear('jersey', DYE), wear('headscarf', LEGS)],
  },
  {
    ...{ name: 'loose tee', ...YOUNG_MAN, does: STAYS, met: { warm: 1.2, cool: 0.3, cold: 0 }, hairStyle: 'curls', age: 0.06 },
    wears: [shoes('sneaker', WHITE), wear('trousers', SAND, CHUNKY), wear('crew tee', DYE, { hem: 0.8, wide: 1.2, hips: 1.12, sleeve: 0.29, arms: 1.45 })],
  },
  {
    ...{ name: 'short sleeves', ...YOUNG_MAN, does: STAYS, met: { warm: 1.2, cool: 0.2, cold: 0 }, hairStyle: 'combed', age: 0.04 },
    wears: [shoes('sneaker', WHITE), wear('trousers', LEGS), wear('buttoned shirt', DYE, { sleeve: 0.24, arms: 1.35, hem: 0.84 })],
  },
  {
    ...{ name: 'shirt over a tee', ...YOUNG_MAN, does: STAYS, met: { warm: 1.2, cool: 0.8, cold: 0 }, hairStyle: 'crop with a fringe', age: 0.08 },
    wears: [shoes('sneaker', GREY), wear('jeans', LEGS), wear('crew tee', WHITE, UNDER), wear('jacket', DYE, { hem: 0.82, sleeve: 0.42 })],
  },
  {
    ...{ name: 'denim jacket', ...YOUNG_WOMAN, does: STAYS, met: { warm: 1, cool: 1.2, cold: 0.4 }, hairStyle: 'half up', age: 0.07 },
    wears: [shoes('sneaker', WHITE), wear('trousers', BLACK), wear('crew tee', DYE, UNDER), wear('jacket', 0x4a5f80, { hem: 0.94 })],
  },
  {
    ...{ name: 'sleeveless', ...YOUNG_WOMAN, does: STAYS, met: { warm: 1.2, cool: 0, cold: 0 }, hairStyle: 'high bun', age: 0.06 },
    wears: [shoes('sneaker', WHITE), wear('jeans', LEGS, CHUNKY), wear('crew tee', DYE, { sleeve: 0, hem: 0.95 })],
  },
  {
    ...{ name: 'sweatshirt', ...YOUNG_WOMAN, does: STAYS, met: { warm: 0.9, cool: 1.3 }, hairStyle: 'long straight', age: 0.03 },
    wears: [shoes('sneaker', GREY), wear('trousers', LEGS, CHUNKY), wear('jersey', DYE, { hem: 0.85, wide: 1.14, arms: 1.2 })],
  },
  {
    ...{ name: 'puffer', ...YOUNG_WOMAN, does: STAYS, met: { warm: 0, cool: 0.7, cold: 1.8 }, hairStyle: 'ponytail', age: 0.04 },
    wears: [shoes('boot', BLACK), wear('jeans', LEGS), wear('jersey', GREY), wear('jacket', DYE, { quilted: true, open: false })],
  },
  {
    ...{ name: 'denim and jersey', ...YOUNG_WOMAN, does: STAYS, met: { warm: 0.8, cool: 1.1 }, hairStyle: 'plait', age: 0.07 },
    wears: [shoes('sneaker', BLACK), wear('jeans', LEGS), wear('jersey', DYE, { hem: 0.94 })],
    has: [['headphones', BLACK]],
  },
  {
    ...{ name: 'cross bag and shirt', ...YOUNG_MAN, does: ABOUT, met: { warm: 1, cool: 0.5, cold: 0 }, hairStyle: 'crew', stubble: 1, age: 0.06 },
    wears: [shoes('sneaker', BLACK), wear('trousers', SAND), wear('buttoned shirt', DYE, { hem: 0.86 }), wear('cross bag', BLACK)],
  },
  {
    ...{ name: 'canvas bag', ...YOUNG_WOMAN, does: ABOUT, met: { warm: 1, cool: 0.9, cold: 0.2 }, hairStyle: 'long straight', age: 0.05 },
    wears: [shoes('sneaker', WHITE), wear('jeans', LEGS, CHUNKY), wear('hoodie', DYE), wear('shoulder bag', SAND)],
  },
  {
    ...{ name: 'jacketed', ...YOUNG_MAN, does: STAYS, met: { warm: 0, cool: 1, cold: 2 }, hairStyle: 'crew', age: 0.06 },
    wears: [shoes('boot', 0x5a4632), wear('jeans', LEGS), wear('crew tee', WHITE, UNDER), wear('jacket', DYE, { quilted: true, open: false })],
  },
  {
    ...{ name: 'backpack and tee', ...YOUNG_MAN, does: ABOUT, met: { warm: 1.2, cool: 0.5, cold: 0 }, hairStyle: 'short', age: 0.07 },
    wears: [shoes('sneaker', GREY), wear('jeans', LEGS), wear('crew tee', DYE), wear('backpack', BLACK)],
    has: [['strap', BLACK]],
  },
  {
    ...{ name: 'backpack and jersey', ...YOUNG_WOMAN, does: ABOUT, met: { warm: 1 }, hairStyle: 'ponytail', age: 0.05 },
    wears: [shoes('sneaker', WHITE), wear('jeans', LEGS, CHUNKY), wear('jersey', DYE, { hem: 0.92 }), wear('backpack', 0x4b6a62)],
    has: [['book', 0x8c3b2c]],
  },
  {
    ...{ name: 'backpack and hood', ...YOUNG_MAN, does: ABOUT, met: { warm: 0.3, cold: 1.4 }, hairStyle: 'curls', stubble: 1, age: 0.04 },
    wears: [shoes('sneaker', BLACK), wear('trousers', LEGS), wear('hoodie', DYE), wear('backpack', 0x2b3345)],
    has: [['headphones', BLACK]],
  },
  {
    ...{ name: 'backpack and coat', ...YOUNG_WOMAN, does: ABOUT, met: { warm: 0, cool: 0.6, cold: 2 }, hairStyle: 'long straight', age: 0.09 },
    wears: [shoes('boot', BLACK), wear('jeans', LEGS), wear('jersey', WHITE), wear('jacket', DYE, { hem: 0.7 }), wear('backpack', MAROON)],
    has: [['book', 0x27506b], ['strap', MAROON]],
  },
  {
    ...{ name: 'coffee', ...YOUNG_WOMAN, does: ABOUT, met: { warm: 1, cold: 1.2 }, hairStyle: 'long straight', age: 0.07 },
    wears: [shoes('sneaker', WHITE), wear('jeans', LEGS), wear('crew tee', DYE), wear('shoulder bag', SAND)],
    has: [['cup', WHITE]],
  },
  {
    ...{ name: 'coffee and pack', ...YOUNG_MAN, does: ABOUT, met: { warm: 0.8 }, hairStyle: 'short', stubble: 1, age: 0.09 },
    wears: [shoes('sneaker', BLACK), wear('jeans', LEGS), wear('buttoned shirt', DYE, { hem: 0.97 }), wear('backpack', GREY)],
    has: [['cup', WHITE]],
  },
  {
    ...{ name: 'texting', ...YOUNG_WOMAN, does: ['phone', 'walk'], met: { cold: 0.6 }, hairStyle: 'high bun', age: 0.07 },
    wears: [shoes('sneaker', WHITE), wear('jeans', LEGS, CHUNKY), wear('jersey', DYE), wear('cross bag', BLACK)],
    has: [['phone', BLACK]],
  },
  {
    ...{ name: 'phone and hood', ...YOUNG_MAN, does: ['phone', 'walk'], met: { warm: 0.6 }, hairStyle: 'fade', age: 0.08 },
    wears: [shoes('sneaker', WHITE), wear('trousers', BLACK), wear('hoodie', DYE)],
    has: [['phone', BLACK]],
  },
  {
    ...{ name: 'lecturer', ...HE, does: ['walk', 'teach'], met: { warm: 0.4, cool: 0.5, cold: 0.4 }, hairStyle: 'receding', grey: true, beard: 'short', age: 0.6, belly: 0.012 },
    wears: [shoes('oxford', 0x4a3222), wear('buttoned shirt', 0x9fb2c8, { hem: 0.97 }), wear('trousers', SAND), wear('blazer', NAVY)],
    has: [['briefcase', 0x4a2f1c]],
  },
  {
    ...{ name: 'lecturer in a scarf', ...SHE, does: ['walk', 'teach'], met: { warm: 0.2, cool: 0.5, cold: 0.6 }, hairStyle: 'lob', age: 0.55 },
    wears: [shoes('flat', BLACK), wear('trousers', BLACK), wear('jersey', DYE), wear('shoulder bag', 0x5b3b26)],
    has: [['glasses', BLACK]],
  },
  // in a hall or on a belt that runs
  {
    ...{ name: 'shorts and tee', ...YOUNG_MAN, does: ['sport'], hairStyle: 'short', age: 0.07 },
    wears: [shoes('sneaker', WHITE), wear('trousers', NAVY, SHORTS), wear('crew tee', DYE)],
  },
  {
    ...{ name: 'black shorts', ...YOUNG_MAN, does: ['sport'], hairStyle: 'fade', stubble: 1, age: 0.09, w: 1.03 },
    wears: [shoes('sneaker', MAROON), wear('trousers', BLACK, SHORTS), wear('crew tee', DYE, { sleeve: 0.17 })],
  },
  {
    ...{ name: 'shorts and ponytail', ...YOUNG_WOMAN, does: ['sport'], hairStyle: 'ponytail', age: 0.06 },
    wears: [shoes('sneaker', WHITE), wear('trousers', BLACK, SHORTS), wear('crew tee', DYE)],
  },
  {
    ...{ name: 'tights and high bun', ...YOUNG_WOMAN, does: ['sport'], hairStyle: 'high bun', age: 0.08 },
    wears: [shoes('sneaker', GREY), wear('trousers', BLACK, { wide: 1.005, knee: 0.99, ankle: 0.99, folds: 0.3 }), wear('crew tee', DYE)],
  },
]); // prettier-ignore
