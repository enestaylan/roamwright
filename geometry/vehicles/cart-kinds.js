/**
 * The engine's carts, wagons and coaches, each a recipe of the parts in this folder, and the one
 * call that builds one: one of these, or a world's own.
 *
 * ```js
 * const yard = new GeometryBuilder();
 * buildCart(yard, 'tiltWagon', { wood: 0x6f4a35, tilt: { cloth: 0x7f9a8a } });
 * ```
 *
 * @level whole
 * @need a cart, a wagon or a coach, of the engine or of my own parts
 * @module
 */
import { kindOf } from '../../runtime/kinds/kinds.js';
import { assemble } from '../builder/assemble.js';
import { bench, tilt } from './cart-cover.js';
import { collars, pole, shafts, yoke } from './cart-draught.js';
import { axle, bed, frame, sides } from './cart-frame.js';
import { wheel } from './cart-wheel.js';
import { coachBody, coachRoof } from './coach-body.js';
import { boxSeat, coachBoot, coachDoor, coachLamp, roofRail } from './coach-fittings.js';
import { brake, coachStep, springs } from './coach-running.js';

const CART = {
    axle: { part: axle, high: 1.12, wide: 1.68 },
    wheels: { part: wheel, on: 'axle.ends' },
    bed: { part: bed, on: 'axle.bed', long: 2.4, wide: 1.25 },
    sides: { part: sides, on: 'bed.deck' },
    shafts: { part: shafts, on: 'bed.front' },
  },
  CARRIAGE = {
    frame: {
      part: frame,
      axles: [
        [1.25, 1.24],
        [-1.2, 1.4],
      ],
      track: 1.96,
    },
    fore: { part: axle, on: 'frame.fore' },
    aft: { part: axle, on: 'frame.aft' },
    foreWheels: { part: wheel, on: 'fore.ends' },
    wheels: { part: wheel, on: 'aft.ends' },
    bed: { part: bed, on: 'frame.bed', long: 3.8, wide: 1.5 },
  },
  WAGON = {
    ...CARRIAGE,
    pole: { part: pole, on: 'fore.front' },
    sides: { part: sides, on: 'bed.deck', high: 0.55 },
    bench: { part: bench, on: 'sides.front' },
  },
  FLATBED = {
    ...CARRIAGE,
    shafts: { part: shafts, on: 'fore.front', long: 4, wide: 1.26, high: 1.22 },
    bench: { part: bench, on: 'bed.edge', high: 0.55 },
  },
  TILT_WAGON = { ...WAGON, tilt: { part: tilt, on: 'sides.top' } },
  // a team in harness: the pole is up, and across it lies what they pull by
  YOKED = { pole: { ...WAGON.pole, long: 3.42, high: 1.36 }, yoke: { part: yoke, on: 'pole.tip' } },
  // horses pull by traces on a bar, from further off
  COLLARED = { pole: { ...WAGON.pole, long: 3.7, high: 1.22, bar: 2.05 }, collars: { part: collars, on: 'pole.tip' } },
  // a body on springs between small wheels that turn under the driver's box and large ones behind
  COACH = {
    frame: {
      part: frame,
      axles: [
        [1.56, 1.06],
        [-1.3, 1.4],
      ],
      track: 1.6,
      bolster: 0.03,
      thick: 0.11,
    },
    fore: { part: axle, on: 'frame.fore', thick: 0.11 },
    aft: { part: axle, on: 'frame.aft', thick: 0.11 },
    foreWheels: { part: wheel, on: 'fore.ends' },
    wheels: { part: wheel, on: 'aft.ends' },
    brakes: { part: brake, on: 'aft.ends', high: 0.5, inward: 0.1 },
    springs: { part: springs, on: 'frame.bed', apart: 2.1, wide: 0.9 },
    body: { part: coachBody, on: 'springs.top', long: 2.3, wide: 1.36, high: 1.42, fill: ['panel', 'glass'], tuck: 0.16 },
    roof: { part: coachRoof, on: 'body.top', rise: 0.13, round: true },
    rack: { part: roofRail, on: 'roof.top', wide: 0.9, high: 0.16 },
    doors: { part: coachDoor, on: 'body.sides' },
    steps: { part: coachStep, on: 'doors.step' },
    box: { part: boxSeat, on: 'body.front' },
    boot: { part: coachBoot, on: 'body.back' },
    lamps: { part: coachLamp, on: 'body.lamps' },
    pole: { part: pole, on: 'fore.front', long: 3.7, high: 1.22, bar: 2.05 },
    collars: { part: collars, on: 'pole.tip' },
  },
  ROLLS = { wheels: 'rolls' },
  STEERS = { fore: 'steers', foreWheels: 'rolls', wheels: 'rolls' };

