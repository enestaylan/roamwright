import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { uploadCastMeshes } from 'roamwright/rendering/films/cast-stage.js';
import { createHandOver } from 'roamwright/runtime/workers/hand-over.js';

test('shareLeft is what the frame share still has room for, and is full again after a frame', () => {
  const { countHanded, frameDrawn, frameFull, shareLeft } = createHandOver({ painted: async () => {}, frameShare: () => 1000 });
  assert.equal(shareLeft(), 1000);
  countHanded(600);
  assert.equal(shareLeft(), 400);
  assert.equal(frameFull(), false);
  countHanded(700);
  assert.equal(shareLeft(), 0);
  assert.equal(frameFull(), true);
  frameDrawn();
  assert.equal(shareLeft(), 1000);
});

test('heldBytes includes both vertex attributes and the index buffer', () => {
  const { heldBytes } = createHandOver({ painted: async () => {}, frameShare: () => 1000 });
  const geometry = {
    attributes: { position: { array: new Float32Array(30) }, normal: { array: new Int8Array(30) } },
    index: { array: new Uint16Array(18) },
  };
  assert.equal(heldBytes(geometry), 120 + 30 + 36);
});

test('uploadCastMeshes flushes before adding a large mesh that would overflow shareLeft', async () => {
  let frames = 0;
  let handOver;
  const painted = async () => {
    frames++;
    handOver.frameDrawn();
  };
  handOver = createHandOver({ painted, frameShare: () => 500 });
  handOver.frameDrawn(); // mark at least one frame drawn
  const makeMesh = floats => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(floats), 3));
    return new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
  };
  const gA = new THREE.Group();
  gA.add(makeMesh(75)); // 300 bytes (< 500)
  const gB = new THREE.Group();
  gB.add(makeMesh(200)); // 800 bytes (> remaining 200)
  await uploadCastMeshes(
    [
      [{ group: gA, preparing: false }, false],
      [{ group: gB, preparing: false }, false],
    ],
    handOver,
    { painted },
  );
  // Expect 2 painted frames: gA flushed before gB rather than uploading 1100 bytes on one frame.
  assert.equal(frames, 2);
});

test('handToCard temporarily lifts count=0 on InstancedMesh during upload and restores it on frameDrawn', async () => {
  let handOver;
  let observedCount = -1;
  let observedWarmRange = null;
  const painted = async () => {
    observedCount = mesh.count;
    observedWarmRange = geo.userData.warmDrawRange ?? null;
    handOver.frameDrawn();
  };
  handOver = createHandOver({ painted, frameShare: () => 4096 });
  handOver.frameDrawn();
  const geo = new THREE.BufferGeometry();
  const pos = new THREE.Float32BufferAttribute(new Float32Array(9), 3);
  pos.onUpload(() => {});
  geo.setAttribute('position', pos);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), 4);
  mesh.count = 0;
  mesh.visible = false;
  await handOver.handToCard([mesh]);
  assert.equal(observedCount, 1, 'count temporarily raised to 1 so renderer uploads VBOs');
  assert.deepEqual(observedWarmRange, { start: 0, count: Infinity }, 'real draw range exposed for pipeline warmup');
  assert.equal(geo.userData.warmDrawRange, undefined, 'warmDrawRange cleared after restore');
  assert.equal(mesh.count, 0, 'count restored to 0 after upload frame');
  assert.equal(mesh.visible, false, 'visible restored to false after upload frame');
  geo.dispose();
  mesh.material.dispose();
});

test('nextShare resets handed bytes when no scene frame rendered during paint, and preserves live-frame counts when one did', async () => {
  const { countHanded, frameDrawn, frameFull, nextShare, shareLeft } = createHandOver({
    painted: async () => {},
    frameShare: () => 1000,
  });
  countHanded(1000);
  assert.equal(frameFull(), true);
  assert.equal(shareLeft(), 0);
  // While loading (no frameDrawn called during paint), nextShare restores the full frame share.
  await nextShare();
  assert.equal(frameFull(), false);
  assert.equal(shareLeft(), 1000);

  // During live play, if frameDrawn ran during paint and a subsequent uploader already charged 300 bytes to the new frame,
  // nextShare preserves that new frame's count instead of zeroing it.
  countHanded(1000);
  await nextShare(async () => {
    frameDrawn();
    countHanded(300);
  });
  assert.equal(shareLeft(), 700);
});
