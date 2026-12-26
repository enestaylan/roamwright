/**
 * The measures of a house of the house kit where its style says none: a plain house, and which of a style's words are lengths.
 *
 * @level matter
 * @module
 */

/** A house kit's default style: what a spec whose `style` the kit does not know is built as. */
export const PLAIN_HOUSE_STYLE = Object.freeze({
  material: 'wall',
  storey: 3.0,
  timber: 0.55,
  jetty: 0.6,
  shutters: 0.65,
  shops: 0.45,
  balconies: 0.1,
  windowW: 0.9,
  windowH: 1.35,
  frame: 0x45311f,
  door: 0x2f2016,
  trim: 0xa89c86,
});

// What no house can be built without: a style that leaves one out takes the plain house's. Its shares, left out, are none.
const MEASURES = ['storey', 'windowW', 'windowH', 'frame', 'door', 'trim'];

/**
 * A style with every measure a house needs.
 *
 * @param {object} style A world's style.
 * @returns {object} The same, with the plain house's measures where it says none.
 */
export const withMeasures = style => ({ ...Object.fromEntries(MEASURES.map(key => [key, PLAIN_HOUSE_STYLE[key]])), ...style });
