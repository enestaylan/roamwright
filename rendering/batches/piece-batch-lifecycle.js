/**
 * What happens to one piece of a {@link rendering/batches/piece-batch! | rendering/batches/piece-batch} after it is written: hidden, moved in the order of drawing,
 * taken out.
 *
 * @level matter
 * @module
 */

import * as THREE from 'three';
import { BatchRuns } from './batch-runs.js';

/**
 * Piece-level removal, emptying, visibility, bounds and depth placement for `PieceBatch`.
 * Each method takes the batch explicitly and leaves GPU buffer growth to `piece-batch-buffers.js`.
 *
 * @returns {object} Lifecycle methods taking `batch` as their first argument.
 */
export function createPieceLifecycle() {
  function remove(batch, id) {
    batch.dropPack?.();
    const piece = batch.pieces[id];
    if (piece.view) batch.setView(id);
    batch.pieces[id] = null;
    batch.spare.push(id);
    batch.changes++;
    batch.vertexRuns.release(piece.vertexStart, piece.vertexCount);
    batch.used.vertices -= piece.vertexCount;
    if (batch.indexed) {
      batch.indexRuns.release(piece.start, piece.count);
      batch.used.indices -= piece.count;
    }
    batch.bound();
  }

  // Gives the card back the buffers' room once no piece is left; they grow again when asked.
  function empty(batch) {
    if (batch.uploads.size || batch.pieces.some(Boolean) || !batch.held.vertices) return;
    batch.dropAhead();
    batch.dropPack?.();
    batch.discard(batch.geometry);
    batch.geometry = new THREE.BufferGeometry();
    batch.held = { vertices: 0, indices: 0 };
    batch.used = { vertices: 0, indices: 0 };
    batch.reserved = null;
    batch.vertexRuns = new BatchRuns();
    batch.indexRuns = new BatchRuns();
    batch.pieces = [];
    batch.spare = [];
    batch.changes++;
    batch.bound();
  }

  function show(batch, id, shown) {
    const piece = batch.pieces[id];
    if (piece.shown === shown) return;
    piece.shown = shown;
    batch.changes++;
  }

  // The bounds of all pieces, by which Three decides whether the batch is in view at all; with no piece it never is.
  function bound(batch) {
    const all = (batch.geometry.boundingSphere ??= new THREE.Sphere());
    all.makeEmpty();
    for (const piece of batch.pieces) if (piece) all.union(piece.sphere);
    if (all.isEmpty()) all.radius = -Infinity;
    (batch.boundingSphere ??= new THREE.Sphere()).copy(all);
    for (const mesh of batch.views.keys()) {
      mesh.geometry = batch.geometry;
      mesh.boundingSphere.copy(all);
    }
  }

  // Three sorts the opaque things of a pass nearest first by the centre of this sphere, so that what stands in front hides what is
  // behind before it is shaded: the batch is placed where its nearest piece in the viewer's picture stands, as that piece's own mesh
  // was, with a radius that still holds every piece (the sphere is also what Three culls the whole batch by).
  function sortBy(batch, nearest, mesh) {
    const all = batch.geometry.boundingSphere,
      at = mesh.boundingSphere;
    at.center.copy(nearest.sphere.center);
    at.radius = all.radius + at.center.distanceTo(all.center);
  }

  return { remove, empty, show, bound, sortBy };
}
