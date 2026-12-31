import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { batchCells } from '../rendering/batches/cell-batch.js';
import { createPieceBatch, TIGHT } from '../rendering/batches/piece-batch.js';
import { bufferOf } from '../rendering/batches/piece-batch-pack.js';
import { quadIndexFor } from '../rendering/gpu/quad-index.js';
import { quadIndices } from '../geometry/meshes/quad-parts.js';
import { GB } from '../geometry/builder/builder.js';
import { geometryOf } from '../geometry/meshes/geometry-view.js';
import { cutBuilderCells } from '../geometry/builder/builder-cells.js';

function createMockGl() {
  let nextId = 1;
  const buffers = new Map(); // id -> { bytes: Uint8Array, deleted: boolean, firstTarget: number | null }
  const bindings = new Map();
  const stats = { bufferData: 0, streamUploads: 0, copies: 0, deleted: 0, liveOverwrites: 0 };
  const activeRefs = new Set();

  const gl = {
    UNSIGNED_INT: 5125,
    STATIC_DRAW: 35044,
    STREAM_COPY: 35042,
    COPY_READ_BUFFER: 36662,
    COPY_WRITE_BUFFER: 36663,
    ELEMENT_ARRAY_BUFFER: 34963,
    ELEMENT_ARRAY_BUFFER_BINDING: 34965,
    createBuffer() {
      const id = { id: nextId++ };
      buffers.set(id, { bytes: new Uint8Array(0), deleted: false, firstTarget: null });
      return id;
    },
    deleteBuffer(id) {
      const rec = buffers.get(id);
      if (rec) rec.deleted = true;
      stats.deleted++;
    },
    getParameter(pname) {
      if (pname === gl.ELEMENT_ARRAY_BUFFER_BINDING) return bindings.get(gl.ELEMENT_ARRAY_BUFFER) ?? null;
      return null;
    },
    bindBuffer(target, id) {
      bindings.set(target, id);
      if (id) {
        const rec = buffers.get(id);
        if (rec && rec.firstTarget === null) rec.firstTarget = target;
      }
    },
    bufferData(target, srcOrSize, usage) {
      const id = bindings.get(target);
      const rec = buffers.get(id);
      assert.ok(rec && !rec.deleted, 'bufferData on missing or deleted buffer');
      if (activeRefs.has(id)) stats.liveOverwrites++;
      stats.bufferData++;
      if (usage === gl.STREAM_COPY) stats.streamUploads++;
      if (typeof srcOrSize === 'number') {
        rec.bytes = new Uint8Array(srcOrSize);
      } else {
        rec.bytes = new Uint8Array(srcOrSize.byteLength);
        rec.bytes.set(new Uint8Array(srcOrSize.buffer, srcOrSize.byteOffset, srcOrSize.byteLength));
      }
    },
    copyBufferSubData(readTarget, writeTarget, readOffset, writeOffset, size) {
      const src = buffers.get(bindings.get(readTarget));
      const dst = buffers.get(bindings.get(writeTarget));
      assert.ok(src && !src.deleted && dst && !dst.deleted, 'copyBufferSubData on missing or deleted buffer');
      const srcIsIndex = src.firstTarget === gl.ELEMENT_ARRAY_BUFFER;
      const dstIsIndex = dst.firstTarget === gl.ELEMENT_ARRAY_BUFFER;
      assert.equal(srcIsIndex, dstIsIndex, 'WebGL 2 requires index buffers only copy to index buffers');
      dst.bytes.set(src.bytes.subarray(readOffset, readOffset + size), writeOffset);
      stats.copies++;
    },
  };
  return {
    gl,
    buffers,
    stats,
    activeRefs,
    renderer: {
      getContext: () => gl,
      extensions: { has: () => false, get: () => null },
      info: { render: { calls: 0, triangles: 0 } },
    },
  };
}

function quadGeometry(vertices) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vertices * 3), 3));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
  return geometry;
}

test('static cells reserve one index buffer but draw only the blocks within each camera', () => {
  const { renderer } = createMockGl();
  const camera = new THREE.PerspectiveCamera();
  const Batch = createPieceBatch({ renderer, camera });
  const stone = new GB();
  stone.pb = [];
  for (const x of [0, 50]) stone.box(x, 0, -6, 2, 2, 2, [0.5, 0.5, 0.5]);
  const batch = batchCells(Batch, new THREE.MeshBasicMaterial(), cutBuilderCells(stone, 10, 0, true));
  assert.deepEqual(batch.room, { vertices: 48, indices: 72 });
  for (const [x, start] of [
    [0, 0],
    [50, 36],
  ]) {
    camera.position.x = x;
    camera.updateMatrixWorld();
    batch.choose(camera);
    assert.deepEqual(batch.geometry.drawRange, { start, count: 36 });
    assert.equal(batch.rest, 0);
  }
});

