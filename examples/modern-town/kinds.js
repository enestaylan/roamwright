/**
 * The town's own kind of vehicle: a carrier on three wheels, put together from the engine's parts. The page and its worker both
 * import this, and nothing else has to know of it: it drives, steers, parks and lights its lamps among the cars, and its wheels turn.
 * @module
 */

import { cargoBox } from '../../geometry/vehicles/vehicle-bodywork.js';
import { lamp, panel } from '../../geometry/vehicles/vehicle-fixtures.js';
import { carSeats } from '../../geometry/vehicles/vehicle-inside.js';
import { plainBody } from '../../geometry/vehicles/vehicle-plain-body.js';
import { chassis, roadWheel } from '../../geometry/vehicles/vehicle-running.js';
import { defineKind } from '../../runtime/kinds/kinds.js';

defineKind('vehicle', 'carrier', {
  title: 'Carrier on three wheels',
  recipe: {
    chassis: { part: chassis, long: 3.3, wide: 1.3, axles: [0.42, 2.62], tracks: [0, 1.28], radius: 0.25, rails: 0.07 },
    wheels: { part: roadWheel, on: 'chassis.wheels', tread: 0.14, rim: { spokes: 6, plain: true } },
    cab: { part: plainBody, on: 'chassis.front', long: 1.45, wide: 1.26, low: 0.3, high: 1.72, nose: 0.34, windows: 1, lamps: false },
    lamps: { part: lamp, on: 'cab.front', up: 0.72, ahead: 0.02, size: 0.17, pair: 0.78 },
    seat: { part: carSeats, on: 'cab.inside', hip: 0.62, front: 1.02, aside: 0, dash: 0.55, dashTop: 0.98 },
    box: { part: cargoBox, on: 'chassis.front', from: 1.5, long: 1.8, wide: 1.36, low: 0.56, high: 1.78 },
    guards: { part: panel, on: 'chassis.wheels', wide: 0.2, long: 0.62, high: 0.05, up: 0.53, stuff: 'trim' },
    tails: { part: lamp, on: 'box.back', up: 0.66, size: 0.11, pair: 1.1, kind: 'rear' },
  },
  paint: [
    [0x2f6f5e, 3, 0], // colour, how often, how metallic
    [0xd8a21c, 2, 0],
    [0xb5432c, 2, 0],
  ],
  street: { length: 3.3, width: 1.4, gains: 1.6, brakes: 2.2, pace: 9.5, often: 3, parks: true },
});
