/**
 * Incremental crowd batch and pose-texture growth helpers used by `crowd-batches.js`:
 * uploads contiguous pose-texture row bands, appends new member tints into reserved tail rows
 * (or grows the pose texture preserving existing rows verbatim), and grows only overflowed
 * instanced batches in place.
 * @module
 */

import * as THREE from 'three';
import { geometryView } from '../geometry/builder.js';
import { CROWD_BONES } from '../geometry/crowd-weld.js';
import { CROWD_POSE_WIDTH } from './crowd-rig.js';
import { foldOf } from './crowd-rows.js';
import { castCrowdShadow, createCrowdBatch, createFarCrowdPair, growCrowdBatch, growCrowdCapacity } from './crowd-skinning.js';

const LOOK_LEVELS = [' near', ' medium', ' light'];

/** Creates the 3 LOD instanced batches and shadow proxies for one raised crowd look. */
export function createLookBatches(scene, figures, v, batches, capacity) {
  const { geos } = figures[v.i];
  return capacity
    ? geos.map((geo, level) => {
        const batch = createCrowdBatch(
          scene,
          geometryView(geo),
          capacity,
          v.mat,
          v.casting,
          'Crowd ' + v.kind + LOOK_LEVELS[level],
          false,
          v.first,
        );
        castCrowdShadow(scene, batch, geometryView(geos[2]), v.casting, capacity);
        batches.push(batch);
        return batch;
      })
    : [];
}

/** Streams a freshly planned pose texture to the GPU in `bandBytes` slices. */
export function* sendFullPoseRows(rows, uploadTexture, bandBytes) {
  const width = CROWD_POSE_WIDTH * rows.fold,
    height = Math.ceil(rows.people / rows.fold);
  rows.texture = new THREE.DataTexture(rows.data, width, height, THREE.RGBAFormat, THREE.FloatType);
  if (!uploadTexture) return;
  yield* sendPoseRows(rows.texture, 0, height, height, uploadTexture, bandBytes);
  rows.sent = true;
}

/** Creates one variant slot descriptor for `looks[i]`. */
export function makeCrowdVariant(looks, i, size, mat, first, casting) {
  const [kind, look] = looks[i];
  return {
    i,
    kind,
    look,
    tall: look.h || 1,
    size,
    mat,
    first,
    casting,
    lod: null,
    head: null,
    lidA: 0,
    cloak: null,
    rig: null,
    grip: null,
    firewood: false,
    carryBend: 0,
  };
}

/** Returns whether `allGroups` is an append-only extension of `activeBatches.groups`. */
export function canAppendGroups(activeBatches, poseTexture, allGroups) {
  if (!activeBatches || !poseTexture || allGroups.length <= activeBatches.groupCount) return false;
  const prev = activeBatches.groups;
  if (!prev || prev.length !== activeBatches.groupCount) return false;
  for (let i = 0; i < prev.length; i++) if (prev[i] !== allGroups[i]) return false;
  return true;
}

/** Writes compact 12-float-per-member tints (`c1`, `skin`, `hair`) into `data` starting at `startRow`. */
export function writeAppendTints(data, startRow, tints, addedPeople) {
  for (let k = 0; k < addedPeople; k++) {
    const src = k * 12,
      dst = ((startRow + k) * CROWD_POSE_WIDTH + CROWD_BONES * 3) * 4;
    for (let j = 0; j < 12; j++) data[dst + j] = tints[src + j];
  }
}

/** Sends contiguous texel rows `[yStart, yEndExclusive)` of a pose texture in `bandBytes` slices. */
export function* sendPoseRows(texture, yStart, yEndExclusive, capacityRows, uploadTexture, bandBytes) {
  if (!uploadTexture || yStart >= yEndExclusive) return;
  const width = texture.image.width,
    rowFloats = width * 4,
    band = Math.max(1, Math.floor(bandBytes / (rowFloats * 4)));
  for (let y = yStart; y < yEndExclusive; y += band) {
    const rowsInBand = Math.min(yEndExclusive - y, band);
    if (uploadTexture.bandUpload) {
      texture.image.height = capacityRows;
      uploadTexture(texture, y, rowsInBand);
    } else {
      for (let r = y; r < y + rowsInBand; r++) texture.addUpdateRange(r * rowFloats, rowFloats);
      texture.needsUpdate = true;
      uploadTexture(texture);
    }
    yield y;
  }
}