test('a camera at a point that is not a number draws nothing and throws nowhere, its shadow pass included', () => {
  const { renderer } = createMockGl();
  const camera = new THREE.PerspectiveCamera();
  const Batch = createPieceBatch({ renderer, camera });
  const stone = new GB();
  stone.pb = [];
  for (const x of [0, 50]) stone.box(x, 0, -6, 2, 2, 2, [0.5, 0.5, 0.5]);
  const batch = batchCells(Batch, new THREE.MeshBasicMaterial(), cutBuilderCells(stone, 10, 0, true));
  for (const bad of [NaN, Infinity]) {
    const viewer = new THREE.PerspectiveCamera();
    viewer.position.set(bad, 2, 4);
    viewer.updateMatrixWorld();
    assert.doesNotThrow(() => batch.choose(viewer));
    assert.deepEqual(batch.geometry.drawRange, { start: 0, count: -1 });
    assert.equal(batch.rest, 0);
    assert.doesNotThrow(() => batch.chooseShadow(viewer, new THREE.MeshBasicMaterial(), batch, batch.pieces));
    assert.equal(batch.rest, 0);
  }
  // and a sound camera afterwards still draws what it sees
  camera.position.set(0, 0, 0);
  camera.updateMatrixWorld();
  batch.choose(camera);
  assert.deepEqual(batch.geometry.drawRange, { start: 0, count: 36 });
});

test('tended PieceBatch never oscillates between pack and ahead growth for TIGHT or LOOSE fits', () => {
  const { renderer, stats } = createMockGl();
  const Batch = createPieceBatch({ renderer, camera: new THREE.PerspectiveCamera() });
  const material = new THREE.MeshBasicMaterial();

  for (const fit of [TIGHT, undefined]) {
    const batch = new Batch(material, 0, 0, fit, true);
    batch.tend(); // mark as tended
    // Fill to 280k vertices (below GROW_FAST_VERTICES where 1.5x growth applies), then drop half to force a pack.
    const ids = [];
    for (let i = 0; i < 8; i++) ids.push(batch.add(quadGeometry(70000)));
    for (let i = 0; i < 4; i++) batch.remove(ids[i]);
    // Settle any compaction or growth triggered from this fragmented state.
    for (let frame = 0; frame < 60; frame++) {
      batch.tend(2e6);
      batch.tendPack(2e6);
    }
    assert.equal(batch.ahead, null, 'ahead finished cleanly');
    assert.equal(batch.packing, null, 'packing finished cleanly');
    assert.equal(batch.nearlyFull(), false, 'packed tended batch must stay below nearlyFull');
    assert.equal(batch.needsPack(), false, 'settled tended batch must not immediately need packing again');

    // Run 200 more stationary tend + tendPack frames: zero GPU buffer allocations or copies must occur.
    const dataBefore = stats.bufferData;
    const copiesBefore = stats.copies;
    for (let frame = 0; frame < 200; frame++) {
      batch.tend(2e6);
      batch.tendPack(2e6);
    }
    assert.equal(stats.bufferData, dataBefore, 'no pack<->grow oscillation buffer allocations');
    assert.equal(stats.copies, copiesBefore, 'no pack<->grow oscillation GPU copies');

    // Push past nearlyFull to trigger growth, finish it, and confirm needsPack stays false afterwards.
    const fillToTrigger = Math.ceil(batch.held.vertices * 0.88) - batch.vertexRuns.end;
    const extraVerts = Math.ceil(Math.max(4, fillToTrigger) / 4) * 4;
    batch.add(quadGeometry(extraVerts));
    batch.tend(2e6);
    assert.ok(batch.ahead, 'nearlyFull triggers ahead growth');
    while (batch.ahead) batch.tend(2e6);
    assert.equal(batch.needsPack(), false, 'freshly grown tended batch must not immediately trigger pack');
    batch.free();
  }
});

