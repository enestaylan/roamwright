/**
 * The beasts of a running herd that have come to a halt, each kept at the place it will stop so that nothing jumps when it does.
 *
 * @level place
 * @module
 */

import * as THREE from 'three';
import { placeAt } from '../../geometry/builder/placement.js';
import { MIX_SLOTS, PoseMix } from '../../motion/bodies/pose-mix.js';
import { posedGeometry, releasePosed } from '../bodies/pose-table.js';

const MIX_AT = 19,
  STRIDE = MIX_AT + MIX_SLOTS, // the matrix, then its linear RGB tint and the mix of the way it stands, uploaded together
  _mix = new PoseMix();

class StandingMesh extends THREE.InstancedMesh {
  constructor(stand, materials, capacity, casts) {
    super(stand, materials.surface, 0);
    this.stand = stand;
    this.materials = materials;
    this.customDepthMaterial = materials.depth;
    this.customDistanceMaterial = materials.distance;
    this.records = new THREE.InstancedInterleavedBuffer(new Float32Array(capacity * STRIDE), STRIDE).setUsage(THREE.DynamicDrawUsage);
    this.instanceMatrix = new THREE.InterleavedBufferAttribute(this.records, 16, 0);
    this.instanceColor = new THREE.InterleavedBufferAttribute(this.records, 3, 16);
    this.geometry = posedGeometry(stand, this.records, MIX_AT);
    this.owners = new Int32Array(capacity).fill(-1);
    this.userData.mirrorBox = new THREE.Box3();
    this.firstWrite = capacity;
    this.endWrite = 0;
    this.userData.still = true;
    this.frustumCulled = false;
    this.castShadow = casts;
    this.receiveShadow = true;
    this.visible = false;
    this.userData.warmWhenEmpty = true;
    this.name = casts ? 'herd run' : 'herd run unshadowed';
  }

  getMatrixAt(slot, matrix) {
    return matrix.fromArray(this.records.array, slot * STRIDE);
  }

  setMatrixAt(slot, matrix) {
    matrix.toArray(this.records.array, slot * STRIDE);
  }

  getColorAt(slot, colour) {
    return colour.fromArray(this.records.array, slot * STRIDE + 16);
  }

  setColorAt(slot, colour) {
    colour.toArray(this.records.array, slot * STRIDE + 16);
  }

  changed(slot) {
    this.firstWrite = Math.min(this.firstWrite, slot);
    this.endWrite = Math.max(this.endWrite, slot + 1);
  }

  store(slot, i, place, tint, pose) {
    placeAt(this.records.array, slot * STRIDE, place);
    _mix.begin().add(pose, 1);
    _mix.write(this.records.array, slot * STRIDE + MIX_AT, true);
    this.setColorAt(slot, tint);
    this.owners[slot] = i;
  }

  include(place, pad) {
    // A removal only makes this conservative bound larger than necessary. Reset it when the batch empties.
    const { min, max } = this.userData.mirrorBox;
    min.set(Math.min(min.x, place.x - pad), Math.min(min.y, place.y - pad), Math.min(min.z, place.z - pad));
    max.set(Math.max(max.x, place.x + pad), Math.max(max.y, place.y + pad), Math.max(max.z, place.z + pad));
  }

  flush() {
    this.visible = this.count > 0;
    if (!this.count) this.userData.mirrorBox.makeEmpty();
    const end = this.endWrite;
    if (end > this.firstWrite) {
      const data = this.records;
      // A shadow-only or hidden pass can skip an upload. Include outstanding writes until Three consumes the range.
      const pending = data.updateRanges[0];
      const start = Math.min(this.firstWrite * STRIDE, pending?.start ?? Infinity),
        stop = Math.max(end * STRIDE, pending ? pending.start + pending.count : 0);
      data.clearUpdateRanges();
      data.addUpdateRange(start, stop - start);
      data.needsUpdate = true;
    }
    this.firstWrite = this.records.count;
    this.endWrite = 0;
  }

