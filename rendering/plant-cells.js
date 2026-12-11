// Planted things meshed into cells for a level of detail: bins of trees by kind, boulders sharing one rock, and cells of ground
// cover by form. Each cell is an instanced mesh with, where the model has one, a far twin drawing the same copies, which a cell
// level of detail shows in its place (`createCellLod`).
import * as THREE from 'three';
import { geometryOf, releaseArray } from '../geometry/builder.js';
import { indexParts } from '../geometry/index-parts.js';
import { instancedMesh, instancedTwin, splitInstanceVariants } from '../geometry/instances.js';

/**
 * A mesh to each bin of trees, with its far version when the kind has one.
 * @param {Array<{kind: number, sparse?: boolean, matrices: Float32Array, colours: Float32Array}>} bins - The trees placed, a
 *   bin to each cell and kind: their instance matrices and linear colours. A sparse bin (a gathered cell of few trees) keeps
 *   one model for all of them.
 * @param {{near: Array<THREE.BufferGeometry|Array<THREE.BufferGeometry>|null>, far: Array<THREE.BufferGeometry|Array<THREE.BufferGeometry>|null>, impostor: Array<object|Array<object>|null>}} shapes -
 *   Each form's near and far models and impostor, by form. A form given as arrays has a model to a variant: every tree then
 *   keeps the variant chosen from where it stands (`splitInstanceVariants`), near, far and impostor alike, and a bin of
 *   several variants makes a mesh to each.
 * @param {object} o
 * @param {THREE.Material} o.material - What every tree is drawn with.
 * @param {THREE.Object3D} o.group - Where the meshes are added.
 * @param {Object<number, {form: number, near?: number}>} [o.drawnAs] - Kinds drawn with another kind's form, and the distance in
 *   metres within which their near version is shown, if not the level of detail's own.
 * @param {Function} [o.sight] - `sight(mesh, form)`: told of every near mesh (a camera's line of sight, for one).
 * @returns {Array<object>} The cells: `{ mesh, lo, impostor, full, cx, cy, cz, r, near }`.
 */
function meshTreeBins(bins, shapes, { material, group, drawnAs = {}, sight = () => {} }) {
  const cells = [];
  for (const { kind, sparse, matrices, colours } of bins) {
    const alias = drawnAs[kind],
      form = alias ? alias.form : kind,
      near = shapes.near[form],
      far = shapes.far[form],
      impostor = shapes.impostor[form],
      buckets = splitInstanceVariants({ matrices, colours }, Array.isArray(near) ? near.length : 1, { salt: form, oneModel: !!sparse });
    for (const { variant, matrices: placed, colours: tinted } of buckets) {
      const im = instancedMesh(Array.isArray(near) ? near[variant] : near, material, { matrices: placed, colours: tinted });
      im.name = 'tree:' + kind; // so a tool can find a kind of tree
      im.castShadow = true;
      im.receiveShadow = true;
      im.matrixAutoUpdate = false;
      im.computeBoundingSphere();
      if (im.geometry.boundingBox || im.geometry.attributes?.position?.array) im.computeBoundingBox();
      sight(im, form);
      group.add(im);
      const farModel = Array.isArray(far) ? far[variant] : far;
      let lo = null;
      if (farModel) {
        lo = instancedTwin(farModel, material, im);
        lo.receiveShadow = true;
        lo.matrixAutoUpdate = false;
        lo.visible = false;
        group.add(lo);
      }
      cells.push({
        mesh: im,
        lo,
        impostor: Array.isArray(impostor) ? impostor[variant] : impostor,
        full: sparse ? undefined : im.count,
        cx: im.boundingSphere.center.x,
        cy: im.boundingSphere.center.y,
        cz: im.boundingSphere.center.z,
        r: im.boundingSphere.radius,
        near: alias ? alias.near : undefined,
      });
    }
  }
  return cells;
}

/**
 * The boulders, all sharing one indexed rock: its UV seam and each vertex's own normal are kept, and each rock takes its
 * instance's colour.
 * @param {{matrices: Float32Array, colours: Float32Array}} boulders - Where each boulder lies and its linear colour.
 * @param {object} o
 * @param {THREE.BufferGeometry} o.rock - The rock's shape: position, normal and uv attributes, not indexed.
 * @param {THREE.Material} o.material - What the boulders are drawn with (vertex colours read).
 * @param {THREE.Object3D} o.group - Where the mesh is added.
 * @returns {THREE.InstancedMesh} The boulders' mesh.
 */
function meshBoulders(boulders, { rock, material, group }) {
  const { position, normal, uv } = rock.attributes;
  const parts = indexParts({ position: position.array, normal: normal.array, uv: uv.array });
  parts.color = new Float32Array(parts.position.length).fill(1); // each rock takes its instance's colour
  const shape = geometryOf(parts);
  shape.setAttribute('uv', new THREE.BufferAttribute(parts.uv, 2).onUpload(releaseArray));
  const rim = instancedMesh(shape, material, boulders);
  rim.castShadow = rim.receiveShadow = true;
  rim.matrixAutoUpdate = false;
  rim.computeBoundingSphere();
  if (rim.geometry.boundingBox || rim.geometry.attributes?.position?.array) rim.computeBoundingBox();
  group.add(rim);
  return rim;
}

/**
 * A mesh to each cell of ground cover, with its far version.
 * @param {Array<{form: number, matrices: Float32Array, colours: Float32Array}>} placed - The cover placed, a cell to each
 *   square and form.
 * @param {Array<Array<THREE.BufferGeometry>>} models - Each form's `[near, far]` models.
 * @param {object} o
 * @param {THREE.Object3D} o.group - Where the meshes are added.
 * @param {Function} o.materialOf - `materialOf(form)`: what a cell of the form is drawn with, asked once a cell.
 * @param {Array<{sight?: boolean, layer?: number, near?: number, pad?: number}>} [o.forms] - What each form is, by form: whether `sight` is told
 *   of its meshes, the layer it is drawn on (0 by default), the distance in metres within which its near version is shown, if
 *   not the level of detail's own, and an optional frustum-culling padding radius in metres.
 * @param {Function} [o.sight] - `sight(mesh)`: told of the near mesh of every form that says so.
 * @returns {Array<object>} The cells: `{ mesh, lo, full, cx, cy, cz, r, near, pad }`.
 */
function meshCoverCells(placed, models, { group, materialOf, forms = [], sight = () => {} }) {
  const cells = [];
  for (const { form, matrices, colours } of placed) {
    const [near, far] = models[form],
      kind = forms[form] ?? {},
      material = materialOf(form),
      mesh = instancedMesh(near, material, { matrices, colours });
    mesh.computeBoundingSphere();
    if (mesh.geometry.boundingBox || mesh.geometry.attributes?.position?.array) mesh.computeBoundingBox();
    if (kind.sight) sight(mesh); // a bush, a hedge or a ledge of rock can stand between a lens and its subject
    mesh.receiveShadow = true;
    const lo = instancedTwin(far, material, mesh);
    lo.receiveShadow = true;
    lo.visible = false;
    mesh.matrixAutoUpdate = lo.matrixAutoUpdate = false;
    if (kind.layer) {
      mesh.layers.set(kind.layer);
      lo.layers.set(kind.layer);
    }
    group.add(mesh, lo);
    const { center, radius } = mesh.boundingSphere;
    const cell = { mesh, lo, full: mesh.count, cx: center.x, cy: center.y, cz: center.z, r: radius, near: kind.near };
    if (kind.pad !== undefined) cell.pad = kind.pad;
    cells.push(cell);
  }
  return cells;
}

export { meshBoulders, meshCoverCells, meshTreeBins };
