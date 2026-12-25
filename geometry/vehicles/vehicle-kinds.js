/**
 * The vehicles of a town of today, each a recipe of parts: cars (`vehicle-cars.js`), a van, a lorry, a bus and the cars of a tram
 * (`vehicle-large.js`), and a bicycle. They are of no maker and carry no name. A world tells of its own with `defineKind`; from then on
 * the streets, the bays and the fleet know them as they know these. Worker-safe.
 *
 * ```js
 * const saloon = vehicleKind('saloon');
 * defineKind('vehicle', 'longSaloon', { ...saloon, recipe: { ...saloon.recipe, body: { ...saloon.recipe.body, long: 5.4 } } });
 * ```
 *
 * @level whole
 * @need the vehicles of a street of today, and one of my own among them
 * @module
 */

import { kindOf, kindsOf } from '../../runtime/kinds/kinds.js';
import { cycleFrame, spokedWheel } from './bicycle.js';
import { CARS } from './vehicle-cars.js';
import { LARGE_VEHICLES } from './vehicle-large.js';
import { chassis } from './vehicle-running.js';

/**
 * One kind of vehicle.
 * @typedef {object} VehicleKind
 * @property {string} [title] What it is called in a list.
 * @property {Object<string, object>} recipe Its parts, as `assemble` (geometry/builder/assemble.js) takes them, about the middle of its length on the
 *   road, facing +z. How long it is, where its wheels and seats are and how wide a shade it throws follow from the joints of its parts.
 * @property {string | Array<[number, number, number]>} paint Which paints it comes in: a name of {@link VEHICLE_PAINTS}, or rows like those there.
 * @property {StreetKind} [street] How it drives among the others of a town; one without it is seen only where somebody puts it.
 */

/**
 * How a kind of vehicle drives in a street.
 * @typedef {object} StreetKind
 * @property {number} length Metres it takes up; `width` as broad as it is.
 * @property {number} width Metres.
 * @property {number} gains How fast it gains pace, metres a second each second; `brakes` how fast it loses it for comfort.
 * @property {number} brakes See `gains`.
 * @property {number} pace The most it goes, metres a second.
 * @property {number} often How often it is met, beside the others.
 * @property {boolean} [slender] It rides at the edge of a lane and is overtaken.
 * @property {boolean} [parks] It is left standing in the bays along a street.
 */

/** The engine's own kinds of vehicle ({@link VehicleKind}), by name. */
export const VEHICLE_KINDS = Object.freeze({
  ...CARS,
  ...LARGE_VEHICLES,
  bicycle: {
    title: 'Bicycle',
    recipe: {
      chassis: { part: chassis, long: 1.76, wide: 0.1, axles: [0.345, 1.405], tracks: 0, radius: 0.345 },
      wheels: { part: spokedWheel, on: 'chassis.wheels' },
      frame: { part: cycleFrame, on: 'chassis.inside' },
    },
    paint: 'bicycle',
    street: { length: 1.8, width: 0.6, gains: 0.9, brakes: 2, pace: 5.2, often: 2.4, slender: true },
  },
});

/**
 * One kind of vehicle by its name: the world's own, or the engine's. A row is handed back as it is.
 *
 * @param {string | VehicleKind} kind Its name, or its row.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list, where a page has more than one world.
 * @returns {VehicleKind} Its row.
 */
export const vehicleKind = (kind, list) => (typeof kind === 'string' ? kindOf('vehicle', kind, { builtIn: VEHICLE_KINDS, list }) : kind);

/**
 * Every kind of vehicle a fleet can draw, the engine's and the world's own.
 *
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list, where a page has more than one world.
 * @returns {Object<string, VehicleKind>} Rows by name. Carts and wagons, which wear no paint of today, are not among them.
 */
export const vehicleKinds = list =>
  Object.fromEntries(Object.entries(kindsOf('vehicle', { builtIn: VEHICLE_KINDS, list })).filter(([, { paint }]) => paint));

/**
 * The kinds that drive about a town at will, as `createStreetTraffic` (motion/towns/street-traffic.js) takes them.
 *
 * @param {import('../../runtime/kinds/kinds.js').KindList} [list] The world's own list, where a page has more than one world.
 * @returns {Array<StreetKind & { name: string }>} Each with its name.
 */
export const drivenKinds = list =>
  Object.entries(vehicleKinds(list)).flatMap(([name, { street }]) => (street ? [{ name, ...street }] : []));

/**
 * Paints by what comes in them: `[colour, how often, how metallic]`, the usual colours of a street in about their usual shares. How
 * metallic is -1 for a vehicle whose panes are lit from inside by night.
 */
export const VEHICLE_PAINTS = Object.freeze({
  car: [
    [0xe4e5e3, 25, 0], // white
    [0x101113, 20, 0.25], // black
    [0x55595d, 15, 0.75], // dark grey
    [0x8b9094, 8, 0.85], // silver
    [0x83888a, 7, 0], // plain grey
    [0x1c3458, 7, 0.55], // dark blue
    [0x2f5f8f, 4, 0.4], // blue
    [0x7e1216, 5, 0.3], // red
    [0xa8231c, 2, 0],
    [0x2c3b30, 2, 0.45], // green
    [0x6d7767, 1.5, 0.2],
    [0xa79a80, 2, 0.6], // sand
    [0x5a3a26, 1, 0.5], // brown
    [0xc06a1a, 0.7, 0.3], // orange
    [0x7fa3ad, 1, 0.2], // pale blue
  ],
  taxi: [[0xf0a202, 1, 0]],
  van: [
    [0xe2e3e0, 9, 0],
    [0x8b9094, 1.4, 0.7],
    [0x23415f, 1, 0.1],
    [0x2c2e31, 1, 0.4],
    [0x8a2b22, 0.5, 0],
    [0xc39a2a, 0.4, 0],
  ],
  lorry: [
    [0xdcddda, 4, 0],
    [0x2a4e6e, 1.4, 0],
    [0x7c2a22, 1, 0],
    [0x3c5340, 1, 0],
  ],
  bicycle: [
    [0x1b1d1f, 3, 0],
    [0x8a2a22, 1, 0],
    [0x2d4f63, 1, 0],
    [0xb9b6ab, 1, 0.3],
    [0x3e5a43, 1, 0],
  ],
  bus: [
    [0xa5281f, 2, -1],
    [0x27567c, 2, -1],
    [0xd9d5c8, 1, -1],
  ],
});

/** A tram as its cars from the front: each a kind, metres of its front behind the tram's, and whether it is turned about. */
export const TRAM = Object.freeze({
  length: 26.3,
  cars: Object.freeze([
    Object.freeze({ name: 'tramEnd', at: 0, long: 9.4, turned: false }),
    Object.freeze({ name: 'tramMiddle', at: 9.55, long: 7.2, turned: false }),
    Object.freeze({ name: 'tramEnd', at: 16.9, long: 9.4, turned: true }),
  ]),
});
