/**
 * Water seen from within, near a shore: thin sheets one over another between the bed and the surface, each fainter and darker than the one above, that
 * follow the bed and close to nothing where it rises out of the water. One draw. For a scene under the surface of a shallow, where the sea's own sheet
 * is seen only from above.
 *
 * ```js
 * import { createWaterVeil } from 'roamwright/rendering/water/water-veil.js';
 *
 * const veil = createWaterVeil({ parent: scene, ground: (x, z) => 0.1 * z - 2, level: 0, area: [-30, -48, 30, -14] });
 * veil.visible = false; // once the lens is out of the water
 * ```
 *
 * @level part
 * @need to stand or swim under the water of a shallow and see it close overhead
 * @module
 */
import * as THREE from 'three';
import { GB } from '../../geometry/builder/builder.js';
import { C } from '../../geometry/builder/primitives.js';
import { sampleSurface } from '../../geometry/shapes/sampled-surface.js';
import { mulberry32 } from '../../math/numbers/random.js';

const CLEAR = 0.03, // metres the lowest lies over the bed
  LEAST = 0.02, // metres of water under which there is none
  UNDER = 0.2; // metres a sheet hides under dry ground

/**
 * Its sheets, from the surface down: what share of the depth each lies at, its sRGB colour, and how high it ripples, metres.
 *
 * @type {Array<[number, number, number]>}
 */
export const VEIL_SHEETS = [
  [0.96, 0x1e666e, 0.03],
  [0.76, 0x154f59, 0.018],
  [0.54, 0x124550, 0.014],
  [0.34, 0x103c47, 0.012],
  [0.16, 0x0e3440, 0.01],
];

/**
 * Builds it.
 *
 * @param {object} options
 * @param {THREE.Object3D} options.parent What it is added to.
 * @param {(x: number, z: number) => number} options.ground The bed's height, metres.
 * @param {number} options.level The water's.
 * @param {number[]} options.area `[x0, z0, x1, z1]`, metres.
 * @param {number} [options.cell=1.4] About how wide one of its squares is, metres.
 * @param {typeof VEIL_SHEETS} [options.sheets]
 * @param {number} [options.opacity=0.27] Of one sheet.
 * @param {number} [options.vary=0.08] How much one place's colour differs from the next.
 * @param {number} [options.seed=1]
 * @returns {THREE.Mesh}
 */
export function createWaterVeil({
  parent,
  ground,
  level,
  area: [x0, z0, x1, z1],
  cell = 1.4,
  sheets = VEIL_SHEETS,
  opacity = 0.27,
  vary = 0.08,
  seed = 1,
}) {
  const builder = new GB(),
    chance = mulberry32(seed),
    columns = Math.max(1, Math.round((x1 - x0) / cell)),
    rows = Math.max(1, Math.round((z1 - z0) / cell));
  for (const [share, color, ripple] of sheets) {
    const place = (u, v) => {
      const x = x0 + u * (x1 - x0),
        z = z0 + v * (z1 - z0),
        bed = ground(x, z),
        depth = level - LEAST - bed,
        up = depth > LEAST ? Math.min(depth, CLEAR + depth * share + ripple * Math.sin(x * 0.6 + z * 0.7 + share * 5)) : -UNDER;
      return [x, bed + up, z];
    };
    sampleSurface(builder, columns, rows, place, () => C(color, vary, chance), { blend: true, flip: true });
  }
  const material = new THREE.MeshBasicMaterial({
    ...{ vertexColors: true, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide },
  });
  const veil = builder.mesh(material, parent, false);
  veil.renderOrder = 2;
  return veil;
}
