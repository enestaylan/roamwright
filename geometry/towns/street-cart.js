/**
 * A cart that sells in a street of today: a body on wheels with a counter, a case of glass, a grill or a brazier with its flue, a roof of its
 * own, goods set out, a name on it. Three forms and more come from the numbers alone: a steel cart with a grill, a baker's red case on
 * spoked wheels, a roaster's barrow, a chest of ice cream, a wagon somebody stands in. It tells where who sells stands and who buys, where
 * smoke rises, and where a parasol goes. Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { buildStreetCart } from 'roamwright/geometry/towns/street-cart.js';
 *
 * const faces = new CityFaces();
 * const { smoke } = buildStreetCart(faces, 'grill', { x: 4, z: -2, turn: 0.3 }); // steel, with cans and a flue
 * buildStreetCart(faces, 'rings', { x: 9, z: -2 }); // a red case full of rings of bread
 * buildStreetCart(faces, { base: 'barrow', paint: 0x2f5d3a, goods: [{ what: 'fruit', high: 3 }] }, { x: 14, z: -2 });
 * smoke; // [[x, y, z]]: where to let it rise
 * ```
 *
 * @level whole
 * @need a food cart, a baker's or a fruit seller's barrow, an ice cream chest, a coffee wagon in a street
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { kindOf } from '../../runtime/kinds/kinds.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { layGoods } from './cart-goods.js';
import { layWriting, textWidth } from './sign-letters.js';

const STEEL = C(0xb4b8ba),
  DARK = C(0x1c1e20),
  WARM = [1, 0.82, 0.56];
const FLOOR = 0.24; // metres over the ground at which somebody stands in a wagon

/**
 * One cart. Every number is in metres; what is not said comes from its `base`, and what that does not say from the plain cart.
 * @typedef {object} CartForm
 * @property {string} [base] The form it begins from.
 * @property {number} [long=2] Along its counter; `deep` across it.
 * @property {number} [deep=0.9] See `long`.
 * @property {number} [counter=0.95] How high its top is.
 * @property {'steel' | 'wood' | 'paint'} [of='steel'] What its body is made of.
 * @property {number} [paint=0xb02a22] Its colour, 0xrrggbb, where it is painted; `trim` that of its edges.
 * @property {number} [trim=0xe9e4d6] See `paint`.
 * @property {number} [fields=3] Into how many fields its front is divided.
 * @property {number} [pictures=0] How many of those bear a picture of what it sells, in bright colours.
 * @property {number} [clear=0.32] How far its body hangs over the ground.
 * @property {{ count?: number, radius?: number, spokes?: number, at?: number }} [wheels] `count` 2 or 4; `spokes` 0 for a tyre on a rim; `at` how far
 *   from its middle they are, as a share of half its length. With two it stands on legs at its other end.
 * @property {{ long?: number, high?: number }} [handle] Bars to push it by, at its left end.
 * @property {{ high?: number, shelves?: number, across?: number[], deep?: number, lit?: boolean }} [glass] A case on its counter: `across` as shares of its
 *   length, `lit` with a lamp in it.
 * @property {{ across: number[], flue?: number }} [grill] A plate that things are fried on, with glowing coals under it; `flue` how high its pipe is.
 * @property {{ high: number, over?: number, paint?: number, stripes?: number, second?: number, hangs?: number, posts?: boolean, peak?: number }} [roof] `high` over the
 *   ground, `over` how far past its body, `hangs` how deep its edge hangs down in stripes, `peak` how much its middle rises.
 * @property {{ high: number, hatch: number[] }} [walls] A closed wagon with somebody in it: how high it is, and where the hatch is, as shares of its length.
 * @property {ReadonlyArray<{ what: string, on?: 'counter' | 'case' | 'under', across?: number[], high?: number, size?: number, colours?: number[] }>} [goods] What lies on it
 *   (`layGoods`), and over which share of its length.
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
    pictures: 3,
    clear: 0.3,
    wheels: { count: 2, radius: 0.29, at: 0.05 },
    glass: { high: 0.42, shelves: 1, across: [0.42, 1], deep: 0.34, lit: true },
    grill: { across: [0.03, 0.4], flue: 2.75 },
    roof: { high: 2.12, over: 0.3, paint: 0xc6cacb, hangs: 0.26, stripes: 14, second: 0xd98a1f, posts: true },
    goods: [
      { what: 'rolls', on: 'case', high: 2 },
      { what: 'cans', on: 'counter', across: [0.5, 0.98], high: 2 },
      { what: 'rings', on: 'counter', across: [0.03, 0.18], high: 5, size: 1.5, colours: [0x9a5a28, 0xa9662f] },
    ],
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
      { what: 'rings', on: 'counter', high: 2 },
    ],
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
      { what: 'nuts', on: 'counter', across: [0.5, 1] },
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
    pictures: 2,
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
    fields: 4,
    clear: 0.24,
    wheels: { count: 2, radius: 0.32, at: 0 },
    walls: { high: 2.45, hatch: [0.12, 0.88] },
    glass: { high: 0.36, shelves: 1, across: [0.12, 0.55], deep: 0.3 },
    roof: { high: 2.45, over: 0.06, paint: 0xaeb2b4 },
    goods: [
      { what: 'rolls', on: 'case', high: 2, size: 0.9 },
      { what: 'rings', on: 'case', high: 3, colours: [0xc98f55, 0x5a2f1c, 0xd8a0a8] },
      { what: 'bottles', on: 'counter', across: [0.6, 0.86] },
    ],
  },
});

const PLAIN = {
  long: 2,
  deep: 0.9,
  counter: 0.95,
  of: 'steel',
  paint: 0xb02a22,
  trim: 0xe9e4d6,
  fields: 3,
  pictures: 0,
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

function wheels(faces, { long, deep, clear, wheels: { count = 2, radius = 0.3, spokes = 0, at = 0.5 } = {} }) {
  const half = long / 2,
    places = count > 2 ? [-half * at, half * at] : [half * at],
    round = spokes ? 18 : 14;
  for (const u of places)
    for (const side of [-1, 1]) {
      const z = side * (deep / 2 + (count > 2 ? -0.08 : 0.05)),
        on = (r, i, out) => [u + Math.sin((i / round) * Math.PI * 2) * r, radius + Math.cos((i / round) * Math.PI * 2) * r, z + out],
        wide = spokes ? 0.022 : 0.06,
        inner = spokes ? radius - 0.035 : radius * 0.62;
      for (let i = 0; i < round; i++) {
        faces.use(SURFACE.paint, DARK, 0.7);
        faces.face([on(radius, i, -wide), on(radius, i, wide), on(radius, i + 1, -wide), on(radius, i + 1, wide)].reverse());
        faces.face([on(radius, i + 1, -wide), on(radius, i + 1, wide), on(radius, i, -wide), on(radius, i, wide)].reverse());
        for (const s of [-1, 1]) {
          const ring = [on(inner, i, s * wide), on(inner, i + 1, s * wide), on(radius, i, s * wide), on(radius, i + 1, s * wide)];
          faces.face(s > 0 ? ring : [ring[1], ring[0], ring[3], ring[2]]);
          if (!spokes) {
            faces.use(SURFACE.metal, STEEL, 0.4);
            const disc = [
              on(0.02, i, s * wide * 0.6),
              on(0.02, i + 1, s * wide * 0.6),
              on(inner, i, s * wide * 0.6),
              on(inner, i + 1, s * wide * 0.6),
            ];
            faces.face(s > 0 ? disc : [disc[1], disc[0], disc[3], disc[2]]);
            faces.use(SURFACE.paint, DARK, 0.7);
          }
        }
      }
      faces.use(SURFACE.metal, STEEL, 0.4);
      for (let k = 0; k < spokes; k++) {
        const angle = (k / spokes) * Math.PI * 2;
        faces.bar([u, radius, z], [u + Math.sin(angle) * inner, radius + Math.cos(angle) * inner, z], 0.006);
      }
      faces.bar([u, radius, z - side * 0.12], [u, radius, z + side * 0.05], 0.028);
    }
  faces.use(SURFACE.metal, DARK, 0.6);
  for (const u of places) faces.bar([u, radius, -deep / 2], [u, radius, deep / 2], 0.02);
  if (count < 4 && at > 0.15)
    for (const side of [-1, 1]) faces.bar([-half * 0.8, 0, side * (deep / 2 - 0.06)], [-half * 0.8, clear, side * (deep / 2 - 0.06)], 0.02);
  // what carries it when it is unhitched
  if (count < 4 && at <= 0.15) for (const u of [-half + 0.12, half - 0.12]) faces.drum([u, 0, 0], clear, [0.03, 0.03], 6);
}

const stuffOf = ({ of, paint }) =>
  of === 'steel' ? [SURFACE.metal, STEEL, 0.22] : of === 'wood' ? [SURFACE.wood, C(paint), 0.5] : [SURFACE.paint, C(paint), 0.25];

function body(faces, form, random) {
  const { long, deep, counter, clear, fields, pictures, trim, of, goods } = form,
    [half, back] = [long / 2, deep / 2],
    top = counter - 0.035;
  faces.use(...stuffOf(form));
  faces.slab([-half, half], [clear, top], [-back, back], SIDE.all);
  // ribs between the fields of its front and its ends
  faces.use(of === 'steel' ? SURFACE.metal : SURFACE.paint, of === 'steel' ? STEEL : C(trim), 0.2);
  for (const face of [1, -1])
    for (let i = 0; i <= fields; i++) {
      const u = -half + (long * i) / fields;
      faces.slab(
        [Math.max(-half, u - 0.012), Math.min(half, u + 0.012)],
        [clear, top],
        face > 0 ? [back, back + 0.008] : [-back - 0.008, -back],
        SIDE.all,
      );
    }
  for (const v of [clear, top - 0.03]) faces.slab([-half - 0.006, half + 0.006], [v, v + 0.03], [-back - 0.012, back + 0.012], SIDE.all);
  const each = long / fields,
    bright = goods.flatMap(({ colours = [] }) => colours).concat([0xd8431f, 0xf0b52a, 0xe9e2cf, 0x2f7d46]);
  for (let i = 0; i < Math.min(fields, pictures); i++) {
    // a picture of what it sells: a plate with things on it, seen from above
    const [u, v, r] = [-half + each * (i + 0.5), (clear + top) / 2, Math.min(each, top - clear) * 0.36];
    faces.use(SURFACE.paint, C([0xb5231c, 0x19365f, 0xf2c230][i % 3]), 0.1);
    faces.slab([u - each * 0.44, u + each * 0.44], [clear + 0.06, top - 0.06], [back, back + 0.006], SIDE.front);
    const disc = (cu, cv, radius, out, colour) => {
      faces.use(SURFACE.paint, C(colour), 0.05);
      for (let k = 0; k < 10; k++) {
        const on = n => [cu + Math.cos((n / 10) * Math.PI * 2) * radius, cv + Math.sin((n / 10) * Math.PI * 2) * radius, back + out];
        faces.face([on(k), on(k + 1), [cu, cv, back + out], [cu, cv, back + out]]);
      }
    };
    disc(u, v, r, 0.008, 0xf1ede2);
    for (let k = 0; k < 6; k++)
      disc(
        u + (random() - 0.5) * r * 0.95,
        v + (random() - 0.5) * r * 0.95,
        r * (0.22 + 0.16 * random()),
        0.0095 + k * 0.0008,
        bright[Math.floor(random() * bright.length)],
      );
  }
  faces.use(of === 'wood' ? SURFACE.wood : SURFACE.metal, of === 'wood' ? C(form.paint) : STEEL, 0.2);
  faces.slab([-half - 0.03, half + 0.03], [top, counter], [-back - 0.03, back + 0.03], SIDE.all);
}

function handle(faces, { long, deep, handle: bars }) {
  if (!bars) return;
  const { long: reach = 0.4, high = 0.95 } = bars,
    half = long / 2;
  faces.use(SURFACE.metal, STEEL, 0.3);
  for (const z of [-deep * 0.36, deep * 0.36]) faces.bar([-half, high - 0.12, z], [-half - reach, high, z], 0.014);
  faces.bar([-half - reach, high, -deep * 0.38], [-half - reach, high, deep * 0.38], 0.016);
}

const spanOf = (long, [from, to]) => [(from - 0.5) * long, (to - 0.5) * long];

// The case on the counter, towards who buys: posts at its corners, shelves, a lamp under its top. Its panes are so clear that they are left out.
function glassCase(faces, form) {
  const { glass, long, deep, counter, trim, of } = form;
  if (!glass) return [];
  const { high = 0.4, shelves = 1, across = [0, 1], deep: reach = deep - 0.06, lit = false } = glass,
    [u0, u1] = spanOf(long, across),
    [z0, z1] = [deep / 2 - 0.02 - reach, deep / 2 - 0.02],
    frame = () => faces.use(of === 'steel' ? SURFACE.metal : SURFACE.paint, of === 'steel' ? STEEL : C(trim), 0.15);
  frame();
  for (const u of [u0 + 0.01, u1 - 0.01]) for (const z of [z0 + 0.01, z1 - 0.01]) faces.bar([u, counter, z], [u, counter + high, z], 0.009);
  const levels = Array.from({ length: shelves }, (_, i) => counter + (high * i) / shelves);
  for (const v of levels.slice(1)) faces.slab([u0, u1], [v - 0.008, v], [z0, z1], SIDE.all);
  faces.slab([u0 - 0.01, u1 + 0.01], [counter + high, counter + high + 0.022], [z0 - 0.01, z1 + 0.01], SIDE.all);
  if (lit) {
    faces.use(SURFACE.lamp, WARM, 0);
    faces.slab([u0 + 0.04, u1 - 0.04], [counter + high - 0.014, counter + high - 0.002], [z1 - 0.06, z1 - 0.03], SIDE.all);
  }
  return levels.map(up => ({ across: [u0 + 0.025, u1 - 0.025], deep: [z0 + 0.02, z1 - 0.02], up }));
}

function grillOf(faces, form) {
  const { grill, long, deep, counter } = form;
  if (!grill) return null;
  const [u0, u1] = spanOf(long, grill.across),
    [z0, z1] = [-deep / 2 + 0.06, deep / 2 - 0.2],
    up = counter + 0.11;
  faces.use(SURFACE.metal, DARK, 0.7);
  for (const [a, b, c, d] of [[u0, u1, z0, z0 + 0.03], [u0, u1, z1 - 0.03, z1], [u0, u0 + 0.03, z0, z1], [u1 - 0.03, u1, z0, z1]]) faces.slab([a, b], [counter, up], [c, d], SIDE.all); // prettier-ignore
  faces.use(SURFACE.lamp, [0.9, 0.2, 0.05], 0.55);
  faces.slab([u0 + 0.03, u1 - 0.03], [counter + 0.03, counter + 0.05], [z0 + 0.03, z1 - 0.03], SIDE.top);
  faces.use(SURFACE.metal, DARK, 0.8);
  for (let u = u0 + 0.05; u < u1 - 0.03; u += 0.035) faces.bar([u, up - 0.01, z0 + 0.02], [u, up - 0.01, z1 - 0.02], 0.004);
  let smoke = [(u0 + u1) / 2, up + 0.1, (z0 + z1) / 2];
  if (grill.flue) {
    const at = [u0 + 0.1, z0 + 0.08];
    faces.use(SURFACE.metal, STEEL, 0.6);
    faces.drum([at[0], up - 0.04, at[1]], grill.flue - up, [0.055, 0.055], 10, false);
    faces.drum([at[0], grill.flue - 0.02, at[1]], 0.09, [0.11, 0.02], 10);
    smoke = [at[0], grill.flue + 0.06, at[1]];
  }
  return { smoke, shelf: { across: [u0 + 0.04, u1 - 0.04], deep: [z0 + 0.12, z1 - 0.04], up } };
}

function roofOf(faces, form) {
  const { roof, long, deep, counter, of, trim } = form;
  if (!roof) return;
  const { high, over = 0.2, paint = 0xc6cacb, stripes = 0, second = 0xe9e4d6, hangs = 0, posts = false, peak = 0 } = roof,
    [x, z] = [long / 2 + over, deep / 2 + over],
    cloth = stripes > 1 ? SURFACE.cloth : SURFACE.paint;
  faces.use(stripes > 1 || peak ? SURFACE.paint : SURFACE.metal, C(paint), 0.25);
  if (peak) {
    for (const [a, b, c] of [[[-x, z], [x, z], [0, 0]], [[x, z], [x, -z], [0, 0]], [[x, -z], [-x, -z], [0, 0]], [[-x, -z], [-x, z], [0, 0]]]) // prettier-ignore
      faces.face([[a[0], high, a[1]], [b[0], high, b[1]], [c[0], high + peak, c[1]], [c[0], high + peak, c[1]]]); // prettier-ignore
    faces.slab([-x, x], [high - 0.02, high - 0.001], [-z, z], SIDE.bottom);
  } else faces.slab([-x, x], [high, high + 0.035], [-z, z], SIDE.all);
  if (hangs)
    for (const [from, to] of [
      [
        [-x, z],
        [x, z],
      ],
      [
        [x, z],
        [x, -z],
      ],
      [
        [x, -z],
        [-x, -z],
      ],
      [
        [-x, -z],
        [-x, z],
      ],
    ]) {
      // prettier-ignore
      const wide = Math.hypot(to[0] - from[0], to[1] - from[1]),
        many = Math.max(1, Math.round((stripes * wide) / (x * 2)));
      for (let i = 0; i < many; i++) {
        const at = t => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t],
          [a, b] = [at(i / many), at((i + 1) / many)];
        faces.use(cloth, C(i % 2 ? second : paint), 0.2);
        const front = [[a[0], high - hangs, a[1]], [b[0], high - hangs, b[1]], [a[0], high + 0.03, a[1]], [b[0], high + 0.03, b[1]]]; // prettier-ignore
        faces.face(front);
        faces.face([front[1], front[0], front[3], front[2]]);
      }
    }
  if (posts) {
    faces.use(of === 'steel' ? SURFACE.metal : SURFACE.paint, of === 'steel' ? STEEL : C(trim), 0.2);
    for (const u of [-1, 1])
      for (const o of [-1, 1])
        faces.bar([u * (long / 2 - 0.03), counter, o * (deep / 2 - 0.03)], [u * (long / 2 - 0.03), high, o * (deep / 2 - 0.03)], 0.014);
  }
}

// A closed wagon: walls over its counter with a hatch in the front one, dark inside but for a lamp.
function wallsOf(faces, form) {
  const { walls, long, deep, counter } = form;
  if (!walls) return;
  const { high, hatch } = walls,
    [half, back] = [long / 2, deep / 2],
    [u0, u1] = spanOf(long, hatch),
    top = high - 0.32,
    thick = 0.05;
  faces.use(...stuffOf(form));
  faces.slab([-half, half], [counter, high], [-back, -back + thick], SIDE.all);
  for (const side of [-1, 1])
    faces.slab(side < 0 ? [-half, -half + thick] : [half - thick, half], [counter, high], [-back, back], SIDE.all);
  faces.slab([-half, u0], [counter, high], [back - thick, back], SIDE.all);
  faces.slab([u1, half], [counter, high], [back - thick, back], SIDE.all);
  faces.slab([u0, u1], [top, high], [back - thick, back], SIDE.all);
  // the leaf of the hatch, held up over who buys
  faces.slab([u0, u1], [top, top + 0.03], [back, back + 0.5], SIDE.all);
  faces.use(SURFACE.lamp, WARM, 0.2);
  faces.slab([u0 + 0.2, u1 - 0.2], [high - 0.05, high - 0.03], [-0.1, 0.05], SIDE.all);
}

/**
 * Builds a cart.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to; its frame is changed.
 * @param {string | CartForm} form One of {@link CART_FORMS}, a kind of the world's own, or a row.
 * @param {object} [at]
 * @param {number} [at.x=0] The middle of its foot, metres.
 * @param {number} [at.y=0]
 * @param {number} [at.z=0]
 * @param {number} [at.turn=0] Which way it looks at who buys, radians: 0 to the south (+z), a quarter turn to the east.
 * @param {number} [at.seed=1] Its chance.
 * @param {boolean} [at.plain=false] With fewer faces, for one never seen close by.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [at.list] The world's own kinds, where a page has more than one world.
 * @returns {{ seller: { at: number[], turn: number }, buyers: { at: number[], turn: number }[], smoke: number[][], shade: number[], light: number[] | null, size: number[] }} In the world: where
 *   who sells stands and who buys (`turn` as here), where smoke rises, where the pole of a parasol goes, where its lamp is, and how much ground
 *   it takes, `[along, across]`.
 */
