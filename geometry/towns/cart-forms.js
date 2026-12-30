/**
 * The forms of a cart that sells in a street of today, as rows of numbers: {@link CART_FORMS} has the engine's own, `defineKind('cart', name, row)` adds
 * a world's. `buildStreetCart` (`geometry/towns/street-cart.js`) builds any of them. Worker-safe.
 *
 * ```js
 * import { cartForm } from 'roamwright/geometry/towns/cart-forms.js';
 *
 * cartForm({ base: 'barrow', long: 3 }).counter; // 0.86: what is not said comes from the base
 * ```
 *
 * @level whole
 * @need a cart, a barrow or a wagon of one's own to sell from in a street
 * @module
 */

import { kindOf } from '../../runtime/kinds/kinds.js';

/**
 * One cart. Every number is in metres; what is not said comes from its `base`, and what that does not say from the plain cart.
 * @typedef {object} CartForm
 * @property {string} [base] The form it begins from.
 * @property {number} [long=2] Along its counter; `deep` across it.
 * @property {number} [deep=0.9] See `long`.
 * @property {number} [counter=0.95] How high its top is.
 * @property {'steel' | 'wood' | 'paint'} [of='steel'] What its body is made of.
 * @property {number} [paint=0xb02a22] Its colour, 0xrrggbb, where it is painted or of wood; `trim` that of its edges.
 * @property {number} [trim=0xe9e4d6] See `paint`.
 * @property {number} [fields=3] Into how many fields its front is divided.
 * @property {ReadonlyArray<string>} [pictures] Painted boards on those fields, from the left, each with something to eat on it
 *   ({@link geometry/towns/food-pictures!FOOD_PICTURES}).
 * @property {ReadonlyArray<number>} [boards] The colours of those boards, one after another.
 * @property {number} [clear=0.32] How far its body hangs over the ground.
 * @property {{ count?: number, radius?: number, spokes?: number, at?: number }} [wheels] `count` 2 or 4, or 0 for one that stands on its body, a counter on a boat or in a hall; `spokes` 0 for a tyre on a rim, under a
 *   mudguard where there are two; `at` how far from its middle they are, as a share of half its length. With two it stands on legs besides.
 * @property {{ long?: number, high?: number }} [handle] Bars to push it by, at its left end.
 * @property {{ high?: number, shelves?: number, across?: number[], deep?: number, lit?: boolean }} [glass] A case on its counter: `across` as shares of its
 *   length, `lit` with a lamp in it.
 * @property {{ across: number[], flue?: number }} [grill] A plate that things are fried on, with glowing coals under it; `flue` how high its pipe is.
 * @property {{ high: number, over?: number, paint?: number, stripes?: number, second?: number, hangs?: number, posts?: boolean, peak?: number, arch?: number }} [roof] `high` over the
 *   ground, `over` how far past its body, `hangs` how deep its edge hangs down in stripes, `peak` how much its middle rises, `arch` the same of one bent over hoops from end to end.
 * @property {{ high: number, hatch: number[] }} [walls] A closed wagon with somebody in it: how high it is, and where the hatch is, as shares of its length.
 * @property {ReadonlyArray<{ what: string, on?: 'counter' | 'case' | 'top' | 'grill', across?: number[], high?: number, full?: number, size?: number, colours?: number[] }>} [goods]
 *   What lies on it (`layGoods`): on the counter behind the case, in the case, on top of that or on the grill, and over which share of that place's length.
 * @property {number} [ink=0x17191b] What the name is written in where it is on a roof's edge; elsewhere it is in the colour of its edges.
 * @property {string} [name] A name on its front, or on its roof's edge if it has one that hangs: capitals from A to Z.
 */

