/**
 * The recipe of a car, a van, a bus or a car of a tram from its row of numbers: the parts such a vehicle always has, in the order they are
 * written, each told its own of the numbers. What a kind has none of is left out. Worker-safe.
 * `vehicle-cars.js` has such rows.
 *
 * @level whole
 * @module
 */

import { bodywork, cargoBox } from './vehicle-bodywork.js';
import { lampInsides, lineSign, mirrors, plates, trimmings } from './vehicle-fittings.js';
import { busRoom, carSeats, doorCards } from './vehicle-inside.js';
import { upperDeck } from './upper-deck.js';
import { roadWheel } from './vehicle-running.js';

const TRIM = Object.keys(trimmings.takes);

/**
 * The numbers of a vehicle with a body.
 * @typedef {object} MotorNumbers
 * @property {import('./vehicle-body.js').BodyForm} form Its body.
 * @property {import('./vehicle-body.js').CabinForm} [cabin] The cabin on it; without one the body is a box with the windows in its own skin.
 * @property {object} drawn What is cut into its skin: for a car the numbers `carDrawing` reads (`vehicle-drawings.js`), for a box those of
 *   `vehicle-box-drawings.js`; with its lamps' inner parts (`vehicle-lamps.js`), what {@link geometry/vehicles/vehicle-fittings!trimmings
 *   trimmings} takes, `plate`, the heights of its plates, and `line`, the height, breadth and tallness of the sign that tells a bus's line.
 * @property {number} tread The width of a tyre, metres.
 * @property {import('./vehicle-wheel.js').RimForm} [rim] The rims of its wheels.
 * @property {object} [body] What else its {@link geometry/vehicles/vehicle-bodywork!bodywork bodywork} is told: `track`, `hidden`, `twin`, `ahead`.
 * @property {object} [box] What stands behind it, a {@link geometry/vehicles/vehicle-bodywork!cargoBox cargoBox}, and `boxWheels` what the wheels
 *   under that are told.
 * @property {object} [boxWheels] See `box`.
 * @property {object} [mirrors] Its {@link geometry/vehicles/vehicle-fittings!mirrors mirrors}; none if not said.
 * @property {object} [seats] Its {@link geometry/vehicles/vehicle-inside!carSeats carSeats}, or `room`, its
 *   {@link geometry/vehicles/vehicle-inside!busRoom busRoom}.
 * @property {object} [room] See `seats`.
 * @property {object} [upper] Its {@link geometry/vehicles/upper-deck!upperDeck upperDeck}; none if not said.
 */

/**
 * Writes the recipe of a vehicle with a body.
 *
 * @param {MotorNumbers} numbers Its numbers.
 * @returns {Object<string, object>} The recipe, as `buildVehicle` and `assemble` take it.
 */
export function motorRecipe({ form, cabin, drawn, tread, rim, body, box, boxWheels, mirrors: mirror, seats, room, upper }) {
  const wheel = { part: roadWheel, tread, rim },
    trim = Object.fromEntries(TRIM.filter(name => drawn[name] !== undefined).map(name => [name, drawn[name]])),
    [high, wide, tall] = drawn.line ?? [],
    parts = {
      body: { part: bodywork, form, cabin, drawn, ...body },
      box: box && { part: cargoBox, on: 'body.front', ...box },
      wheels: { ...wheel, on: 'body.wheels' },
      boxWheels: boxWheels && { ...wheel, on: 'box.wheels', ...boxWheels },
      mirrors: mirror && { part: mirrors, on: 'body.skin', ...mirror },
      plates: drawn.plate && { part: plates, on: 'body.skin', hired: !!drawn.roofSign, ...drawn.plate },
      trim: { part: trimmings, on: 'body.skin', ...trim },
      sign: drawn.line && { part: lineSign, on: 'body.skin', high, wide, tall },
      lamps: drawn.beams && { part: lampInsides, on: 'body.skin' },
      seats: seats && { part: carSeats, on: 'body.inside', ...seats },
      doors: cabin && { part: doorCards, on: 'body.skin' },
      room: room && { part: busRoom, on: 'body.inside', ...room },
      upper: upper && { part: upperDeck, on: 'body.inside', ...upper },
    };
  return Object.fromEntries(Object.entries(parts).filter(([, row]) => row));
}
