/**
 * The kinds of place a map shows, and what the row of a place holds.
 *
 * @level matter
 * @module
 */

import { checkWholeRows } from '../../runtime/kinds/check-rows.js';
import { checkViews } from '../../runtime/visitor/named-views.js';

/** The kinds a place may be of, with what the card and the list call them. `region` and `district` are written across the ground. */
export const PLACE_KINDS = Object.freeze({ city: 'Town', landmark: 'Landmark', district: 'Quarter', region: 'Country' });

/** What a place's row holds: its name and where it is; what kind it is (a kind of the map) and a line about it, if any. */
export const PLACE_FIELDS = Object.freeze({
  name: 'text', // on the map and in the search
  x: 'number', // where it is, metres
  z: 'number', // north is -z
  'kind?': Object.keys(PLACE_KINDS), // its sign on the map: `landmark` unless given; a `region` and a `district` are written across the ground
  'desc?': 'text', // a line about it, on its card
  'aliases?': 'texts', // other names found by search
  'approach?': 'object', // a view that frames it on arrival from the map or search
  'reach?': 'number', // how far about its middle a tap or a look finds it, metres (`createWorldTells`)
  'h?': 'number', // how high above the ground its name stands, metres: over its roof unless given (`createWorldNames`)
  'far?': 'number', // from how far off its name is read, metres: the taller, the farther, unless given
});

/**
 * Check the same places whether the author makes the whole world or only its page.
 *
 * @param {string} call The function the rows were given to.
 * @param {object[]} places Rows of PLACE_FIELDS. An approach needs only the eye and target of a named view.
 */
export function checkPlaces(call, places) {
  checkWholeRows(call, 'places', places, PLACE_FIELDS);
  places.forEach(({ name, approach }, i) => {
    if (approach) checkViews(`${call}: places[${i}].approach`, [{ name, ...approach }]);
  });
}
