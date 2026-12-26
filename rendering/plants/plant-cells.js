/**
 * Planted things meshed into cells for a level of detail: bins of trees by kind, boulders sharing one rock, and cells of ground cover
 * by form. Each cell is an instanced mesh with, where the model has one, a far twin drawing the same copies, which a cell level of
 * detail shows in its place (`createCellLod`).
 *
 * ```js
 * const boulders = { matrices: new Float32Array(new THREE.Matrix4().elements), colours: new Float32Array([0.4, 0.38, 0.35]) };
 * meshBoulders(boulders, { rock: cragRock(1), material, group: scene });
 * ```
 *
 * @level place
 * @need trees, boulders and ground cover meshed square by square
 * @module
 */

import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { indexParts } from '../../geometry/meshes/index-parts.js';
import { instancedMesh, instancedTwin, splitInstanceVariants } from '../../geometry/builder/instances.js';
import { stoneFamily } from '../../geometry/stones/stone-family.js';
import { createPackedWood } from './packed-wood.js';

/**
 * A mesh to each bin of trees, with its far version when the kind has one.
 * @param {Array<{kind: number, sparse?: boolean, matrices: Float32Array, colours: Float32Array}>} bins - The trees placed, a
 *   bin to each cell and kind: their instance matrices and linear colours. A sparse bin (a gathered cell of few trees) keeps
 *   one model for all of them.
 * @param {{near: Array<THREE.BufferGeometry|Array<THREE.BufferGeometry>|null>, far: Array<THREE.BufferGeometry|Array<THREE.BufferGeometry>|null>, impostor: Array<object|Array<object>|null>}} shapes -
 *   Each form's near and far models and impostor, by form. A form given as arrays has a model to a variant: every tree then
 *   keeps the variant chosen from where it stands (`splitInstanceVariants`), near, far and impostor alike, and a bin of
 *   several variants makes a mesh to each.
 * @param {object} options
 * @param {THREE.Material} options.material - What every tree is drawn with.
 * @param {THREE.Object3D} options.group - Where the meshes are added.
 * @param {Object<number, {form: number, near?: number}>} [options.drawnAs] - Kinds drawn with another kind's form, and the distance in
 *   metres within which their near version is shown, if not the level of detail's own.
 * @param {Function} [options.sight] - `sight(mesh, form)`: told of every near mesh (a camera's line of sight, for one).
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
      const nearMesh = instancedMesh(Array.isArray(near) ? near[variant] : near, material, { matrices: placed, colours: tinted });
      nearMesh.name = 'tree:' + kind; // so a tool can find a kind of tree
      nearMesh.castShadow = true;
      nearMesh.receiveShadow = true;
      nearMesh.matrixAutoUpdate = false;
      nearMesh.computeBoundingSphere();
      if (nearMesh.geometry.boundingBox || nearMesh.geometry.attributes?.position?.array) nearMesh.computeBoundingBox();
      sight(nearMesh, form);
      group.add(nearMesh);
      const farModel = Array.isArray(far) ? far[variant] : far;
      let farMesh = null;
      if (farModel) {
        farMesh = instancedTwin(farModel, material, nearMesh);
        farMesh.receiveShadow = true;
        farMesh.matrixAutoUpdate = false;
        farMesh.visible = false;
        group.add(farMesh);
      }
      cells.push({
        mesh: nearMesh,
        lo: farMesh,
        impostor: Array.isArray(impostor) ? impostor[variant] : impostor,
        full: sparse ? undefined : nearMesh.count,
        cx: nearMesh.boundingSphere.center.x,
        cy: nearMesh.boundingSphere.center.y,
        cz: nearMesh.boundingSphere.center.z,
        r: nearMesh.boundingSphere.radius,
        near: alias ? alias.near : undefined,
      });
    }
  }
  return cells;
}

const STAND_TRIANGLES = [0.9e6, 2.2e6], // the most each form of a wood may draw all round the eye, seen or not
  STAND_CELL = 36,
  PACKED_CELL = 24,
  FARTHEST = [75, 170]; // metres past which a form is never wanted
const trianglesOf = form => (form.index ? form.index.count : form.attributes.position.count) / 3;

/**
 * How far from the eye each form of a stand's trees is drawn, and how large its cells are: a thick wood turns to its lighter
 * forms sooner than a few trees in a field, so that what is drawn about the eye stays the same.
 * @param {Float32Array} matrices - Where the trees stand.
 * @param {number[]} triangles - Of each form, the finest first.
 * @param {number} [share=1] - The stand's share of its wood, where several stands of other trees stand among one another.
 * @returns {{cell: number, reach: number[]}} For `standTreeCells`.
 */
function standReach(matrices, triangles, share = 1) {
  const held = new Map();
  for (let i = 12; i < matrices.length; i += 16) {
    const key = `${Math.floor(matrices[i] / STAND_CELL)},${Math.floor(matrices[i + 2] / STAND_CELL)}`;
    held.set(key, (held.get(key) ?? 0) + 1);
  }
  const counts = [...held.values()].sort((a, b) => a - b),
    thick = counts[Math.floor(counts.length * 0.8)] / STAND_CELL ** 2, // trees a square metre where the wood is thick
    out = triangles.slice(0, -1).map((n, k) => Math.min(FARTHEST[k], Math.sqrt((STAND_TRIANGLES[k] * share) / (Math.PI * thick * n)))),
    least = Math.sqrt((held.size * STAND_CELL ** 2) / Math.max(30, 180 * share)), // bounded CPU cell count for vast stands
    cell = Math.max(least, Math.min(PACKED_CELL, Math.max(10, out[0] * 0.6)));
  return { cell, reach: out.map(far => (far >= FARTHEST[0] ? far : Math.max(5, far - cell * 0.7))) };
}

