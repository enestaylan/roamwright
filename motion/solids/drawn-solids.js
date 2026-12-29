/**
 * Great buildings that stop who flies with the very faces they are drawn of, and carry who comes down on them: a hall with its domes and its porch, a tower, a town's wall, a landing stage. Their
 * arches, gates and porches stay open. For the many houses of a town a few plain shapes each are the lighter way ({@link motion/solids/house-solids!addHouses | addHouses}).
 *
 * ```js
 * const spaces = createSpaces({ id: 'harbour', flyable: true, ground: () => 0 }),
 *   roof = new Float32Array([0, 6, 0, 0, 6, 9, 9, 6, 0]); // three corners to a face
 * const takeAway = addDrawn(spaces, [{ position: roof }]);
 * spaces.overhead.ground(2, 2, 50); // 6: one stands on it
 * ```
 *
 * @level world
 * @need halls, towers and walls that nobody flies through and that one can land on
 * @module
 */
import { bakeSolidShell, createSolidShell } from './solid-shell.js';

const SMALL = 0.12; // metres: the sheets of a little dome count, the nails in a door do not

/**
 * Stands them in a `createSpaces` registry, all as one.
 *
 * @param {object} spaces The registry; `createPlayer` reads it.
 * @param {{ position: ArrayLike<number>, index?: ArrayLike<number> }[]} meshes Their faces in the world, as `facesSince` (geometry/builder/faces-since.js) or `facesInWorld`
 *   (rendering/towns/standing-solids.js) gives them. What lies far apart is better told in calls of its own.
 * @param {object} [options] More for `bakeSolidShell`.
 * @param {number} [options.small=0.12] A face shorter than this every way stops nobody, metres.
 * @returns {() => void} Takes them away again.
 */
export function addDrawn(spaces, meshes, { small = SMALL, ...options } = {}) {
  const baked = bakeSolidShell({ meshes, small, ...options });
  if (!baked) return () => {};
  const shell = createSolidShell(baked),
    undo = [spaces.solids.add({ ...shell, flightOnly: true }), spaces.addOverhead({ ground: shell.topAt })];
  return () => undo.forEach(away => away());
}
