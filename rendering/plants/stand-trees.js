/**
 * A stand of trees set down one by one where a place wants them: about a clearing, along a road, on a hill. Near the eye each is the whole tree,
 * further off its lighter forms, so that a wood of hundreds costs what a grove does.
 *
 * ```js
 * import { standTrees } from 'roamwright/rendering/plants/stand-trees.js';
 *
 * const placements = [[0, 0, 0, 1, 0], [6, 0, 2, 1.2, 1.4], [-5, 0, 4, 0.8, 3, 0.7]];
 * standTrees(worldGroup, { near: geometry, far: geometry }, placements, { material });
 * ```
 *
 * @level place
 * @need trees set down one by one, near and far
 * @module
 */
import { instanceArrays, placeInstances, putInstance } from '../../geometry/builder/instances.js';
import { partsGeometry } from '../../geometry/plants/foliage.js';
import { TRS } from '../../geometry/builder/primitives.js';
import { standTreeCells } from './plant-cells.js';

const SINK = 0.25, // metres a tree's foot is set into the ground, so that no root shows air on a slope
  TALL = 1.8, // metres: what is as high stands between a lens and its subject
  geometryOf = form => (form.isBufferGeometry ? form : partsGeometry(form));

/**
 * Stands them in `group`.
 *
 * @param {import('three').Object3D} group
 * @param {{ near: object, far: object, distant?: object } | object[] | object} tree - A tree in its forms, each a
 *   geometry or the parts of one (`shapeParts`, geometry/plants/foliage.js); or a list of trees, which are dealt
 *   out among the placements so that no wood is one tree over and over; or one form alone, drawn as one instanced mesh.
 * @param {number[][]} placements - Each `[x, y, z, scale, yaw, shade]`: `shade`, 1 as grown, darkens that one tree.
 * @param {object} options
 * @param {import('three').Material} options.material - What they are drawn with.
 * @param {number} [options.share=1] - The stand's share of its wood, where several stand among one another.
 * @param {import('three').Object3D} [options.updatedWith=group] - The group `updatePackedWoods` is called for each frame, where `group` is a part
 *   of it that is shown and hidden by itself.
 * @param {(trees: { geometry: object, matrices: Float32Array, count: number }) => void} [options.sight] - Told of trees that a camera's line of
 *   sight must clear.
 * @returns {import('three').InstancedMesh | null} The mesh, for one form alone.
 */
export function standTrees(group, tree, placements, { material, share = 1, updatedWith = group, sight = () => {} }) {
  if (!placements.length) return null;
  if (Array.isArray(tree)) {
    tree.forEach((one, k) => {
      const own = placements.filter((_, i) => i % tree.length === k);
      standTrees(group, one, own, { material, sight, updatedWith, share: share / tree.length });
    });
    return null;
  }
  const put = write =>
    placements.forEach(([x, y, z, scale, yaw, shade = 1], i) => write(TRS(x, y - SINK, z, scale, scale, scale, yaw), shade, i));
  if (!tree.near)
    return placeInstances({
      geometry: geometryOf(tree),
      material,
      capacity: placements.length,
      parent: group,
      place: (add, tint) => put((matrix, shade) => add(matrix, tint.setRGB(shade, shade, shade))),
    });
  const arrays = instanceArrays(placements.length),
    forms = [tree.near, tree.far, tree.distant].filter(Boolean).map(geometryOf),
    [geometry] = forms;
  put((matrix, shade, i) => putInstance(arrays, i, matrix, shade, shade, shade));
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  if ((geometry.boundingBox?.max.y ?? 0) >= TALL) sight({ geometry, matrices: arrays.matrices, count: placements.length });
  standTreeCells(arrays, forms, { material, group, updatedWith, share });
  return null;
}
