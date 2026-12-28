/**
 * Copies of a thing that stands all over a place, as the trees of a town or the pillars of a burial ground: cut into cells, each drawn in full
 * near the eye and by its plain model beyond, so that a whole town's trees are not drawn to their last leaf while the eye is anywhere among them.
 * What shows them is told by a note: {@link nearNote} for a place whose groups are shown by distance (`updateNearGroups`), {@link cellNote} for
 * one that hands its copies over one by one (`createCellLod`).
 *
 * ```js
 * import * as THREE from 'three';
 * import { nearNote, standCells } from 'roamwright/rendering/batches/cells-of-copies.js';
 *
 * const models = [{ near: new THREE.SphereGeometry(2, 24, 16), far: new THREE.SphereGeometry(2, 6, 4) }],
 *   matrices = new Float32Array([...new THREE.Matrix4().setPosition(4, 0, 0).elements, ...new THREE.Matrix4().setPosition(300, 0, 0).elements]),
 *   cells = standCells(models, { matrices }, { material: new THREE.MeshStandardMaterial(), parent: new THREE.Scene(), side: 70 }),
 *   groups = cells.map(cell => nearNote(cell, 95)); // for updateNearGroups, once a frame
 * ```
 *
 * @level part
 * @need a town's trees, pillars or posts, each fine near by and plain far off
 * @module
 */
import { geometryView } from '../../geometry/meshes/geometry-view.js';
import { instancedMesh, instancedTwin, partitionInstances, splitInstanceVariants } from '../../geometry/builder/instances.js';

/**
 * A cell of copies of one model.
 * @typedef {object} CellOfCopies
 * @property {import('three').InstancedMesh} mesh Its copies in full.
 * @property {import('three').InstancedMesh} far And in their plain model.
 * @property {number} variant Which of the models it is.
 * @property {number} x Its middle, metres.
 * @property {number} y
 * @property {number} z
 * @property {number} r Its radius, metres.
 */

/**
 * Gives a set of copies its own views of shared models. Disposing the copies leaves the source geometry in use elsewhere.
 * @param {{ near: import('three').BufferGeometry, far: import('three').BufferGeometry }[]} models Near and far shapes by variant.
 * @returns {{ near: import('three').BufferGeometry, far: import('three').BufferGeometry }[]} The views, in the same order.
 */
export function modelViews(models) {
  return models.map(({ near, far }) => ({ near: geometryView(near), far: geometryView(far) }));
}

/**
 * Stands the copies of one cell, near and far.
 * @returns {CellOfCopies}
 */
function standCell({ near, far }, copies, variant, { material, parent }) {
  const mesh = instancedMesh(near, material, copies);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  if (near.boundingBox) mesh.computeBoundingBox();
  const distant = instancedTwin(far, material, mesh),
    { center, radius } = mesh.boundingSphere;
  distant.castShadow = distant.receiveShadow = true;
  distant.visible = false;
  parent.add(mesh, distant);
  return { mesh, far: distant, variant, x: center.x, y: center.y, z: center.z, r: radius };
}

/**
 * Stands copies in cells, each cell drawn by its own two meshes to a model.
 *
 * @param {{ near: import('three').BufferGeometry, far: import('three').BufferGeometry }[]} models The models of the thing, each in full and plain; a copy's
 *   is chosen by where it stands.
 * @param {{ matrices: Float32Array, colours?: Float32Array }} copies Sixteen numbers and three (linear) to a copy; white without `colours`. A single batch uses the input buffers directly.
 * @param {object} options
 * @param {import('three').Material} options.material What tinted copies are drawn with.
 * @param {import('three').Object3D} options.parent Where the meshes are added.
 * @param {number} [options.side] The side of a cell, metres; without it all are one cell.
 * @param {number} [options.few=0] A cell of so many copies or fewer keeps to one model, which spares draws.
 * @returns {CellOfCopies[]} The cells, their plain copies hidden until a note's reader shows them.
 */
export function standCells(models, { matrices, colours }, { material, parent, side = Infinity, few = 0 }) {
  const all = { matrices, colours: colours ?? new Float32Array((matrices.length / 16) * 3).fill(1) },
    cells = side === Infinity ? [all] : partitionInstances(all, side);
  return cells.flatMap(cell =>
    splitInstanceVariants(cell, models.length, { oneModel: cell.matrices.length / 16 <= few }).map(({ variant, ...copies }) =>
      standCell(models[variant], copies, variant, { material, parent }),
    ),
  );
}

/**
 * The note of a cell for `updateNearGroups` (runtime/frames/detail-range.js): in full within `range` of its middle, else plain.
 * @param {CellOfCopies} cell
 * @param {number} range Metres.
 * @returns {{ group: object, far: object, x: number, y: number, z: number, range: number }}
 */
export const nearNote = ({ mesh, far, x, y, z }, range) => ({ group: mesh, far, x, y, z, range });

/**
 * The note of a cell for `createCellLod` (rendering/batches/cell-lod.js), which shows it from then on: it is hidden here.
 * @param {CellOfCopies} cell
 * @param {object} reach What else the note says: `near`, `until` and `pad`, metres, and what the world's far cards know it by.
 * @returns {import('./cell-lod-cell.js').Cell}
 */
export function cellNote({ mesh, far, x, y, z, r }, reach) {
  mesh.visible = false;
  return { mesh, lo: far, ...reach, cx: x, cy: y, cz: z, r };
}