/** The engine's own carts ({@link CartForm}), by name; a world adds its own with `defineKind('cart', name, form)`. */
export const CART_FORMS = Object.freeze({
  // a steel cart with a grill, as stands at the corners of a large city
  grill: {
    title: 'Steel cart with a grill',
    long: 2.5,
    deep: 1.15,
    counter: 1.02,
    fields: 5,
    pictures: ['roll', 'ring', 'plate'],
    clear: 0.3,
    wheels: { count: 2, radius: 0.29, at: 0.05 },
    glass: { high: 0.42, shelves: 1, across: [0.42, 1], deep: 0.34, lit: true },
    grill: { across: [0.03, 0.4], flue: 2.75 },
    roof: { high: 2.12, over: 0.3, paint: 0xc6cacb, hangs: 0.26, stripes: 14, second: 0xd98a1f, posts: true },
    goods: [
      { what: 'rolls', on: 'case', high: 2 },
      { what: 'cans', across: [0.45, 0.99], high: 2 },
      { what: 'rings', on: 'top', across: [0.55, 1], high: 4, size: 1.4, colours: [0x9a5a28, 0xa9662f] },
      { what: 'rolls', on: 'grill', across: [0.3, 1], full: 0.7, size: 0.86, colours: [0x7c3018, 0x8f3d20] },
    ],
    name: 'HOT DOGS',
  },
  // a red case on two spoked wheels, full of rings of bread
  rings: {
    title: 'Red case with rings of bread',
    long: 1.45,
    deep: 0.68,
    counter: 0.98,
    of: 'paint',
    paint: 0xa82019,
    trim: 0xe6c04a,
    fields: 2,
    clear: 0.52,
    wheels: { count: 2, radius: 0.34, spokes: 12, at: 0.45 },
    handle: { long: 0.42, high: 0.98 },
    glass: { high: 0.62, shelves: 2, across: [0, 1], lit: true },
    roof: { high: 2.02, over: 0.12, paint: 0xa82019, hangs: 0.12, stripes: 1, posts: true, peak: 0.16 },
    goods: [
      { what: 'rings', on: 'case', high: 4 },
      { what: 'rings', on: 'top', high: 2 },
    ],
  },
  // a tall case of popcorn on two large wheels, under a roof bent like a barrel
  popcorn: {
    title: 'Popcorn cart',
    long: 1.15,
    deep: 0.72,
    counter: 0.92,
    of: 'paint',
    paint: 0x8c1d1b,
    trim: 0xd9b45a,
    fields: 2,
    clear: 0.4,
    wheels: { count: 2, radius: 0.36, spokes: 14, at: 0.42 },
    handle: { long: 0.34, high: 0.94 },
    glass: { high: 0.74, shelves: 1, across: [0, 1], lit: true },
    roof: { high: 1.92, over: 0.14, paint: 0xb3241f, second: 0xefe9db, stripes: 11, hangs: 0.16, arch: 0.24, posts: true },
    goods: [{ what: 'popcorn', on: 'case' }],
    name: 'POPCORN',
  },
  // a wooden barrow with fruit in heaps
  barrow: {
    title: 'Fruit barrow',
    long: 2,
    deep: 1,
    counter: 0.86,
    of: 'wood',
    paint: 0x8a6237,
    fields: 1,
    clear: 0.58,
    wheels: { count: 2, radius: 0.42, spokes: 10, at: 0.3 },
    handle: { long: 0.6, high: 0.84 },
    goods: [{ what: 'fruit', high: 3 }],
  },
  // a drum of coals with nuts or cobs on it
  roaster: {
    title: "Roaster's cart",
    long: 1.15,
    deep: 0.72,
    counter: 0.9,
    of: 'paint',
    paint: 0x23262a,
    trim: 0xb58a3a,
    fields: 2,
    clear: 0.45,
    wheels: { count: 2, radius: 0.3, spokes: 10, at: 0.4 },
    handle: { long: 0.4, high: 0.92 },
    grill: { across: [0.04, 0.46], flue: 1.95 },
    goods: [
      { what: 'nuts', across: [0.5, 1] },
      { what: 'cobs', on: 'grill' },
    ],
  },
  // a white chest with two lids, for ices
  chest: {
    title: 'Ice cream chest',
    long: 1.2,
    deep: 0.7,
    counter: 1,
    of: 'paint',
    paint: 0xf0efe9,
    trim: 0x2f77b8,
    fields: 2,
    pictures: ['cone', 'cone'],
    clear: 0.3,
    wheels: { count: 4, radius: 0.13, at: 0.8 },
    handle: { long: 0.18, high: 1.02 },
  },
  // a closed wagon with a hatch
  wagon: {
    title: 'Coffee wagon',
    long: 2.7,
    deep: 1.5,
    counter: 1.12,
    of: 'paint',
    paint: 0x174643,
    trim: 0xe8dcc0,
    fields: 4,
    pictures: ['cup'],
    clear: 0.24,
    wheels: { count: 2, radius: 0.32, at: 0 },
    walls: { high: 2.45, hatch: [0.12, 0.88] },
    glass: { high: 0.36, shelves: 1, across: [0.12, 0.55], deep: 0.3 },
    roof: { high: 2.45, over: 0.06, paint: 0xe8dcc0 },
    goods: [
      { what: 'rolls', on: 'case', across: [0, 0.48], high: 2, size: 0.9 },
      { what: 'rings', on: 'case', across: [0.52, 1], high: 3, colours: [0xc98f55, 0x5a2f1c, 0xd8a0a8] },
      { what: 'bottles', across: [0.6, 0.86] },
    ],
    name: 'COFFEE',
  },
});

// what a row begins from that names no base
const PLAIN = {
  long: 2,
  deep: 0.9,
  counter: 0.95,
  of: 'steel',
  paint: 0xb02a22,
  trim: 0xe9e4d6,
  fields: 3,
  pictures: [],
  boards: [0xa81f1a, 0x17335c, 0xe0a91f],
  ink: 0x17191b,
  clear: 0.32,
  goods: [],
};

/**
 * One form of cart, whole.
 *
 * @param {string | CartForm} form Its name, or its row.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list, where a page has more than one world.
 * @returns {CartForm} All that is said of it.
 */
export function cartForm(form, list) {
  const row = typeof form === 'string' ? kindOf('cart', form, { builtIn: CART_FORMS, list }) : form;
  return { ...(row.base ? cartForm(row.base, list) : PLAIN), ...row };
}