/**
 * Stands trees that keep their own level of detail, for a set with no cell level of detail to hand them to: they are gathered
 * into cells, and each cell is drawn in one of its forms by the eye's distance from it, packed with the others of that form into one
 * instanced mesh; its shade and its reflection are packed apart (`createPackedWood`).
 * @param {{matrices: Float32Array, colours: Float32Array}} arrays - Where the trees stand and their linear colours (`instanceArrays`).
 * @param {Array<THREE.BufferGeometry>} forms - The tree's models, the finest first.
 * @param {object} options
 * @param {THREE.Material} options.material - What they are drawn with.
 * @param {THREE.Object3D} options.group - Where the meshes are added.
 * @param {THREE.Object3D} [options.updatedWith=options.group] - The group `updatePackedWoods` is called for, where `group` is a part of it that is shown and hidden by itself.
 * @param {number} [options.cell] - Metres to a cell's side.
 * @param {number[]} [options.reach] - Metres from a cell's edge within which each form but the last is drawn; both by how thick the
 *   stand is when left out (`standReach`).
 * @param {number} [options.share=1] - The stand's share of its wood (`standReach`).
 * @returns {object} The packed wood (`createPackedWood`), to be updated for the eye.
 */
function standTreeCells(arrays, forms, { material, group, updatedWith = group, share = 1, ...o }) {
  const { cell, reach } = o.reach ? { cell: STAND_CELL, ...o } : standReach(arrays.matrices, forms.map(trianglesOf), share);
  return createPackedWood(arrays, forms, { material, group, updatedWith, cell, reach });
}

/**
 * The boulders: each place takes one of the rock's family (`stoneFamily`), and its instance's colour.
 * @param {{matrices: Float32Array, colours: Float32Array}} boulders - Where each boulder lies and its linear colour.
 * @param {object} options
 * @param {THREE.BufferGeometry} options.rock - The rock's shape: position, normal and colour, not indexed.
 * @param {THREE.Material} options.material - What the boulders are drawn with (vertex colours read).
 * @param {THREE.Object3D} options.group - Where the meshes are added.
 * @returns {THREE.InstancedMesh[]} The boulders' meshes, one to a rock of the family.
 */
function meshBoulders(boulders, { rock, material, group }) {
  const { kin } = stoneFamily(rock),
    rocks = kin.length ? kin : [rock];
  return splitInstanceVariants(boulders, rocks.length).map(({ variant, matrices, colours }) => {
    const { position, normal, color } = rocks[variant].attributes,
      shape = geometryOf(indexParts({ position: position.array, normal: normal.array, color: color.array })),
      rim = instancedMesh(shape, material, { matrices, colours });
    rim.castShadow = rim.receiveShadow = true;
    rim.matrixAutoUpdate = false;
    rim.computeBoundingSphere();
    if (rim.geometry.boundingBox || rim.geometry.attributes?.position?.array) rim.computeBoundingBox();
    group.add(rim);
    return rim;
  });
}

/**
 * A mesh to each cell of ground cover, with its far version.
 * @param {Array<{form: number, matrices: Float32Array, colours: Float32Array}>} placed - The cover placed, a cell to each
 *   square and form.
 * @param {Array<Array<{near: THREE.BufferGeometry, far: THREE.BufferGeometry}>>} models - Each form's models, near and
 *   far: one pair, or several which its squares take in turn.
 * @param {object} options
 * @param {THREE.Object3D} options.group - Where the meshes are added.
 * @param {Function} options.materialOf - `materialOf(form)`: what a cell of the form is drawn with, asked once a cell.
 * @param {Array<{sight?: boolean, layer?: number, near?: number, nearLeast?: number, pad?: number}>} [options.forms] - What each form
 *   is: whether `sight` is told of its meshes, the layer it is drawn on (0 by default), the metres within which its near version
 *   is shown, if not the level of detail's own, those within which it is shown however little detail is asked for, and metres
 *   added to its radius for culling.
 * @param {Function} [options.sight] - `sight(mesh)`: told of the near mesh of every form that says so.
 * @returns {Array<object>} The cells: `{ mesh, lo, full, cx, cy, cz, r, near, pad }`.
 */
function meshCoverCells(placed, models, { group, materialOf, forms = [], sight = () => {} }) {
  const cells = [],
    turns = models.map(() => 0);
  for (const { form, matrices, colours } of placed) {
    const { near, far } = models[form][turns[form] % models[form].length],
      kind = forms[form] ?? {},
      material = materialOf(form),
      mesh = instancedMesh(near, material, { matrices, colours });
    mesh.computeBoundingSphere();
    if (mesh.geometry.boundingBox || mesh.geometry.attributes?.position?.array) mesh.computeBoundingBox();
    if (kind.sight) sight(mesh); // a bush, a hedge or a ledge of rock can stand between a lens and its subject
    mesh.receiveShadow = true;
    const farMesh = instancedTwin(far, material, mesh);
    farMesh.receiveShadow = true;
    farMesh.visible = false;
    mesh.matrixAutoUpdate = farMesh.matrixAutoUpdate = false;
    if (kind.layer) {
      mesh.layers.set(kind.layer);
      farMesh.layers.set(kind.layer);
    }
    group.add(mesh, farMesh);
    const { center, radius } = mesh.boundingSphere;
    turns[form]++;
    const cell = {
      mesh,
      lo: farMesh,
      full: mesh.count,
      cx: center.x,
      cy: center.y,
      cz: center.z,
      r: radius,
      near: kind.near,
      nearLeast: kind.nearLeast,
    };
    if (kind.pad !== undefined) cell.pad = kind.pad;
    cells.push(cell);
  }
  return cells;
}

export { meshBoulders, meshCoverCells, meshTreeBins, standReach, standTreeCells };
