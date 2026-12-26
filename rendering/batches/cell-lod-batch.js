/**
 * Batching the far copies of cells: the low-detail copy of every instanced cell of one kind in one square of ground is drawn by
 * one instanced mesh, so that hundreds of far cells cost a draw call for each kind and square and not for each cell; and, where
 * an impostor atlas is given, the billboard impostors beyond the far copies, one batch to a larger square.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { geometryView, lighterTwin } from '../../geometry/meshes/geometry-view.js';
import { RENDER_LAYERS } from '../gpu/context.js';
import { initMirrorBounds } from '../mirrors/mirror-bounds.js';
import { createTreeImpostorBatch, createTreeImpostorMaterial } from './tree-impostor.js';
import { ensureInstanceMetadata, lodOf } from './cell-lod-cell.js';
import { noteFarForm, noteStanding, standingCopies } from '../../runtime/frames/detail-forms.js';
import { packMirror } from './cell-lod-swap.js';
import { computeInstancedBox, computeInstancedSphere } from './instanced-bounds.js';
import { packedMesh, packForMirror, placedBox, shadeMesh } from './instance-pack.js';

const COMPACT_NEAR_CAP = 1024,
  COMPACT_FAR_CAP = 2048,
  COMPACT_SHADOW_CAP = 1024,
  COMPACT_IMPOSTOR_CAP = 2048;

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

// Sorts the instanced cells into the groups that share a far batch (in compact mode: one per geometry, material, layers,
// receiver state and shadow casting across the whole land; in table mode: split by square too), taking their far copies out of the
// scene. Each cell is numbered (`far`) in the order it came.
function groupFarCells(cells, square, compact) {
  const groups = new Map();
  cells.forEach((cell, slot) => {
    const far = cell.lo,
      key = compact
        ? [far.geometry.uuid, far.material.uuid, far.layers.mask, far.receiveShadow, cell.mesh.castShadow].join('|')
        : [
            far.geometry.uuid,
            far.material.uuid,
            far.layers.mask,
            far.receiveShadow,
            cell.mesh.castShadow,
            Math.floor(cell.cx / square),
            Math.floor(cell.cz / square),
          ].join('|');
    let group = groups.get(key);
    if (!group) groups.set(key, (group = { lo: far, casts: cell.mesh.castShadow, cells: [] }));
    group.cells.push(cell);
    cell.far = slot;
    cell.farN = far.instanceMatrix.count;
    cell.lo = null;
    far.removeFromParent();
  });
  return groups;
}

// Sets a compact batch the eye draws: it casts nothing itself (the batches of shade do), but where its cells cast, a coarse pass
// that draws the scene for itself sees it cast in the far form `caster` (`far-shadow.js`); and the mirror draws its own batch in its
// place, unless it stands on a layer the mirror leaves out as a rule.
function dressEyeBatch(mesh, sample, caster) {
  mesh.layers.mask = sample.layers.mask;
  mesh.receiveShadow = sample.receiveShadow;
  mesh.castShadow = false;
  if (caster) {
    mesh.userData.coarseCaster = caster;
    mesh.userData.solidShadow = true; // a cut-out shadow would be lost in the coarse map's texels
  }
  if (mesh.layers.isEnabled(RENDER_LAYERS.main)) mesh.userData.eyeOnly = true;
  initMirrorBounds(mesh);
}

// Compact near batches: one dynamic InstancedMesh per unique (near geometry, material, layers, receiveShadow, castShadow), and one
// more on lighter wood where the model has it. Individual cell meshes are detached from the scene graph while keeping their source
// buffers on `cell.lod`. They are added before the far batches, so that the nearest trees are drawn first.
function addCompactNearBatches(lod, cells, farSources, parent) {
  const groups = new Map();
  cells.forEach((cell, i) => {
    const mesh = cell.mesh;
    if (!mesh?.isInstancedMesh) return;
    const key = [mesh.geometry.uuid, mesh.material.uuid, mesh.layers.mask, mesh.receiveShadow, mesh.castShadow].join('|');
    let group = groups.get(key);
    if (!group) groups.set(key, (group = { sample: mesh, caster: mesh.castShadow ? farSources[i].geom : null, cells: [], total: 0 }));
    group.cells.push(cell);
    group.total += mesh.instanceMatrix.count;
  });
  for (const { sample, caster, cells: list, total } of groups.values()) {
    const make = geometry => {
        const mesh = packedMesh(geometry, sample.material, Math.min(total, COMPACT_NEAR_CAP), Boolean(sample.instanceColor));
        dressEyeBatch(mesh, sample, caster);
        parent.add(mesh);
        return mesh;
      },
      index = lod.nearBatches.length,
      lighter = lighterTwin(sample.geometry);
    for (const cell of list) {
      const rec = lodOf(cell);
      cell.nearBatch = index;
      rec.nearBatch = index;
      cell.mesh.visible = false;
      cell.mesh.removeFromParent();
    }
    const near = make(sample.geometry),
      light = lighter && make(lighter);
    noteStanding(near, () => list.flatMap(({ mesh }) => standingCopies(mesh) ?? []));
    if (light) noteFarForm(light);
    lod.nearBatches.push(near);
    lod.lightBatches.push(light);
    lod.nearPackedAt.push(new THREE.Vector3());
    lod.nearMembers.push(list);
  }
}

// Compact shadow-only batches: one dynamic InstancedMesh per unique lighter (`far`) geometry and material on
// `RENDER_LAYERS.shadowOnly`, drawn exclusively by the near directional sun shadow pass (preserving any material shadowCut
// for alpha-tested foliage), with no shadow cast into far cascades. Where the material is cut out, the copies drawn in the far form
// go to a second mesh that casts them whole, as far copies do.
function addCompactShadowBatches(lod, cells, farSources, parent) {
  const groups = new Map();
  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i],
      rec = lodOf(cell);
    if (!rec.castsShadow) continue;
    const { geom, material } = farSources[i],
      cut = material.userData?.shadowCut ?? '',
      alpha = material.alphaTest > 0 || material.alphaToCoverage ? (material.alphaMap?.uuid ?? material.map?.uuid ?? material.uuid) : '',
      key = `${geom.uuid}|${cut}|${alpha}`;
    let group = groups.get(key);
    if (!group) groups.set(key, (group = { geom, material, cells: [], total: 0 }));
    group.cells.push(cell);
    group.total += cell.farN;
  }
  for (const { geom, material, cells: list, total } of groups.values()) {
    const mesh = shadeMesh(geom, material, Math.min(total, COMPACT_SHADOW_CAP));
    const index = lod.shadowBatches.length;
    for (const cell of list) {
      cell.shadowBatch = index;
      cell.lod.shadowBatch = index;
    }
    parent.add(mesh);
    lod.shadowBatches.push(mesh);
    lod.shadowMembers.push(list);
    const solid = material.userData?.shadowCut ? shadeMesh(geom, material, 1) : null;
    if (solid) {
      solid.userData.solidShadow = true;
      parent.add(solid);
    }
    lod.solidBatches.push(solid);
  }
}

// The batch a planar mirror draws for a far batch and the near batches of the same cells, in the far form.
function addMirrorBatch(lod, { geometry, material, instanceColor }, list, parent) {
  const mesh = packedMesh(geometry, material, 1, Boolean(instanceColor));
  lod.mirrorsStale.push(
    packForMirror(
      mesh,
      visit => {
        for (const cell of list) {
          const at = cell.lod;
          if (at.nearCount + at.farCount > 0) visit(cell, (at.box ??= placedBox(geometry, at.sourceMatrix.array, at.total)));
        }
      },
      shown => packMirror(mesh, shown),
    ),
  );
  parent.add(mesh);
  lod.mirrorBatches.push(mesh);
}

// One far batch: the far copies of a group's cells in one instanced mesh, each cell's copies in a run of slots; in a batch that
// hides by the table, each slot carries the entry of the table that says whether it is shown.
function addFarBatch(lod, { lo: far, casts, cells: list }, parent, cache) {
  const instanceCount = list.reduce((total, cell) => total + cell.farN, 0);
  if (lod.compact) {
    const mesh = packedMesh(far.geometry, far.material, Math.min(instanceCount, COMPACT_FAR_CAP), Boolean(far.instanceColor));
    let at = 0;
    for (const cell of list) {
      lodOf(cell);
      cell.farBatch = lod.batches.length;
      cell.farStart = at;
      cell.lod.batch = cell.farBatch;
      at += cell.farN;
    }
    dressEyeBatch(mesh, far, casts ? far.geometry : null);
    noteFarForm(mesh);
    parent.add(mesh);
    lod.batches.push(mesh);
    lod.members.push(list);
    if (mesh.userData.eyeOnly) addMirrorBatch(lod, mesh, list, parent);
    return;
  }
  const geometry = geometryView(far.geometry),
    ids = new Float32Array(instanceCount * 2),
    mesh = new THREE.InstancedMesh(geometry, lod.materials.far(far.material, cache), instanceCount);
  if (far.instanceColor) mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(instanceCount * 3), 3);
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
    for (let i = 0; i < cell.farN; i++) {
      ids[(at + i) * 2] = lod.perInstanceTable ? cell.farOffset + i : cell.far;
      ids[(at + i) * 2 + 1] = lod.perInstanceTable ? 0.5 : i;
    }
    at += cell.farN;
  }
  geometry.setAttribute('aFar', new THREE.InstancedBufferAttribute(ids, 2));
  mesh.layers.mask = far.layers.mask;
  mesh.receiveShadow = far.receiveShadow;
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
  noteFarForm(mesh);
  parent.add(mesh);
  lod.batches.push(mesh);
}

// Gathers the cells that take impostors into one group to a square of the ground (or one shared batch in compact mode), and the
// tallest a kind of them can stand.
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
    const squareKey = lod.compact ? 'all' : `${Math.floor(rec.cx / lod.impostorSquare)}:${Math.floor(rec.cz / lod.impostorSquare)}`;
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
      capacity: lod.compact ? Math.max(1, Math.min(capacity, COMPACT_IMPOSTOR_CAP)) : capacity,
      material: lod.sharedImpostorMaterial,
      ...(lod.compact ? {} : { bounds: new THREE.Sphere(center, radius), box }),
    }),
    index = lod.impostorBatches.length;
  if (lod.compact) initMirrorBounds(batch.mesh);
  for (const cell of list) {
    cell.impBatch = index;
    cell.lod.impBatch = index;
  }
  noteFarForm(batch.mesh);
  parent.add(batch.mesh);
  lod.impostorBatches.push(batch);
  lod.impostorMembers.push(list);
}

/**
 * Batch the far copies of `cellList` (taken out of their parents) into `parent` and, when an impostor atlas is given or was
 * given before, build the impostor batches of the cells tagged with an `impostor` species index. In `compact` mode, near copies
 * and shadow-only lighter proxies are batched too.
 * @param {import('./cell-lod.js').CellLodState} lod - The level of detail's state.
 * @param {Array<object>} cellList - Cells to batch.
 * @param {THREE.Object3D} parent - Group receiving the merged batches.
 * @param {{ impostorAtlas?: object }} [batchOptions]
 * @param {object} [batchOptions.impostorAtlas] - Optional atlas replacing the atlas the level of detail was made with.
 * @returns {Array<THREE.InstancedMesh>} The far batch meshes made so far, these included.
 */
export function batchCells(lod, cellList, parent, { impostorAtlas = null } = {}) {
  const cells = beginBatching(lod, cellList, impostorAtlas),
    farSources = lod.compact ? cells.map(cell => ({ geom: cell.lo.geometry, material: cell.lo.material })) : null,
    materials = new Map();
  if (lod.compact) addCompactNearBatches(lod, cells, farSources, parent);
  for (const group of groupFarCells(cells, lod.square, lod.compact).values()) addFarBatch(lod, group, parent, materials);
  if (lod.compact) addCompactShadowBatches(lod, cells, farSources, parent);
  lod.drawEnds = new Int32Array(lod.batches.length);
  if (lod.compact) {
    lod.dirty = new Uint8Array(lod.batches.length).fill(1);
    lod.nearDirty = new Uint8Array(lod.nearBatches.length).fill(1);
    lod.shadowDirty = new Uint8Array(lod.shadowBatches.length).fill(1);
  }
  // Build billboard impostor batches for cells tagged with `cell.impostor`.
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
