/**
 * The blocks a quarter of a town is drawn in, and how the mesh of each is set up.
 *
 * @level place
 * @module
 */

import { EDGED_KEYS } from '../../geometry/builder/house-kit-palette.js';
import { quadParts } from '../../geometry/meshes/quad-parts.js';
import { wornQuads } from '../../geometry/meshes/worn-parts.js';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { insertPartGroups } from '../../geometry/meshes/part-ranges.js';

const PADDED = true;
const castsShadow = kind => kind !== 'glass' && kind !== 'trim' && kind !== 'stain';
const outOfMirror = kind => kind === 'wood' || kind === 'trim' || kind === 'cloth' || kind === 'stain';

/**
 * The block of a quarter a house's spec falls in (cells `quarter.cs` metres square), made the first time one does.
 * Its fields: d, metres from the viewer when last looked at; rank, from where the viewer will be (nearest); held, a bit for
 * each kind of the kit built (HOUSE_KEYS's order); lean, its shell built lean; pieces, [batch, id, kind, triangles, bytes] of each
 * built kind that has any; fading, its own meshes while what was built last dissolves in; replaced, the town's simple houses
 * under it hidden; bytes, their charge against the streaming budget.
 *
 * @param {object} quarter A quarter (`cs`, `cells`, `list`).
 * @param {{ x: number, z: number }} spec A house's spec.
 * @returns {object} The block.
 */
export function cellOf(quarter, spec) {
  const cellSize = quarter.cs,
    gx = Math.floor(spec.x / cellSize),
    gz = Math.floor(spec.z / cellSize),
    k = gx + ':' + gz;
  let cell = quarter.cells.get(k);
  if (cell) return cell;
  cell = {
    quarter,
    specs: [],
    ids: [],
    x: (gx + 0.5) * cellSize,
    z: (gz + 0.5) * cellSize,
    d: 0,
    rank: 0,
    held: 0,
    lean: false,
    pieces: [],
    fading: null,
    replaced: false,
    bytes: 0,
  };
  quarter.cells.set(k, cell);
  quarter.list.push(cell);
  return cell;
}

/**
 * Configure shadow casting, receiving, matrix caching, and reflection-layer membership for a
 * settlement quarter batch mesh.
 *
 * @param {import('three').Object3D} mesh Quarter batch or dissolve view mesh.
 * @param {string} kind Kit kind key (`wall`, `wood`, `glass`, etc.).
 */
export function dressQuarterBatch(mesh, kind) {
  mesh.castShadow = castsShadow(kind);
  mesh.receiveShadow = kind !== 'stain';
  mesh.matrixAutoUpdate = false;
  const fine = outOfMirror(kind);
  if ('farShadow' in mesh) mesh.farShadow = !fine;
  if (!fine) return;
  mesh.layers.disable(0); // drawn on layer 1 alone, which the mirror and coarse far shadow leave out (keeping a still caster's mark)
  mesh.layers.enable(1);
}

/**
 * Total byte length of a kit part's typed arrays.
 *
 * @param {Record<string, ArrayBufferView>} parts Part attribute arrays.
 * @returns {number}
 */
const partBytes = parts => Object.values(parts).reduce((sum, array) => sum + array.byteLength, 0);

/**
 * Combine worker-built and main-thread house arrays for a quarter block in the block's house order.
 *
 * @param {object} block Block build job state.
 * @param {readonly string[]} kitKeys Ordered kit kind keys.
 * @returns {{ parts: Array<object | null>, windows: number[], spheres: Array<object> | null }}
 */
function assembleBlockParts(block, kitKeys) {
  const { pool: built, want } = block;
  const parts = kitKeys.map((k, i) => {
    if (!((want >> i) & 1)) return null;
    return block.B ? block.B[k].parts(true, PADDED) : built.kits[i];
  });
  if (!built) return { parts, windows: block.lit.flat(), spheres: null };
  if (!block.mine.length) return { parts, windows: built.lit.flat(), spheres: built.spheres };
  const insertAt = [],
    windows = [];
  let local = 0,
    sent = 0;
  for (const spec of block.c.specs) {
    if (spec === block.mine[local]) windows.push(...block.lit[local++]);
    else {
      insertAt.push(block.ends[local - 1]);
      windows.push(...built.lit[sent++]);
    }
  }
  return { parts: insertPartGroups(parts, built.kits, insertAt, built.ends), windows, spheres: null };
}