/**
 * A kind of cart or wagon.
 * @typedef {object} CartKind
 * @property {string} [title] What people call it.
 * @property {Object<string, object>} recipe Its parts, as `assemble` takes them.
 * @property {Object<string, 'rolls' | 'steers' | 'gives'>} [moves] How its parts move when it goes (`splitMoving`, geometry/builder/moving-parts.js): what
 *   `rolls` turns on its axle by the way it goes, what `steers` turns to where it is drawn, with all that stands on it, and what `gives` sways on its springs.
 * @property {Object<string, number>} [loads] What it carries and how often, for whoever loads it (`createVehicleProps`).
 * @property {string} [bears] The joint its load lies on, `'bed.deck'` if not said.
 */

/** The engine's own carts and wagons ({@link CartKind}) by name. */
export const CARTS = {
  cart: { title: 'Cart', recipe: CART, moves: ROLLS, loads: { sacks: 0.4, crates: 0.3, sheaves: 0.3 } },
  // for one person between its shafts, who draws it or, the cart turned about, pushes it
  handcart: {
    title: 'Handcart',
    recipe: {
      ...CART,
      axle: { part: axle, high: 0.82, wide: 1.08, thick: 0.07 },
      bed: { ...CART.bed, long: 1.5, wide: 0.88 },
      sides: { ...CART.sides, high: 0.26, boards: 2 },
      shafts: { ...CART.shafts, long: 1.05, high: 0.95, wide: 0.72, narrows: 0.9, thick: 0.048 },
    },
    moves: ROLLS,
  },
  wagon: { title: 'Wagon', recipe: WAGON, moves: STEERS, loads: { barrels: 0.5, stores: 0.5 } },
  tiltWagon: { title: 'Covered wagon', recipe: TILT_WAGON, moves: STEERS, loads: { sacks: 1 } },
  flatbed: { title: 'Flat wagon', recipe: FLATBED, moves: STEERS },
  oxCart: {
    title: 'Ox cart',
    recipe: {
      ...CART,
      shafts: { ...CART.shafts, propped: false, long: 2.8, high: 1.28 },
      yoke: { part: yoke, on: 'shafts.tip', beasts: 1 },
    },
    moves: ROLLS,
    loads: { sacks: 0.4, crates: 0.3, sheaves: 0.3 },
  },
  oxWagon: { title: 'Ox wagon', recipe: { ...TILT_WAGON, ...YOKED }, moves: STEERS, loads: { sacks: 1 } },
  horseWagon: { title: 'Horse wagon', recipe: { ...TILT_WAGON, ...COLLARED }, moves: STEERS, loads: { sacks: 1 } },
  coach: { title: 'Coach', recipe: COACH, moves: { ...STEERS, body: 'gives' }, loads: { chests: 1 }, bears: 'rack.deck' },
};

/**
 * A kind by its name, the engine's or a world's own (`defineKind('vehicle', ...)`).
 *
 * @param {string | object} cart Its name, or its row.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list of kinds, where a page has more than one world.
 * @returns {CartKind} Its row.
 */
export const cartKind = (cart, list) => (typeof cart === 'string' ? kindOf('vehicle', cart, { builtIn: CARTS, list }) : cart);

/**
 * Builds a cart or a wagon, standing on y = 0, the way it goes along +z.
 *
 * @param {object} into A kit of builders or one builder.
 * @param {string | CartKind} cart The name of one of `CARTS` or of a world's own (`defineKind('vehicle', ...)`), or a row like theirs.
 * @param {object} [options] As `assemble` takes them.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list of kinds, where a page has more than one world.
 * @returns {Object<string, Object<string, import('../builder/assemble.js').Joint>>} The joints of each part.
 */
export function buildCart(into, cart, options, list) {
  return assemble(into, cartKind(cart, list).recipe, options);
}
