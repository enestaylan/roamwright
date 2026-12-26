/**
 * The falls of a world's rivers, from their lines: the falling water, its wet rock and mist ({@link rendering/water/falling-water}), and
 * the boulders beside it, all the falls that run by one clock in one set of materials.
 *
 * @level place
 * @need a waterfall
 * @module
 */

import { createFallMaterials, createWaterfalls } from './falling-water.js';
import { meshStreamBanks } from './stream-banks.js';

// A river told by its water's `surface` along its line, as a ribbon is, with its levels point by point; and each river's falls
// broken otherwise than the next one's.
const leveled = (river, at) => ({
  ...river,
  levels: river.levels ?? river.points.map((_, k) => river.surface(k / (river.points.length - 1))),
  seed: river.seed ?? 31 * (at + 1),
});

/**
 * Makes what puts the falls of rivers into a scene.
 * @param {object} options
 * @param {(x: number, z: number, channel: number) => number} [options.noise] - The world's seeded value noise, 0 to 1.
 * @param {{ geometry: import('three').BufferGeometry, material: () => import('three').Material }} options.stone - The model of a
 *   boulder and what gives its material, one that takes its instances' colours.
 * @param {{ wet: number[], dry: number[], driftwood: number[] }} options.colours - Linear RGB of the rock.
 * @param {number} [options.layer=0] - The layer they are on: one a mirror leaves out spares it them.
 * @returns {(parent: import('three').Object3D, falling: {
 *   rivers: { points: ArrayLike<number>[], levels: ArrayLike<number>, width: number, seed?: number }[],
 *   ground: (x: number, z: number) => number, clock: { value: number },
 *   shape?: Partial<typeof import('../../geometry/land/waterfall.js').WATERFALL_SHAPE> }) => import('../../geometry/land/waterfall.js').FallReach[][]}
 *   Puts the falls of rivers that are seen together into `parent`, one mesh of each kind for them all, and returns the reaches where
 *   each river falls, for its ribbon to give way there: `rivers` as {@link rendering/water/falling-water!createWaterfalls} takes them
 *   (a river may give its water's `surface` at a share of its line, 0 to 1, in place of `levels`, and need give no `seed`),
 *   `ground` the rock's height at a place, `clock` the uniform with the water's time, and `shape` changes to the shape of the falls.
 * @example
 * ```js
 * import * as THREE from 'three';
 *
 * const ground = (x, z) => 30 - Math.min(30, Math.max(0, x) * 2);
 * const points = Array.from({ length: 40 }, (_, i) => [-60 + i * 4, 0]);
 * const levels = points.map(([x, z]) => ground(x, z) + 0.3);
 * const addFalls = createRiverFalls({
 *   stone: { geometry: new THREE.DodecahedronGeometry(), material: () => new THREE.MeshStandardMaterial() },
 *   colours: { wet: [0.2, 0.18, 0.15], dry: [0.4, 0.36, 0.3], driftwood: [0.4, 0.4, 0.36] },
 * });
 * const [falls] = addFalls(new THREE.Group(), { rivers: [{ points, levels, width: 8 }], ground, clock: { value: 0 } });
 * console.log(falls.length); // 1
 * ```
 */
export function createRiverFalls({ noise, stone, colours, layer }) {
  const ofClocks = new WeakMap(); // the materials of each clock
  return (parent, { rivers, ground, clock, shape }) => {
    if (!ofClocks.has(clock)) ofClocks.set(clock, createFallMaterials({ time: clock }));
    const { reaches, stones } = createWaterfalls({
      parent,
      rivers: rivers.map(leveled),
      ground,
      shape,
      noise,
      layer,
      materials: ofClocks.get(clock),
    });
    if (stones.length)
      meshStreamBanks({
        plans: [{ stones, logs: [] }],
        parent,
        colours,
        shadows: false, // they stand in the wet dark beside the water, where one is not told from the next
        layer,
        stone: { geometry: stone.geometry, material: stone.material() },
      });
    return reaches;
  };
}