/**
 * Prepare a block's per-kind geometry entries once so live frames can verify batch capacity via
 * `PieceBatch.canFit` before claiming GPU slots.
 *
 * @param {object} block Block build job state.
 * @param {readonly string[]} kitKeys Ordered kit kind keys.
 * @param {boolean} quadFaces Whether the quarter packs four-vertex faces for a shared quad index.
 * @returns {{ windows: number[], entries: Array<object> }}
 */
export function prepareBlockEntries(block, kitKeys, quadFaces) {
  if (block.prepared) return block.prepared;
  const { parts, windows, spheres } = assembleBlockParts(block, kitKeys),
    fromWorker = quadFaces && block.pool && !block.mine.length,
    entries = [];
  kitKeys.forEach((k, kit) => {
    const part = parts[kit];
    if (!part?.position.length) return;
    const sourceVertices = fromWorker ? block.pool.ends.at(-1)[kit] / 3 : part.position.length / 3,
      packed = quadFaces && !fromWorker ? (EDGED_KEYS.includes(k) ? wornQuads : quadParts)(part) : part,
      vCount = packed.position.length / 3,
      iCount = packed.index ? packed.index.length : vCount;
    entries.push({ kit, k, part, packed, sourceVertices, sphere: spheres?.[kit], vCount, iCount });
  });
  block.pool = block.B = null;
  return (block.prepared = { windows, entries });
}

/**
 * Start paced uploads for every prepared kind of a block into the quarter's `PieceBatch`es.
 *
 * @param {object} block Block build job state.
 * @param {Record<string, object>} batches Map of kit kind to `PieceBatch`.
 * @param {readonly string[]} kitKeys Ordered kit kind keys.
 * @param {boolean} quadFaces Whether the quarter uses shared quad indices.
 * @returns {number} Total residency charge (triangle-list bytes) of the sending block.
 */
export function beginBlockUploads(block, batches, kitKeys, quadFaces) {
  const { windows, entries } = prepareBlockEntries(block, kitKeys, quadFaces);
  block.sending = { windows, pieces: [] };
  let sendingBytes = 0;
  for (const { kit, k, part, packed, sourceVertices, sphere } of entries) {
    const batch = batches[k],
      ticket = batch.upload(geometryOf(packed, sphere)),
      // Keep the reach and eviction budget in the original triangle-list bytes.
      bytes = (partBytes(part) / (part.position.length / 3)) * sourceVertices;
    sendingBytes += bytes;
    block.sending.pieces.push({ kit, batch, ticket, bytes, tris: sourceVertices / 3 });
  }
  block.prepared = null;
  return sendingBytes;
}

/**
 * Step a sending block's piece uploads up to `bytes`; returns the GPU bytes written this frame.
 *
 * @param {object} b Block build job state with `b.sending`.
 * @param {number} bytes Remaining upload budget for this frame.
 * @returns {number}
 */
export function stepBlockUploads(b, bytes) {
  let wrote = 0;
  for (const piece of b.sending.pieces) {
    if (piece.ticket.id >= 0) continue;
    while (piece.ticket.id < 0 && wrote < bytes) wrote += piece.batch.stepUpload(piece.ticket, bytes - wrote);
    if (piece.ticket.id < 0) break;
  }
  return wrote;
}

/**
 * Verify every batch needed by `entries` can fit them without a synchronous resize; any short batch
 * begins paced ahead-of-need growth via `prepareRoom`. Returns `true` when sending must wait.
 *
 * @param {Array<object>} entries Prepared block entries from {@link prepareBlockEntries}.
 * @param {Record<string, object>} batches Map of kit kind to `PieceBatch`.
 * @returns {boolean}
 */
