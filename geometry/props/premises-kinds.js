/**
 * What houses of today have where many people come: counters and a large kitchen with all that lies about in it, the doors that turn at their gates and the planters before them, tables to meet at, the
 * instruments of a laboratory and a studio, pianos and what else music needs, what things are built and cut with, a washroom, low walls that
 * part a hall, lifts, what a court or a lobby is made pleasant with, and what it is cleaned with, all by their names. A kind that `hangs` has its origin where it is hung and not at its foot.
 *
 * @level whole
 * @module
 */
import { CLEANING, COOKWARE, DIVIDERS } from './cookware-kinds.js';
import { DOORWAYS } from './doorway-kinds.js';
import { DWELLING } from './dwelling-kinds.js';
import { GAMES } from './game-kinds.js';
import { KITCHEN } from './kitchen-kinds.js';
import { LIFTS } from './lift-kinds.js';
import { LIVED } from './lived-kinds.js';
import { LOUNGE } from './lounge-kinds.js';
import { MAKERS } from './maker-kinds.js';
import { MALL } from './mall-kinds.js';
import { MUSIC } from './music-kinds.js';
import { PLANTED } from './planter-kinds.js';
import { RESTROOM } from './restroom-kinds.js';
import { SERVING } from './serving-kinds.js';
import { WORKROOM } from './workroom-kinds.js';

/**
 * The recipes of houses where many people come, all lists of them in one, by name, as `buildThing` takes them.
 * @type {Object<string, { title: string, usual?: object, hangs?: boolean, recipe: object }>}
 */
export const PREMISES = {
  ...SERVING,
  ...KITCHEN,
  ...DWELLING,
  ...DOORWAYS,
  ...WORKROOM,
  ...MAKERS,
  ...MUSIC,
  ...LIFTS,
  ...LIVED,
  ...LOUNGE,
  ...MALL,
  ...GAMES,
  ...RESTROOM,
  ...PLANTED,
  ...COOKWARE,
  ...CLEANING,
  ...DIVIDERS,
};