export function buildStreetCart(faces, form, { x = 0, y = 0, z = 0, turn = 0, seed = 1, plain = false, list } = {}) {
  const cart = cartForm(form, list),
    { long, deep, counter, goods, name, roof, walls, glass } = cart,
    random = mulberry32(seed * 7919 + 13),
    [c, s] = [Math.cos(turn), Math.sin(turn)];
  if (!(long > 0.3 && deep > 0.2 && counter > cart.clear))
    throw new RangeError('A cart wants a length, a depth and a counter over its wheels.');
  faces.place({ x, y, z, ax: c, az: -s, nx: s, nz: c }, { gap: 14, rise: 8 });
  faces.seed = Math.floor(random() * 255);
  wheels(faces, cart);
  body(faces, cart, random);
  handle(faces, cart);
  const shelves = glassCase(faces, cart),
    grill = grillOf(faces, cart);
  for (const { on = 'counter', across = [0, 1], ...what } of goods) {
    const [u0, u1] = spanOf(long, across),
      behind = shelves.length ? deep / 2 - 0.05 - (glass.deep ?? deep - 0.06) : deep / 2 - 0.05,
      places =
        on === 'case'
          ? shelves.map((shelf, i) => ({
              ...shelf,
              across: walls || shelves.length > 1 ? shelf.across : [shelf.across[0], shelf.across[1]],
              i,
            }))
          : on === 'grill'
            ? grill
              ? [grill.shelf]
              : []
            : behind - 0.14 > -deep / 2
              ? [{ across: [u0 + 0.04, u1 - 0.04], deep: [Math.max(-deep / 2 + 0.05, behind - 0.42), behind], up: counter }]
              : // a case that covers the counter carries it on its top
                [{ across: [u0 + 0.05, u1 - 0.05], deep: [-deep / 2 + 0.06, deep / 2 - 0.06], up: counter + glass.high + 0.022 }];
    const same = goods.filter(other => other.on === on && on === 'case'),
      share = same.length;
    for (const place of places) {
      if (share > 1) {
        // several sorts in one case lie side by side
        const k = same.findIndex(other => other.what === what.what),
          wide = (place.across[1] - place.across[0]) / share;
        place.across = [place.across[0] + wide * k + 0.02, place.across[0] + wide * (k + 1) - 0.02];
      }
      layGoods(faces, { ...place, ...what, random, plain });
    }
  }
  roofOf(faces, cart);
  wallsOf(faces, cart);
  if (name) {
    const hangs = roof?.hangs > 0.15,
      room = (hangs ? long + (roof.over ?? 0.2) * 2 : long) * 0.86,
      high = Math.min(hangs ? roof.hangs * 0.55 : 0.16, room / textWidth(name));
    faces.use(SURFACE.paint, C(hangs ? 0x17191b : cart.trim), 0.1);
    layWriting(faces, name, {
      u: (-textWidth(name) * high) / 2,
      v: hangs ? roof.high - roof.hangs * 0.75 : walls ? walls.high - 0.24 : counter - 0.28,
      high,
      out: hangs ? deep / 2 + (roof.over ?? 0.2) + 0.004 : deep / 2 + 0.014,
      pen: 0.17,
    });
  }
  const world = (u, v, out) => faces.point(u, v, out),
    front = deep / 2 + 0.55,
    seller = walls ? world(long * 0.1, FLOOR, 0) : world(long * 0.12, 0, -deep / 2 - 0.42);
  return {
    seller: { at: seller, turn },
    buyers: [0.22, -0.18].map((share, i) => ({ at: world(long * share, 0, front + i * 0.25), turn: turn + Math.PI })),
    smoke: grill ? [world(...grill.smoke)] : [],
    shade: world(-long / 2 + 0.12, counter, -deep / 2 + 0.12),
    light: glass?.lit || walls ? world(0, counter + 0.6, deep / 2) : null,
    size: [long + (cart.handle?.long ?? 0) + 0.1, deep + 0.2],
  };
}
