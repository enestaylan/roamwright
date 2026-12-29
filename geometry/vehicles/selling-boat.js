/**
 * Boats that lie at a quay and sell from their decks: a broad hull with a counter towards the land, a roof over it and strings of bulbs from bow to stern. One that
 * fries fish, one heaped with fruit, one with flowers; any goods, colours and name. A row of {@link sellingBoat} is one of `createMooredBoats`.
 *
 * ```js
 * const quay = [[0, 0], [60, 4]]; // its edge, the water to the right of it
 * const boats = [
 *   sellingBoat('fryer', { on: quay, at: 8, name: 'FISH & BREAD', hull: 0x20497a }),
 *   sellingBoat('fruit', { on: quay, at: 24, name: 'ORANGES', paint: 0x2f6a3a }),
 *   sellingBoat({ ...SELLING_BOATS.flowers, long: 6 }, { on: quay, at: 40, paint: 0x8a3a5a }),
 * ];
 * const glows = boats.flatMap(boat => sellingGlows(boat)); // her light on the paving, for `lightStreets`
 * const folk = boats.flatMap(boat => sellingFolk(boat, { buyers: 5 })); // who sells and who waits, for `createStreetLife`'s `stayers`
 * ```
 *
 * @level whole
 * @need a boat at a quay that fries fish, or sells fruit or flowers, lit all evening
 * @module
 */

import { createHash } from '../../math/numbers/random.js';

/** Her hull: broad, low and flat, for she never puts to sea. */
const BROAD = { beam: 3.5, draught: 0.6, side: 1.3, stern: 0.82, rise: 0.06, deck: 1.15, tyres: 4 },
  COLOURS = { hull: 0x20497a, paint: 0xa3161a, second: 0xe9dcb4 }, // sRGB
  ROOM = 3.8, // metres of her length that her counter leaves free
  ROOF = 2.5, // metres over her deck
  WAITS = ['wait', 'shop', 'talk', 'phone'], // what those before her do
  BULBS = { over: 1.25, side: 0.07 }; // how high over the roof the string from bow to stern hangs, and along the counter over its edge

/**
 * What one sells and how.
 * @typedef {object} SellingBoatForm
 * @property {string} base Her counter, a base of `STREET_CARTS` (street-cart.js). @property {number} [length=9.6] The hull's, metres.
 * @property {number} [long] The counter's, metres; what her length leaves if not given. @property {number} [deep=1.3] And how deep it is.
 * @property {object[]} goods What lies on it, as a street cart's `goods`.
 * @property {number} [stripes=18] Of her roof; 0 for a plain one. @property {boolean} [isLit=true] Whether bulbs hang over her.
 */

/** Boats ready to moor, by what they sell. @type {Record<string, SellingBoatForm>} */
export const SELLING_BOATS = {
  fryer: {
    base: 'grill',
    goods: [
      { what: 'rolls', on: 'case', high: 2 },
      { what: 'rolls', across: [0.45, 0.99], high: 2 },
      { what: 'rolls', on: 'grill', across: [0, 1], full: 0.9, size: 0.9, colours: [0xb98a4a, 0x9a6a34] },
    ],
  },
  fruit: {
    base: 'barrow',
    length: 7.4,
    stripes: 0,
    goods: [
      { what: 'fruit', across: [0, 0.5], high: 3, colours: [0xd8761a, 0xe08a2a] },
      { what: 'fruit', across: [0.5, 1], high: 3, colours: [0xb0c23a, 0xd8b81a] },
    ],
  },
  flowers: { base: 'barrow', length: 6.4, stripes: 10, isLit: false, goods: [{ what: 'flowers', across: [0, 1], high: 2 }] },
};

/**
 * One boat that sells, at a quay: her counter towards the land.
 *
 * @param {string | SellingBoatForm} kind A name of {@link SELLING_BOATS}, or a form of one's own.
 * @param {object} o
 * @param {number[][]} o.on The quay's edge there, two `[x, z]`, metres, the water to the right of it. @param {number} o.at How far along it her middle lies.
 * @param {number} [o.off=0.45] The water between her and it.
 * @param {string} [o.name=''] What her board says. @param {number} [o.hull] Her hull's colour, sRGB. @param {number} [o.paint] Her roof's and her board's.
 * @param {number} [o.second] The roof's other stripe's. @param {number} [o.seed]
 * @returns {import('../../rendering/vehicles/moored-boats.js').MooredBoat}
 */
