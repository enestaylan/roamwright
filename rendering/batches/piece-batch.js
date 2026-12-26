/**
 * Many different still pieces of one material in one draw, each added, hidden and taken out by itself: a town of single stones.
 *
 * ```js
 * const PieceBatch = createPieceBatch({ renderer, camera });
 * ```
 *
 * @level part
 * @need a town of single stones in one draw, each hidden or taken out by itself
 * @module
 */
import * as THREE from 'three';
import { attributeStore } from '../../geometry/meshes/geometry-view.js';
import { BatchRuns } from './batch-runs.js';
import { checkQuadGeometry, quadIndexFor } from '../gpu/quad-index.js';
import { createIndexOffsetter } from '../gpu/index-buffer.js';
import { createPieceBufferTools } from './piece-batch-buffers.js';
import { createPieceLifecycle } from './piece-batch-lifecycle.js';
import { bufferOf, GL_UNSIGNED_INT, INDEX_BYTES, layoutOf } from './piece-batch-pack.js';
import { boxShows, sphereShowsFor, waterClipY } from '../mirrors/planar-water-fit.js';

// Buffer fit profiles: growth factor, compaction threshold (`use`), and post-pack headroom (`room`).
const LOOSE = { growth: 1.5, use: 2 / 3, room: 1.2 },
  TIGHT = { growth: 1.2, use: 0.8, room: 1.1 };
/**
 * Create a mesh class bound to a renderer and its main camera sharing sorting scratch space and WebGL multi-draw.
 * Shadow hooks optionally integrate a static point-shadow cache. Supply static triangle geometry with matching layouts
 * and indexing (contiguous Float32Array, Int8Array or Uint8Array). Pass `true` as the fifth constructor argument for
 * non-indexed four-vertex faces from `quadParts` drawn with a shared quad index.
 *
 * @param {object} options
 * @param {(mesh: THREE.Mesh) => void} [options.markStill] Told of each batch, which never moves, for a cache of still shadows.
 * @param {(mesh: THREE.Mesh) => boolean} [options.isStill] Whether that cache holds it.
 * @param {(mesh: THREE.Mesh, changes: number) => boolean} [options.keptAway] Whether its cached shadow still stands after so many changes.
 * @returns A mesh constructor. Create one instance per batch material.
 * @example
 * ```js
 * import { createPieceBatch } from 'roamwright/rendering/batches/piece-batch.js';
 *
 * const Batch = createPieceBatch({ renderer, camera });
 * const batch = new Batch(material);
 * scene.add(batch);
 * const id = batch.add(geometry);
 * batch.setView(id, batch.materialView(highlightMaterial));
 * batch.setView(id);
 * ```
 */
