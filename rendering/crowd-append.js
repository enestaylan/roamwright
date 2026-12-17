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
import { foldOf, rowsAtOnce } from './crowd-rows.js';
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

/**
 * Allocates a grown RGBA float pose texture, copies existing rows verbatim and writes appended tints, yielding once the
 * array is allocated and after each `bandBytes` of rows copied (allocation and copy of a town's tens of thousands of rows
 * at once held a frame 25-30 ms); its return value is `{ texture, fold, poseCapacity, poseCapacityRows }`.
 */
export function* growPoseRows(oldTexture, startRow, totalPeople, currentCapacity, tints, addedPeople, bandBytes = Infinity) {
  const newCap = growCrowdCapacity(currentCapacity, totalPeople),
    newFold = foldOf(newCap),
    newRows = Math.ceil(newCap / newFold),
    newData = new Float32Array(CROWD_POSE_WIDTH * newFold * newRows * 4),
    oldData = oldTexture.image.data,
    end = startRow * CROWD_POSE_WIDTH * 4,
    band = Math.max(CROWD_POSE_WIDTH * 4, Math.floor(bandBytes / 4));
  if (end > 0 && bandBytes < Infinity) yield 'allocated';
  for (let at = 0; at < end; at += band) {
    newData.set(oldData.subarray(at, Math.min(end, at + band)), at);
    if (at + band < end) yield at;
  }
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
  const grown = yield* growPoseRows(poseTexture, startRow, totalPeople, activeBatches.poseCapacity, tints, addedPeople, bandBytes);
  Object.assign(plan, grown);
  if (!uploadTexture) return;
  // Give a frame back between allocating/copying the grown Float32Array and allocating/uploading GPU storage.
  yield 'grow';
  const populatedRows = Math.ceil(totalPeople / grown.fold);
  yield* sendPoseRows(grown.texture, 0, populatedRows, grown.poseCapacityRows, uploadTexture, bandBytes);
  plan.sent = true;
}

// The far batch pairs every member has a row in, grown together when the crowd outgrows them.
const FAR_BATCHES = ['distant', 'unshadowed', 'remote', 'remoteUnshadowed'];
// A look's batches keep room for a few more of its wearers than it has, so the next set's few do not grow them again.
const LOOK_HEADROOM = { minHeadroom: 64, maxHeadroom: 1024 };

// Grows `names` of `activeBatches` to hold `needed` instances, one batch a step: each grow allocates and copies the batch's
// instance buffers and is uploaded whole by the next frame that draws it, so two in one frame stack both.
function* growBatches(scene, activeBatches, names, needed) {
  const nextCap = growCrowdCapacity(activeBatches[names[0]].capacity, needed);
  for (const name of names) {
    growCrowdBatch(scene, activeBatches[name], nextCap);
    yield name;
  }
}

// Adds or grows one far form drawn as a pair (press or mass): its walk baked in one step, the pair made in the next.
function* farPairSteps({ scene, activeBatches, fars, walkTextures, crowdMaterial, bakeWalksOnce }, form, rows) {
  const has = form === 'press' ? 'hasPress' : 'hasMass',
    unshadowed = form + 'Unshadowed';
  if (!activeBatches[has]) {
    bakeWalksOnce(form === 'press' ? fars.slice(0, 3) : fars);
    yield form + ' walk';
    const at = form === 'press' ? 2 : 3,
      label = form === 'press' ? 'Crowd press' : 'Crowd mass';
    const [pairUnshadowed, pair] = createFarCrowdPair(
      scene,
      fars[at],
      walkTextures[at],
      growCrowdCapacity(0, rows),
      crowdMaterial,
      label,
      false,
    );
    activeBatches[form] = pair;
    activeBatches[unshadowed] = pairUnshadowed;
    activeBatches.batches.push(pair, pairUnshadowed);
    activeBatches[has] = true;
    yield form;
  } else if (rows > activeBatches[form].capacity) yield* growBatches(scene, activeBatches, [form, unshadowed], rows);
}