  dispose() {
    releasePosed(this.geometry);
    // Three releases the attribute views' shared GL buffer on the mesh dispose event.
    THREE.Mesh.prototype.dispose.call(this);
  }
}

/**
 * Reserves a logical place for each beast in halt order. Each camera and level uses the dense prefix of its visible reservations.
 *
 * @param {object} run The planned run: how many beasts, which are grown, where each halts.
 * @param {THREE.Object3D} group What the meshes are added to.
 * @returns {object} `meshes`, and `add`, `reserve`, `leave`, `request` and `join`, which move a beast in and out of them.
 */
export function herdRunStills(run, group) {
  const order = Uint32Array.from({ length: run.count }, (_, i) => i),
    halt = i => run.halt[i < run.adults ? i : run.mother[i]];
  order.sort((a, b) => halt(a) - halt(b) || a - b);
  const meshes = [],
    membership = new Int32Array(run.count).fill(-1),
    slots = new Uint32Array(run.count),
    rankOf = new Uint32Array(run.count),
    requested = new Int32Array(run.count).fill(-1);
  for (let rank = 0; rank < order.length; rank++) rankOf[order[rank]] = rank;
  let first = order.length,
    end = 0;

  // One batch of a level's standing skin, drawn with that level's materials (`poseTableMaterials`)
  function add(stand, materials, casts, room) {
    const mesh = new StandingMesh(stand, materials, room, casts);
    group.add(mesh);
    return meshes.push(mesh) - 1;
  }
  // Fill each level's prepared slots in predicted join order, with its final transforms and tints. If culling or a
  // cue skips a reservation, the next visible beast takes the slot so the submitted instances always stay dense.
  function reserve(batchesOf, placementOf, tintOf, frameOf) {
    const used = new Uint32Array(meshes.length);
    for (const i of order) {
      const place = placementOf(i),
        tint = tintOf(i);
      for (const level of batchesOf(i))
        for (const id of level.still) {
          const slot = used[id]++;
          if (slot < meshes[id].records.count) meshes[id].store(slot, i, place, tint, frameOf(i));
        }
    }
  }

  function leave(i) {
    const id = membership[i];
    if (id < 0) return;
    const mesh = meshes[id],
      slot = slots[i],
      last = --mesh.count;
    membership[i] = -1;
    if (slot === last) return;
    mesh.records.array.copyWithin(slot * STRIDE, last * STRIDE, (last + 1) * STRIDE);
    const moved = mesh.owners[last];
    slots[moved] = slot;
    mesh.owners[slot] = moved;
    mesh.changed(slot);
  }
  function request(i, id) {
    if (membership[i] === id) return;
    leave(i);
    const rank = rankOf[i];
    requested[rank] = id;
    first = Math.min(first, rank);
    end = Math.max(end, rank + 1);
  }
  function grow(id, old) {
    const mesh = new StandingMesh(old.stand, old.materials, old.records.count * 2, old.castShadow);
    mesh.records.array.set(old.records.array);
    mesh.owners.set(old.owners);
    mesh.count = old.count;
    mesh.userData.mirrorBox.copy(old.userData.mirrorBox);
    group.add(mesh);
    old.removeFromParent();
    old.dispose();
    return (meshes[id] = mesh);
  }
  function join(limit, placementOf, tintOf, frameOf, wait, pad) {
    for (let rank = first; rank < end; rank++) {
      const id = requested[rank];
      if (id < 0) continue;
      requested[rank] = -1;
      const i = order[rank];
      if (limit <= 0) {
        wait(i, id);
        continue;
      }
      limit--;
      let mesh = meshes[id];
      if (mesh.count === mesh.records.count) mesh = grow(id, mesh);
      const slot = mesh.count++;
      const place = placementOf(i);
      if (mesh.owners[slot] !== i) {
        mesh.store(slot, i, place, tintOf(i), frameOf(i));
        mesh.changed(slot);
      }
      mesh.include(place, pad);
      membership[i] = id;
      slots[i] = slot;
    }
    first = order.length;
    end = 0;
  }
  return { meshes, add, reserve, leave, request, join };
}