export function sellingBoat(kind, { on: [[ax, az], [bx, bz]], at, off = 0.45, name = '', seed = name.length, ...colours }) {
  const form = typeof kind === 'string' ? SELLING_BOATS[kind] : kind;
  if (!form) throw new RangeError(`No boat sells "${kind}". Expected one of: ${Object.keys(SELLING_BOATS).join(', ')}`);
  const { base, goods, length = 9.6, long = length - ROOM, deep = 1.3, stripes = 18, isLit = true } = form,
    { hull, paint, second } = { ...COLOURS, ...colours },
    far = Math.hypot(bx - ax, bz - az),
    [dx, dz] = [(bx - ax) / far, (bz - az) / far],
    out = BROAD.beam / 2 + off,
    [mast, edge] = [length * 0.47, long * 0.57];
  return {
    ...{
      form: { ...BROAD, length, colours: { hull, stripe: paint } },
      x: ax + dx * at - dz * out,
      z: az + dz * at + dx * out,
      yaw: Math.atan2(dx, dz),
      seed,
    },
    aboard: [
      {
        form: {
          ...{ base, clear: 0, wheels: { count: 0 }, long, deep, fields: Math.round(long), pictures: [], boards: [], name, paint, goods },
          roof: { high: ROOF, over: 0.34, paint, second, hangs: 0.36, stripes, posts: true, peak: 0.3 },
        },
        y: BROAD.deck,
        turn: Math.PI / 2,
      },
    ],
    strings: isLit
      ? [
          {
            from: [0, BROAD.deck + ROOF + BULBS.over, -mast],
            to: [0, BROAD.deck + ROOF + BULBS.over, mast],
            posts: ROOF + BULBS.over,
            every: 0.42,
            sag: 0.7,
          },
          {
            from: [deep * 0.8, BROAD.deck + ROOF + BULBS.side, -edge],
            to: [deep * 0.8, BROAD.deck + ROOF + BULBS.side, edge],
            every: 0.33,
            sag: 0.05,
          },
        ]
      : [],
  };
}

/**
 * The light of her bulbs on the quay before her, for `lightStreets`' `more`.
 *
 * @param {object} boat A row of {@link sellingBoat}: what is `aboard` it says where its counter is.
 * @param {object} [light]
 * @param {number} [light.reach=9] How far each pool of it goes, metres. @param {number} [light.strength=0.7] How bright it is.
 * @returns {import('../../math/light/lamp-texels.js').Glow[]} None before a boat without bulbs.
 */
export function sellingGlows(boat, { reach = 9, strength = 0.7 } = {}) {
  if (!boat.strings.length) return [];
  const [{ form: counter }] = boat.aboard;
  return [-0.4, 0, 0.4].map(share => ({
    ...aboutHer(boat, boat.form.beam / 2 + 0.55, share * counter.long),
    ...{ height: ROOF + 0.1, reach, strength },
  }));
}

/**
 * Who sells from her deck and who stands before her on the quay: some at the edge to be served, some behind them with what they bought.
 *
 * @param {object} boat A row of {@link sellingBoat}: what is `aboard` it says where its counter is.
 * @param {object} [o]
 * @param {number} [o.buyers=9] How many wait at the most: fewer early and late, as `home` tells. @param {number} [o.sellers=2] How many stand on deck.
 * @returns {{ x: number, z: number, y?: number, yaw: number, role: string, home: number }[]} People who stay, for a street's life; `y` where one stands on deck.
 */
export function sellingFolk(boat, { buyers = 9, sellers = 2 } = {}) {
  const { yaw, form } = boat,
    [{ form: counter }] = boat.aboard,
    chance = createHash(boat.seed + 97),
    [edge, behind] = [form.beam / 2 + 1.15, counter.deep / 2 + 0.4],
    along = (i, count, long) => ((i + 0.5) / count - 0.5) * long;
  return [
    ...Array.from({ length: sellers }, (_, i) => ({
      ...aboutHer(boat, -behind, along(i, sellers, counter.long * 0.76) + 0.2),
      ...{ y: form.deck, yaw: yaw + Math.PI / 2, role: 'sell', home: 1 },
    })),
    ...Array.from({ length: buyers }, (_, i) => {
      const isServed = i % 3 === 2;
      return {
        ...aboutHer(boat, edge + 0.5 * chance(i, 1, 0) + (isServed ? 1.5 : 0), along(i, buyers, counter.long)),
        ...{ yaw: yaw - Math.PI / 2 + (chance(i, 2, 0) - 0.5) * (isServed ? 2.6 : 0.5), home: 0.4 + 0.6 * chance(i, 4, 0) },
        role: WAITS[Math.floor(chance(i, 3, 0) * WAITS.length)],
      };
    }),
  ];
}

// A place so far from her middle towards the land, and so far towards her bow.
const aboutHer = ({ x, z, yaw }, across, ahead) => ({
  x: x + Math.cos(yaw) * across + Math.sin(yaw) * ahead,
  z: z - Math.sin(yaw) * across + Math.cos(yaw) * ahead,
});
