/**
 * The kinds of place a map shows, and what the row of a place holds.
 *
 * ```js
 * const kinds = Object.keys(PLACE_KINDS);
 * ```
 *
 * @level matter
 * @need what I may tell of a place so that the map shows it
 * @module
 */

/** The kinds a place may be of, with what the card and the list call them. `region` and `district` are written across the ground. */
export const PLACE_KINDS = Object.freeze({ city: 'Town', landmark: 'Landmark', district: 'Quarter', region: 'Country' });

/** What a place's row holds: its name and where it is; what kind it is (a kind of the map) and a line about it, if any. */
export const PLACE_FIELDS = Object.freeze({
  name: 'text', // on the map and in the search
  x: 'number', // where it is, metres
  z: 'number', // north is -z
  'called?': 'text', // what the page calls it, in its own language, where the name is in another: its address, the tab and the search have it
  'aliases?': 'texts', // other local and familiar names to find in search
  'kind?': Object.keys(PLACE_KINDS), // its sign on the map: `landmark` unless given; a `region` and a `district` are written across the ground
  'desc?': 'text', // a line about it, on its card
  'reach?': 'number', // how far about its middle a tap or a look finds it, metres (`createWorldTells`)
  'h?': 'number', // how high above the ground its name stands, metres: over its roof unless given (`createWorldNames`)
  'sight?': 'numbers', // a distant landmark's summit [x, y, z] in world metres. The place itself is where one looks from.
  'far?': 'number', // from how far off its name is read, metres: the taller, the farther, unless given
});
