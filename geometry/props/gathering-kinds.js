/**
 * What rooms have where people come together to listen, to learn a craft, to play, to buy or to pray, and what is at their doors, all by their names. A
 * kind that `hangs` has its origin where it is hung and not at its foot.
 *
 * @level whole
 * @module
 */
import { ATELIER } from './atelier-kinds.js';
import { AUDIENCE } from './audience-kinds.js';
import { ENTRANCE } from './entrance-kinds.js';
import { DEVOTION } from './devotion-kinds.js';
import { SHOP } from './shop-kinds.js';
import { LIBRARY } from './library-kinds.js';
import { MARKET } from './market-kinds.js';
import { MONUMENT } from './monument-kinds.js';
import { SPORT } from './sport-kinds.js';
import { STUDIO } from './studio-kinds.js';

/**
 * The recipes of rooms where people come together, all lists of them in one, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, hangs?: boolean, recipe: object }>}
 */
export const GATHERING = {
  ...AUDIENCE,
  ...ENTRANCE,
  ...STUDIO,
  ...ATELIER,
  ...SPORT,
  ...MONUMENT,
  ...SHOP,
  ...LIBRARY,
  ...MARKET,
  ...DEVOTION,
};
