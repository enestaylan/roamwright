/**
 * A whole ship that lies in one place on an open sea: she rolls, pitches and heaves with it, what hangs in her swings, and she carries whoever walks
 * her deck. The sea may change under her: write to `sea` and she follows.
 *
 * ```js
 * import { shipStops, createShipAtSea } from 'roamwright/motion/ships/ship-at-sea.js';
 *
 * const spec = { L: 12, beam: 3, draught: 1.6, masts: [{ z: -2 }] };
 * const ship = { group: null, deckAt: () => 1.4, half: z => 3 * Math.sqrt(Math.max(0, 1 - (z / 12) ** 2)) }; // what the ship kit's buildShip gives
 * const lies = createShipAtSea(ship, { spec, x: 40, z: 10, sea: { open: 0.4 } });
 * lies.sea.open = 1.4; // a storm
 * console.log(lies.deckHeight(41, 12, 3.5)); // metres, 3.5 s on the clock
 * console.log(lies.deckHeight(90, 12, 3.5)); // null: beside her
 * console.log(shipStops(ship, { spec, x: 40, z: 10 }).length); // her rails and masts
 * ```
 *
 * @level part
 * @need a ship becalmed or hove to, that one walks aboard of while she moves
 * @module
 */
import { hullDimensions, hullPeriods } from './hull-hydrostatics.js';
import { solveHullMotion, vesselDeckHeight } from './vessel-motion.js';

const RAILS = { every: 0.8, thick: 0.45, in: 0.93, off: 0.3 }, // metres, and a share of her half breadth
  LEDGE = [0.6, 0.4]; // how far past her side and her ends one still stands on her

/**
 * Has her lie there.
 *
 * @param {{ group: import('three').Object3D, deckAt: (x: number, z: number) => number, half: (z: number) => number,
 *   hanging?: { update: Function } }} ship As `buildShip` gives her, her bow to -z.
 * @param {object} options Metres.
 * @param {object} options.spec Her specification: the row of numbers she is built from.
 * @param {number} [options.x=0]
 * @param {number} [options.z=0]
 * @param {number} [options.level=0] The height of the water.
 * @param {object} [options.sea] As `solveHullMotion` takes it: `open`, `gust`, `sailing`, `wind`, and the most she may roll, pitch and heave.
 * @param {number} [options.yaws=0.4] How much of her yawing is let be seen.
 * @returns {{ sea: object, motion: object, update: (time: number) => void, deckHeight: (x: number, z: number, time: number) => number | null }}
 *   `update` sets her where she is at a time of the clock; `deckHeight`, of her deck then, null beside her.
 */
export function createShipAtSea(ship, { spec, x = 0, z = 0, level = 0, sea = {}, yaws = 0.4 }) {
  const hull = hullPeriods(hullDimensions(spec)),
    motion = { roll: 0, pitch: 0, heave: 0, surge: 0, yaw: 0 },
    sample = (time, out) => solveHullMotion(x, z, time, 0, hull, sea, out);
  let solved = NaN; // her deck is asked for many times a frame
  return {
    sea,
    motion,
    update(time) {
      sample((solved = time), motion);
      ship.group.position.set(x, level + motion.heave, z);
      ship.group.rotation.set(motion.pitch, motion.yaw * yaws, motion.roll, 'YXZ');
      ship.hanging?.update(time, motion, sample, sea.wind, 0, hull.rollFreq);
    },
    deckHeight(atX, atZ, time) {
      const [dx, dz] = [atX - x, atZ - z];
      if (Math.abs(dz) >= spec.L + LEDGE[1] || Math.abs(dx) >= ship.half(dz) + LEDGE[0]) return null;
      if (solved !== time) sample((solved = time), motion);
      return level + vesselDeckHeight(ship.deckAt(dx, dz), dx, dz, motion);
    },
  };
}

/**
 * What nobody walks through on her deck: her rails, as a string of round posts, and her masts.
 *
 * @param {{ half: (z: number) => number }} ship
 * @param {object} options
 * @param {object} options.spec Her specification.
 * @param {number} [options.x=0]
 * @param {number} [options.z=0]
 * @param {number} [options.mast=0.52] The radius kept clear about a mast.
 * @returns {{ x: number, z: number, r: number }[]}
 */
export function shipStops(ship, { spec, x = 0, z = 0, mast = 0.52 }) {
  const stops = (spec.masts ?? []).map(each => ({ x, z: z + each.z, r: mast }));
  for (let along = -spec.L + 0.5; along < spec.L; along += RAILS.every)
    for (const side of [-1, 1]) stops.push({ x: x + side * (ship.half(along) * RAILS.in + RAILS.off), z: z + along, r: RAILS.thick });
  return stops;
}