test('quadIndexFor paces growth into a fresh buffer, updates all leased geometries, and shrinks via GPU copy', () => {
  const { renderer, buffers, stats, activeRefs } = createMockGl();
  const qi = quadIndexFor(renderer);

  const g1 = new THREE.BufferGeometry();
  const g2 = new THREE.BufferGeometry();
  qi.attach(g1, 64); // 16 faces
  qi.attach(g2, 64);
  assert.equal(g1.index, g2.index);
  const initialAttr = g1.index;
  activeRefs.add(initialAttr.buffer);

  // Pace growth to 256 faces (1024 vertices) with small byte shares so it takes multiple steps.
  assert.equal(qi.isReady(1024), false);
  assert.equal(qi.prepare(1024), false);
  let steps = 0;
  while (!qi.isReady(1024) && steps < 200) {
    const moved = qi.stepPrepare(512);
    assert.ok(moved > 0, 'each step makes progress');
    steps++;
  }
  assert.ok(steps >= 4, `expected multi-step paced resize, got ${steps}`);
  assert.equal(stats.liveOverwrites, 0, 'paced resize must never overwrite the live index buffer in place');
  assert.notEqual(g1.index, initialAttr, 'existing leased geometry receives the fresh GLBufferAttribute');
  assert.equal(g1.index, g2.index, 'all leased geometries share the same upgraded GLBufferAttribute');
  assert.equal(buffers.get(initialAttr.buffer).deleted, true, 'old index buffer is deleted after swap');

  // Verify the GPU buffer contents match quadIndices(256) byte-for-byte.
  const actual = new Uint32Array(buffers.get(g1.index.buffer).bytes.buffer);
  assert.deepEqual(actual, quadIndices(256));

  // Attach a large geometry, then release it to trigger shrink: must copy GPU-to-GPU with zero STREAM_COPY uploads.
  const g3 = new THREE.BufferGeometry();
  qi.attach(g3, 1024);
  const streamBeforeShrink = stats.streamUploads;
  activeRefs.clear();
  activeRefs.add(g1.index.buffer);
  qi.release(g3);
  assert.equal(stats.streamUploads, streamBeforeShrink, 'shrink copies existing prefix GPU-to-GPU with zero CPU staging');
  assert.equal(stats.liveOverwrites, 0, 'shrink allocates a fresh buffer without overwriting live storage');
  assert.equal(g1.index.count, 16 * 6);
  assert.deepEqual(new Uint32Array(buffers.get(g1.index.buffer).bytes.buffer), quadIndices(16));

  qi.release(g1);
  qi.release(g2);
});

test('PieceBatch with quadFaces paces shared quadIndex growth during stepAhead before finishAhead', () => {
  const { renderer, stats } = createMockGl();
  const Batch = createPieceBatch({ renderer, camera: new THREE.PerspectiveCamera() });
  const batch = new Batch(new THREE.MeshBasicMaterial(), 65536, 0, TIGHT, true);
  batch.add(quadGeometry(60000)); // 15k faces -> quadIndex holds 16384 faces (65536 verts)
  assert.equal(batch.geometry.index.count, 16384 * 6);

  // Tend triggers ahead growth to ceil(65536 * 1.5) = 98304 verts -> needs 32768 faces in quadIndex.
  batch.tend(65536);
  assert.ok(batch.ahead);
  const qi = quadIndexFor(renderer);
  assert.equal(qi.isReady(batch.ahead.vertices), false);

  let steps = 0;
  let swappedWithReadyIndex = false;
  while (batch.ahead && steps < 500) {
    batch.tend(65536);
    steps++;
    if (!batch.ahead) swappedWithReadyIndex = qi.isReady(batch.held.vertices);
  }
  assert.equal(batch.ahead, null, 'ahead growth completed');
  assert.equal(swappedWithReadyIndex, true, 'quadIndex was already ready before finishAhead swapped geometry');
  assert.equal(batch.geometry.index.count, 32768 * 6);
  assert.ok(stats.copies > 0);
  batch.free();
});

test('PieceBatch culls flat pieces against a masked mirror camera using tight boundingBox and waterLevel', () => {
  const { renderer } = createMockGl();
  const camera = new THREE.PerspectiveCamera(60, 1.6, 0.25, 4000);
  camera.position.set(0, -40, 0);
  camera.up.set(0, -1, 0);
  camera.lookAt(0, 0, -400);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  // Mirror mask accepts only the upper strip y in [0.1, 0.5] (distant water behind foreground land).
  camera.shows = (_x0, y0, _x1, y1) => y1 >= 0.1 && y0 <= 0.5;
  camera.waterLevel = 0;

  const Batch = createPieceBatch({ renderer, camera });
  const batch = new Batch(new THREE.MeshBasicMaterial());

  // Wide flat foreground city block (y = 2..12, z = -180..-80): its sphere extends to y = -65 and would overlap y >= 0.1,
  // while its tight AABB projects wholly below y = 0.1 in the upside-down mirror camera.
  const fg = new THREE.BoxGeometry(140, 10, 100);
  fg.translate(0, 7, -130);
  fg.computeBoundingSphere();
  fg.computeBoundingBox();
  batch.add(fg);

  // Submerged piece wholly below waterLevel.
  const sub = new THREE.BoxGeometry(40, 4, 40);
  sub.translate(0, -6, -400);
  sub.computeBoundingSphere();
  sub.computeBoundingBox();
  batch.add(sub);

  batch.choose(camera);
  assert.equal(batch.geometry.drawRange.count, -1, 'both foreground-in-front-of-water and submerged pieces are culled');
  assert.equal(batch.rest, 0);

  // Piece standing at the distant shoreline where its reflection overlaps the water strip (y_ndc > 0.1).
  const shore = new THREE.BoxGeometry(40, 20, 40);
  shore.translate(0, 10, -1500);
  shore.computeBoundingSphere();
  shore.computeBoundingBox();
  batch.add(shore);

  batch.choose(camera);
  assert.ok(batch.geometry.drawRange.count > 0, 'shoreline piece above water whose AABB overlaps the mask is drawn');
  batch.free();
});

