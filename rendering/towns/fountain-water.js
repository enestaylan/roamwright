/**
 * The water of a fountain of bowls: still in its basin and in each bowl, and let down between them in round sheets that foam where they land. It
 * takes the joints of the engine's stonework as they are (`gardenBasin`, `fountainTiers`).
 *
 * @level part
 * @need the water of a fountain, still in its bowls and falling between them
 * @module
 */
import { Vector3 } from 'three';
import { addStillPool } from '../water/still-pool.js';
import { createFallingWaterSheets } from '../water/falling-water.js';

const CLOSE = 0.02; // metres the basin's water goes in under its kerb

/**
 * Where the sheets of a fountain fall, and the foam they raise.
 *
 * @param {Array<{ y: number, lip: number, over: number }>} waters The basin's water and each bowl's, from the lowest: the height of its face, the breadth
 *   of the rim it runs over and how high that is over the face.
 * @returns {{ cylinders: object[], rings: object[] }} As `createFallingWaterSheets` takes them.
 */
export function fountainFalls(waters) {
  const cylinders = [],
    rings = [];
  for (let i = 1; i < waters.length; i++) {
    const { y, lip, over } = waters[i],
      foot = waters[i - 1].y,
      height = y + over - foot,
      topRadius = lip / 2 + 0.01,
      bottomRadius = topRadius + height * 0.11, // it leaves the rim with a little speed
      segments = Math.max(24, Math.round(lip * 16));
    cylinders.push({ topRadius, bottomRadius, height, y: foot + height / 2, segments });
    rings.push({ innerRadius: bottomRadius * 0.86, outerRadius: bottomRadius * 1.06 + 0.24, y: foot + 0.02, segments });
  }
  return { cylinders, rings };
}

/**
 * Lays the water of a fountain and lets it fall.
 *
 * @example
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { fountainTiers, gardenBasin } from 'roamwright/geometry/towns/terrace-parts.js';
 * import { createFountainWater } from 'roamwright/rendering/towns/fountain-water.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() }),
 *   into = houses.site(houses.kitNew(), { seed: 3 });
 * const { water } = gardenBasin(into, { wide: 6 }),
 *   { bowls } = fountainTiers(into);
 * const fountain = createFountainWater(scene, { basin: water, bowls }); // `material`: the world's own water
 * // each frame
 * fountain.setTime(seconds);
 *
 * @param {import('three').Object3D} parent What the meshes join.
 * @param {object} options
 * @param {import('../../geometry/builder/assemble.js').Joint} options.basin The basin's `water`.
 * @param {import('../../geometry/builder/assemble.js').Joint[]} options.bowls The `bowls`, from the lowest.
 * @param {{ x: number, y?: number, z: number }} [options.origin={ x: 0, y: 0, z: 0 }] Where the frame of those joints stands, metres.
 * @param {import('three').Material | null} [options.material=null] The still water's; a plain dark one if not said.
 * @param {number} [options.renderOrder=5] The still water's order; the falling water is drawn after it.
 * @returns {{ pools: import('three').Mesh[], setTime: (seconds: number) => void, dispose: () => void }}
 */
export function createFountainWater(parent, { basin, bowls, origin = { x: 0, y: 0, z: 0 }, material = null, renderOrder = 5 }) {
  const at = new Vector3().setFromMatrixPosition(basin.at),
    foot = { x: origin.x + at.x, y: origin.y ?? 0, z: origin.z + at.z },
    waters = [basin, ...bowls].map(({ at: frame, wide, lip = wide, over = 0 }) => ({ y: frame.elements[13], wide, lip, over })),
    pools = waters.map(({ y, wide }, i) =>
      addStillPool(parent, {
        ...{ origin: foot, y: foot.y + y, radius: wide / 2 + (i ? 0 : CLOSE), segments: 40 },
        ...{ material, renderOrder },
      }),
    ),
    falls = createFallingWaterSheets(parent, { origin: foot, ...fountainFalls(waters), renderOrder: renderOrder + 2 });
  return {
    pools,
    setTime: falls.setTime,
    dispose() {
      falls.dispose();
      for (const pool of pools) {
        pool.removeFromParent();
        pool.geometry.dispose();
        if (!material) pool.material.dispose();
      }
    },
  };
}
