/**
 * What a whirlwind carries up: rings of things thrown together (`stickShower`, a heap of planks, fallen leaves), rising one after another through a
 * column of dust, turning as they go and starting again at its foot. They may be of two shapes, the second taking over partway up: a load that is
 * stripped as it rises.
 *
 * ```js
 * import { MeshLambertMaterial } from 'three';
 * import { mulberry32 } from 'roamwright';
 * import { stickShower } from 'roamwright/geometry/props/stick-shower.js';
 * import { createRisingCoils } from 'roamwright/rendering/effects/rising-coils.js';
 *
 * const planks = stickShower(mulberry32(3), { colour: () => [0.3, 0.2, 0.1], size: [14, 6, 14] });
 * const coils = createRisingCoils({ parent: scene, shapes: [planks], material: new MeshLambertMaterial({ vertexColors: true }), high: 60 });
 * coils.update(12.5, 1); // each frame: the second, and how much of the column has filled
 * ```
 *
 * @level part
 * @need wreckage, leaves or bones that a whirlwind carries up
 * @module
 */
import * as THREE from 'three';

/**
 * Hangs the rings under `parent`, which stands where the column's foot is.
 *
 * @param {object} options
 * @param {THREE.Object3D} options.parent
 * @param {THREE.BufferGeometry[]} options.shapes One shape, or two; shared by every ring.
 * @param {THREE.Material} options.material
 * @param {number} [options.count=4] How many rings are on their way at once.
 * @param {number} [options.high=94] How high they go before they start again, metres.
 * @param {number} [options.pace=0.21] Shares of that a second.
 * @param {number} [options.turn=1.71] Radians a second each turns about the column.
 * @param {number} [options.tumble=0.5] Radians they tip to and fro.
 * @param {number} [options.stripped=0.44] The share of the way at which the second shape takes over.
 * @param {number[]} [options.size] Each ring's scale, `[x, y, z]`.
 * @param {number} [options.phase=0] What sets one column's turning apart from the next's.
 * @returns {{ rings: THREE.Mesh[][], update: (t: number, filled?: number, bare?: boolean) => void }} `update` places them for the second `t`: `filled`
 *   is the share of the way up to which any are seen, 0 for none, and `bare` shows only the second shape. It allocates nothing.
 */
export function createRisingCoils({
  parent,
  shapes,
  material,
  count = 4,
  high = 94,
  pace = 0.21,
  turn = 1.71,
  tumble = 0.5,
  stripped = 0.44,
  size = [1, 1, 1],
  phase = 0,
}) {
  const rings = Array.from({ length: count }, () =>
    shapes.map(shape => {
      const ring = new THREE.Mesh(shape, material);
      ring.scale.set(...size);
      parent.add(ring);
      return ring;
    }),
  );
  function update(t, filled = 1, bare = false) {
    for (let j = 0; j < count; j++) {
      const share = (((t * pace + j / count) % 1) + 1) % 1,
        drawn = shapes.length > 1 && (bare || share > stripped) ? 1 : 0;
      for (let k = 0; k < shapes.length; k++) {
        const ring = rings[j][k];
        ring.visible = k === drawn && share < filled;
        if (!ring.visible) continue;
        ring.position.y = share * high;
        ring.rotation.set(tumble * Math.sin(t + j), t * turn + j, tumble * 0.66 * Math.cos(t + phase));
      }
    }
  }
  return { rings, update };
}