/** Allocates a grown RGBA float pose texture, copies existing rows verbatim, and writes appended tints. */
export function growPoseDataTexture(oldTexture, startRow, totalPeople, currentCapacity, tints, addedPeople) {
  const newCap = growCrowdCapacity(currentCapacity, totalPeople),
    newFold = foldOf(newCap),
    newRows = Math.ceil(newCap / newFold),
    newData = new Float32Array(CROWD_POSE_WIDTH * newFold * newRows * 4);
  if (startRow > 0) newData.set(oldTexture.image.data.subarray(0, startRow * CROWD_POSE_WIDTH * 4));
  writeAppendTints(newData, startRow, tints, addedPeople);
  return {
    texture: new THREE.DataTexture(newData, CROWD_POSE_WIDTH * newFold, newRows, THREE.RGBAFormat, THREE.FloatType),
    fold: newFold,
    poseCapacity: newFold * newRows,
    poseCapacityRows: newRows,
  };
}

/**
 * Prepares and streams only the pose-texture rows needed for an incremental append plan.
 * Fits in place when `plan.totalPeople <= activeBatches.poseCapacity`; otherwise allocates a grown
 * texture and uploads only populated rows in bands.
 */
export function* sendPoseAppendPlan(activeBatches, poseTexture, plan, uploadTexture, bandBytes) {
  if (!activeBatches || !poseTexture || plan.addedPeople === 0) return;
  const { startRow, addedPeople, totalPeople, tints } = plan;
  if (totalPeople <= activeBatches.poseCapacity) {
    writeAppendTints(poseTexture.image.data, startRow, tints, addedPeople);
    plan.written = true;
    if (!uploadTexture) return;
    const fold = activeBatches.poseFold,
      y0 = Math.floor(startRow / fold),
      y1 = Math.floor((totalPeople - 1) / fold) + 1;
    yield* sendPoseRows(poseTexture, y0, y1, activeBatches.poseCapacityRows, uploadTexture, bandBytes);
    plan.sent = true;
    return;
  }
  const grown = growPoseDataTexture(poseTexture, startRow, totalPeople, activeBatches.poseCapacity, tints, addedPeople);
  Object.assign(plan, grown);
  if (!uploadTexture) return;
  // Give a frame back between allocating/copying the grown Float32Array and allocating/uploading GPU storage.
  yield 'grow';
  const populatedRows = Math.ceil(totalPeople / grown.fold);
  yield* sendPoseRows(grown.texture, 0, populatedRows, grown.poseCapacityRows, uploadTexture, bandBytes);
  plan.sent = true;
}

/**
 * Commits an incremental crowd append onto `activeBatches` in place, returning the (possibly replaced)
 * active pose texture. Existing members retain their rows and poses; existing `InstancedMesh` batches
 * are reused whenever their capacity suffices.
 */
