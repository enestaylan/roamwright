/**
 * Setting a cell's own meshes to the choice its copies were given: its near mesh (and an unbatched far copy, where it has one)
 * draws the copies of its tier, from the cell's own buffers while it draws all of them or none, and from a packed copy of
 * those it does while it draws some; and packing what a compact far batch or an impostor batch draws from the cells it holds.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import {
  CASTS_AROUND,
  CASTS_IN_VIEW,
  MODE_ALL_FAR,
  MODE_ALL_IMPOSTOR,
  MODE_MIXED,
  TIER_FAR,
  TIER_IMPOSTOR,
  TIER_NEAR,
} from './cell-lod-cell.js';
import {
  commitMirrorBounds,
  commitShade,
  copiesOf,
  copyInstance,
  ensureInstancedCapacity,
  flagUpload,
  growBounds,
  lightWoodFrom,
} from './instance-pack.js';
import { resetMirrorBounds } from '../mirrors/mirror-bounds.js';

// Copies the matrices and colours of the copies that stand in `tier`, of the `activeLimit` the density left in, from a cell's
// own buffers into packed ones; returns how many it wrote.
function packTier(at, dstMat, dstCol, tier) {
  const srcMat = at.sourceMatrix.array,
    srcCol = at.sourceColor?.array ?? null,
    tiers = at.tiers,
    limit = at.activeLimit;
  let out = 0;
  for (let k = 0; k < limit; k++) {
    if (tiers[k] !== tier) continue;
    const mOff = k * 16,
      dOff = out * 16;
    for (let e = 0; e < 16; e++) dstMat[dOff + e] = srcMat[mOff + e];
    if (dstCol && srcCol) {
      dstCol[out * 3] = srcCol[k * 3];
      dstCol[out * 3 + 1] = srcCol[k * 3 + 1];
      dstCol[out * 3 + 2] = srcCol[k * 3 + 2];
    }
    out++;
  }
  return out;
}

// The cell's near mesh: hidden while none of its copies are near, drawing from the cell's own buffers while all of them are,
// and else from a packed copy of those that are, written afresh when they changed or when the mesh first draws from it.
function setNearMesh(lod, cell, at) {
  const mesh = cell.mesh;
  if (at.nearCount === 0 || (at.nearCount === at.activeLimit && at.mode !== MODE_MIXED)) {
    if (mesh.instanceMatrix !== at.sourceMatrix) {
      mesh.instanceMatrix = at.sourceMatrix;
      if (at.sourceColor) mesh.instanceColor = at.sourceColor;
    }
    mesh.count = at.activeLimit;
    mesh.visible = at.nearCount > 0;
    return;
  }
  if (!at.nearMatrix) {
    at.nearMatrix = new THREE.InstancedBufferAttribute(new Float32Array(at.total * 16), 16).setUsage(THREE.DynamicDrawUsage);
    if (at.sourceColor) {
      at.nearColor = new THREE.InstancedBufferAttribute(new Float32Array(at.total * 3), 3).setUsage(THREE.DynamicDrawUsage);
    }
  }
  if (lod.choice.nearChanged || mesh.instanceMatrix !== at.nearMatrix) {
    const out = packTier(at, at.nearMatrix.array, at.nearColor?.array ?? null, TIER_NEAR);
    flagUpload(at.nearMatrix, out);
    if (at.nearColor) flagUpload(at.nearColor, out);
  }
  mesh.instanceMatrix = at.nearMatrix;
  if (at.nearColor) mesh.instanceColor = at.nearColor;
  mesh.count = at.nearCount;
  mesh.visible = true;
}

// The cell's unbatched far copy, on the same plan as its near mesh, for the copies drawn far.
function setFarCopy(lod, cell, at) {
  const far = cell.lo;
  if (!far.instanceMatrix) {
    // A far object that is not instanced cannot show a chosen share of the copies: its near mesh shows them all.
    far.visible = false;
    return;
  }
  if (at.farCount === 0) {
    far.visible = false;
    return;
  }
  if (at.farCount === at.activeLimit && at.mode === MODE_ALL_FAR) {
    if (far.instanceMatrix !== at.sourceMatrix) {
      far.instanceMatrix = at.sourceMatrix;
      if (at.sourceColor) far.instanceColor = at.sourceColor;
    }
    far.count = at.activeLimit;
    far.visible = true;
    return;
  }
  if (!at.loMatrix) {
    at.loMatrix = new THREE.InstancedBufferAttribute(new Float32Array(at.total * 16), 16).setUsage(THREE.DynamicDrawUsage);
    if (at.sourceColor) {
      at.loColor = new THREE.InstancedBufferAttribute(new Float32Array(at.total * 3), 3).setUsage(THREE.DynamicDrawUsage);
    }
  }
  if (lod.choice.farChanged || far.instanceMatrix !== at.loMatrix) {
    const out = packTier(at, at.loMatrix.array, at.loColor?.array ?? null, TIER_FAR);
    flagUpload(at.loMatrix, out);
    if (at.loColor) flagUpload(at.loColor, out);
  }
  far.instanceMatrix = at.loMatrix;
  if (at.loColor) far.instanceColor = at.loColor;
  far.count = at.farCount;
  far.visible = true;
}

/**
 * Set a cell's unbatched near mesh (when not in a compact near batch), and its unbatched far copy where it has one,
 * to the choice made for its copies (`cell-lod-tiers.js`).
 * @param {import('./cell-lod.js').CellLodState} lod - The level of detail's state.
 * @param {import('./cell-lod-cell.js').Cell} cell - The cell, its record already holding the choice.
 * @param {import('./cell-lod-cell.js').CellRecord} at - The cell's record.
 */
