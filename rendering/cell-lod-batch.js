/**
 * Batching the far copies of cells: the low-detail copy of every instanced cell of one kind in one square of ground is drawn by
 * one instanced mesh, so that hundreds of far cells cost a draw call for each kind and square and not for each cell; and, where
 * an impostor atlas is given, the billboard impostors beyond the far copies, one batch to a larger square.
 * @module
 */
import * as THREE from 'three';
import { createTreeImpostorBatch, createTreeImpostorMaterial } from './tree-impostor.js';
import { ensureInstanceMetadata, lodOf } from './cell-lod-cell.js';
import { computeInstancedBox, computeInstancedSphere } from './instanced-bounds.js';

// Prepares the level of detail for a batching: notes the atlas, lays the table of what is shown out afresh, and gives each
// instanced cell its slots in it where copies are shown one by one.
function beginBatching(lod, cellList, impostorAtlas) {
  if (impostorAtlas) lod.activeAtlas = impostorAtlas;
  lod.hasSnapshot = false;
  const cells = cellList.filter(cell => cell.lo && cell.lo.isInstancedMesh),
    anyImpostor = Boolean(lod.activeAtlas) && cellList.some(cell => typeof cell.impostor === 'number' && cell.impostor >= 0);
  lod.perInstanceTable = !lod.compact && (lod.jitter > 0 || anyImpostor);
  let totalFarSlots = cells.length;
  if (lod.perInstanceTable) {
    totalFarSlots = 0;
    for (let i = 0; i < cells.length; i++) {
      cells[i].farOffset = totalFarSlots;
      totalFarSlots += cells[i].lo.instanceMatrix.count;
    }
  }
  const table = lod.table;
  table.data = new Float32Array(lod.tableWidth * Math.max(1, Math.ceil(totalFarSlots / lod.tableWidth)));
  if (!lod.compact && cells.length) {
    table.tex = new THREE.DataTexture(table.data, lod.tableWidth, table.data.length / lod.tableWidth, THREE.RedFormat, THREE.FloatType);
    table.tex.needsUpdate = true;
    lod.shown.value = table.tex;
  }
  return cells;
}

// Sorts the instanced cells into the groups that share a far batch (one kind, one square, alike in casting and in being shaded),
// taking their far copies out of the scene: each is numbered (`far`) in the order it came.
function groupFarCells(cells, square) {
  const groups = new Map();
  cells.forEach((cell, slot) => {
    const lo = cell.lo,
      key = [
        lo.geometry.uuid,
        lo.material.uuid,
        lo.layers.mask,
        lo.receiveShadow,
        cell.mesh.castShadow,
        Math.floor(cell.cx / square),
        Math.floor(cell.cz / square),
      ].join('|');
    let group = groups.get(key);
    if (!group) groups.set(key, (group = { lo, casts: cell.mesh.castShadow, cells: [] }));
    group.cells.push(cell);
    cell.far = slot;
    cell.farN = lo.instanceMatrix.count;
    cell.lo = null;
    lo.removeFromParent();
  });
  return groups;
}

// One far batch: the far copies of a group's cells in one instanced mesh, each cell's copies in a run of slots; in a batch that
// hides by the table, each slot carries the entry of the table that says whether it is shown.
function addFarBatch(lod, { lo, casts, cells: list }, parent, cache) {
  const instanceCount = list.reduce((total, cell) => total + cell.farN, 0),
    geometry = new THREE.BufferGeometry();
  for (const name in lo.geometry.attributes) geometry.setAttribute(name, lo.geometry.attributes[name]);
  geometry.setIndex(lo.geometry.index);
  geometry.boundingSphere = lo.geometry.boundingSphere;
  geometry.boundingBox = lo.geometry.boundingBox;
  const ids = lod.compact ? null : new Float32Array(instanceCount * 2),
    mesh = new THREE.InstancedMesh(geometry, lod.compact ? lo.material : lod.materials.far(lo.material, cache), instanceCount);
  if (lo.instanceColor) mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(instanceCount * 3), 3);
  let at = 0;
  for (const cell of list) {
    lodOf(cell);
    cell.farBatch = lod.batches.length;
    cell.farStart = at;
    cell.lod.batch = cell.farBatch;
    const src = cell.lod.sourceMatrix.array,
      col = cell.lod.sourceColor?.array;
    mesh.instanceMatrix.array.set(src.subarray(0, cell.farN * 16), at * 16);
    if (col && mesh.instanceColor) mesh.instanceColor.array.set(col.subarray(0, cell.farN * 3), at * 3);
    if (ids) {
      for (let i = 0; i < cell.farN; i++) {
        ids[(at + i) * 2] = lod.perInstanceTable ? cell.farOffset + i : cell.far;
        ids[(at + i) * 2 + 1] = lod.perInstanceTable ? 0.5 : i;
      }
    }
    at += cell.farN;
  }
  if (ids) geometry.setAttribute('aFar', new THREE.InstancedBufferAttribute(ids, 2));
  if (lod.compact) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor?.setUsage(THREE.DynamicDrawUsage);
    lod.members.push(list);
  }
  mesh.layers.mask = lo.layers.mask;
  mesh.receiveShadow = lo.receiveShadow;
  mesh.castShadow = casts; // as the near copies do
  if (casts) {
    mesh.customDepthMaterial = lod.materials.shadow();
    mesh.customDistanceMaterial = lod.materials.distance();
    mesh.userData.partShown = true;
  }
  mesh.matrixAutoUpdate = false;
  // read from the instance matrices as they lie: Three's own loops copied each of a land's tens of thousands of far copies
  // into a matrix and each corner into a vector, the longest part of the land's batching
  computeInstancedSphere(mesh);
  if (geometry.boundingBox || geometry.attributes?.position?.array) computeInstancedBox(mesh);
  parent.add(mesh);
  lod.batches.push(mesh);
}

