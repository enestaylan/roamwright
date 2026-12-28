/**
 * A vehicle that turns on its stand before a camera, to be filmed for screens (`rendering/light/screen-cast.js`).
 *
 * ```js
 * import { vehicleForms } from 'roamwright/geometry/vehicles/vehicle-jobs.js';
 * import { createScreenCast } from 'roamwright/rendering/light/screen-cast.js';
 * import { screenVehicle } from 'roamwright/rendering/vehicles/screen-vehicle.js';
 *
 * // here on the page; a town that has made its vehicles on workers (`orderVehicles`) gives the same `forms`
 * const forms = { saloon: vehicleForms('saloon'), van: vehicleForms('van') };
 * const cast = createScreenCast({
 *   things: [screenVehicle('saloon', { uniforms, forms }), screenVehicle('van', { uniforms, forms, paint: 0x2060a0, turns: -0.2 })],
 * });
 * onFrame(seconds => cast.update(renderer, seconds));
 * ```
 *
 * @level place
 * @need a car for an advertisement on a screen
 * @module
 */
import * as THREE from 'three';
import { createVehicleFleet } from './vehicle-fleet.js';

/**
 * @param {string} kind Its kind (`geometry/vehicles/vehicle-kinds.js`).
 * @param {object} o
 * @param {object} o.uniforms What the town's windows share, as `createVehicleFleet` takes it.
 * @param {Record<string, object[]>} o.forms What it is drawn with, made ahead on workers (`orderVehicles`).
 * @param {number} [o.paint=0xa01822] Its colour.
 * @param {number} [o.turns=0.35] Radians a second it turns.
 * @returns {import('../light/screen-cast.js').ScreenTake}
 */
export function screenVehicle(kind, { uniforms, forms, paint = 0xa01822, turns = 0.35 }) {
  const group = new THREE.Group(),
    camera = new THREE.PerspectiveCamera(),
    fleet = createVehicleFleet({ group, uniforms, kinds: { [kind]: true }, forms: { [kind]: forms[kind] }, seated: null, capacity: 1 }),
    { length } = fleet.shapeOf(kind),
    away = length * 3.4;
  const { r, g, b } = new THREE.Color(paint),
    look = { r, g, b, metal: 1, roll: 0, steer: 0, lights: 1, signals: 0, led: false };
  camera.position.set(0, 1.4, away * 0.4);
  camera.updateMatrixWorld();
  return {
    ...{ object: group, from: [0, 1.7, away], at: [0, length * 0.42, 0], high: length * 1.02 },
    update(seconds) {
      fleet.begin(camera);
      fleet.put(kind, 0, 0, 0, seconds * turns, 0, look);
      fleet.end();
    },
  };
}