export function applyAppendedBatches({
  scene,
  activeBatches,
  poseTexture,
  poseU,
  fars,
  allGroups,
  plan,
  looks,
  figures,
  walkTextures,
  uploadTexture,
  bandBytes,
  bakeWalksOnce,
  crowdMaterial,
  makeVariant,
  makeLookBatches,
  raiseLook,
}) {
  const { startRow, addedPeople, totalPeople, addedSizes, members, lookOf, paces, strides, tints, addedPressCount } = plan;
  for (let k = 0; k < addedPeople; k++) {
    const g = members[k];
    g.look = lookOf[k];
    g.row = startRow + k;
    g.lod = 0;
    g.dir = g.yaw;
    g.pace = paces[k];
    g.stride = strides[k];
  }

  let nextPoseTexture = poseTexture;
  if (addedPeople > 0) {
    if (plan.texture) {
      nextPoseTexture.dispose();
      nextPoseTexture = plan.texture;
      poseU.value = nextPoseTexture;
      activeBatches.poseCapacity = plan.poseCapacity;
      activeBatches.poseCapacityRows = plan.poseCapacityRows;
      activeBatches.poseFold = plan.fold;
      if (!plan.sent) nextPoseTexture.needsUpdate = true;
    } else if (totalPeople <= activeBatches.poseCapacity) {
      if (!plan.written) writeAppendTints(nextPoseTexture.image.data, startRow, tints, addedPeople);
      if (!plan.sent) {
        if (uploadTexture) {
          const fold = activeBatches.poseFold,
            y0 = Math.floor(startRow / fold),
            y1 = Math.floor((totalPeople - 1) / fold) + 1;
          for (const _band of sendPoseRows(nextPoseTexture, y0, y1, activeBatches.poseCapacityRows, uploadTexture, bandBytes)) {
            // drain synchronously when appendCrowdBatches is called without prior pacing
          }
        } else {
          nextPoseTexture.image.height = activeBatches.poseCapacityRows;
          nextPoseTexture.clearUpdateRanges();
          nextPoseTexture.needsUpdate = true;
        }
      }
    } else {
      const grown = growPoseDataTexture(nextPoseTexture, startRow, totalPeople, activeBatches.poseCapacity, tints, addedPeople);
      nextPoseTexture.dispose();
      nextPoseTexture = grown.texture;
      nextPoseTexture.needsUpdate = true;
      poseU.value = nextPoseTexture;
      activeBatches.poseCapacity = grown.poseCapacity;
      activeBatches.poseCapacityRows = grown.poseCapacityRows;
      activeBatches.poseFold = grown.fold;
    }
  }

  activeBatches.people = totalPeople;
  if (totalPeople > activeBatches.distant.capacity) {
    const nextFarCap = growCrowdCapacity(activeBatches.distant.capacity, totalPeople);
    growCrowdBatch(scene, activeBatches.distant, nextFarCap);
    growCrowdBatch(scene, activeBatches.unshadowed, nextFarCap);
    growCrowdBatch(scene, activeBatches.remote, nextFarCap);
    growCrowdBatch(scene, activeBatches.remoteUnshadowed, nextFarCap);
  }

  activeBatches.pressCount += addedPressCount;
  // the press pair holds a row for each pressed member, or for every member where any far figure may be drawn there
  const pressRows = activeBatches.farPress ? totalPeople : activeBatches.pressCount;
  if (pressRows > 0 && fars.length > 2) {
    if (!activeBatches.hasPress) {
      bakeWalksOnce(fars.slice(0, 3));
      const pressCap = growCrowdCapacity(0, pressRows);
      const [pressUnshadowed, press] = createFarCrowdPair(scene, fars[2], walkTextures[2], pressCap, crowdMaterial, 'Crowd press', false);
      activeBatches.press = press;
      activeBatches.pressUnshadowed = pressUnshadowed;
      activeBatches.batches.push(press, pressUnshadowed);
      activeBatches.hasPress = true;
    } else if (pressRows > activeBatches.press.capacity) {
      const nextPressCap = growCrowdCapacity(activeBatches.press.capacity, pressRows);
      growCrowdBatch(scene, activeBatches.press, nextPressCap);
      growCrowdBatch(scene, activeBatches.pressUnshadowed, nextPressCap);
    }
  }
  if (activeBatches.farMass && totalPeople > 0 && fars.length > 3) {
    if (!activeBatches.hasMass) {
      bakeWalksOnce(fars);
      const massCap = growCrowdCapacity(0, totalPeople);
      const [massUnshadowed, mass] = createFarCrowdPair(scene, fars[3], walkTextures[3], massCap, crowdMaterial, 'Crowd mass', false);
      activeBatches.mass = mass;
      activeBatches.massUnshadowed = massUnshadowed;
      activeBatches.batches.push(mass, massUnshadowed);
      activeBatches.hasMass = true;
    } else if (totalPeople > activeBatches.mass.capacity) {
      const nextMassCap = growCrowdCapacity(activeBatches.mass.capacity, totalPeople);
      growCrowdBatch(scene, activeBatches.mass, nextMassCap);
      growCrowdBatch(scene, activeBatches.massUnshadowed, nextMassCap);
    }
  }

  for (let i = 0; i < looks.length; i++) {
    if (!addedSizes[i]) continue;
    activeBatches.sizes[i] += addedSizes[i];
    let v = activeBatches.variants[i];
    if (!v) {
      v = makeVariant(i, activeBatches.sizes[i], activeBatches.mat, activeBatches.first, activeBatches.casting);
      activeBatches.variants[i] = v;
      if (figures[i]) raiseLook(v, activeBatches.batches);
      continue;
    }
    v.size = activeBatches.sizes[i];
    if (v.lod) {
      if (!v.lod.length) {
        v.lod = makeLookBatches(v, activeBatches.batches, growCrowdCapacity(0, v.size, { minHeadroom: 64, maxHeadroom: 1024 }));
      } else if (v.size > v.lod[0].capacity) {
        const nextLookCap = growCrowdCapacity(v.lod[0].capacity, v.size, { minHeadroom: 64, maxHeadroom: 1024 });
        for (const batch of v.lod) growCrowdBatch(scene, batch, nextLookCap);
      }
    }
  }

  activeBatches.groupCount = allGroups.length;
  activeBatches.groups = allGroups.slice();
  return nextPoseTexture;
}
