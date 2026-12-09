import { quadParts } from '../geometry/quad-parts.js';
import { geometryOf } from '../geometry/builder.js';
import { insertPartGroups } from '../geometry/part-ranges.js';

const PADDED = true;
const castsShadow = kind => kind !== 'glass' && kind !== 'trim' && kind !== 'stain';
const outOfMirror = kind => kind === 'wood' || kind === 'trim' || kind === 'cloth' || kind === 'stain';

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
  if (!outOfMirror(kind)) return;
  mesh.layers.disable(0); // drawn on layer 1 alone, which the mirror leaves out (keeping a still caster's mark)
  mesh.layers.enable(1);
}

/**
 * Total byte length of a kit part's typed arrays.
 *
 * @param {Record<string, ArrayBufferView>} parts Part attribute arrays.
 * @returns {number}
 */
export const partBytes = parts => Object.values(parts).reduce((sum, array) => sum + array.byteLength, 0);

/**
 * Combine worker-built and main-thread house arrays for a quarter block in the block's house order.
 *
 * @param {object} b Block build job state.
 * @param {readonly string[]} kitKeys Ordered kit kind keys.
 * @returns {{ parts: Array<object | null>, windows: number[], spheres: Array<object> | null }}
 */
export function assembleBlockParts(b, kitKeys) {
  const { pool: built, want } = b;
  const parts = kitKeys.map((k, i) => {
    if (!((want >> i) & 1)) return null;
    return b.B ? b.B[k].parts(true, PADDED) : built.kits[i];
  });
  if (!built) return { parts, windows: b.lit.flat(), spheres: null };
  if (!b.mine.length) return { parts, windows: built.lit.flat(), spheres: built.spheres };
  const insertAt = [],
    windows = [];
  let local = 0,
    sent = 0;
  for (const spec of b.c.specs) {
    if (spec === b.mine[local]) windows.push(...b.lit[local++]);
    else {
      insertAt.push(b.ends[local - 1]);
      windows.push(...built.lit[sent++]);
    }
  }
  return { parts: insertPartGroups(parts, built.kits, insertAt, built.ends), windows, spheres: null };
}

/**
 * Prepare a block's per-kind geometry entries once so live frames can verify batch capacity via
 * `PieceBatch.canFit` before claiming GPU slots.
 *
 * @param {object} b Block build job state.
 * @param {readonly string[]} kitKeys Ordered kit kind keys.
 * @param {boolean} quadFaces Whether the quarter packs four-vertex faces for a shared quad index.
 * @returns {{ windows: number[], entries: Array<object> }}
 */
export function prepareBlockEntries(b, kitKeys, quadFaces) {
  if (b.prepared) return b.prepared;
  const { parts, windows, spheres } = assembleBlockParts(b, kitKeys),
    fromWorker = quadFaces && b.pool && !b.mine.length,
    entries = [];
  kitKeys.forEach((k, kit) => {
    const part = parts[kit];
    if (!part?.position.length) return;
    const sourceVertices = fromWorker ? b.pool.ends.at(-1)[kit] / 3 : part.position.length / 3,
      packed = quadFaces && !fromWorker ? quadParts(part) : part,
      vCount = packed.position.length / 3,
      iCount = packed.index ? packed.index.length : vCount;
    entries.push({ kit, k, part, packed, sourceVertices, sphere: spheres?.[kit], vCount, iCount });
  });
  b.pool = b.B = null;
  return (b.prepared = { windows, entries });
}

/**
 * Start paced uploads for every prepared kind of a block into the quarter's `PieceBatch`es.
 *
 * @param {object} b Block build job state.
 * @param {Record<string, object>} batches Map of kit kind to `PieceBatch`.
 * @param {readonly string[]} kitKeys Ordered kit kind keys.
 * @param {boolean} quadFaces Whether the quarter uses shared quad indices.
 * @returns {number} Total residency charge (triangle-list bytes) of the sending block.
 */
export function beginBlockUploads(b, batches, kitKeys, quadFaces) {
  const { windows, entries } = prepareBlockEntries(b, kitKeys, quadFaces);
  b.sending = { windows, pieces: [] };
  let sendingBytes = 0;
  for (const { kit, k, part, packed, sourceVertices, sphere } of entries) {
    const batch = batches[k],
      ticket = batch.upload(geometryOf(packed, sphere)),
      // Keep the reach and eviction budget in the original triangle-list bytes.
      bytes = (partBytes(part) / (part.position.length / 3)) * sourceVertices;
    sendingBytes += bytes;
    b.sending.pieces.push({ kit, batch, ticket, bytes, tris: sourceVertices / 3 });
  }
  b.prepared = null;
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