export function createPieceBatch({ renderer, camera, markStill = () => {}, isStill = () => false, keptAway = () => false }) {
  let quadIndex;
  const offsetIndices = createIndexOffsetter(renderer),
    buffers = createPieceBufferTools({ renderer, offsetIndices, load, stagingIndices: () => stagingIndices, quadIndex: () => quadIndex }),
    lifecycle = createPieceLifecycle();
  const _clip = new THREE.Matrix4(),
    _view = new THREE.Frustum(),
    _seen = []; // the pieces a camera sees, by their place in _keys (kept from frame to frame: never emptied, only written over)
  // The pieces are put in order by one number each, sorted in place by the typed array's own sort, which makes nothing: an array's
  // sort copied the list each time, and a comparator's result was a new number (hundreds of batches a frame). A key is the piece's
  // depth in steps of DEPTH_STEP metres, from DEPTH_FROM, times PIECES_MOST, plus its place in _seen.
  const DEPTH_STEP = 1 / 16,
    DEPTH_FROM = -1024,
    PIECES_MOST = 65536;
  const keyBuffers = []; // one scratch buffer per power of two, shared by all passes
  let _keys;
  // The i-th of `seen` pieces in order, nearest first (farthest first, from the end of the keys, where `far`)
  const nthSeen = (i, seen, far) => _seen[_keys[far ? seen - 1 - i : i] % PIECES_MOST];
  let multi; // the multi-draw extension, or null where the browser has none (the pieces are then drawn one by one)
  // A piece's arrays reach a batch's buffers by way of a small buffer of their own, copied across on the card: written
  // straight into a large buffer the card is still drawing from, they made the driver copy the whole of it first (tens of
  // megabytes for a city's walls: a frame of 40 to 80 ms each time a block streamed in). One staging buffer serves the
  // vertex data and one the indices (a buffer of indices may only be copied to another); each is given new storage for every
  // piece, so nothing ever waits for the one before.
  let staging = null,
    stagingIndices = null;
  function load(gl, array, indices) {
    if (!staging) {
      staging = gl.createBuffer();
      stagingIndices = gl.createBuffer();
      const bound = gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, stagingIndices); // an index buffer from its first binding on
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bound);
    }
    gl.bindBuffer(gl.COPY_READ_BUFFER, indices ? stagingIndices : staging);
    gl.bufferData(gl.COPY_READ_BUFFER, array, gl.STREAM_COPY);
    gl.bindBuffer(gl.COPY_READ_BUFFER, null);
  }
  function stage(gl, array, toByte, indices) {
    load(gl, array, indices);
    gl.bindBuffer(gl.COPY_READ_BUFFER, indices ? stagingIndices : staging);
    gl.copyBufferSubData(gl.COPY_READ_BUFFER, gl.COPY_WRITE_BUFFER, 0, toByte, array.byteLength);
    gl.bindBuffer(gl.COPY_READ_BUFFER, null);
  }

  return class PieceBatch extends THREE.Mesh {
    // vertices, indices: how many to make room for at first (a batch that is filled once says exactly how many); fit: LOOSE or TIGHT
    constructor(material, vertices = 0, indices = 0, fit = LOOSE, quadFaces = false) {
      super(new THREE.BufferGeometry(), material);
      this.isPieceBatch = true;
      this.quadFaces = quadFaces;
      if (quadFaces) quadIndex ??= quadIndexFor(renderer);
      this.room = { vertices, indices };
      this.reserved = null;
      this.fit = fit;
      this.held = { vertices: 0, indices: 0 }; // what the buffers have room for
      this.used = { vertices: 0, indices: 0 }; // and what the pieces fill
      this.vertexRuns = new BatchRuns();
      this.indexRuns = new BatchRuns();
      this.layout = null; // [name, array type, numbers stored to a vertex, normalized, numbers drawn] of each attribute (layoutOf)
      this.indexed = false; // an indexed batch's only index store is its GPU buffer, including while it grows or packs
      this.pieces = []; // by id: { vertexStart, vertexCount, start, count, sphere, shown, depth }, or null where one was removed
      this.views = new Map(); // child meshes drawing pieces with alternate materials from these same buffers
      this.spare = []; // ids to give out again
      this.starts = new Int32Array(16); // the pieces after the first that the pass being drawn sees: where each begins (in bytes, if indexed)
      this.counts = new Int32Array(16);
      this.rest = 0;
      this.restTriangles = 0;
      this.pointShadow = true; // whether it casts in a point light's shadow as well as directional shadows
      this.farShadow = true; // whether it casts into the coarse far directional shadow cascade
      this.changes = 0; // how many times a piece was added, let go, shown or hidden: a cached point shadow tracks this revision
      this.ahead = null; // larger buffers being filled a little each frame (tend), until they take the present ones' place
      this.packing = null; // compacted buffers being filled a little each frame (tendPack), until they replace fragmented ones
      this.tended = false; // whether an owner calls tend each frame
      this.uploads = new Set(); // tickets of pieces on their way to the card a share at a time (upload)
      markStill(this); // a batch never moves
      this.matrixAutoUpdate = false;
      this.bound();
    }
    // Writes a geometry's vertices (and indices) to the card and returns the piece's id. The geometry itself is not kept and never uploaded.
    // first, count: the part of an indexed geometry's indices that makes the piece (one of its groups); all of them if not given.
    add(geometry, first = 0, count = geometry.index ? geometry.index.count : geometry.attributes.position.count) {
      const vertexCount = geometry.attributes.position.count,
        index = geometry.index,
        gl = renderer.getContext();
      if (this.quadFaces) checkQuadGeometry(geometry, first, count);
      if (!this.layout) {
        this.layout = layoutOf(geometry);
        if (index) this.indexed = true;
      }
      const { vertexStart, start } = this.claim(vertexCount, count);
      for (const [name, , itemSize] of this.layout) {
        const { array } = attributeStore(geometry.attributes[name]);
        gl.bindBuffer(gl.COPY_WRITE_BUFFER, bufferOf(this.geometry.attributes[name]));
        stage(gl, array, vertexStart * itemSize * array.BYTES_PER_ELEMENT, false);
      }
      if (index) this.writeIndices(start, count, index.array, first, vertexStart);
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
      this.writtenAhead(vertexStart, vertexCount, start, count);
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      if (!geometry.boundingBox && geometry.attributes?.position?.array) geometry.computeBoundingBox();
      const box = geometry.boundingBox ? geometry.boundingBox.clone() : null;
      return this.record({ vertexStart, vertexCount, start, count, sphere: geometry.boundingSphere.clone(), box });
    }
    // A piece too large to reach the card in one frame, sent a share at a time: upload() claims its room and returns a ticket,
    // stepUpload(ticket, bytes) writes up to `bytes` more of it, and once all of it is written the piece is recorded like one
    // add() made, its id in `ticket.id` (-1 until then). Nothing of it is drawn until then, and the batch is neither packed nor
    // emptied while a piece is on its way (its room is claimed, but it is no piece yet). Written whole, a city block of ten to
    // twenty megabytes held one frame 14 to 29 ms.
    upload(geometry, first = 0, count = geometry.index ? geometry.index.count : geometry.attributes.position.count) {
      const vertexCount = geometry.attributes.position.count;
      if (this.quadFaces) checkQuadGeometry(geometry, first, count);
      if (!this.layout) {
        this.layout = layoutOf(geometry);
        if (geometry.index) this.indexed = true;
      }
      const { vertexStart, start } = this.claim(vertexCount, count);
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      if (!geometry.boundingBox && geometry.attributes?.position?.array) geometry.computeBoundingBox();
      const ticket = { geometry, first, vertexStart, vertexCount, start, count, vertices: 0, indices: 0, id: -1 };
      this.uploads.add(ticket);
      return ticket;
    }
    // Writes up to `bytes` more of a ticket's piece (at least one vertex or index, so it always moves on); returns the bytes written
    stepUpload(ticket, bytes) {
      if (ticket.id >= 0 || !this.uploads.has(ticket)) return 0;
      const gl = renderer.getContext(),
        { geometry, vertexStart, vertexCount, start, count } = ticket,
        vertexBytes = this.layout.reduce((sum, [, type, itemSize]) => sum + itemSize * type.BYTES_PER_ELEMENT, 0);
      let wrote = 0;
      if (ticket.vertices < vertexCount) {
        const from = ticket.vertices,
          n = Math.min(vertexCount - from, Math.max(1, Math.floor(bytes / vertexBytes)));
        for (const [name, , itemSize] of this.layout) {
          const { array } = attributeStore(geometry.attributes[name]);
          gl.bindBuffer(gl.COPY_WRITE_BUFFER, bufferOf(this.geometry.attributes[name]));
          stage(
            gl,
            array.subarray(from * itemSize, (from + n) * itemSize),
            (vertexStart + from) * itemSize * array.BYTES_PER_ELEMENT,
            false,
          );
        }
        this.writtenAhead(vertexStart + from, n, 0, 0);
        ticket.vertices += n;
        wrote += n * vertexBytes;
      }
      if (this.indexed && ticket.vertices >= vertexCount && ticket.indices < count && wrote < bytes) {
        const from = ticket.indices,
          n = Math.min(count - from, Math.max(1, Math.floor((bytes - wrote) / INDEX_BYTES))),
          index = geometry.index.array,
          at = ticket.first + from;
        this.writeIndices(start + from, n, index, at, vertexStart);
        this.writtenAhead(0, 0, start + from, n);
        ticket.indices += n;
        wrote += n * INDEX_BYTES;
      }
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
      if (ticket.vertices >= vertexCount && (!this.indexed || ticket.indices >= count)) {
        this.uploads.delete(ticket);
        ticket.geometry = null;
        const box = geometry.boundingBox ? geometry.boundingBox.clone() : null;
        ticket.id = this.record({ vertexStart, vertexCount, start, count, sphere: geometry.boundingSphere.clone(), box });
      }
      return wrote;
    }
    // Gives back the room of a piece still on its way (one that will not be wanted after all)
    dropUpload(ticket) {
      if (!this.uploads.delete(ticket)) return;
      ticket.geometry = null;
      this.vertexRuns.release(ticket.vertexStart, ticket.vertexCount);
      if (this.indexed) this.indexRuns.release(ticket.start, ticket.count);
    }
    // A second material pass over a disjoint subset of this batch, sharing its buffers and
    // transform. Only setView changes membership. Empty views skip drawing altogether.
    materialView(material) {
      const mesh = new THREE.Mesh(this.geometry, material);
      const members = new Set();
      this.views.set(mesh, members);
      mesh.visible = false;
      mesh.matrixAutoUpdate = false;
      mesh.layers.mask = this.layers.mask;
      mesh.castShadow = this.castShadow;
      mesh.receiveShadow = this.receiveShadow;
      mesh.boundingSphere = this.boundingSphere.clone();
      mesh.raycast = this.raycast;
      mesh.onBeforeRender = (_r, _s, viewer) => this.choose(viewer, mesh, members);
      mesh.onAfterRender = (_r, _s, _c, _g, drawnWith) => this.drawRest(drawnWith);
      mesh.onBeforeShadow = (_r, _o, _c, viewer, _g, drawnWith) => this.chooseShadow(viewer, drawnWith, mesh, members);
      mesh.onAfterShadow = (_r, _o, _c, _v, _g, drawnWith) => this.drawRest(drawnWith);
      super.add(mesh);
      return mesh;
    }
    setView(id, mesh = null) {
      const piece = this.pieces[id];
      if (piece.view === mesh) return;
      const members = mesh && this.views.get(mesh);
      if (mesh && !members) throw new Error('Material view belongs to another batch');
      if (piece.view) {
        const previous = this.views.get(piece.view);
        previous.delete(piece);
        piece.view.visible = previous.size > 0;
      }
      piece.view = mesh;
      if (mesh) {
        members.add(piece);
        mesh.visible = true;
      }
      this.changes++;
    }
    // Moves a piece into another batch of the same layout (one drawn in another material): vertices are copied on the card,
    // and its indices are rebuilt from the old buffer; returns its id there
    move(id, to) {
      if (this.quadFaces !== to.quadFaces) throw new TypeError('Cannot move pieces between different face layouts');
      const piece = this.pieces[id],
        gl = renderer.getContext();
      if (!to.layout) {
        to.layout = this.layout;
        to.indexed = this.indexed;
      }
      const { vertexStart, start } = to.claim(piece.vertexCount, piece.count);
      for (const [name, type, itemSize] of this.layout) {
        const bytes = itemSize * type.BYTES_PER_ELEMENT;
        gl.bindBuffer(gl.COPY_READ_BUFFER, bufferOf(this.geometry.attributes[name]));
        gl.bindBuffer(gl.COPY_WRITE_BUFFER, bufferOf(to.geometry.attributes[name]));
        gl.copyBufferSubData(
          gl.COPY_READ_BUFFER,
          gl.COPY_WRITE_BUFFER,
          piece.vertexStart * bytes,
          vertexStart * bytes,
          piece.vertexCount * bytes,
        );
      }
      gl.bindBuffer(gl.COPY_READ_BUFFER, null);
      if (this.indexed)
        offsetIndices(
          this.geometry.index.buffer,
          to.geometry.index.buffer,
          piece.start,
          start,
          piece.count,
          vertexStart - piece.vertexStart,
        );
      gl.bindBuffer(gl.COPY_WRITE_BUFFER, null);
      to.writtenAhead(vertexStart, piece.vertexCount, start, piece.count);
      const moved = to.record({
        vertexStart,
        vertexCount: piece.vertexCount,
        start,
        count: piece.count,
        sphere: piece.sphere,
        box: piece.box ?? null,
      });
      this.remove(id);
      return moved;
    }
    // Buffer room, ahead-of-need growth, and paced compaction (piece-batch-buffers.js / piece-batch-pack.js)
    claim(v, c) {
      return buffers.claim(this, v, c);
    }
    canFit(v, c) {
      return buffers.canFit(this, v, c);
    }
    prepareRoom(v, c) {
      return buffers.prepareRoom(this, v, c);
    }
    short() {
      return buffers.short(this);
    }
    tend(bytes) {
      return buffers.tend(this, bytes);
    }
    nearlyFull() {
      return buffers.nearlyFull(this);
    }
    beginAhead() {
      buffers.beginAhead(this);
    }
    writtenAhead(vs, vc, s, c) {
      buffers.writtenAhead(this, vs, vc, s, c);
    }
    stepAhead(bytes) {
      return buffers.stepAhead(this, bytes);
    }
    finishAhead(now) {
      buffers.finishAhead(this, now);
    }
    dropAhead() {
      buffers.dropAhead(this);
    }
    dropPack() {
      buffers.dropPack(this);
    }
    tendPack(bytes, use) {
      return buffers.tendPack(this, bytes, use);
    }
    writeIndices(s, c, a, f, vs) {
      buffers.writeIndices(this, s, c, a, f, vs);
    }
    // A piece whose vertices are in place: its id
    record(piece) {
      if (this.quadFaces) {
        // Each four-vertex face occupies six consecutive elements in the shared index.
        piece.start = (piece.vertexStart / 4) * 6;
        piece.count = (piece.vertexCount / 4) * 6;
      }
      const id = this.spare.length ? this.spare.pop() : this.pieces.length;
      this.pieces[id] = { ...piece, shown: true, depth: 0, view: null };
      this.changes++;
      this.used.vertices += piece.vertexCount;
      if (this.indexed) this.used.indices += piece.count;
      this.bound();
      return id;
    }
    remove(id) {
      lifecycle.remove(this, id);
    }
    empty() {
      lifecycle.empty(this);
    }
    show(id, shown) {
      lifecycle.show(this, id, shown);
    }
    bound() {
      lifecycle.bound(this);
    }
    sortBy(nearest, mesh) {
      lifecycle.sortBy(this, nearest, mesh);
    }
    grow() {
      buffers.grow(this);
    }
    reserve(vertices, indices = 0) {
      return buffers.reserve(this, vertices, indices);
    }
    needsPack(use) {
      return buffers.needsPack(this, use);
    }
    pack() {
      return buffers.pack(this);
    }
    remake(vertices, indices, copy, indexCopy = null) {
      buffers.remake(this, vertices, indices, copy, indexCopy);
    }
    // Frees the batch's buffers on the card, once it is let go
    free() {
      this.dropAhead();
      this.dropPack();
      this.discard(this.geometry);
    }
    // Frees a geometry's buffers on the card, whether or not Three has drawn from them yet
    discard(geometry) {
      const gl = renderer.getContext();
      for (const name in geometry.attributes) gl.deleteBuffer(bufferOf(geometry.attributes[name]));
      if (this.quadFaces) quadIndex.release(geometry);
      if (geometry.index) gl.deleteBuffer(geometry.index.buffer);
      geometry.dispose();
    }
    // The pieces a camera sees, nearest first (farthest first in a see-through material): the first becomes the range Three draws,
    // the others are listed for the multi-draw that follows it
    choose(viewer, mesh = this, pieces = this.pieces) {
      _view.setFromProjectionMatrix(_clip.multiplyMatrices(viewer.projectionMatrix, viewer.matrixWorldInverse).multiply(this.matrixWorld));
      const clip = _clip.elements;
      // A camera that draws only part of its picture (a mirror masked to its water) says which rectangles of it can show
      // (viewer.shows, in its clip coordinates): a piece whose bounds lie outside them would be rejected pixel by pixel.
      const masked = typeof viewer.shows === 'function',
        clipY = masked ? waterClipY(this.matrixWorld.elements, viewer.waterLevel) : -Infinity;
      let seen = 0;
      // A camera at a point that is not a number sees nothing (its frustum passes all, and NaN depth keys name no piece).
      for (const piece of clip.every(Number.isFinite) ? pieces : []) {
        if (!piece || (mesh === this && piece.view) || !piece.shown) continue;
        const box = piece.box;
        if (box ? !_view.intersectsBox(box) : !_view.intersectsSphere(piece.sphere)) continue;
        const centre = piece.sphere.center;
        if (masked) {
          if (box) {
            if (box.max.y < clipY) continue;
            const minY = box.min.y < clipY ? clipY : box.min.y;
            if (!boxShows(viewer.shows, clip, box.min.x, minY, box.min.z, box.max.x, box.max.y, box.max.z)) continue;
          } else if (!sphereShowsFor(viewer.shows, clip, centre.x, centre.y, centre.z, piece.sphere.radius)) continue;
        }
        piece.depth = clip[2] * centre.x + clip[6] * centre.y + clip[10] * centre.z + clip[14];
        _seen[seen++] = piece;
      }
      if (seen > 1) {
        const size = Math.ceil(Math.log2(seen));
        _keys = keyBuffers[size] ??= new Float64Array(2 ** size);
        for (let i = 0; i < seen; i++) _keys[i] = Math.max(0, Math.floor((_seen[i].depth - DEPTH_FROM) / DEPTH_STEP)) * PIECES_MOST + i;
        _keys.fill(Infinity, seen);
        _keys.sort();
      }
      const far = mesh.material.transparent,
        first = seen > 1 ? nthSeen(0, seen, far) : seen ? _seen[0] : null;
      if (first && camera === viewer && !far) this.sortBy(first, mesh);
      if (first) this.geometry.setDrawRange(first.start, first.count);
      else this.geometry.setDrawRange(0, -1); // a range Three takes for nothing to draw
      this.rest = Math.max(0, seen - 1);
      if (this.rest > this.starts.length) {
        this.starts = new Int32Array(this.rest * 2);
        this.counts = new Int32Array(this.rest * 2);
      }
      const unit = this.geometry.index ? INDEX_BYTES : 1;
      let drawn = 0;
      for (let i = 0; i < this.rest; i++) {
        const piece = nthSeen(i + 1, seen, far);
        this.starts[i] = piece.start * unit;
        this.counts[i] = piece.count;
        drawn += piece.count;
      }
      this.restTriangles = drawn / 3;
    }
    // Hands over the pieces after the first, with everything Three bound for the first still in place
    drawRest(material) {
      if (!this.rest) return;
      const gl = renderer.getContext(),
        twoPasses = material.transparent && material.side === THREE.DoubleSide && !material.forceSinglePass;
      // Three draws such a material's back faces and then its front faces, and has just drawn the fronts: so do the rest
      if (twoPasses) {
        gl.frontFace(gl.CW);
        this.multiDraw(gl);
        gl.frontFace(gl.CCW);
      }
      this.multiDraw(gl);
    }
    multiDraw(gl) {
      const { starts, counts, rest } = this;
      if (multi === undefined) multi = renderer.extensions.has('WEBGL_multi_draw') ? renderer.extensions.get('WEBGL_multi_draw') : null;
      if (this.geometry.index) {
        if (multi) multi.multiDrawElementsWEBGL(gl.TRIANGLES, counts, 0, GL_UNSIGNED_INT, starts, 0, rest);
        else for (let i = 0; i < rest; i++) gl.drawElements(gl.TRIANGLES, counts[i], GL_UNSIGNED_INT, starts[i]);
      } else if (multi) multi.multiDrawArraysWEBGL(gl.TRIANGLES, starts, 0, counts, 0, rest);
      else for (let i = 0; i < rest; i++) gl.drawArrays(gl.TRIANGLES, starts[i], counts[i]);
      renderer.info.render.calls += multi ? 1 : rest;
      renderer.info.render.triangles += this.restTriangles;
    }
    onBeforeRender(_renderer, _scene, viewer) {
      this.choose(viewer);
    }
    onAfterRender(_renderer, _scene, _camera, _geometry, material) {
      this.drawRest(material);
    }
    // In a point light's shadow it is drawn only where it casts there, and not where a cached point shadow already contains its current revision
    onBeforeShadow(_renderer, _object, _camera, shadowCamera, _geometry, drawnWith) {
      this.chooseShadow(shadowCamera, drawnWith, this, this.pieces);
    }
    chooseShadow(shadowCamera, drawnWith, mesh, pieces) {
      const skipFar = shadowCamera.userData?.farShadow && !this.farShadow;
      if (!skipFar && (!drawnWith.isMeshDistanceMaterial || (this.pointShadow && !(isStill(mesh) && keptAway(mesh, this.changes))))) {
        this.choose(shadowCamera, mesh, pieces);
        return;
      }
      this.geometry.setDrawRange(0, -1);
      this.rest = 0;
    }
    onAfterShadow(_renderer, _object, _camera, _shadowCamera, _geometry, depthMaterial) {
      this.drawRest(depthMaterial);
    }
    raycast() {} // the vertices are on the card only
  };
}

export { TIGHT };