export function syncUnbatchedMeshes(lod, cell, at) {
  if (at.nearBatch < 0) setNearMesh(lod, cell, at);
  if (cell.lo) setFarCopy(lod, cell, at);
}

// Sets an instanced mesh to the `count` copies packed into it, their bounds gathered.
function commitPacked(mesh, count) {
  mesh.count = count;
  mesh.visible = count > 0;
  commitMirrorBounds(mesh);
  if (!count) return;
  flagUpload(mesh.instanceMatrix, count);
  if (mesh.instanceColor) flagUpload(mesh.instanceColor, count);
}

// The nearest cells first, so that a batch draws what hides the rest of it before the rest.
const nearestFirst = (a, b) => (a.lod?.away ?? 0) - (b.lod?.away ?? 0);

// Packs the copies `cells` show in `tier` into `mesh`, from each cell's own buffers: a cell whose copies are all in one tier gives
// its first so many, and a straddling one those of them that stand in it. With `light` given, `{ mesh, from }`, the copies past
// `from` metres of the eye go into that mesh instead. `plain` is what a copy without a colour is tinted by.
function packTierOf(lod, mesh, cells, tier, plain, light = null) {
  let needed = 0;
  for (const { lod: at } of cells) if (at) needed += tier === TIER_NEAR ? at.nearCount : at.farCount;
  ensureInstancedCapacity(mesh, needed);
  resetMirrorBounds(mesh);
  if (light) {
    ensureInstancedCapacity(light.mesh, needed);
    resetMirrorBounds(light.mesh);
  }
  const { cx, cz } = lod.view,
    fromSq = light ? light.from * light.from : Infinity;
  const target = copiesOf(mesh),
    lightTarget = light && copiesOf(light.mesh);
  let end = 0,
    lightEnd = 0;
  for (const cell of cells) {
    const at = cell.lod;
    if (!at || !(tier === TIER_NEAR ? at.nearCount : at.farCount)) continue;
    const src = at.sourceMatrix.array,
      source = { matrices: src, colours: at.sourceColor?.array, plain },
      whole = at.mode !== MODE_MIXED,
      limit = Math.min(at.activeLimit, cell.farN ?? at.total),
      cy = lod.view.cy ?? at.cy;
    growBounds(mesh, at.cx, at.cy, at.cz, at.r);
    if (light) growBounds(light.mesh, at.cx, at.cy, at.cz, at.r);
    for (let k = 0; k < limit; k++) {
      if (!whole && at.tiers[k] !== tier) continue;
      const o = k * 16;
      if (light && (src[o + 12] - cx) ** 2 + (src[o + 13] - cy) ** 2 + (src[o + 14] - cz) ** 2 > fromSq)
        copyInstance(lightTarget, lightEnd++, source, k);
      else copyInstance(target, end++, source, k);
    }
  }
  commitPacked(mesh, end);
  if (light) commitPacked(light.mesh, lightEnd);
}

/**
 * Pack into a compact near batch the near copies its cells show: those a little way off into its batch on lighter wood, where the
 * model has one.
 * @param {import('./cell-lod.js').CellLodState} lod - The level of detail's state.
 * @param {number} batchIndex - Index into `lod.nearBatches`.
 */
export function packNearVisible(lod, batchIndex) {
  const { view } = lod,
    batch = lod.nearBatches[batchIndex],
    lighter = lod.lightBatches[batchIndex],
    packedAt = lod.nearPackedAt[batchIndex];
  lod.nearMembers[batchIndex].sort(nearestFirst);
  packTierOf(
    lod,
    batch,
    lod.nearMembers[batchIndex],
    TIER_NEAR,
    1,
    lighter && { mesh: lighter, from: lightWoodFrom(view.lensScale) * view.rangeScale },
  );
  packedAt.set(view.cx, view.cy ?? 0, view.cz);
}

/**
 * Pack into a compact far batch the far copies its cells show.
 * @param {import('./cell-lod.js').CellLodState} lod - The level of detail's state.
 * @param {number} batchIndex - The batch's index among the level of detail's.
 */
export function packVisible(lod, batchIndex) {
  lod.members[batchIndex].sort(nearestFirst);
  packTierOf(lod, lod.batches[batchIndex], lod.members[batchIndex], TIER_FAR, 0);
}