test('a padded colour keeps four bytes to a vertex on the card and draws as three components through growth and packing', () => {
  const { renderer, buffers } = createMockGl();
  const Batch = createPieceBatch({ renderer, camera: new THREE.PerspectiveCamera() });
  const piece = shade => {
    const stone = new GB();
    stone.box(0, 0, 0, 2, 2, 2, [shade, 0.5, 0.25]);
    return geometryOf(stone.parts(true, true));
  };
  const batch = new Batch(new THREE.MeshStandardMaterial({ vertexColors: true }), 0, 0, TIGHT, true);
  batch.tend();
  const ids = [];
  for (let i = 0; i < 40; i++) ids.push(batch.add(piece(i / 40)));
  for (let i = 0; i < 30; i++) batch.remove(ids[i]);
  for (let frame = 0; frame < 60; frame++) {
    batch.tend(2e6);
    batch.tendPack(2e6);
  }
  const colour = batch.geometry.attributes.color;
  assert.equal(colour.isInterleavedBufferAttribute, true);
  assert.equal(colour.itemSize, 3);
  assert.equal(colour.normalized, true);
  assert.equal(colour.data.isGLBufferAttribute, true);
  assert.equal(colour.data.itemSize, 4);
  assert.equal(batch.geometry.attributes.normal.isGLBufferAttribute, true);
  assert.equal(batch.geometry.attributes.normal.itemSize, 4);
  // every piece still held reads back its own padded bytes, alpha included
  const held = buffers.get(colour.data.buffer).bytes;
  for (let i = 30; i < 40; i++) {
    const { vertexStart, vertexCount } = batch.pieces[ids[i]] ?? {};
    const expected = piece(i / 40).attributes.color.data.array;
    assert.deepEqual([...held.subarray(vertexStart * 4, (vertexStart + vertexCount) * 4)], [...expected]);
  }
  const owned = [...Object.values(batch.geometry.attributes)].map(bufferOf);
  batch.free();
  for (const buffer of owned) assert.equal(buffers.get(buffer).deleted, true);
});

test('a batch told what its pieces will be made of can be linked ahead, and fills the room it was given', () => {
  const { renderer } = createMockGl(),
    Batch = createPieceBatch({ renderer, camera: new THREE.PerspectiveCamera() }),
    stone = new GB(),
    batch = new Batch(new THREE.MeshBasicMaterial(), 0, 0, undefined, true),
    view = batch.materialView(new THREE.MeshBasicMaterial());
  stone.box(0, 0, 0, 2, 2, 2, [0.5, 0.5, 0.5]);
  const piece = geometryOf(stone.parts(true, true));
  batch.reserve(4000);
  assert.ok(!batch.geometry.attributes.position);
  batch.expect(piece);
  for (const mesh of [batch, view]) assert.ok(mesh.geometry.attributes.position, 'the warm-up finds what it is drawn with');
  assert.equal(batch.held.vertices, 4000);
  assert.ok(!batch.needsPack(), 'the room of a batch that has had nothing yet is kept');
  const { geometry } = batch,
    id = batch.add(piece);
  assert.equal(batch.pieces[id].vertexCount, piece.attributes.position.count);
  assert.equal(batch.held.vertices, 4000);
  batch.expect(piece);
  assert.equal(batch.geometry, geometry, 'and no buffer is made anew');
});

test('a batch told what is still to come grows once for all of it, and not at all where it has room', () => {
  const { renderer } = createMockGl(),
    PieceBatch = createPieceBatch({ renderer, camera: new THREE.PerspectiveCamera() }),
    grown = toCome => {
      const batch = new PieceBatch(new THREE.MeshBasicMaterial(), 70000, 0, undefined, true),
        sizes = new Set();
      for (let i = 0; i < 60; i++) {
        batch.toCome = toCome && (59 - i) * 4000;
        while (!batch.prepareRoom(4000)) batch.tend(1 << 30);
        batch.add(quadGeometry(4000));
        batch.tend(1 << 30);
        sizes.add(batch.held.vertices);
      }
      return sizes;
    };
  assert.equal(grown(true).size, 2, 'the room it began with, and the room for all');
  assert.ok(grown(null).size > 2);
  assert.ok(Math.max(...grown(true)) <= 60 * 4000 * 1.1);
});
