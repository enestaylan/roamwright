/**
 * What moves on the water by itself: ships that go by far off, one after another and over again, and a thing adrift that comes and goes about its
 * place. Each is worked out from the time alone, so that a film may begin anywhere in it.
 *
 * ```js
 * import { Object3D } from 'three';
 * import { createAdrift, createShipsPassing } from 'roamwright/motion/ships/afloat.js';
 * import { hullDimensions, hullPeriods } from 'roamwright/motion/ships/hull-hydrostatics.js';
 *
 * const ships = [new Object3D(), new Object3D()],
 *   spec = { L: 12, beam: 3, draught: 1.6 }; // half her length and half her breadth
 * const sail = createShipsPassing(ships, { from: [-900, 400], to: [900, 400], speed: 4, hull: hullPeriods(hullDimensions(spec)) });
 * const float = createAdrift({ x: 3, z: -8, wander: [0.4, 0.9] });
 * sail(12.5); // seconds: every ship is where she is then
 * float(12.5, ships[1].position);
 * ```
 *
 * @level part
 * @need ships sailing past in the distance, or something adrift on the water
 * @module
 */
import { solveHullMotion } from './vessel-motion.js';

/**
 * Ships that sail past in line and begin again when the last of the way is behind them.
 *
 * @param {import('three').Object3D[]} ships Their bows to -z. Their `position` and `rotation` are written.
 * @param {object} options Metres and seconds.
 * @param {[number, number]} options.from Where the way of the first begins, x and z.
 * @param {[number, number]} options.to Where it ends, out of sight.
 * @param {number} [options.speed=3.5] Metres a second.
 * @param {object} options.hull Her hull, as `hullPeriods` works it out (motion/ships/hull-hydrostatics.js).
 * @param {number} [options.level=0] The height of the water.
 * @param {number} [options.apart=400] From one ship to the next along the way.
 * @param {number} [options.aside=0] And how far each lies to the right of the one ahead of her.
 * @param {number} [options.ahead=0] How far the first has come at 0 s.
 * @param {number} [options.open=0.45] How open the sea is, as `solveHullMotion` takes it.
 * @returns {(time: number) => void}
 */
export function createShipsPassing(
  ships,
  { from: [x0, z0], to: [x1, z1], speed = 3.5, hull, level = 0, apart = 400, aside = 0, ahead = 0, open = 0.45 },
) {
  const long = Math.hypot(x1 - x0, z1 - z0),
    [ux, uz] = [(x1 - x0) / long, (z1 - z0) / long],
    heading = Math.atan2(-ux, -uz),
    sea = { open, sailing: true, speed, phaseOffset: 0 },
    motion = {};
  return time => {
    ships.forEach((ship, i) => {
      const gone = (((ahead + i * apart + time * speed) % long) + long) % long,
        x = x0 + ux * gone - uz * aside * i,
        z = z0 + uz * gone + ux * aside * i;
      sea.phaseOffset = i * 2.1;
      solveHullMotion(x, z, time, heading, hull, sea, motion);
      ship.position.set(x, level + motion.heave, z);
      ship.rotation.set(motion.pitch, heading + motion.yaw, motion.roll, 'YXZ');
    });
  };
}

/**
 * A thing adrift: it comes and goes about its place in long slow turns, and lifts a little with the water.
 *
 * @param {object} [options] Metres.
 * @param {number} [options.x=0]
 * @param {number} [options.y=0]
 * @param {number} [options.z=0]
 * @param {[number, number]} [options.wander=[0.4, 0.8]] How far it goes to either side, along x and along z.
 * @param {number} [options.lift=0.04] And up and down.
 * @param {number} [options.slow=1] How much slower it all is, times.
 * @returns {(time: number, out: { set: (x: number, y: number, z: number) => unknown }) => void} Writes where it is into `out`, a `Vector3`.
 */
export function createAdrift({ x = 0, y = 0, z = 0, wander: [across, along] = [0.4, 0.8], lift = 0.04, slow = 1 } = {}) {
  return (time, out) => {
    const at = time / slow;
    out.set(x + across * Math.cos(at * 0.29), y + lift * Math.sin(at * 1.86), z + along * Math.sin(at * 0.31));
  };
}