// Gathers the cells that take impostors into one group to a square of the ground, and the tallest a kind of them can stand: a
// batch's bounds are grown by twice it, so a billboard the height of its tree is never culled at its edge.
function impostorSquares(lod, cellList) {
  const squares = new Map(),
    atlas = lod.activeAtlas;
  let tallest = 16;
  for (const species of atlas.species) tallest = Math.max(tallest, species.height, species.width * species.crownWidthScale);
  for (const cell of cellList) {
    if (typeof cell.impostor !== 'number' || cell.impostor < 0) continue;
    const rec = lodOf(cell);
    rec.species = cell.impostor;
    ensureInstanceMetadata(cell, rec);
    if (cell.farN === undefined) cell.farN = rec.total;
    const squareKey = `${Math.floor(rec.cx / lod.impostorSquare)}:${Math.floor(rec.cz / lod.impostorSquare)}`;
    let group = squares.get(squareKey);
    if (!group) squares.set(squareKey, (group = []));
    group.push(cell);
  }
  return { squares, tallest };
}

// One impostor batch: a billboards' instanced mesh with room for every copy of its cells, bounded by the box they lie in.
function addImpostorBatch(lod, list, tallest, parent) {
  let capacity = 0,
    minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;
  for (const cell of list) {
    const rec = cell.lod;
    capacity += rec.total;
    minX = Math.min(minX, rec.cx - rec.r);
    maxX = Math.max(maxX, rec.cx + rec.r);
    minY = Math.min(minY, rec.cy - rec.r);
    maxY = Math.max(maxY, rec.cy + rec.r);
    minZ = Math.min(minZ, rec.cz - rec.r);
    maxZ = Math.max(maxZ, rec.cz + rec.r);
  }
  const pad = tallest * 2,
    center = new THREE.Vector3((minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5),
    radius = Math.hypot(maxX - minX, maxY - minY, maxZ - minZ) * 0.5 + pad,
    box = new THREE.Box3(new THREE.Vector3(minX - pad, minY - pad, minZ - pad), new THREE.Vector3(maxX + pad, maxY + pad, maxZ + pad)),
    batch = createTreeImpostorBatch(lod.activeAtlas, {
      capacity,
      material: lod.sharedImpostorMaterial,
      bounds: new THREE.Sphere(center, radius),
      box,
    }),
    index = lod.impostorBatches.length;
  for (const cell of list) {
    cell.impBatch = index;
    cell.lod.impBatch = index;
  }
  parent.add(batch.mesh);
  lod.impostorBatches.push(batch);
  lod.impostorMembers.push(list);
}

/**
 * Batch the far copies of `cellList` (taken out of their parents) into `parent` and, when an impostor atlas is given or was
 * given before, build the impostor batches of the cells tagged with an `impostor` species index.
 * @param {import('./cell-lod.js').CellLodState} lod - The level of detail's state.
 * @param {Array<object>} cellList - Cells to batch.
 * @param {THREE.Object3D} parent - Group receiving the merged far and impostor batches.
 * @param {{ impostorAtlas?: object }} [batchOptions]
 * @param {object} [batchOptions.impostorAtlas] - Optional atlas replacing the atlas the level of detail was made with.
 * @returns {Array<THREE.InstancedMesh>} The far batch meshes made so far, these included.
 */
export function batchCells(lod, cellList, parent, { impostorAtlas = null } = {}) {
  const cells = beginBatching(lod, cellList, impostorAtlas),
    materials = new Map();
  for (const group of groupFarCells(cells, lod.square).values()) addFarBatch(lod, group, parent, materials);
  lod.drawEnds = new Int32Array(lod.batches.length);
  if (lod.compact) lod.dirty = new Uint8Array(lod.batches.length).fill(1);
  // Build spatial billboard impostor batches for cells tagged with `cell.impostor`.
  if (lod.activeAtlas) {
    const { squares, tallest } = impostorSquares(lod, cellList);
    if (squares.size) {
      lod.sharedImpostorMaterial ??= createTreeImpostorMaterial(lod.activeAtlas);
      for (const list of squares.values()) addImpostorBatch(lod, list, tallest, parent);
      lod.impDirty = new Uint8Array(lod.impostorBatches.length).fill(1);
    }
  }
  return lod.batches;
}
