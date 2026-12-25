import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CARPET_LEVELS, createCanineStrideCast, createCarpetSwarm, createSwarm, mulberry32, POOL_PLANE } from '../index.js';
import { disposeUniqueMeshRoots, markSharedGeometry } from '../rendering/gpu/dispose-meshes.js';
import { bindFlierShape } from '../rendering/animals/flier-swarm.js';

test('markSharedGeometry protects cached geometries across space disposal while disposing unshared ones', () => {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  const shared = markSharedGeometry(new THREE.BoxGeometry(1, 1, 1));
  const owned = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshBasicMaterial();

  let sharedDisposed = 0;
  let ownedDisposed = 0;
  shared.addEventListener('dispose', () => sharedDisposed++);
  owned.addEventListener('dispose', () => ownedDisposed++);

  root.add(new THREE.Mesh(shared, mat), new THREE.Mesh(owned, mat));
  scene.add(root);

  disposeUniqueMeshRoots([root], scene);
  assert.equal(sharedDisposed, 0, 'marked shared geometry is not disposed when its space unloads');
  assert.equal(ownedDisposed, 1, 'unmarked geometry is still disposed when its space unloads');
});

test('createCanineStrideCast geometries survive space teardown so another space can draw them after CPU array release', () => {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true });
  const cast = createCanineStrideCast({
    look: { kind: 'hound', breed: 'rat', h: 1, c1: 0x5c4c3f, c2: 0x3a3029 },
    material: mat,
    moments: 2,
    settle: 20,
    levels: CARPET_LEVELS.slice(0, 2),
  });

  const run = cast.get();
  const disposed = [];
  for (const row of run.levels) {
    for (const geo of row) {
      geo.addEventListener('dispose', () => disposed.push(geo));
      // Simulate WebGL's first upload releasing CPU backing arrays via onUpload(releaseArray).
      for (const attr of Object.values(geo.attributes)) if (attr.array) attr.onUploadCallback?.();
    }
  }

  const scene = new THREE.Scene();
  const spaceA = new THREE.Group();
  createCarpetSwarm({
    parent: spaceA,
    count: 16,
    run,
    material: mat,
    camera: { position: { x: 0, z: 0 } },
    levels: CARPET_LEVELS.slice(0, 2),
  });
  scene.add(spaceA);

  // Leave space A before space B mounts (e.g. leaving one standalone space and entering another land).
  disposeUniqueMeshRoots([spaceA], scene);
  assert.equal(disposed.length, 0, 'cached stride-cast geometries stay alive across space transitions');

  // Space B reuses the same cached stride cast without any disposed geometry.
  const spaceB = new THREE.Group();
  const swarmB = createCarpetSwarm({
    parent: spaceB,
    count: 16,
    run: cast.get(),
    material: mat,
    camera: { position: { x: 0, z: 0 } },
    levels: CARPET_LEVELS.slice(0, 2),
  });
  assert.equal(swarmB.mesh.children.length, 4);
});

test('flying swarm disposal detaches shared flier-shape attributes before disposing per-swarm geometry', () => {
  const shape = bindFlierShape({
    position: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
    normal: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
    color: new Float32Array([1, 1, 1, 1, 1, 1, 1, 1, 1]),
    aW: new Float32Array([0, 1, 0]),
  });

  let sourceDisposed = 0;
  shape.source.addEventListener('dispose', () => sourceDisposed++);

  const scene = new THREE.Scene();
  const root = new THREE.Group();
  const swarm = createSwarm({
    shape,
    time: { value: 0 },
    count: 4,
    manner: 'hop',
    anchors: [0, 2, 0],
    random: mulberry32(1),
    parent: root,
  });
  const swarmGeo = swarm.mesh.geometry;
  let attrCountAtDispose = -1;
  swarmGeo.addEventListener('dispose', () => {
    attrCountAtDispose = Object.keys(swarmGeo.attributes).length;
  });

  scene.add(root);
  disposeUniqueMeshRoots([root], scene);

  assert.equal(sourceDisposed, 0, 'shared flier-shape source geometry is not disposed');
  assert.equal(attrCountAtDispose, 1, 'only the per-swarm aFlap attribute remains on the disposed view');
  assert.ok(shape.source.getAttribute('position') === shape.position, 'shared attributes remain intact on source');
});

test('POOL_PLANE survives space disposal as a marked shared geometry', () => {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  let disposed = 0;
  const onDispose = () => disposed++;
  POOL_PLANE.addEventListener('dispose', onDispose);
  try {
    root.add(new THREE.Mesh(POOL_PLANE, new THREE.MeshBasicMaterial()));
    scene.add(root);
    disposeUniqueMeshRoots([root], scene);
    assert.equal(disposed, 0, 'POOL_PLANE is never disposed on space teardown');
  } finally {
    POOL_PLANE.removeEventListener('dispose', onDispose);
  }
});