/**
 * Commits an incremental crowd append onto `activeBatches` in place, a step at a time: a generator that yields after each
 * heavy part, so a caller that breathes between steps never runs a whole commit in one frame. The parts are a far batch
 * grown (one per step), a press or mass form's walk baked and its pair made, and a look's batches raised or grown (one look
 * per step); its return value is the (possibly replaced) active pose texture, or `null` when `current()` (the manager's active
 * batches) stopped being these batches, or they were appended to, between two steps (nothing more is done to them, and
 * the plan is left uncommitted).
 *
 * Until the last step every frame drawn in between sees the crowd as it was: the steps only make room (capacity a
 * committed member never needs, or batches no committed member draws in), and the members, their rows, the pose texture,
 * the counts and `groupCount` (which bounds what the per-frame update walks) are committed together in the last one.
 * Existing members retain their rows and poses; existing `InstancedMesh` batches are reused whenever their capacity suffices.
 */
export function* appendBatchSteps(context) {
  const {
    activeBatches,
    poseTexture,
    poseU,
    fars,
    allGroups,
    plan,
    looks,
    figures,
    uploadTexture,
    bandBytes,
    makeVariant,
    makeLookBatches,
    raiseLook,
    current = () => activeBatches,
  } = context;
  // the batches still active, and appended to by no one else meanwhile
  const count = activeBatches.groupCount,
    isCurrent = () => current() === activeBatches && activeBatches.groupCount === count;
  const { startRow, addedPeople, totalPeople, addedSizes, members, lookOf, paces, strides, tints, addedPressCount } = plan;
  // a step that would act on batches no longer active is never run
  const stillCurrent = function* (steps) {
    for (let r = steps.next(); !r.done; r = steps.next()) {
      yield r.value;
      if (!isCurrent()) return false;
    }
    return true;
  };

  if (totalPeople > activeBatches.distant.capacity) {
    if (!(yield* stillCurrent(growBatches(context.scene, activeBatches, FAR_BATCHES, totalPeople)))) return null;
  }
  // the press pair holds a row for each pressed member, or for every member where any far figure may be drawn there
  const pressCount = activeBatches.pressCount + addedPressCount,
    pressRows = activeBatches.farPress ? totalPeople : pressCount;
  if (pressRows > 0 && fars.length > 2 && !(yield* stillCurrent(farPairSteps(context, 'press', pressRows)))) return null;
  if (activeBatches.farMass && totalPeople > 0 && fars.length > 3 && !(yield* stillCurrent(farPairSteps(context, 'mass', totalPeople))))
    return null;

  const sizes = Uint32Array.from(activeBatches.sizes);
  for (let i = 0; i < looks.length; i++) {
    if (!addedSizes[i]) continue;
    sizes[i] += addedSizes[i];
    let v = activeBatches.variants[i];
    if (!v) {
      // a look no committed member wears: its variant and batches stand unused until the last step
      v = makeVariant(i, sizes[i], activeBatches.mat, activeBatches.first, activeBatches.casting);
      activeBatches.variants[i] = v;
      if (!figures[i]) continue;
      raiseLook(v, activeBatches.batches);
    } else {
      v.size = sizes[i];
      if (!v.lod) continue;
      if (!v.lod.length) v.lod = makeLookBatches(v, activeBatches.batches, growCrowdCapacity(0, v.size, LOOK_HEADROOM));
      else if (v.size > v.lod[0].capacity) {
        const nextLookCap = growCrowdCapacity(v.lod[0].capacity, v.size, LOOK_HEADROOM);
        for (const batch of v.lod) growCrowdBatch(context.scene, batch, nextLookCap);
      } else continue;
    }
    yield 'look ' + i;
    if (!isCurrent()) return null;
  }

  // the last step: the members join, with their rows and the pose texture that holds them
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
            // drain synchronously: a plan not sent ahead (an unpaced append) is sent with its commit
          }
        } else {
          nextPoseTexture.image.height = activeBatches.poseCapacityRows;
          nextPoseTexture.clearUpdateRanges();
          nextPoseTexture.needsUpdate = true;
        }
      }
    } else {
      const grown = rowsAtOnce(growPoseRows(nextPoseTexture, startRow, totalPeople, activeBatches.poseCapacity, tints, addedPeople));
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
  activeBatches.pressCount = pressCount;
  activeBatches.sizes = sizes;
  activeBatches.groupCount = allGroups.length;
  activeBatches.groups = allGroups.slice();
  return nextPoseTexture;
}
