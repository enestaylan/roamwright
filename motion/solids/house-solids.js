/**
 * Houses that hold whoever goes about among them, from their footprints alone: a flyer is stopped at their walls and set on their
 * roofs, and a walker walks round them, or over the roof they came down on.
 *
 * ```js
 * const spaces = createSpaces({ id: 'valley' });
 * const takeAway = addHouses(spaces, [{ points: [[0, 0], [8, 0], [8, 6], [0, 6]], y0: 0, y1: 7 }]);
 * ```
 *
 * @level world
 * @need houses that nobody walks or flies through
 * @module
 */
import { solidPrism } from './solid-field.js';

const STEP_UP = 0.3; // metres over the feet at which a walker feels a wall, so that a doorstep is none

// Walls that are there only while `stands` says so.
function standingWhile(house) {
  const solid = solidPrism(house),
    { stands } = house;
  return {
    ...solid,
    distance: (x, y, z) => (stands() ? solid.distance(x, y, z) : Infinity),
    shutIn: (x, y, z) => (stands() ? solid.shutIn(x, y, z) : -Infinity),
  };
}

/**
 * Stands houses in a `createSpaces` registry.
 *
 * @param {object} spaces The registry; `createPlayer` reads it.
 * @param {{ points: number[][], y0: number, y1: number, stands?: () => boolean }[]} houses Each one's outline as `[x, z]` points and the heights of its foot and roof,
 *   metres; `stands` says whether it is there now, for a gate that opens.
 * @param {object} [options]
 * @param {number} [options.room=0.4] Metres a walker keeps off a wall.
 * @returns {() => void} Takes them all away again.
 */
export function addHouses(spaces, houses, { room = 0.4 } = {}) {
  const solids = houses.map(house => ({ ...(house.stands ? standingWhile(house) : solidPrism(house)), roof: house.y1, flightOnly: true }));
  const undo = solids.map(solid => spaces.solids.add(solid));
  const isNear = ({ bounds }, x, z) => Math.hypot(x - bounds.x, z - bounds.z) < bounds.r + room;
  undo.push(
    spaces.addOverhead({
      ground: (x, z, limit) => {
        let top = -Infinity;
        for (const solid of solids)
          if (solid.roof <= limit && solid.roof > top && isNear(solid, x, z) && solid.distance(x, solid.roof - 0.01, z) <= 0)
            top = solid.roof;
        return top;
      },
      // a step that leads nearer a wall than their own width; one who is that near already may always walk away
      wall: (x, z, toX, toZ, feet) =>
        solids.some(solid => {
          if (feet + STEP_UP >= solid.roof || !isNear(solid, toX, toZ)) return false;
          const after = solid.distance(toX, feet + STEP_UP, toZ);
          return after < room && after < solid.distance(x, feet + STEP_UP, z);
        }),
    }),
  );
  return () => undo.forEach(away => away());
}
