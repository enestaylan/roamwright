/**
 * Setting a cell's own meshes to the choice its copies were given: its near mesh (and an unbatched far copy, where it has one)
 * draws the copies of its tier, from the cell's own buffers while it draws all of them or none, and from a packed copy of
 * those it does while it draws some; and packing what a compact far batch or an impostor batch draws from the cells it holds.
 * @module
 */
import * as THREE from 'three';
import { MODE_ALL_FAR, MODE_ALL_IMPOSTOR, MODE_MIXED, TIER_FAR, TIER_IMPOSTOR, TIER_NEAR } from './cell-lod-cell.js';

// Tells the card that the first `instances` of an instanced attribute have changed and are to be uploaded.
function flagUpload(attribute, instances) {
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0, instances * attribute.itemSize);
  attribute.needsUpdate = true;
}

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
  const lo = cell.lo;
  if (!lo.instanceMatrix) {
    // A far object that is not instanced cannot show a chosen share of the copies: its near mesh shows them all.
    lo.visible = false;
    return;
  }
  if (at.farCount === 0) {
    lo.visible = false;
    return;
  }
  if (at.farCount === at.activeLimit && at.mode === MODE_ALL_FAR) {
    if (lo.instanceMatrix !== at.sourceMatrix) {
      lo.instanceMatrix = at.sourceMatrix;
      if (at.sourceColor) lo.instanceColor = at.sourceColor;
    }
    lo.count = at.activeLimit;
    lo.visible = true;
    return;
  }
  if (!at.loMatrix) {
    at.loMatrix = new THREE.InstancedBufferAttribute(new Float32Array(at.total * 16), 16).setUsage(THREE.DynamicDrawUsage);
    if (at.sourceColor) {
      at.loColor = new THREE.InstancedBufferAttribute(new Float32Array(at.total * 3), 3).setUsage(THREE.DynamicDrawUsage);
    }
  }
  if (lod.choice.farChanged || lo.instanceMatrix !== at.loMatrix) {
    const out = packTier(at, at.loMatrix.array, at.loColor?.array ?? null, TIER_FAR);
    flagUpload(at.loMatrix, out);
    if (at.loColor) flagUpload(at.loColor, out);
  }
  lo.instanceMatrix = at.loMatrix;
  if (at.loColor) lo.instanceColor = at.loColor;
  lo.count = at.farCount;
  lo.visible = true;
}

/**
 * Set a cell's near mesh, and its unbatched far copy where it has one, to the choice made for its copies
 * (`cell-lod-tiers.js`).
 * @param {import('./cell-lod.js').CellLodState} lod - The level of detail's state..
 * @param {import('./cell-lod-cell.js').Cell} cell - The cell, its record already holding the choice.
 * @param {import('./cell-lod-cell.js').CellRecord} at - The cell's record.
 */
export function syncUnbatchedMeshes(lod, cell, at) {
  setNearMesh(lod, cell, at);
  if (cell.lo) setFarCopy(lod, cell, at);
}

/**
 * Pack into a compact far batch the far copies its cells show, in their runs of slots, from each cell's own buffers: a cell
 * whose copies are all far gives its first so many, and a straddling cell those of its copies in the far tier.
 * @param {import('./cell-lod.js').CellLodState} lod - The level of detail's state..
 * @param {number} batchIndex - The batch's index among the level of detail's.
 */
export function packVisible(lod, batchIndex) {
  const mesh = lod.batches[batchIndex],
    dstMat = mesh.instanceMatrix.array,
    dstCol = mesh.instanceColor?.array ?? null;
  let end = 0;
  for (const cell of lod.members[batchIndex]) {
    const at = cell.lod;
    if (!at || !at.farCount) continue;
    const srcMat = at.sourceMatrix.array,
      srcCol = at.sourceColor?.array ?? null;
    if (at.mode === MODE_ALL_FAR) {
      const count = Math.min(at.farCount, cell.farN);
      dstMat.set(srcMat.subarray(0, count * 16), end * 16);
      if (dstCol) {
        if (srcCol) dstCol.set(srcCol.subarray(0, count * 3), end * 3);
        else dstCol.fill(0, end * 3, (end + count) * 3);
      }
      end += count;
    } else if (at.mode === MODE_MIXED) {
      const limit = Math.min(at.activeLimit, cell.farN),
        tiers = at.tiers;
      for (let k = 0; k < limit; k++) {
        if (tiers[k] !== TIER_FAR) continue;
        const mOff = k * 16,
          dOff = end * 16;
        for (let e = 0; e < 16; e++) dstMat[dOff + e] = srcMat[mOff + e];
        if (dstCol) {
          const cOff = k * 3,
            dcOff = end * 3;
          if (srcCol) {
            dstCol[dcOff] = srcCol[cOff];
            dstCol[dcOff + 1] = srcCol[cOff + 1];
            dstCol[dcOff + 2] = srcCol[cOff + 2];
          } else {
            dstCol[dcOff] = dstCol[dcOff + 1] = dstCol[dcOff + 2] = 0;
          }
        }
        end++;
      }
    }
  }
  mesh.count = end;
  if (!end) return;
  flagUpload(mesh.instanceMatrix, end);
  if (mesh.instanceColor) flagUpload(mesh.instanceColor, end);
}

/**
 * Pack into an impostor batch the copies its cells show as impostors: a cell whose copies are all impostors gives the first so
 * many, and a straddling cell those of its copies in the impostor tier.
 * @param {import('./cell-lod.js').CellLodState} lod - The level of detail's state..
 * @param {number} batchIndex - The impostor batch's index among the level of detail's.
 */
export function packImpostorVisible(lod, batchIndex) {
  const batch = lod.impostorBatches[batchIndex];
  let end = 0;
  for (const cell of lod.impostorMembers[batchIndex]) {
    const at = cell.lod;
    if (!at || !at.impCount) continue;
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
}