export function deferForBatchRoom(entries, batches) {
  let blocked = false;
  for (const entry of entries) {
    const batch = batches[entry.k];
    if (batch.canFit && !batch.canFit(entry.vCount, entry.iCount)) {
      batch.prepareRoom?.(entry.vCount, entry.iCount);
      blocked = true;
    }
  }
  return blocked;
}

/**
 * Advance paced ahead-of-need buffer growth across a quarter's batches within the frame's share.
 *
 * @param {object} quarter Settlement quarter owning `batches` and `tendCursor`.
 * @param {readonly string[]} kitKeys Ordered kit kind keys.
 * @param {object} options
 * @param {boolean} options.atOnce True while behind the loading screen (unbounded tend).
 * @param {number} options.maxTendsPerFrame Cap on batches tended per live frame.
 * @param {number} options.tendBytes Maximum GPU copy bytes per batch tend call.
 * @param {() => boolean} options.frameFull Whether this frame's upload budget is exhausted.
 * @param {() => number} options.shareLeft Remaining upload bytes in this frame's budget.
 * @param {(bytes: number) => void} options.countHanded Charge bytes against this frame's budget.
 */
export function tendQuarterBatches(quarter, kitKeys, { atOnce, maxTendsPerFrame, tendBytes, frameFull, shareLeft, countHanded }) {
  if (atOnce) {
    for (const k of kitKeys) quarter.batches[k].tend();
    return;
  }
  let tended = 0;
  for (let i = 0; i < kitKeys.length && tended < maxTendsPerFrame && !frameFull(); i++) {
    const batch = quarter.batches[kitKeys[i]];
    if (!batch.ahead) continue;
    tended++;
    countHanded(batch.tend(Math.min(shareLeft(), tendBytes)) || 0);
  }
  for (let i = 0; i < kitKeys.length && tended < maxTendsPerFrame && !frameFull(); i++) {
    const batch = quarter.batches[kitKeys[quarter.tendCursor]];
    quarter.tendCursor = (quarter.tendCursor + 1) % kitKeys.length;
    if (batch.ahead || !batch.nearlyFull?.()) continue;
    tended++;
    countHanded(batch.tend(Math.min(shareLeft(), tendBytes)) || 0);
  }
}

/**
 * Step paced compaction (`tendPack`) on at most one fragmented batch of `quarter` per live frame.
 *
 * @param {object} quarter Settlement quarter owning `batches`.
 * @param {readonly string[]} kitKeys Ordered kit kind keys.
 * @param {object} options
 * @param {boolean} options.moving Whether the viewer is currently moving.
 * @param {number} options.movingPackUse Stricter occupancy threshold while moving.
 * @param {number} options.tendBytes Maximum GPU copy bytes per compaction step.
 * @param {() => boolean} options.frameFull Whether this frame's upload budget is exhausted.
 * @param {() => number} options.shareLeft Remaining upload bytes in this frame's budget.
 * @param {(bytes: number) => void} options.countHanded Charge bytes against this frame's budget.
 * @param {(batch: object) => void} options.packFallback Synchronous fallback for batches without `tendPack`.
 */
export function packQuarterBatches(
  quarter,
  kitKeys,
  { moving, movingPackUse, tendBytes, frameFull, shareLeft, countHanded, packFallback },
) {
  if (frameFull()) return;
  const use = moving ? movingPackUse : undefined,
    share = Math.min(shareLeft(), tendBytes);
  for (const k of kitKeys) {
    const batch = quarter.batches[k];
    if (!batch.packing) continue;
    countHanded(batch.tendPack(share, use) || 0);
    return;
  }
  for (const k of kitKeys) {
    const batch = quarter.batches[k];
    if (!batch.needsPack(use)) continue;
    if (batch.tendPack) countHanded(batch.tendPack(share, use) || 0);
    else if (!moving) packFallback(batch);
    return;
  }
}
