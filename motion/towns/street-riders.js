/**
 * Who rides the bicycles of a street's traffic: a figure of the crowd on each, moved with it. The crowd's poser gives them the `cycle` pose
 * (`crowd-today-poses.js`).
 *
 * ```js
 * const vehicles = [{ id: 0, kind: { name: 'bicycle' }, speed: 4 }]; // of a street's traffic
 * const riders = createStreetRiders({ vehicles, poseOf: id => ({ x: 0, y: 0, z: 4, yaw: 0 }) }); // `riders.figures` go into the crowd
 * ```
 *
 * @level place
 * @need people on the bicycles of a street
 * @module
 */

import { BICYCLE_AT } from '../../geometry/vehicles/rider-on-bicycle.js';
import { mulberry32 } from '../../math/numbers/random.js';

/**
 * Puts riders on the bicycles.
 *
 * @param {object} options
 * @param {object[]} options.vehicles What drives (`createStreetTraffic`); each whose kind is `bicycle` is given a rider.
 * @param {(id: number) => { x: number, y: number, z: number, yaw: number }} options.poseOf Where a vehicle was drawn last.
 * @param {number} [options.radius=0.34] The wheels' radius, metres.
 * @param {number} [options.seed=0] The same seed gives the same riders.
 * @returns {{ figures: object[], update: () => void }} `figures`: the list for the crowd's `addCrowd`, which puts its own records in their
 *   places; `update` moves them, once a frame after the vehicles were placed.
 */
export function createStreetRiders({ vehicles, poseOf, radius = 0.34, seed = 0 }) {
  const random = mulberry32(seed + 40009),
    ridden = vehicles.filter(({ kind }) => kind.name === 'bicycle'),
    figures = ridden.map(() => ({ ax: 0, az: 0, ground: 0, role: 'cycle', ph: 0, s: 0.98 + random() * 0.04 })),
    turns = BICYCLE_AT.gear / (Math.PI * 2 * radius); // of the cranks, a metre
  return {
    figures,
    update() {
      ridden.forEach(({ id, v, travelled }, i) => {
        const figure = figures[i],
          { x, y, z, yaw } = poseOf(id);
        figure.ax = x;
        figure.az = z;
        figure.ground = y;
        figure.yaw = figure.dir = yaw;
        figure.speed = Math.max(0.01, v);
        figure.travel = travelled * turns * figure.stride;
        figure.steps = 0;
      });
    },
  };
}