/**
 * Pack into the mirror's mesh the near and far copies of the cells its water shows.
 * @param {THREE.InstancedMesh} mesh - The mirror's mesh.
 * @param {Array<import('./cell-lod-cell.js').Cell>} cells - The cells to draw.
 */
export function packMirror(mesh, cells) {
  let end = 0,
    needed = 0;
  for (const { lod: at } of cells) needed += at.nearCount + at.farCount;
  ensureInstancedCapacity(mesh, needed);
  const target = copiesOf(mesh);
  for (const cell of cells) {
    const at = cell.lod,
      source = { matrices: at.sourceMatrix.array, colours: at.sourceColor?.array },
      whole = at.mode !== MODE_MIXED,
      limit = Math.min(at.activeLimit, cell.farN);
    for (let k = 0; k < limit; k++)
      if (whole || at.tiers[k] === TIER_NEAR || at.tiers[k] === TIER_FAR) copyInstance(target, end++, source, k);
  }
  mesh.count = end;
  if (!end) return;
  flagUpload(mesh.instanceMatrix, end);
  if (mesh.instanceColor) flagUpload(mesh.instanceColor, end);
}

/**
 * Pack into a compact shadow-only batch every casting copy within the near shadow map's reach: first the cells whose shade falls
 * into view, which are drawn, then the rest, held for the passes that look down from above.
 * @param {import('./cell-lod.js').CellLodState} lod - The level of detail's state.
 * @param {number} batchIndex - Index into `lod.shadowBatches`.
 */
export function packShadowVisible(lod, batchIndex) {
  const cut = lod.shadowBatches[batchIndex],
    solid = lod.solidBatches[batchIndex],
    members = lod.shadowMembers[batchIndex],
    meshes = solid ? [cut, solid] : [cut],
    ends = [0, 0],
    seen = [0, 0];
  let needed = 0;
  for (const { lod: at } of members) needed += at?.shadowCount ?? 0;
  for (const mesh of meshes) ensureInstancedCapacity(mesh, needed);
  const targets = meshes.map(copiesOf);
  for (const inView of [true, false]) {
    for (const cell of members) {
      const at = cell.lod;
      if (!at?.shadowCount || (inView && !at.shadowSeen) || (!inView && at.shadowSeen && at.shadowAll)) continue;
      const limit = Math.min(at.activeLimit || at.total, cell.farN),
        source = { matrices: at.sourceMatrix.array };
      for (let k = 0; k < limit; k++) {
        if (!at.shadowAll && !(at.shadowSeen ? at.shadowMask[k] === (inView ? CASTS_IN_VIEW : CASTS_AROUND) : at.shadowMask[k])) continue;
        const to = solid && drawnFar(at, k) ? 1 : 0;
        copyInstance(targets[to], ends[to]++, source, k);
      }
    }
    if (inView) seen.splice(0, 2, ...ends);
  }
  meshes.forEach((mesh, k) => commitShade(mesh, seen[k], ends[k]));
}

// Whether a cell's copy `k` is not drawn in the near form.
const drawnFar = (at, k) => (at.mode === MODE_MIXED ? at.tiers[k] !== TIER_NEAR : at.nearCount === 0);

/**
 * Pack into an impostor batch the copies its cells show as impostors: a cell whose copies are all impostors gives the first so
 * many, and a straddling cell those of its copies in the impostor tier.
 * @param {import('./cell-lod.js').CellLodState} lod - The level of detail's state.
 * @param {number} batchIndex - The impostor batch's index among the level of detail's.
 */
export function packImpostorVisible(lod, batchIndex) {
  const batch = lod.impostorBatches[batchIndex],
    members = lod.impostorMembers[batchIndex],
    hasMirror = Boolean(batch.mesh?.userData?.mirrorBounds);
  let needed = 0;
  for (let i = 0; i < members.length; i++) needed += members[i].lod?.impCount ?? 0;
  if (needed > 0) batch.ensureCapacity?.(needed);
  if (hasMirror) resetMirrorBounds(batch.mesh);
  let end = 0;
  for (const cell of members) {
    const at = cell.lod;
    if (!at || !at.impCount) continue;
    if (hasMirror) growBounds(batch.mesh, at.cx, at.cy, at.cz, at.r);
    const srcMat = at.sourceMatrix.array,
      srcCol = at.sourceColor?.array ?? null,
      species = at.species,
      hashes = at.hImp,
      limit = at.activeLimit;
    if (at.mode === MODE_ALL_IMPOSTOR) {
      for (let k = 0; k < limit; k++) {
        batch.setFromMatrix(end++, srcMat, k * 16, srcCol, k * 3, species, hashes[k]);
      }
    } else if (at.mode === MODE_MIXED) {
      const tiers = at.tiers;
      for (let k = 0; k < limit; k++) {
        if (tiers[k] !== TIER_IMPOSTOR) continue;
        batch.setFromMatrix(end++, srcMat, k * 16, srcCol, k * 3, species, hashes[k]);
      }
    }
  }
  batch.commit(end);
  if (hasMirror) commitMirrorBounds(batch.mesh);
}
